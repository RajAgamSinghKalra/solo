package com.soloconsole.app.ai

import ai.onnxruntime.OnnxJavaType
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import ai.onnxruntime.TensorInfo
import android.content.Context
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.DoubleBuffer
import java.nio.FloatBuffer
import java.nio.IntBuffer
import java.security.MessageDigest
import java.util.LinkedHashMap
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.max
import kotlin.math.min

private const val ACTION_DSL_VERSION = "1.0.0"
private const val DEFAULT_MODEL_ID = "solo-local-llm"
private const val DEFAULT_MODEL_ASSET_PATH = "models/solo-local-llm.onnx"
private const val DEFAULT_ACTION_CACHE_SIZE = 32
private const val MAX_TITLE_LENGTH = 120
private const val MAX_TASK_DESCRIPTION_LENGTH = 300

class LocalLlmException(
    val errorCode: String,
    override val message: String,
    cause: Throwable? = null,
) : Exception(message, cause)

data class LocalModelDescriptor(
    val id: String = DEFAULT_MODEL_ID,
    val source: String = "asset", // asset | local
    val assetPath: String = DEFAULT_MODEL_ASSET_PATH,
    val localPath: String? = null,
    val cacheKey: String? = null,
    val sha256: String? = null,
)

data class LocalEngineInitOptions(
    val model: LocalModelDescriptor = LocalModelDescriptor(),
    val preferredExecutionProvider: String = "auto", // auto | nnapi | cpu
    val strictProvider: Boolean = false,
    val forceReload: Boolean = false,
    val threads: Int? = null,
)

data class LocalTensorPayload(
    val type: String,
    val dims: LongArray,
    val data: DoubleArray,
)

data class LocalEngineStatus(
    val initialized: Boolean,
    val modelId: String?,
    val modelSha256: String?,
    val activeExecutionProvider: String?,
    val nnapiSupported: Boolean,
    val cachedActionPlans: Int,
    val cacheHits: Long,
)

data class LocalInferenceResult(
    val outputs: Map<String, LocalTensorPayload>,
    val latencyMs: Long,
    val activeExecutionProvider: String,
)

internal class PromptActionCache(
    private val maxEntries: Int = DEFAULT_ACTION_CACHE_SIZE,
) {
    private val lock = Any()
    private val store =
        object : LinkedHashMap<String, JSONObject>(16, 0.75f, true) {
            override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, JSONObject>?): Boolean {
                return size > maxEntries
            }
        }

    private var hitCounter: Long = 0

    fun get(key: String): JSONObject? =
        synchronized(lock) {
            val value = store[key] ?: return null
            hitCounter += 1
            JSONObject(value.toString())
        }

    fun put(
        key: String,
        value: JSONObject,
    ) {
        synchronized(lock) {
            store[key] = JSONObject(value.toString())
        }
    }

    fun size(): Int =
        synchronized(lock) {
            store.size
        }

    fun hits(): Long =
        synchronized(lock) {
            hitCounter
        }

    fun clear() {
        synchronized(lock) {
            store.clear()
            hitCounter = 0
        }
    }
}

class LocalLlmEngine(
    private val context: Context,
) {
    companion object {
        private val MODEL_BYTES_CACHE = ConcurrentHashMap<String, ByteArray>()

        @JvmStatic
        fun buildFallbackActionPlan(prompt: String): JSONObject {
            val cleanPrompt = prompt.trim().ifBlank { "Create a focused task for today" }
            val title = inferTitle(cleanPrompt)
            val scheduledBlock = inferScheduledBlock(cleanPrompt)
            val difficulty = inferDifficulty(cleanPrompt)
            val estimateMinutes = inferEstimateMinutes(cleanPrompt)
            val priority = inferPriority(cleanPrompt)
            val tags = inferTags(cleanPrompt)

            val task = JSONObject()
            task.put("title", title)
            task.put("description", inferDescription(cleanPrompt))
            task.put("difficulty", difficulty)
            task.put("estimateMinutes", estimateMinutes)
            task.put("scheduledBlock", scheduledBlock)
            task.put("tags", JSONArray(tags))
            task.put("category", "AI")
            task.put("priority", priority)

            val payload = JSONObject().put("task", task)
            val operation =
                JSONObject()
                    .put("id", "op-${System.currentTimeMillis()}-1")
                    .put("type", "createTask")
                    .put("reason", "Generated locally on Android from user prompt.")
                    .put("requiresConfirmation", false)
                    .put("payload", payload)

            val operations = JSONArray().put(operation)

            return JSONObject()
                .put("version", ACTION_DSL_VERSION)
                .put("title", "Android Local Action Plan")
                .put("rationale", "Generated on-device in the Android AI runtime.")
                .put("operations", operations)
        }

        @JvmStatic
        internal fun normalizePrompt(prompt: String): String = prompt.trim().lowercase(Locale.US)

        private fun inferScheduledBlock(prompt: String): String {
            val normalized = normalizePrompt(prompt)
            return when {
                normalized.contains("morning") -> "morning"
                normalized.contains("afternoon") -> "afternoon"
                normalized.contains("evening") || normalized.contains("night") -> "evening"
                else -> "morning"
            }
        }

        private fun inferDifficulty(prompt: String): String {
            val normalized = normalizePrompt(prompt)
            return when {
                normalized.contains("urgent") || normalized.contains("critical") -> "A"
                normalized.contains("hard") || normalized.contains("complex") -> "B"
                normalized.contains("easy") || normalized.contains("simple") -> "E"
                else -> "C"
            }
        }

        private fun inferPriority(prompt: String): Int {
            val normalized = normalizePrompt(prompt)
            return when {
                normalized.contains("urgent") || normalized.contains("critical") -> 5
                normalized.contains("important") -> 4
                normalized.contains("low") -> 2
                else -> 3
            }
        }

        private fun inferEstimateMinutes(prompt: String): Int {
            val normalized = normalizePrompt(prompt)
            val regex = Regex("(\\d{1,3})\\s*(min|mins|minute|minutes|h|hr|hour|hours)")
            val match = regex.find(normalized) ?: return 30
            val value = match.groupValues[1].toIntOrNull() ?: return 30
            val unit = match.groupValues[2]
            val minutes = if (unit.startsWith("h")) value * 60 else value
            return max(5, min(240, minutes))
        }

        private fun inferTitle(prompt: String): String {
            val stripped = prompt.replace(Regex("\\s+"), " ").trim()
            if (stripped.isEmpty()) return "AI-generated task"

            val sentence = stripped.split('.', '!', '?').firstOrNull()?.trim().orEmpty()
            val candidate = if (sentence.length < 5) stripped else sentence
            return candidate.take(MAX_TITLE_LENGTH)
        }

        private fun inferDescription(prompt: String): String {
            return prompt.replace(Regex("\\s+"), " ").trim().take(MAX_TASK_DESCRIPTION_LENGTH)
        }

        private fun inferTags(prompt: String): List<String> {
            val tags = mutableListOf("android", "local-ai")
            val normalized = normalizePrompt(prompt)
            if (normalized.contains("plan")) tags.add("planning")
            if (normalized.contains("workout")) tags.add("health")
            if (normalized.contains("study")) tags.add("learning")
            if (normalized.contains("code") || normalized.contains("dev")) tags.add("development")
            return tags.distinct().take(5)
        }
    }

    private val lock = Any()
    private val actionCache = PromptActionCache(DEFAULT_ACTION_CACHE_SIZE)

    private var environment: OrtEnvironment? = null
    private var session: OrtSession? = null
    private var currentModelFingerprint: String? = null
    private var statusSnapshot =
        LocalEngineStatus(
            initialized = false,
            modelId = null,
            modelSha256 = null,
            activeExecutionProvider = null,
            nnapiSupported = isNnapiSupported(),
            cachedActionPlans = 0,
            cacheHits = 0,
        )

    fun initialize(options: LocalEngineInitOptions): LocalEngineStatus {
        synchronized(lock) {
            if (!options.forceReload && session != null && statusSnapshot.initialized) {
                return withCacheMetrics(statusSnapshot)
            }

            closeSession()
            val modelBytes = resolveModelBytes(options.model)
            val modelSha256 = sha256Hex(modelBytes)
            val modelFingerprint =
                buildString {
                    append(options.model.id)
                    append(':')
                    append(modelSha256)
                    append(':')
                    append(options.preferredExecutionProvider)
                }

            if (!options.forceReload && currentModelFingerprint == modelFingerprint && session != null) {
                return withCacheMetrics(statusSnapshot)
            }

            val env = environment ?: OrtEnvironment.getEnvironment().also { environment = it }
            val sessionAndProvider = createSessionWithFallback(env, modelBytes, options)
            session = sessionAndProvider.first
            currentModelFingerprint = modelFingerprint

            statusSnapshot =
                LocalEngineStatus(
                    initialized = true,
                    modelId = options.model.id,
                    modelSha256 = modelSha256,
                    activeExecutionProvider = sessionAndProvider.second,
                    nnapiSupported = isNnapiSupported(),
                    cachedActionPlans = actionCache.size(),
                    cacheHits = actionCache.hits(),
                )

            return statusSnapshot
        }
    }

    fun runInference(
        feeds: Map<String, LocalTensorPayload>,
        fetches: List<String>? = null,
    ): LocalInferenceResult {
        val localSession: OrtSession
        val provider: String
        val env: OrtEnvironment
        synchronized(lock) {
            localSession =
                session
                    ?: throw LocalLlmException(
                        errorCode = "NOT_INITIALIZED",
                        message = "LocalLlmEngine is not initialized.",
                    )
            provider = statusSnapshot.activeExecutionProvider ?: "cpu"
            env = environment ?: OrtEnvironment.getEnvironment().also { environment = it }
        }

        validateFeedNames(localSession, feeds.keys)

        val inputTensors = LinkedHashMap<String, OnnxTensor>(feeds.size)
        val startNs = System.nanoTime()
        try {
            for ((name, payload) in feeds) {
                inputTensors[name] = createOnnxTensor(env, payload)
            }

            val outputs = LinkedHashMap<String, LocalTensorPayload>()
            val result =
                if (fetches.isNullOrEmpty()) {
                    localSession.run(inputTensors)
                } else {
                    localSession.run(inputTensors, fetches.toSet())
                }

            result.use {
                for ((outputName, outputValue) in it) {
                    if (outputValue is OnnxTensor) {
                        outputs[outputName] = onnxTensorToPayload(outputValue)
                    }
                }
            }

            val latencyMs = (System.nanoTime() - startNs) / 1_000_000
            return LocalInferenceResult(
                outputs = outputs,
                latencyMs = latencyMs,
                activeExecutionProvider = provider,
            )
        } catch (error: LocalLlmException) {
            throw error
        } catch (error: Exception) {
            throw LocalLlmException(
                errorCode = "INFERENCE_FAILED",
                message = "Local inference failed: ${error.message ?: "unknown error"}",
                cause = error,
            )
        } finally {
            inputTensors.values.forEach {
                try {
                    it.close()
                } catch (_: Exception) {
                }
            }
        }
    }

    fun generateJsonActions(prompt: String): JSONObject {
        val normalizedPrompt = normalizePrompt(prompt)
        if (normalizedPrompt.isBlank()) {
            throw LocalLlmException(
                errorCode = "INVALID_ARGUMENT",
                message = "Prompt is required to generate JSON actions.",
            )
        }

        val cacheKey = "${statusSnapshot.modelId ?: DEFAULT_MODEL_ID}:$normalizedPrompt"
        val cached = actionCache.get(cacheKey)
        if (cached != null) {
            refreshCacheMetrics()
            return cached
        }

        val plan = buildFallbackActionPlan(prompt)
        actionCache.put(cacheKey, plan)
        refreshCacheMetrics()
        return JSONObject(plan.toString())
    }

    fun getStatus(): LocalEngineStatus {
        synchronized(lock) {
            return withCacheMetrics(statusSnapshot)
        }
    }

    fun dispose() {
        synchronized(lock) {
            closeSession()
            currentModelFingerprint = null
            statusSnapshot =
                LocalEngineStatus(
                    initialized = false,
                    modelId = null,
                    modelSha256 = null,
                    activeExecutionProvider = null,
                    nnapiSupported = isNnapiSupported(),
                    cachedActionPlans = actionCache.size(),
                    cacheHits = actionCache.hits(),
                )
        }
    }

    private fun closeSession() {
        try {
            session?.close()
        } catch (_: Exception) {
        } finally {
            session = null
        }
    }

    private fun withCacheMetrics(status: LocalEngineStatus): LocalEngineStatus {
        return status.copy(
            cachedActionPlans = actionCache.size(),
            cacheHits = actionCache.hits(),
        )
    }

    private fun refreshCacheMetrics() {
        synchronized(lock) {
            statusSnapshot = withCacheMetrics(statusSnapshot)
        }
    }

    @Throws(LocalLlmException::class)
    private fun resolveModelBytes(model: LocalModelDescriptor): ByteArray {
        val cacheKey =
            model.cacheKey
                ?: "${model.source}:${model.id}:${model.assetPath}:${model.localPath.orEmpty()}"
        MODEL_BYTES_CACHE[cacheKey]?.let { cached ->
            validateModelHash(model, cached)
            return cached
        }

        val bytes =
            when (model.source.lowercase(Locale.US)) {
                "asset" -> {
                    try {
                        context.assets.open(model.assetPath).use { it.readBytes() }
                    } catch (error: Exception) {
                        throw LocalLlmException(
                            errorCode = "MODEL_NOT_FOUND",
                            message = "Asset model not found at '${model.assetPath}'.",
                            cause = error,
                        )
                    }
                }
                "local" -> {
                    val localPath =
                        model.localPath
                            ?: throw LocalLlmException(
                                errorCode = "INVALID_ARGUMENT",
                                message = "localPath is required for local model source.",
                            )
                    val file = File(localPath)
                    if (!file.exists() || !file.isFile) {
                        throw LocalLlmException(
                            errorCode = "MODEL_NOT_FOUND",
                            message = "Local model not found at '$localPath'.",
                        )
                    }
                    file.readBytes()
                }
                else -> {
                    throw LocalLlmException(
                        errorCode = "INVALID_ARGUMENT",
                        message = "Unsupported model source '${model.source}'. Expected 'asset' or 'local'.",
                    )
                }
            }

        validateModelHash(model, bytes)
        MODEL_BYTES_CACHE[cacheKey] = bytes
        return bytes
    }

    private fun validateModelHash(
        model: LocalModelDescriptor,
        modelBytes: ByteArray,
    ) {
        val expected = model.sha256?.trim()?.lowercase(Locale.US) ?: return
        val actual = sha256Hex(modelBytes)
        if (actual != expected) {
            throw LocalLlmException(
                errorCode = "MODEL_HASH_MISMATCH",
                message = "Model SHA-256 mismatch. expected=$expected actual=$actual",
            )
        }
    }

    @Throws(LocalLlmException::class)
    private fun createSessionWithFallback(
        env: OrtEnvironment,
        modelBytes: ByteArray,
        options: LocalEngineInitOptions,
    ): Pair<OrtSession, String> {
        val preferred = options.preferredExecutionProvider.lowercase(Locale.US)
        val nnapiFirst = preferred == "auto" || preferred == "nnapi"

        if (nnapiFirst && isNnapiSupported()) {
            try {
                val nnapiOptions = OrtSession.SessionOptions()
                options.threads?.let { nnapiOptions.setIntraOpNumThreads(it) }
                nnapiOptions.addNnapi()
                return env.createSession(modelBytes, nnapiOptions) to "nnapi"
            } catch (error: Exception) {
                if (preferred == "nnapi" && options.strictProvider) {
                    throw LocalLlmException(
                        errorCode = "PROVIDER_UNAVAILABLE",
                        message = "NNAPI provider initialization failed in strict mode.",
                        cause = error,
                    )
                }
            }
        } else if (preferred == "nnapi" && options.strictProvider) {
            throw LocalLlmException(
                errorCode = "PROVIDER_UNAVAILABLE",
                message = "NNAPI is not supported on this Android version/device.",
            )
        }

        try {
            val cpuOptions = OrtSession.SessionOptions()
            options.threads?.let { cpuOptions.setIntraOpNumThreads(it) }
            return env.createSession(modelBytes, cpuOptions) to "cpu"
        } catch (error: Exception) {
            throw LocalLlmException(
                errorCode = "MODEL_LOAD_FAILED",
                message = "Failed to create ORT session: ${error.message ?: "unknown error"}",
                cause = error,
            )
        }
    }

    private fun validateFeedNames(
        session: OrtSession,
        feedNames: Set<String>,
    ) {
        val expectedNames = session.inputInfo.keys
        val missing = expectedNames.filterNot(feedNames::contains)
        if (missing.isNotEmpty()) {
            throw LocalLlmException(
                errorCode = "INVALID_ARGUMENT",
                message = "Missing required input feeds: ${missing.joinToString(", ")}",
            )
        }
    }

    @Throws(LocalLlmException::class)
    private fun createOnnxTensor(
        env: OrtEnvironment,
        payload: LocalTensorPayload,
    ): OnnxTensor {
        val shape = payload.dims
        return try {
            when (payload.type.lowercase(Locale.US)) {
                "float32" -> {
                    val values = FloatArray(payload.data.size) { index -> payload.data[index].toFloat() }
                    OnnxTensor.createTensor(env, FloatBuffer.wrap(values), shape)
                }
                "float64" -> OnnxTensor.createTensor(env, DoubleBuffer.wrap(payload.data), shape)
                "int32" -> {
                    val values = IntArray(payload.data.size) { index -> payload.data[index].toInt() }
                    OnnxTensor.createTensor(env, IntBuffer.wrap(values), shape)
                }
                "int8" -> {
                    val buffer = ByteBuffer.allocateDirect(payload.data.size).order(ByteOrder.nativeOrder())
                    payload.data.forEach { number -> buffer.put(number.toInt().toByte()) }
                    buffer.rewind()
                    OnnxTensor.createTensor(env, buffer, shape, OnnxJavaType.INT8)
                }
                "uint8" -> {
                    val buffer = ByteBuffer.allocateDirect(payload.data.size).order(ByteOrder.nativeOrder())
                    payload.data.forEach { number -> buffer.put(number.toInt().toByte()) }
                    buffer.rewind()
                    OnnxTensor.createTensor(env, buffer, shape, OnnxJavaType.UINT8)
                }
                "bool" -> {
                    val buffer = ByteBuffer.allocateDirect(payload.data.size).order(ByteOrder.nativeOrder())
                    payload.data.forEach { number -> buffer.put(if (number != 0.0) 1.toByte() else 0.toByte()) }
                    buffer.rewind()
                    OnnxTensor.createTensor(env, buffer, shape, OnnxJavaType.BOOL)
                }
                else -> {
                    throw LocalLlmException(
                        errorCode = "INVALID_ARGUMENT",
                        message = "Unsupported tensor type '${payload.type}'.",
                    )
                }
            }
        } catch (error: LocalLlmException) {
            throw error
        } catch (error: Exception) {
            throw LocalLlmException(
                errorCode = "INVALID_ARGUMENT",
                message = "Failed to create input tensor '${payload.type}': ${error.message ?: "unknown error"}",
                cause = error,
            )
        }
    }

    private fun onnxTensorToPayload(tensor: OnnxTensor): LocalTensorPayload {
        val tensorInfo = tensor.info as TensorInfo
        val dims = tensorInfo.shape

        return when (tensorInfo.type) {
            OnnxJavaType.FLOAT -> {
                val values =
                    tensor.floatBuffer ?: throw IllegalStateException("Unable to convert output to float buffer.")
                LocalTensorPayload("float32", dims, floatBufferToDoubleArray(values))
            }
            OnnxJavaType.DOUBLE -> {
                val values =
                    tensor.doubleBuffer ?: throw IllegalStateException("Unable to convert output to double buffer.")
                LocalTensorPayload("float64", dims, doubleBufferToDoubleArray(values))
            }
            OnnxJavaType.INT32 -> {
                val values =
                    tensor.intBuffer ?: throw IllegalStateException("Unable to convert output to int buffer.")
                LocalTensorPayload("int32", dims, intBufferToDoubleArray(values))
            }
            OnnxJavaType.INT8 -> {
                val values = tensor.byteBuffer
                LocalTensorPayload("int8", dims, byteBufferToDoubleArray(values, unsigned = false))
            }
            OnnxJavaType.UINT8 -> {
                val values = tensor.byteBuffer
                LocalTensorPayload("uint8", dims, byteBufferToDoubleArray(values, unsigned = true))
            }
            OnnxJavaType.BOOL -> {
                val values = tensor.byteBuffer
                LocalTensorPayload("bool", dims, byteBufferToBooleanDoubleArray(values))
            }
            else -> {
                val raw = tensor.value
                LocalTensorPayload("float64", dims, flattenAnyToDoubleArray(raw))
            }
        }
    }

    private fun floatBufferToDoubleArray(buffer: FloatBuffer): DoubleArray {
        val copy = buffer.duplicate()
        copy.rewind()
        val output = DoubleArray(copy.remaining())
        var index = 0
        while (copy.hasRemaining()) {
            output[index++] = copy.get().toDouble()
        }
        return output
    }

    private fun doubleBufferToDoubleArray(buffer: DoubleBuffer): DoubleArray {
        val copy = buffer.duplicate()
        copy.rewind()
        val output = DoubleArray(copy.remaining())
        copy.get(output)
        return output
    }

    private fun intBufferToDoubleArray(buffer: IntBuffer): DoubleArray {
        val copy = buffer.duplicate()
        copy.rewind()
        val output = DoubleArray(copy.remaining())
        var index = 0
        while (copy.hasRemaining()) {
            output[index++] = copy.get().toDouble()
        }
        return output
    }

    private fun byteBufferToDoubleArray(
        buffer: ByteBuffer,
        unsigned: Boolean,
    ): DoubleArray {
        val copy = buffer.duplicate()
        copy.rewind()
        val output = DoubleArray(copy.remaining())
        var index = 0
        while (copy.hasRemaining()) {
            val value = copy.get()
            output[index++] = if (unsigned) (value.toInt() and 0xFF).toDouble() else value.toDouble()
        }
        return output
    }

    private fun byteBufferToBooleanDoubleArray(buffer: ByteBuffer): DoubleArray {
        val copy = buffer.duplicate()
        copy.rewind()
        val output = DoubleArray(copy.remaining())
        var index = 0
        while (copy.hasRemaining()) {
            output[index++] = if (copy.get().toInt() != 0) 1.0 else 0.0
        }
        return output
    }

    private fun flattenAnyToDoubleArray(value: Any?): DoubleArray {
        val output = ArrayList<Double>()
        flattenRecursive(value, output)
        return output.toDoubleArray()
    }

    private fun flattenRecursive(
        value: Any?,
        output: MutableList<Double>,
    ) {
        when (value) {
            null -> output.add(0.0)
            is Number -> output.add(value.toDouble())
            is Boolean -> output.add(if (value) 1.0 else 0.0)
            is FloatArray -> value.forEach { output.add(it.toDouble()) }
            is DoubleArray -> value.forEach { output.add(it) }
            is IntArray -> value.forEach { output.add(it.toDouble()) }
            is LongArray -> value.forEach { output.add(it.toDouble()) }
            is ShortArray -> value.forEach { output.add(it.toDouble()) }
            is ByteArray -> value.forEach { output.add(it.toDouble()) }
            is BooleanArray -> value.forEach { output.add(if (it) 1.0 else 0.0) }
            is Array<*> -> value.forEach { flattenRecursive(it, output) }
            else -> output.add(0.0)
        }
    }

    private fun sha256Hex(bytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
        val sb = StringBuilder(digest.size * 2)
        for (b in digest) {
            sb.append(String.format(Locale.US, "%02x", b))
        }
        return sb.toString()
    }

    private fun isNnapiSupported(): Boolean {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
    }
}
