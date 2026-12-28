/*
════════════════════════════════════════════════════════════════════════════════
JSON — a small JSON reader for the texts of the app
════════════════════════════════════════════════════════════════════════════════

METADATA
──────────────────────────────────────────────────────────────────────────────
Author  : ℓouis
Version : 0.3.0 (last change to this file; app is at 0.3.0)
Date    : 2026-11-15
Layer   : texts

SUMMARY
──────────────────────────────────────────────────────────────────────────────
Reads the JSON files of assets/texts/ (the workshop's own answers, written
by Flask: sorted keys, \uXXXX escapes) into plain Kotlin values: Map, List,
String, Long or Double, Boolean, null. Written here rather than taken from
Android's org.json, which the unit tests on the computer cannot run (it is
a stub there): the same code reads the texts on the phone and in the tests.
The helpers (obj, list, str, int, bool…) read a value leniently: a missing
key or a value of another type gives null or a default, never an exception,
so a shape that changes a little on the workshop side does not crash the app.
Since 0.3.0 it also writes JSON (write): the drafts and tickets kept on the
phone, and the files of the bundle sent to the PC (phone/), as Python's
json.dump(…, ensure_ascii=False, indent=2) writes them: UTF-8 kept as it is,
keys in the order given.

SAFETY
──────────────────────────────────────────────────────────────────────────────
· parse() throws JsonError on text that is not JSON (callers turn it into a
  French message); nesting deeper than MAX_DEPTH is refused rather than
  overflowing the stack.
· Strings are kept exactly: \uXXXX pairs (surrogates) give the same UTF-16.

DEPENDENCIES
──────────────────────────────────────────────────────────────────────────────
Uses    : nothing (plain Kotlin)
Used by : TextPackage.kt, Books.kt, Prose.kt, Analysis.kt; phone/ (write)
Tests   : JsonTest.kt

UPCOMING
──────────────────────────────────────────────────────────────────────────────
· nothing planned

CHANGELOG
──────────────────────────────────────────────────────────────────────────────
0.3.0  2026-11-15  (writing on the phone, ℓouis's request of 2026-11-15)
- write(): JSON out, for the phone's drafts and the bundle sent to the PC.
0.2.0  2026-11-15  (reading and analysis, ℓouis's request of 2026-11-14)
- First version: parse(), lenient accessors.

REFERENCES
──────────────────────────────────────────────────────────────────────────────
RFC 8259; README.md § Les textes embarqués (Flask's JSON).
════════════════════════════════════════════════════════════════════════════════
*/
package fr.louis.tickets.storage

/** Text that is not JSON, or nested too deep. */
class JsonError(message: String) : Exception(message)

/** Reads JSON into Map<String, Any?>, List<Any?>, String, Long, Double, Boolean or null. */
object Json {
    private const val MAX_DEPTH = 200

    /** Local exchange hardening: reject incomplete UTF-16 instead of replacing it during UTF-8 export. */
    private fun checkUnicode(text: String) {
        var index = 0
        while (index < text.length) {
            val char = text[index++]
            if (Character.isHighSurrogate(char)) {
                if (index >= text.length || !Character.isLowSurrogate(text[index++])) throw JsonError("Unicode incomplet")
            } else if (Character.isLowSurrogate(char)) throw JsonError("Unicode incomplet")
        }
    }

    fun parse(text: String): Any? {
        val reader = Reader(text)
        reader.space()
        val value = reader.value(0)
        reader.space()
        if (reader.at < text.length) throw JsonError("texte après la fin du JSON, position ${reader.at}")
        return value
    }

    /**
     * [value] as JSON text: Map (keys in their order), List, String, Number, Boolean or null; anything else is
     * refused. [indent] spaces per level (0: one line), as json.dumps(…, ensure_ascii=False, indent=2) of Python:
     * non-ASCII characters are kept, control characters escaped.
     */
    fun write(value: Any?, indent: Int = 2): String = StringBuilder().also { write(it, value, indent, 0) }.toString()

    private fun write(out: StringBuilder, value: Any?, indent: Int, depth: Int) {
        if (depth > MAX_DEPTH) throw JsonError("JSON trop imbriqué")
        fun newline(level: Int) {
            if (indent > 0) {
                out.append('\n')
                repeat(indent * level) { out.append(' ') }
            }
        }
        when (value) {
            null -> out.append("null")
            is Boolean -> out.append(if (value) "true" else "false")
            is Int, is Long, is Short, is Byte -> out.append(value.toString())
            is Double, is Float -> {
                val number = (value as Number).toDouble()
                if (number.isNaN() || number.isInfinite()) throw JsonError("nombre impossible en JSON")
                out.append(if (number == Math.floor(number) && kotlin.math.abs(number) < 1e15) number.toLong().toString() + ".0" else number.toString())
            }
            is String -> string(out, value)
            is Map<*, *> -> {
                if (value.isEmpty()) { out.append("{}"); return }
                out.append('{')
                var first = true
                for ((key, item) in value) {
                    if (key !is String) throw JsonError("clé non textuelle")
                    if (!first) out.append(if (indent > 0) "," else ", ")
                    first = false
                    newline(depth + 1)
                    string(out, key)
                    out.append(": ")
                    write(out, item, indent, depth + 1)
                }
                newline(depth)
                out.append('}')
            }
            is List<*> -> {
                if (value.isEmpty()) { out.append("[]"); return }
                out.append('[')
                value.forEachIndexed { index, item ->
                    if (index > 0) out.append(if (indent > 0) "," else ", ")
                    newline(depth + 1)
                    write(out, item, indent, depth + 1)
                }
                newline(depth)
                out.append(']')
            }
            else -> throw JsonError("valeur impossible en JSON : ${value.javaClass.simpleName}")
        }
    }

    private fun string(out: StringBuilder, text: String) {
        checkUnicode(text)
        out.append('"')
        for (char in text) {
            when {
                char == '"' -> out.append("\\\"")
                char == '\\' -> out.append("\\\\")
                char == '\n' -> out.append("\\n")
                char == '\r' -> out.append("\\r")
                char == '\t' -> out.append("\\t")
                char == '\b' -> out.append("\\b")
                char == '\u000C' -> out.append("\\f")
                char < ' ' -> out.append(String.format(java.util.Locale.ROOT, "\\u%04x", char.code))
                else -> out.append(char)
            }
        }
        out.append('"')
    }

    private class Reader(val text: String) {
        var at = 0

        fun space() {
            while (at < text.length && text[at].let { it == ' ' || it == '\n' || it == '\r' || it == '\t' }) at++
        }

        fun fail(what: String): Nothing = throw JsonError("$what, position $at")

        fun value(depth: Int): Any? {
            if (depth > MAX_DEPTH) fail("JSON trop imbriqué")
            if (at >= text.length) fail("fin inattendue")
            return when (text[at]) {
                '{' -> obj(depth)
                '[' -> array(depth)
                '"' -> string()
                't' -> word("true", true)
                'f' -> word("false", false)
                'n' -> word("null", null)
                else -> number()
            }
        }

        fun word(word: String, value: Any?): Any? {
            if (!text.startsWith(word, at)) fail("valeur inconnue")
            at += word.length
            return value
        }

        fun obj(depth: Int): Map<String, Any?> {
            val result = LinkedHashMap<String, Any?>()
            at++
            space()
            if (at < text.length && text[at] == '}') {
                at++
                return result
            }
            while (true) {
                space()
                if (at >= text.length || text[at] != '"') fail("clé attendue")
                val key = string()
                space()
                if (at >= text.length || text[at] != ':') fail("« : » attendu")
                at++
                space()
                if (key in result) fail("clé répétée « $key »")
                result[key] = value(depth + 1)
                space()
                if (at >= text.length) fail("fin inattendue")
                when (text[at]) {
                    ',' -> at++
                    '}' -> { at++; return result }
                    else -> fail("« , » ou « } » attendu")
                }
            }
        }

        fun array(depth: Int): List<Any?> {
            val result = ArrayList<Any?>()
            at++
            space()
            if (at < text.length && text[at] == ']') {
                at++
                return result
            }
            while (true) {
                space()
                result.add(value(depth + 1))
                space()
                if (at >= text.length) fail("fin inattendue")
                when (text[at]) {
                    ',' -> at++
                    ']' -> { at++; return result }
                    else -> fail("« , » ou « ] » attendu")
                }
            }
        }

        fun string(): String {
            at++
            val out = StringBuilder()
            while (true) {
                if (at >= text.length) fail("chaîne non terminée")
                val c = text[at++]
                when {
                    c == '"' -> return out.toString().also(::checkUnicode)
                    c == '\\' -> {
                        if (at >= text.length) fail("échappement non terminé")
                        when (val e = text[at++]) {
                            '"' -> out.append('"')
                            '\\' -> out.append('\\')
                            '/' -> out.append('/')
                            'b' -> out.append('\b')
                            'f' -> out.append('\u000C')
                            'n' -> out.append('\n')
                            'r' -> out.append('\r')
                            't' -> out.append('\t')
                            'u' -> {
                                if (at + 4 > text.length) fail("échappement \\u incomplet")
                                val code = text.substring(at, at + 4).toIntOrNull(16) ?: fail("échappement \\u invalide")
                                out.append(code.toChar())
                                at += 4
                            }
                            else -> fail("échappement inconnu « \\$e »")
                        }
                    }
                    c < ' ' -> fail("caractère de contrôle dans une chaîne")
                    else -> out.append(c)
                }
            }
        }

        fun number(): Any {
            val start = at
            if (at < text.length && text[at] == '-') at++
            while (at < text.length && text[at] in "0123456789+-.eE") at++
            val raw = text.substring(start, at)
            if (raw.isEmpty() || raw == "-") fail("valeur attendue")
            if (!Regex("-?(?:0|[1-9][0-9]*)(?:\\.[0-9]+)?(?:[eE][+-]?[0-9]+)?").matches(raw)) fail("nombre JSON invalide")
            val integral = raw.none { it == '.' || it == 'e' || it == 'E' }
            return (if (integral) raw.toLongOrNull() else null) ?: raw.toDoubleOrNull()?.takeIf { it.isFinite() } ?: fail("nombre invalide « $raw »")
        }
    }
}

// ---------- Lenient accessors: a missing key or another type gives null, never an exception ----------

@Suppress("UNCHECKED_CAST")
fun Any?.obj(): Map<String, Any?>? = this as? Map<String, Any?>

fun Any?.list(): List<Any?> = this as? List<Any?> ?: emptyList()

fun Map<String, Any?>?.obj(key: String): Map<String, Any?>? = this?.get(key).obj()

fun Map<String, Any?>?.list(key: String): List<Any?> = this?.get(key).list()

fun Map<String, Any?>?.str(key: String): String? = this?.get(key) as? String

fun Map<String, Any?>?.bool(key: String): Boolean = this?.get(key) == true

fun Map<String, Any?>?.num(key: String): Double? = (this?.get(key) as? Number)?.toDouble()

fun Map<String, Any?>?.int(key: String): Int? = (this?.get(key) as? Number)?.toInt()

/** The strings of a list, others skipped (a title of several lines). */
fun Map<String, Any?>?.strings(key: String): List<String> = list(key).filterIsInstance<String>()
