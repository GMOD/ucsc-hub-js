import { dataLines, nullProtoRecord } from './util.ts'

export interface RaOptions {
  /** Skip the check for required entries */
  skipValidation?: boolean
}

/**
 * Class representing an ra file stanza. Each line is split into its key and
 * value and stored in the `data` record. The key and value of the first line
 * are also exposed as `nameKey` and `name`, which a stanza of nothing but
 * comments (`#`) and `include` directives leaves undefined.
 *
 * Accepts a single string or an array of strings with one line per entry, with
 * either LF or CRLF line terminators.
 */
export default class RaStanza {
  data: Record<string, string> = nullProtoRecord()

  name?: string

  nameKey?: string

  constructor(stanza: string | string[] = [], options?: RaOptions) {
    for (const line of dataLines(stanza)) {
      this.addLine(line)
    }
    if (!options?.skipValidation) {
      this.validate()
    }
  }

  private addLine(line: string) {
    // key and value are separated by any run of whitespace, not just a space
    const sep = line.search(/\s/)
    if (sep === -1) {
      if (this.nameKey === undefined) {
        throw new Error(
          `First line in a stanza must have both a key and a value. Saw "${line.slice(0, 80)}"`,
        )
      }
      // Adding a key that already exists and has no value is a no-op
      this.data[line] ??= ''
    } else {
      const key = line.slice(0, sep)
      const value = line.slice(sep).trimStart()
      if (this.nameKey === undefined) {
        this.nameKey = key
        this.name = value
      } else if (key === this.nameKey && value !== this.name) {
        // any other repeated setting takes its later value, as UCSC loads hubs
        // that repeat one (T2T-CHM13's GenArk liftOver stanza sets shortLabel
        // twice), but the key naming the stanza may not change
        throw new Error(
          'Got duplicate key with a different value in stanza: ' +
            `"${key}" key has both ${this.name} and ${value}`,
        )
      }
      this.data[key] = value
    }
  }

  protected validate() {}
}
