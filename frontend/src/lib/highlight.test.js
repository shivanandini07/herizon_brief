import { test } from 'node:test'
import assert from 'node:assert/strict'
import { highlightSource } from './highlight.js'

const quoteOf = (segs) => segs.filter((s) => s.quote).map((s) => s.text)

test('highlights each evidence quote and keeps the rest of the text', () => {
  const src = 'I need an e-commerce website. It must work on mobile.'
  const segs = highlightSource(src, ['e-commerce website', 'work on mobile'])
  assert.deepEqual(quoteOf(segs), ['e-commerce website', 'work on mobile'])
  assert.equal(segs.map((s) => s.text).join(''), src)
})

test('matches a quote even when the case differs', () => {
  const segs = highlightSource('We need a MODERN site.', ['modern'])
  assert.deepEqual(quoteOf(segs), ['MODERN'])
})

test('a Greek final sigma in the source is recognised as the quote', () => {
  // Under case-insensitive matching, 'σ' and 'ς' fold to the same letter. The split and the
  // comparison must agree, or the piece is silently left unhighlighted.
  // 'λόγος' ends in ς, and the standalone 'ς' is a second one: both must be highlighted.
  const segs = highlightSource('ο λόγος ς είναι', ['σ'])
  const hit = segs.filter((s) => s.quote)
  assert.equal(hit.length, 2)
  assert.ok(hit.every((s) => s.text === 'ς'))
})

test('quote text with regex metacharacters is matched literally', () => {
  const segs = highlightSource('Budget is $5,000 (approx).', ['$5,000 (approx)'])
  assert.deepEqual(quoteOf(segs), ['$5,000 (approx)'])
})

test('no quotes returns the whole source unhighlighted', () => {
  assert.deepEqual(highlightSource('plain text', []), [{ text: 'plain text', quote: null }])
})
