/*
════════════════════════════════════════════════════════════════════════════════
JSONTEST — the JSON reader of the texts
════════════════════════════════════════════════════════════════════════════════

METADATA
──────────────────────────────────────────────────────────────────────────────
Author  : ℓouis
Version : 0.2.0 (new file; app is at 0.2.0)
Date    : 2026-11-15
Layer   : test

SUMMARY
──────────────────────────────────────────────────────────────────────────────
Json.parse on what Flask writes (sorted keys, \uXXXX escapes, surrogate
pairs) and on what it must refuse (trailing text, unterminated string,
unknown escape, control character, nesting too deep) with a JsonError,
never another exception; the lenient accessors on missing keys and other
types.

SAFETY
──────────────────────────────────────────────────────────────────────────────
· No poem here: every string is invented.

DEPENDENCIES
──────────────────────────────────────────────────────────────────────────────
Uses    : texts/Json.kt
Used by : ./gradlew testDebugUnitTest
Tests   : this file

UPCOMING
──────────────────────────────────────────────────────────────────────────────
· nothing planned

CHANGELOG
──────────────────────────────────────────────────────────────────────────────
0.2.0  2026-11-15  (reading and analysis, ℓouis's request of 2026-11-14)
- First version.

REFERENCES
──────────────────────────────────────────────────────────────────────────────
RFC 8259.
════════════════════════════════════════════════════════════════════════════════
*/
package fr.louis.tickets.storage

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class JsonTest {
    @Test
    fun readsWhatFlaskWrites() {
        val value = Json.parse(
            """{"a":[1,2.5,-3,1e2],"b":{"c":null,"d":true,"e":false},"title":"envol\u00e9es \u00e0 \u2113'emport\u00e9e","x":"\ud83c\udf3f"}""",
        ).obj()
        assertEquals(listOf(1L, 2.5, -3L, 100.0), value.list("a"))
        assertNull(value.obj("b")!!["c"])
        assertTrue(value.obj("b").bool("d"))
        assertFalse(value.obj("b").bool("e"))
        assertEquals("envolées à ℓ'emportée", value.str("title"))
        assertEquals("🌿", value.str("x"))
    }

    @Test
    fun keepsEscapesAndSpaces() {
        val text = Json.parse(" [ \"a\\\"b\\\\c\\/d\\n\\t\" , \"\u202Fx\" ] ").list()
        assertEquals(listOf("a\"b\\c/d\n\t", "\u202Fx"), text)
        assertEquals(emptyMap<String, Any?>(), Json.parse("{}"))
        assertEquals(emptyList<Any?>(), Json.parse("[ ]"))
    }

    @Test
    fun refusesWhatIsNotJsonWithAJsonError() {
        val bad = listOf(
            "", "{", "[1,]", "{\"a\" 1}", "{\"a\":1} x", "\"open", "\"bad \\q escape\"", "\"\\u12\"",
            "\"tab\there\"", "tru", "nul", "-", "{1:2}", "[1 2]", "01x",
        )
        for (text in bad) {
            try {
                Json.parse(text)
                fail("accepted: $text")
            } catch (_: JsonError) {
                // expected
            }
        }
    }

    @Test
    fun refusesNestingTooDeepWithoutOverflowingTheStack() {
        try {
            Json.parse("[".repeat(5000) + "]".repeat(5000))
            fail("accepted 5000 levels")
        } catch (error: JsonError) {
            assertTrue(error.message!!.contains("imbriqué"))
        }
    }

    @Test
    fun accessorsAreLenient() {
        val value = Json.parse("""{"n":"3","l":{"a":1},"s":["a",2,"b"]}""").obj()
        assertNull(value.int("n"))
        assertNull(value.str("missing"))
        assertEquals(emptyList<Any?>(), value.list("l"))
        assertNull(value.obj("s"))
        assertEquals(listOf("a", "b"), value.strings("s"))
        assertFalse(value.bool("n"))
        assertNull((null as Map<String, Any?>?).str("x"))
    }
}
