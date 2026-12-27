import RaFile from './raFile.ts'
import { nullProtoRecord } from './util.ts'

import type { RaOptions, default as RaStanza } from './raStanza.ts'

const CONTAINER_KEYS = ['superTrack', 'compositeTrack', 'container', 'view']

function firstWord(value: string | undefined) {
  return value?.split(/\s/)[0]
}

// The name of the track containing this one, without the `on`/`off` visibility
// flag that can follow it. Older hubs write `subTrack <name>` or
// `superTrack <name>` for `parent <name>`, and UCSC still reads both. A
// supertrack itself writes `superTrack on`.
function parentName({ data }: RaStanza) {
  const superTrack = firstWord(data.superTrack)
  return (
    firstWord(data.parent ?? data.subTrack) ??
    (superTrack === 'on' ? undefined : superTrack)
  )
}

// The setting that names a track's data file, which UCSC's validateOneTrack
// requires by the track's type. A wig or bedGraph needs none.
function dataUrlKey(type: string) {
  const baseType = firstWord(type)
  if (baseType === 'wig' || baseType === 'bedGraph') {
    return undefined
  }
  return baseType === 'mathWig' ? 'mathDataUrl' : 'bigDataUrl'
}

/**
 * Class representing a trackDb.txt file. Throws unless every stanza keys on
 * "track" and carries the required entries. A track with no shortLabel takes
 * its track name as one, as the UCSC browser's trackDbPolish does.
 */
export default class TrackDbFile extends RaFile {
  constructor(trackDbFile: string | string[] = [], options?: RaOptions) {
    super(trackDbFile, options)
    for (const [trackName, track] of Object.entries(this.data)) {
      track.data.shortLabel ||= trackName
    }
  }

  protected validate() {
    // an undefined nameKey means the file has no tracks at all, which is valid
    if (this.nameKey !== undefined && this.nameKey !== 'track') {
      throw new Error(
        `trackDb has "${this.nameKey}" instead of "track" as the first line in each track`,
      )
    }
    for (const [trackName, track] of Object.entries(this.data)) {
      if (!CONTAINER_KEYS.some(key => key in track.data)) {
        const settings = this.settings(trackName)
        if (settings.type === undefined) {
          throw new Error(
            `Neither track ${trackName} nor any of its parent tracks have the required key "type"`,
          )
        }
        const urlKey = dataUrlKey(settings.type)
        if (urlKey !== undefined && settings[urlKey] === undefined) {
          throw new Error(
            `Track ${trackName} is missing required key "${urlKey}"`,
          )
        }
      }
    }
  }

  /**
   * Gets the stanzas of the tracks that contain this one, outermost first. The
   * walk up stops at a parent that is not in the file, or that it has already
   * passed. Throws if the track does not exist.
   */
  ancestors(trackName: string) {
    return this.lineage(trackName).slice(0, -1)
  }

  /**
   * Gets all track entries including those of parent tracks, with closer
   * entries overriding more distant ones. Throws if the track does not exist.
   */
  settings(trackName: string) {
    const settings = nullProtoRecord<string>()
    for (const stanza of this.lineage(trackName)) {
      Object.assign(settings, stanza.data)
    }
    return settings
  }

  // the track's ancestors, outermost first, then the track itself
  private lineage(trackName: string) {
    let stanza = this.data[trackName]
    if (!stanza) {
      throw new Error(`Track ${trackName} does not exist`)
    }
    const seen = new Set<RaStanza>()
    while (stanza && !seen.has(stanza)) {
      seen.add(stanza)
      const parent = parentName(stanza)
      stanza = parent === undefined ? undefined : this.data[parent]
    }
    return [...seen].reverse()
  }
}
