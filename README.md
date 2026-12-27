# ucsc-hub-js

Parse UCSC track and assembly hub files in Node or the browser.

[![NPM version](https://img.shields.io/npm/v/@gmod/ucsc-hub.svg?logo=npm&style=flat-square)](https://npmjs.org/package/@gmod/ucsc-hub)
[![Build Status](https://img.shields.io/github/actions/workflow/status/GMOD/ucsc-hub-js/publish.yml?branch=main)](https://github.com/GMOD/ucsc-hub-js/actions/workflows/publish.yml)

## Install

```sh
npm install @gmod/ucsc-hub
```

## Usage

See the
[UCSC track hub documentation](https://genome.ucsc.edu/goldenpath/help/hgTrackHubHelp.html)
for the hub.txt, genomes.txt, and trackDb.txt file formats.

```js
import {
  HubFile,
  GenomesFile,
  TrackDbFile,
  SingleFileHub,
} from '@gmod/ucsc-hub'

const hub = new HubFile(hubText)
console.log(hub.data.shortLabel)

const genomes = new GenomesFile(genomesText)
console.log(genomes.data.hg38.data.trackDb)

const trackDb = new TrackDbFile(trackDbText)
console.log(trackDb.settings('myTrack'))

const singleHub = new SingleFileHub(hubText)
console.log(singleHub.hubData, singleHub.genome, singleHub.tracks)
```

## API

Every class parses in its constructor and throws on invalid input, except that
`TrackDbFile` leaves out a bad track and lists it in `errors`. So the data of a
successfully constructed object is valid, unless you pass `skipValidation`. This
library reads hub files; it does not write them.

Pass text as a single string, or as an array of strings holding one stanza (for
a file) or one line (for a stanza) per entry.

### `RaStanza`

`RaStanza` parses one stanza, which is a run of `key value` lines. `HubFile`
extends it, and `RaFile` holds one per stanza.

```js
new RaStanza(text, { skipValidation = false })
```

| Property  | Type                     |                                            |
| --------- | ------------------------ | ------------------------------------------ |
| `data`    | `Record<string, string>` | The stanza's key-value pairs               |
| `nameKey` | `string \| undefined`    | The key of the first line, e.g. `'track'`  |
| `name`    | `string \| undefined`    | The value of the first line, i.e. its name |

`skipValidation` skips the subclass's required-field check. A stanza that holds
no data has no `nameKey` or `name`.

### `RaFile`

`RaFile` parses a whole ra file, whose stanzas are separated by one or more
blank lines.

```js
new RaFile(text, { skipValidation = false })
```

| Property  | Type                       |                                        |
| --------- | -------------------------- | -------------------------------------- |
| `data`    | `Record<string, RaStanza>` | Stanzas keyed by `name`                |
| `nameKey` | `string \| undefined`      | First-line key, shared by every stanza |

Throws if the stanzas disagree on their first-line key, or if two share a name.

### `HubFile` extends `RaStanza`

`HubFile` parses a hub.txt file, reading only its first stanza as the UCSC
browser does, and requires `hub`, `shortLabel`, `longLabel`, `genomesFile`, and
`email`.

### `GenomesFile` extends `RaFile`

`GenomesFile` parses a genomes.txt file. Every stanza must key on `genome` and
requires `genome` and `trackDb`. Pass a different list to `validate()` to
require other keys.

### `TrackDbFile` extends `RaFile`

`TrackDbFile` parses a trackDb.txt file, whose stanzas each key on `track`. One
bad track does not stop the rest from loading: `data` leaves it out, and
`errors` holds the reason.

```js
const trackDb = new TrackDbFile(trackDbText)
for (const error of trackDb.errors) {
  console.warn(error.message)
}
```

| Property | Type      |                                       |
| -------- | --------- | ------------------------------------- |
| `errors` | `Error[]` | One for each stanza that `data` lacks |

`data` leaves out a stanza that does not parse, a second track of the same name,
and a data track with no `type` or no data URL, each of which it can inherit
from a parent. The URL is `mathDataUrl` for `mathWig` and `bigDataUrl` for other
types; `wig` and `bedGraph` need none. Containers (`superTrack on`,
`compositeTrack`, `container`, or any track that another names as its parent)
need neither. The constructor still throws if the file has stanzas and none of
them is a track.

A track with no `shortLabel` takes its track name as one, as the UCSC browser
does. A track names its parent with `parent`, or in older hubs with `subTrack`
or `superTrack <name>`.

- **`settings(trackName)`** — returns the track's entries merged with those of
  its parents, where a closer entry overrides a more distant one. Throws if the
  track does not exist.
- **`ancestors(trackName)`** — returns the stanzas of the tracks that contain
  this one, outermost first. Throws if the track does not exist.
- **`dataTracks()`** — returns the names of the tracks that hold data, leaving
  out the supertracks, composites and other tracks that only group them.

### `SingleFileHub`

`SingleFileHub` parses a hub.txt that holds every section of a hub in one file.
The first section is the hub, the second the genome, and the rest are tracks.

```js
new SingleFileHub(hubText, { skipValidation = false })
```

| Property  | Type          |                                                    |
| --------- | ------------- | -------------------------------------------------- |
| `hubData` | `RaStanza`    | Requires `hub`, `shortLabel`, `longLabel`, `email` |
| `genome`  | `RaStanza`    | Must key on `genome`                               |
| `tracks`  | `TrackDbFile` | Everything after the genome section                |

### Parsing notes

- The parser recognizes `include` directives but does not follow them, since the
  library does no I/O.
- Lines beginning with `#` are comments. A stanza of nothing but comments and
  `include` directives holds no data, and the parser drops it.
- A line ending in `\` continues onto the next one, and the parser joins the
  two.
- Both LF and CRLF line endings work, and indentation is ignored.
- Any run of whitespace separates a key from its value, tabs included.
- A repeated key takes its later value, except that the key naming the stanza
  cannot change.
- `data` objects have a null prototype, so a key like `constructor` is ordinary
  data.

## See also

A hub file lists its data files, and a separate parser reads each one:
[@gmod/bbi](https://github.com/GMOD/bbi-js),
[@gmod/bam](https://github.com/GMOD/bam-js) or
[@gmod/tabix](https://github.com/GMOD/tabix-js), depending on the format.

## License

MIT © [Generic Model Organism Database Project](http://gmod.org/wiki/Main_Page)
