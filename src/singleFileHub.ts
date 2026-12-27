import RaStanza from './raStanza.ts'
import TrackDbFile from './trackDbFile.ts'
import { dataStanzas, validateRequiredFieldsArePresent } from './util.ts'

import type { RaOptions } from './raStanza.ts'

/**
 * Class representing a "single-file" hub.txt file that contains all the
 * sections of a hub in a single file.
 */
export default class SingleFileHub {
  public genome: RaStanza

  public tracks: TrackDbFile

  public hubData: RaStanza

  constructor(hubText: string, options?: RaOptions) {
    const [hubSection, genomeSection, ...trackSections] = dataStanzas(hubText)

    this.hubData = new RaStanza(hubSection)
    if (this.hubData.nameKey !== 'hub') {
      throw new Error('Hub file must begin with a line like "hub <hub_name>"')
    }
    if (!options?.skipValidation) {
      validateRequiredFieldsArePresent(
        this.hubData,
        ['hub', 'shortLabel', 'longLabel', 'email'],
        'Hub file',
      )
    }

    this.genome = new RaStanza(genomeSection)
    if (this.genome.nameKey !== 'genome') {
      throw new Error(
        'Genome section must begin with a line like "genome <genome_name>"',
      )
    }

    this.tracks = new TrackDbFile(trackSections, options)
  }
}
