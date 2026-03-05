package com.soloconsole.app.ai

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LocalLlmEngineTest {
    @Test
    fun fallbackActionPlan_hasRequiredDslShape() {
        val plan =
            LocalLlmEngine.buildFallbackActionPlan(
                "Plan my workout in the morning for 45 minutes, make it important",
            )

        assertEquals("1.0.0", plan.getString("version"))
        assertTrue(plan.getString("title").isNotBlank())
        assertTrue(plan.getString("rationale").isNotBlank())

        val operations = plan.getJSONArray("operations")
        assertTrue(operations.length() > 0)

        val op = operations.getJSONObject(0)
        assertEquals("createTask", op.getString("type"))
        assertFalse(op.getBoolean("requiresConfirmation"))
        assertTrue(op.getString("id").isNotBlank())
        assertTrue(op.getString("reason").isNotBlank())

        val payload = op.getJSONObject("payload")
        val task = payload.getJSONObject("task")
        assertTrue(task.getString("title").isNotBlank())
        assertTrue(task.getInt("estimateMinutes") >= 5)
        assertNotNull(task.getJSONArray("tags"))
    }

    @Test
    fun promptActionCache_tracksHits_andEvictsOldEntries() {
        val cache = PromptActionCache(maxEntries = 2)

        val one = JSONObject("""{"k":"one"}""")
        val two = JSONObject("""{"k":"two"}""")
        val three = JSONObject("""{"k":"three"}""")

        cache.put("1", one)
        cache.put("2", two)
        assertEquals(2, cache.size())

        val hit = cache.get("1")
        assertEquals("one", hit?.getString("k"))
        assertEquals(1L, cache.hits())

        cache.put("3", three)
        assertEquals(2, cache.size())
        assertTrue(cache.get("1") != null)
        assertTrue(cache.get("2") == null)
    }
}

