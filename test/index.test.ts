import { expect, test } from 'vitest'

import * as api from '../src/index.ts'

test('exports the public classes', () => {
  expect(Object.keys(api).sort()).toEqual([
    'GenomesFile',
    'HubFile',
    'RaFile',
    'RaStanza',
    'SingleFileHub',
    'TrackDbFile',
  ])
})
