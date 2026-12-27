import RaStanza from './raStanza.ts'
import { dataStanzas, validateRequiredFieldsArePresent } from './util.ts'

import type { RaOptions } from './raStanza.ts'

/**
 * Class representing a hub.txt file. Reads the first stanza that holds data, as
 * the UCSC browser does, and throws if it is missing any required entry.
 */
export default class HubFile extends RaStanza {
  constructor(hubFile: string | string[] = [], options?: RaOptions) {
    super(
      typeof hubFile === 'string' ? dataStanzas(hubFile)[0] : hubFile,
      options,
    )
  }

  protected validate() {
    validateRequiredFieldsArePresent(
      this,
      ['hub', 'shortLabel', 'longLabel', 'genomesFile', 'email'],
      'Hub file',
    )
  }
}
