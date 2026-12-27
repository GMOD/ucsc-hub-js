import fs from 'fs'

import { expect, test } from 'vitest'

import RaFile from '../src/raFile.ts'

test('creates an empty ra file', () => {
  const raFile = new RaFile()
  expect(raFile.nameKey).toBeUndefined()
})

test('parses a simple three stanza file', () => {
  const input = fs.readFileSync('test/basic.ra', 'utf8')
  const raFile = new RaFile(input)
  expect(raFile).toMatchSnapshot()
  expect(raFile.nameKey).toEqual('key1')
})

test('parses a file with comments', () => {
  const input = fs.readFileSync('test/comments.ra', 'utf8')
  const raFile = new RaFile(input)
  expect(raFile).toMatchSnapshot()

  expect(raFile.nameKey).toEqual('key1')
})

test('handles CRLF newlines', () => {
  const input =
    'key1 valueA\r\n' +
    'key2 valueB\r\n\r\n' +
    '# A comment\r\n\r\n' +
    'key1 valueC\r\n' +
    'key2 valueD\r\n'
  const raFile = new RaFile(input)
  expect(raFile).toMatchSnapshot()
  expect(raFile.nameKey).toEqual('key1')
})

test('parses a list of stanzas', () => {
  const input = [
    'key1 valueA\nkey2 valueB\n',
    '# A comment\n',
    'key1 valueC\nkey2 valueD\n',
  ]
  const raFile = new RaFile(input)
  expect(raFile).toMatchSnapshot()
  expect(raFile.nameKey).toEqual('key1')
})

test('handles indented stanzas', () => {
  const input = fs.readFileSync('test/indented.ra', 'utf8')
  const raFile = new RaFile(input)
  expect(raFile).toMatchSnapshot()
  expect(raFile.nameKey).toEqual('key1')
})

test('stores a stanza whose name collides with Object.prototype', () => {
  const raFile = new RaFile(
    'key1 __proto__\nkey2 b\n\nkey1 constructor\nkey2 c\n',
  )
  expect(Object.keys(raFile.data)).toEqual(['__proto__', 'constructor'])
  expect(raFile.data.__proto__?.data.key2).toEqual('b')
})

test('reads an empty file as holding no stanzas', () => {
  for (const input of ['', '\n \n', '# a comment\n', ['']]) {
    expect(new RaFile(input).data).toEqual({})
  }
})

test('throws if stanzas have mismatched keys', () => {
  expect(
    () => new RaFile(fs.readFileSync('test/mismatchKeys.ra', 'utf8')),
  ).toThrow(/must have the same key/)
})

test('throws if stanzas have duplicate names', () => {
  expect(
    () => new RaFile(fs.readFileSync('test/duplicateName.ra', 'utf8')),
  ).toThrow(/duplicate stanza name/)
})

test('skips include directives but not keys that merely begin with "include"', () => {
  const raFile = new RaFile(
    'include other.ra\n\n' +
      'key1 valueA\nkey2 valueB\n\n' +
      'key1 valueC\nincludeExtras yes\n',
  )
  expect(Object.keys(raFile.data)).toEqual(['valueA', 'valueC'])
  expect(raFile.data.valueC?.data.includeExtras).toEqual('yes')
})

test('ignores blank lines at the start and end of a file', () => {
  const raFile = new RaFile('\n\nkey1 valueA\nkey2 valueB\n\n\n')
  expect(Object.keys(raFile.data)).toEqual(['valueA'])
})

test('skips include directives sharing a stanza with data lines', () => {
  const raFile = new RaFile('include other.ra\nkey1 valueA\nkey2 valueB\n')
  expect(Object.keys(raFile.data)).toEqual(['valueA'])
  expect(raFile.data.valueA?.data.key2).toEqual('valueB')
})

test('keeps a continuation line that begins with "include"', () => {
  const raFile = new RaFile(
    'key1 a\nkey2 these reads \\\ninclude every sample\nkey3 c\n',
  )
  expect(raFile.data.a?.data).toEqual({
    key1: 'a',
    key2: 'these reads include every sample',
    key3: 'c',
  })
})

test('separates stanzas on a line of any whitespace', () => {
  const raFile = new RaFile('key1 a\n\u00a0\nkey1 b\r\n\t \r\n\r\nkey1 c\n')
  expect(Object.keys(raFile.data)).toEqual(['a', 'b', 'c'])
})
