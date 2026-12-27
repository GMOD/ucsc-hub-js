import fs from 'fs'

import { expect, test } from 'vitest'

import HubFile from '../src/hubFile.ts'

test('reads a basic hub.txt file', () => {
  const input = fs.readFileSync('test/basic.hub.txt', 'utf8')
  const hubFile = new HubFile(input)
  expect(hubFile).toMatchSnapshot()
})

test("throws if the file doesn't start with a hub entry", () => {
  expect(() => new HubFile('trackHub UCSCHub\nshortLabel UCSC Hub\n')).toThrow(
    /missing required/,
  )
})

test('throws if a hub is missing a required field', () => {
  expect(() => new HubFile('hub UCSCHub\nshortLabel UCSC Hub\n')).toThrow(
    /file is missing required entr(y|ies):/,
  )
})

const hubText =
  'hub h\nshortLabel s\nlongLabel l\ngenomesFile genomes.txt\nemail e\n'

test('reads past a leading comment section', () => {
  const hubFile = new HubFile(`# a comment\n\n${hubText}`)
  expect(hubFile.name).toEqual('h')
})

test('reads only the first stanza', () => {
  const hubFile = new HubFile(`${hubText}\ngenome hg38\ntrackDb t.txt\n`)
  expect(hubFile.data.genomesFile).toEqual('genomes.txt')
  expect(hubFile.data.genome).toBeUndefined()
})

test('says what an empty file is missing', () => {
  expect(() => new HubFile('')).toThrow(/file is missing required entries/)
})
