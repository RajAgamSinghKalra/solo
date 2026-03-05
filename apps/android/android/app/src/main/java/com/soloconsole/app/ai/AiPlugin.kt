package com.soloconsole.app.ai

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONArray
import org.json.JSONObject

@CapacitorPlugin(name = "AiPlugin")
class AiPlugin : Plugin() {
    private lateinit var engine: LocalLlmEngine

    override fun load() {
        super.load()
        engine = LocalLlmEngine(context.applicationContext)
    }

    @PluginMethod
    fun initialize(call: PluginCall) {
        try {
            val modelObject = call.getObject("model")
            val model =
                LocalModelDescriptor(
                    id = modelObject?.optString("id")?.takeIf { it.isNotBlank() } ?: "solo-local-llm",
                    source = modelObject?.optString("source")?.takeIf { it.isNotBlank() } ?: "asset",
                    assetPath =
                        modelObject?.optString("assetPath")?.takeIf { it.isNotBlank() }
                            ?: "models/solo-local-llm.onnx",
                    localPath = modelObject?.optString("localPath")?.takeIf { it.isNotBlank() },
                    cacheKey = modelObject?.optString("cacheKey")?.takeIf { it.isNotBlank() },
                    sha256 = modelObject?.optString("sha256")?.takeIf { it.isNotBlank() },
                )

            val options =
                LocalEngineInitOptions(
                    model = model,
                    preferredExecutionProvider =
                        call.getString("preferredExecutionProvider")?.lowercase() ?: "auto",
                    strictProvider = call.getBoolean("strictProvider") ?: false,
                    forceReload = call.getBoolean("forceReload") ?: false,
                    threads = call.getInt("threads"),
                )

            val status = engine.initialize(options)
            call.resolve(statusToJson(status))
        } catch (error: LocalLlmException) {
            reject(call, error)
        } catch (error: Exception) {
            reject(
                call,
                LocalLlmException(
                    errorCode = "INTERNAL_ERROR",
                    message = error.message ?: "Failed to initialize Android AI plugin.",
                    cause = error,
                ),
            )
        }
    }

    @PluginMethod
    fun runInference(call: PluginCall) {
        try {
            val feedsObject =
                call.getObject("feeds")
                    ?: throw LocalLlmException(
                        errorCode = "INVALID_ARGUMENT",
                        message = "runInference requires a non-empty 'feeds' object.",
                    )
            val feeds = parseFeeds(feedsObject)
            val fetches = parseOptionalStringArray(call.getArray("fetches"))

            val result = engine.runInference(feeds, fetches)
            val response = JSObject()
            response.put("outputs", serializeOutputs(result.outputs))
            response.put("latencyMs", result.latencyMs)
            response.put("activeExecutionProvider", result.activeExecutionProvider)
            call.resolve(response)
        } catch (error: LocalLlmException) {
            reject(call, error)
        } catch (error: Exception) {
            reject(
                call,
                LocalLlmException(
                    errorCode = "INTERNAL_ERROR",
                    message = error.message ?: "runInference failed.",
                    cause = error,
                ),
            )
        }
    }

    @PluginMethod
    fun generateJsonActions(call: PluginCall) {
        try {
            val prompt =
                call.getString("prompt")?.trim()
                    ?: throw LocalLlmException(
                        errorCode = "INVALID_ARGUMENT",
                        message = "generateJsonActions requires a prompt string.",
                    )
            val plan = engine.generateJsonActions(prompt)
            val response = JSObject()
            response.put("plan", JSObject(plan.toString()))
            response.put("planJson", plan.toString())
            response.put("isValidActionPlan", isValidActionPlanShape(plan))
            call.resolve(response)
        } catch (error: LocalLlmException) {
            reject(call, error)
        } catch (error: Exception) {
            reject(
                call,
                LocalLlmException(
                    errorCode = "INTERNAL_ERROR",
                    message = error.message ?: "generateJsonActions failed.",
                    cause = error,
                ),
            )
        }
    }

    @PluginMethod
    fun getStatus(call: PluginCall) {
        call.resolve(statusToJson(engine.getStatus()))
    }

    @PluginMethod
    fun dispose(call: PluginCall) {
        engine.dispose()
        call.resolve(JSObject().put("disposed", true))
    }

    private fun parseFeeds(feedsObject: JSONObject): Map<String, LocalTensorPayload> {
        val feeds = LinkedHashMap<String, LocalTensorPayload>()
        val names = feedsObject.keys()
        while (names.hasNext()) {
            val name = names.next()
            val tensorObject =
                feedsObject.optJSONObject(name)
                    ?: throw LocalLlmException(
                        errorCode = "INVALID_ARGUMENT",
                        message = "Feed '$name' must be an object.",
                    )

            val type =
                tensorObject.optString("type").takeIf { it.isNotBlank() }
                    ?: throw LocalLlmException(
                        errorCode = "INVALID_ARGUMENT",
                        message = "Feed '$name' is missing tensor 'type'.",
                    )
            val dims = parseLongArray(tensorObject.optJSONArray("dims"), "Feed '$name' dims")
            val data = parseDoubleArray(tensorObject.optJSONArray("data"), "Feed '$name' data")

            validateTensorSize(name, dims, data)

            feeds[name] =
                LocalTensorPayload(
                    type = type,
                    dims = dims,
                    data = data,
                )
        }

        if (feeds.isEmpty()) {
            throw LocalLlmException(
                errorCode = "INVALID_ARGUMENT",
                message = "'feeds' must contain at least one input tensor.",
            )
        }
        return feeds
    }

    private fun validateTensorSize(
        feedName: String,
        dims: LongArray,
        data: DoubleArray,
    ) {
        if (dims.isEmpty()) return

        var expected = 1L
        for (dim in dims) {
            if (dim <= 0) {
                throw LocalLlmException(
                    errorCode = "INVALID_ARGUMENT",
                    message = "Feed '$feedName' has non-positive tensor dimension ($dim).",
                )
            }
            expected *= dim
        }

        if (expected != data.size.toLong()) {
            throw LocalLlmException(
                errorCode = "INVALID_ARGUMENT",
                message =
                    "Feed '$feedName' data length mismatch. expected=$expected actual=${data.size}",
            )
        }
    }

    private fun parseLongArray(
        source: JSONArray?,
        label: String,
    ): LongArray {
        val array =
            source
                ?: throw LocalLlmException(
                    errorCode = "INVALID_ARGUMENT",
                    message = "$label is required.",
                )
        val output = LongArray(array.length())
        for (i in 0 until array.length()) {
            output[i] = array.optLong(i, Long.MIN_VALUE)
            if (output[i] == Long.MIN_VALUE) {
                throw LocalLlmException(
                    errorCode = "INVALID_ARGUMENT",
                    message = "$label contains non-numeric value at index $i.",
                )
            }
        }
        return output
    }

    private fun parseDoubleArray(
        source: JSONArray?,
        label: String,
    ): DoubleArray {
        val array =
            source
                ?: throw LocalLlmException(
                    errorCode = "INVALID_ARGUMENT",
                    message = "$label is required.",
                )
        val output = DoubleArray(array.length())
        for (i in 0 until array.length()) {
            val number = array.optDouble(i, Double.NaN)
            if (number.isNaN()) {
                throw LocalLlmException(
                    errorCode = "INVALID_ARGUMENT",
                    message = "$label contains non-numeric value at index $i.",
                )
            }
            output[i] = number
        }
        return output
    }

    private fun parseOptionalStringArray(source: JSONArray?): List<String>? {
        if (source == null) return null
        val output = mutableListOf<String>()
        for (i in 0 until source.length()) {
            val value = source.optString(i).trim()
            if (value.isNotEmpty()) output.add(value)
        }
        return output.takeIf { it.isNotEmpty() }
    }

    private fun serializeOutputs(outputs: Map<String, LocalTensorPayload>): JSObject {
        val json = JSObject()
        for ((name, payload) in outputs) {
            json.put(name, tensorToJson(payload))
        }
        return json
    }

    private fun tensorToJson(tensor: LocalTensorPayload): JSObject {
        val json = JSObject()
        json.put("type", tensor.type)
        json.put("dims", JSONArray(tensor.dims.toList()))
        json.put("data", JSONArray(tensor.data.toList()))
        return json
    }

    private fun statusToJson(status: LocalEngineStatus): JSObject {
        val json = JSObject()
        json.put("initialized", status.initialized)
        json.put("modelId", status.modelId)
        json.put("modelSha256", status.modelSha256)
        json.put("activeExecutionProvider", status.activeExecutionProvider)
        json.put("nnapiSupported", status.nnapiSupported)
        json.put("cachedActionPlans", status.cachedActionPlans)
        json.put("cacheHits", status.cacheHits)
        return json
    }

    private fun isValidActionPlanShape(plan: JSONObject): Boolean {
        if (!plan.has("version") || !plan.has("title") || !plan.has("rationale") || !plan.has("operations")) {
            return false
        }
        val operations = plan.optJSONArray("operations") ?: return false
        if (operations.length() == 0) return false

        val first = operations.optJSONObject(0) ?: return false
        return first.has("id") &&
            first.has("type") &&
            first.has("reason") &&
            first.has("requiresConfirmation") &&
            first.has("payload")
    }

    private fun reject(
        call: PluginCall,
        error: LocalLlmException,
    ) {
        call.reject(error.message, error.errorCode, error)
    }
}

