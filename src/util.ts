import type RaStanza from './raStanza.ts'

// A prototype-free record, so keys that collide with Object.prototype members
// ("__proto__", "constructor", "toString", ...) are stored as plain data
// instead of being silently dropped or reparenting the object.
export function nullProtoRecord<V>(): Record<string, V> {
  return Object.create(null)
}

// Split a file into stanzas on runs of one or more blank lines (trailing
// whitespace on the blank lines is tolerated). Leading and trailing blank
// lines are dropped. Handles both LF and CRLF.
export function splitStanzas(text: string) {
  return text
    .replace(/^(?:[\t ]*\r?\n)+/, '')
    .trimEnd()
    .split(/(?:[\t ]*\r?\n){2,}/)
}

// The stanzas of a file that hold data: those of nothing but comments and
// `include` directives don't
export function dataStanzas(text: string) {
  return splitStanzas(text).filter(stanza => dataLines(stanza).length > 0)
}

// Split a stanza into its lines, handling both LF and CRLF.
function splitLines(stanza: string) {
  const text = stanza.trimEnd()
  return text === '' ? [] : text.split(/\r?\n/)
}

// An `include` directive points at another file, which this parser does not
// fetch. Note "includeSomething value" is a normal key, not a directive.
function isInclude(line: string) {
  return /^include\s/.test(line)
}

// The key-value lines of a stanza, without their indentation. Comments and
// include directives are dropped, and a line ending in "\" is joined to the
// next.
export function dataLines(stanza: string | string[]) {
  const lines = typeof stanza === 'string' ? splitLines(stanza) : stanza
  const joined: string[] = []
  let continued = ''
  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed === '') {
      throw new Error('Invalid stanza, contained blank lines')
    }
    if (!trimmed.startsWith('#')) {
      if (trimmed.endsWith('\\')) {
        continued += trimmed.slice(0, -1)
      } else {
        joined.push(continued + trimmed)
        continued = ''
      }
    }
  }
  // a stanza ending on a "\" leaves a line unterminated: keep it instead of
  // silently dropping it
  if (continued) {
    joined.push(continued.trimEnd())
  }
  return joined.filter(line => !isInclude(line))
}

// validate that all required fields are present in the stanza
export function validateRequiredFieldsArePresent(
  stanza: RaStanza,
  requiredFields: string[],
  description: string,
) {
  const missingFields = requiredFields.filter(field => !stanza.data[field])
  if (missingFields.length > 0) {
    const noun = missingFields.length === 1 ? 'entry' : 'entries'
    throw new Error(
      `${description} is missing required ${noun}: ${missingFields.join(', ')}`,
    )
  }
}
