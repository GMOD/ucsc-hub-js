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

test("throws if each track doesn't start with track", () => {
  expect(
    () =>
      new TrackDbFile('myTrack dnaseSignal\nbigDataUrl dnaseSignal.bigWig\n'),
  ).toThrow(/trackDb has .* instead of "track" as the first line/)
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

test("throws if each track isn't a parent track and doesn't have bigDataUrl", () => {
  expect(
    () =>
      new TrackDbFile(
        'track dnaseSignal\nshortLabel DNAse Signal\nlongLabel Depth of alignments of DNAse reads\ntype bigWig\n',
      ),
  ).toThrow(/Track .* is missing required key "bigDataUrl"/)
})

test('throws if neither a track nor its parents have a type', () => {
  expect(
    () =>
      new TrackDbFile(
        'track dnaseSignal\nbigDataUrl dnaseSignal.bigWig\nshortLabel DNAse Signal\nlongLabel Depth of alignments of DNAse reads\n',
      ),
  ).toThrow(
    /Neither track .* nor any of its parent tracks have the required key "type"/,
  )
})

test('inherits type from a parent track', () => {
  const input =
    'track parent\ncompositeTrack on\nshortLabel parent\ntype bigBed\n\n' +
    'track child\nparent parent\nshortLabel child\nbigDataUrl child.bb\n'
  expect(() => new TrackDbFile(input)).not.toThrow()
})

test.each([' ', '\t'])(
  'inherits parent settings with %j before the visibility flag',
  separator => {
    const input =
      'track parent\ncompositeTrack on\ntype bigBed\n\n' +
      `track child\nparent parent${separator}on\nbigDataUrl child.bb\n`
    expect(new TrackDbFile(input).settings('child').type).toBe('bigBed')
  },
)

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
