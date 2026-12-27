import fs from 'fs'

import { expect, test } from 'vitest'

import TrackDbFile from '../src/trackDbFile.ts'

test('reads a basic trackDb.txt file', () => {
  const input = fs.readFileSync('test/basic.trackDb.txt', 'utf8')
  const trackDb = new TrackDbFile(input)
  expect(trackDb).toMatchSnapshot()
})

test('gets settings', () => {
  const input = fs.readFileSync('test/superTrack.trackDb.txt', 'utf8')
  const trackDb = new TrackDbFile(input)
  expect(trackDb).toMatchSnapshot()
  expect(trackDb.settings('myFirstTrack')).toMatchSnapshot()
})

test('parses an extended trackDB.txt file', () => {
  const input = fs.readFileSync('test/extended.trackDb.txt', 'utf8')
  const trackDb = new TrackDbFile(input)
  expect(trackDb).toMatchSnapshot()
  expect(trackDb.settings('26_plus')).toMatchSnapshot()
})

const messages = (trackDb: TrackDbFile) => trackDb.errors.map(e => e.message)

test('throws if the file holds no tracks', () => {
  expect(() => new TrackDbFile('genome hg38\ntrackDb trackDb.txt\n')).toThrow(
    /Found no tracks in trackDb.*genome/,
  )
  expect(() => new TrackDbFile('<html>\n<body>\n')).toThrow(
    /Found no tracks in trackDb.*<html>/,
  )
})

test('a track with no shortLabel takes its track name as one', () => {
  const trackDb = new TrackDbFile(
    'track parent\ncompositeTrack on\ntype bigBed\n\n' +
      'track child\nparent parent\nbigDataUrl child.bb\n',
  )
  expect(trackDb.data.parent?.data.shortLabel).toBe('parent')
  expect(trackDb.data.child?.data.shortLabel).toBe('child')
  expect(trackDb.settings('child').shortLabel).toBe('child')
})

test('leaves out a data track with no bigDataUrl', () => {
  const trackDb = new TrackDbFile('track dnaseSignal\ntype bigWig\n')
  expect(trackDb.data).toEqual({})
  expect(messages(trackDb)).toEqual([
    'Track dnaseSignal is missing required key "bigDataUrl"',
  ])
})

test('leaves out a track with no type of its own or from a parent', () => {
  const trackDb = new TrackDbFile(
    'track dnaseSignal\nbigDataUrl dnaseSignal.bigWig\n',
  )
  expect(trackDb.data).toEqual({})
  expect(messages(trackDb)).toEqual([
    'Track dnaseSignal and its parent tracks are missing required key "type"',
  ])
})

test('inherits type from a parent track', () => {
  const input =
    'track parent\ncompositeTrack on\nshortLabel parent\ntype bigBed\n\n' +
    'track child\nparent parent\nshortLabel child\nbigDataUrl child.bb\n'
  expect(new TrackDbFile(input).errors).toEqual([])
})

test('settings() merges parent entries with child overriding', () => {
  const input =
    'track grandparent\nsuperTrack on\nshortLabel gp\nlongLabel from-gp\n\n' +
    'track parent\nparent grandparent\ncontainer multiWig\n' +
    'shortLabel p\nlongLabel from-parent\ntype bigWig\n\n' +
    'track child\nparent parent\nshortLabel c\nbigDataUrl c.bw\n' +
    'type bigWig 0 100\n'
  const trackDb = new TrackDbFile(input)
  expect(trackDb.settings('child')).toEqual({
    track: 'child',
    superTrack: 'on',
    container: 'multiWig',
    parent: 'parent',
    shortLabel: 'c',
    longLabel: 'from-parent',
    bigDataUrl: 'c.bw',
    type: 'bigWig 0 100',
  })
})

test('settings() terminates on a cyclic parent chain', () => {
  const input =
    'track a\nsuperTrack on\nshortLabel a\ntype bigBed\nparent b\n\n' +
    'track b\nsuperTrack on\nshortLabel b\ntype bigBed\nparent a\n'
  const trackDb = new TrackDbFile(input)
  expect(trackDb.settings('a')).toMatchObject({ track: 'a' })
})

test("throws if trying to get settings for a track that doesn't exist", () => {
  expect(() =>
    new TrackDbFile(fs.readFileSync('test/basic.trackDb.txt', 'utf8')).settings(
      'nonexistent',
    ),
  ).toThrow(/Track nonexistent does not exist/)
})

test('settings() keeps entries that collide with Object.prototype', () => {
  const input =
    'track a\nsuperTrack on\nshortLabel a\n__proto__ polluted\ntoString custom\n'
  const settings = new TrackDbFile(input).settings('a')
  expect(Object.hasOwn(settings, '__proto__')).toBe(true)
  expect(settings).toMatchObject({ toString: 'custom' })
})

test('finds a parent whose visibility flag follows a tab', () => {
  const trackDb = new TrackDbFile(
    'track p\ncompositeTrack on\nshortLabel p\ntype bigBed\n\n' +
      'track c\nparent p\toff\nshortLabel c\nbigDataUrl c.bb\n',
  )
  expect(trackDb.settings('c').type).toEqual('bigBed')
})

test('reads an empty file as holding no tracks', () => {
  expect(new TrackDbFile('').data).toEqual({})
})

test.each([
  ['type mathWig', ['Track t is missing required key "mathDataUrl"']],
  ['type mathWig\nmathDataUrl + a.bw b.bw', []],
  ['type wig 0 100', []],
  ['type bedGraph 4', []],
  ['type bigWig', ['Track t is missing required key "bigDataUrl"']],
])('requires the data url that the type calls for: %s', (lines, expected) => {
  expect(messages(new TrackDbFile(`track t\n${lines}`))).toEqual(expected)
})

test('inherits bigDataUrl from a parent track', () => {
  const trackDb = new TrackDbFile(
    'track p\ncompositeTrack on\ntype bigWig\nbigDataUrl p.bw\n\n' +
      'track c\nparent p\n',
  )
  expect(trackDb.settings('c').bigDataUrl).toEqual('p.bw')
})

test.each(['parent', 'subTrack', 'superTrack'])(
  'finds the parent that a %s setting names',
  key => {
    const trackDb = new TrackDbFile(
      'track p\nsuperTrack on show\ntype bigBed\n\n' +
        `track c\n${key} p off\nbigDataUrl c.bb\n`,
    )
    expect(trackDb.settings('c').type).toEqual('bigBed')
  },
)

test('ancestors() lists the containers of a track, outermost first', () => {
  const trackDb = new TrackDbFile(
    'track a\nsuperTrack on\n\n' +
      'track b\nparent a\ncompositeTrack on\n\n' +
      'track c\nparent b off\ntype bigBed\nbigDataUrl c.bb\n\n' +
      'track d\nparent absent\ntype bigBed\nbigDataUrl d.bb\n',
  )
  const names = (track: string) => trackDb.ancestors(track).map(s => s.name)
  expect(names('c')).toEqual(['a', 'b'])
  expect(names('a')).toEqual([])
  expect(names('d')).toEqual([])
  expect(() => trackDb.ancestors('absent')).toThrow(/does not exist/)
})

test('ancestors() ends on a cycle of parents', () => {
  const trackDb = new TrackDbFile(
    'track a\nsuperTrack on\nparent b\n\ntrack b\nsuperTrack on\nparent a\n',
  )
  expect(trackDb.ancestors('a').map(s => s.name)).toEqual(['b'])
})

test('one bad stanza does not stop the rest from loading', () => {
  const good = (name: string) =>
    `track ${name}\ntype bigBed\nbigDataUrl ${name}.bb\n\n`
  const trackDb = new TrackDbFile(
    good('a') +
      'track noUrl\ntype bigBed\n\n' +
      `${good('a')}genome hg38\n\nnovalue\n\n` +
      'track b\ntype bigBed\ntrack c\n\n' +
      good('z'),
  )
  expect(Object.keys(trackDb.data)).toEqual(['a', 'z'])
  expect(messages(trackDb)).toEqual([
    expect.stringMatching(/duplicate stanza name: a/),
    expect.stringMatching(/Saw both track and genome/),
    expect.stringMatching(/both a key and a value. Saw "novalue"/),
    expect.stringMatching(/"track" key has both b and c/),
    expect.stringMatching(/Track noUrl is missing/),
  ])
})

test('skipValidation keeps a track with missing settings', () => {
  const trackDb = new TrackDbFile('track t\n', { skipValidation: true })
  expect(Object.keys(trackDb.data)).toEqual(['t'])
  expect(trackDb.errors).toEqual([])
})

test('keeps a parent that sets no container key', () => {
  const trackDb = new TrackDbFile(
    'track p\ntype bigBed\n\ntrack c\nparent p\nbigDataUrl c.bb\n',
  )
  expect(trackDb.errors).toEqual([])
  expect(trackDb.settings('c').type).toEqual('bigBed')
})

test('requires a data track that sets view to have a bigDataUrl', () => {
  const trackDb = new TrackDbFile(
    'track p\ncompositeTrack on\ntype bigWig\n\n' +
      'track v\nparent p\nview Signal\n\n' +
      'track a\nparent v\nview Signal\nbigDataUrl a.bw\n\n' +
      'track b\nparent v\nview Signal\n',
  )
  expect(Object.keys(trackDb.data)).toEqual(['p', 'v', 'a'])
  expect(messages(trackDb)).toEqual([
    'Track b is missing required key "bigDataUrl"',
  ])
})

test('dataTracks() leaves out the tracks that only group others', () => {
  const trackDb = new TrackDbFile(
    'track sup\nsuperTrack on show\n\n' +
      'track inSuper\nsuperTrack sup dense\ntype bigBed\nbigDataUrl s.bb\n\n' +
      'track comp\nparent sup\ncompositeTrack on\ntype bigWig\n\n' +
      'track view\nparent comp\nview Signal\n\n' +
      'track inView\nparent view off\nview Signal\nbigDataUrl v.bw\n\n' +
      'track empty\nsuperTrack on\n\n' +
      'track alone\ntype bigBed\nbigDataUrl a.bb\n',
  )
  expect(trackDb.errors).toEqual([])
  expect(trackDb.dataTracks()).toEqual(['inSuper', 'inView', 'alone'])
})
