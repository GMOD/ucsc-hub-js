import RaFile from './raFile.ts'
import { nullProtoRecord, splitStanzas } from './util.ts'

import type { RaOptions, default as RaStanza } from './raStanza.ts'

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

// What a data track lacks, given its settings and those it inherits. The type
// decides which setting has to name its data file, as in UCSC's
// validateOneTrack; a wig or bedGraph needs none.
function missingSetting({
  type,
  bigDataUrl,
  mathDataUrl,
}: Record<string, string>) {
  const baseType = firstWord(type)
  if (baseType === undefined) {
    return 'and its parent tracks are missing required key "type"'
  } else if (baseType === 'mathWig') {
    return mathDataUrl === undefined
      ? 'is missing required key "mathDataUrl"'
      : undefined
  } else {
    return bigDataUrl === undefined &&
      baseType !== 'wig' &&
      baseType !== 'bedGraph'
      ? 'is missing required key "bigDataUrl"'
      : undefined
  }
}

// A track that groups others and has no data file of its own. A `view` groups
// too, but only by being named as a parent: ENCODE's hubs also set `view` on
// their data tracks.
function isContainer({ data }: RaStanza) {
  return (
    firstWord(data.superTrack) === 'on' ||
    data.compositeTrack !== undefined ||
    data.container !== undefined
  )
}

/**
 * Class representing a trackDb.txt file. A track that UCSC could not show is
 * left out of `data` and does not stop the rest from loading, as in the UCSC
 * browser: `errors` holds the reason. Throws only if the file has stanzas and
 * none of them is a track.
 *
 * A track with no shortLabel takes its track name as one, as the UCSC browser's
 * trackDbPolish does.
 */
export default class TrackDbFile extends RaFile {
  errors: Error[] = []

  nameKey = 'track'

  constructor(trackDbFile: string | string[] = [], options?: RaOptions) {
    super()
    const stanzas =
      typeof trackDbFile === 'string' ? splitStanzas(trackDbFile) : trackDbFile
    for (const text of stanzas) {
      try {
        this.addStanza(text)
      } catch (error) {
        this.errors.push(error as Error)
      }
    }
    const [firstError] = this.errors
    if (firstError && Object.keys(this.data).length === 0) {
      throw new Error(`Found no tracks in trackDb. ${firstError.message}`)
    }

    if (!options?.skipValidation) {
      this.dropInvalidTracks()
    }
    for (const [trackName, track] of Object.entries(this.data)) {
      track.data.shortLabel ||= trackName
    }
  }

  // A parent is never dropped, so its children keep the settings they inherit
  private dropInvalidTracks() {
    const dataTracks = new Set(this.dataTracks())
    const valid = nullProtoRecord<RaStanza>()
    for (const [trackName, track] of Object.entries(this.data)) {
      const problem = dataTracks.has(trackName)
        ? missingSetting(this.settings(trackName))
        : undefined
      if (problem === undefined) {
        valid[trackName] = track
      } else {
        this.errors.push(new Error(`Track ${trackName} ${problem}`))
      }
    }
    this.data = valid
  }

  /**
   * Gets the names of the tracks that hold data, in file order: those that no
   * track names as its parent and that are not a supertrack, composite or other
   * container.
   */
  dataTracks() {
    const tracks = Object.entries(this.data)
    const parents = new Set(tracks.map(([, track]) => parentName(track)))
    return tracks
      .filter(([name, track]) => !parents.has(name) && !isContainer(track))
      .map(([name]) => name)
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
