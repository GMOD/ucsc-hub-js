import RaStanza from './raStanza.ts'
import { nullProtoRecord, splitStanzas } from './util.ts'

import type { RaOptions } from './raStanza.ts'

/**
 * Class representing an ra file. Each file is composed of multiple stanzas,
 * separated by one or more blank lines. Each stanza is stored in the `data`
 * record, keyed by the value of the first key-value pair in the stanza. A
 * stanza of nothing but comments (`#`) and `include` directives is skipped.
 *
 * Accepts a single string or an array of strings with one stanza per entry,
 * with either LF or CRLF line terminators. Throws if the stanzas disagree on
 * their first-line key, or if two stanzas share a name.
 */
export default class RaFile {
  data: Record<string, RaStanza> = nullProtoRecord()

  nameKey?: string

  constructor(raFile: string | string[] = [], options?: RaOptions) {
    const stanzas = typeof raFile === 'string' ? splitStanzas(raFile) : raFile
    for (const text of stanzas) {
      this.addStanza(text)
    }

    if (!options?.skipValidation) {
      this.validate()
    }
  }

  protected addStanza(text: string) {
    const stanza = new RaStanza(text)
    const { name, nameKey } = stanza
    if (name !== undefined) {
      this.nameKey ??= nameKey
      if (nameKey !== this.nameKey) {
        throw new Error(
          'The first line in each stanza must have the same key. ' +
            `Saw both ${this.nameKey} and ${nameKey}`,
        )
      }
      if (Object.hasOwn(this.data, name)) {
        throw new Error(`Got duplicate stanza name: ${name}`)
      }
      this.data[name] = stanza
    }
  }

  protected validate() {}
}
