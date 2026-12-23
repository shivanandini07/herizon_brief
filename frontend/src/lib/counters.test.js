import { test } from 'node:test'
import assert from 'node:assert/strict'
import { counterElements } from './counters.js'

// Minimal DOM stand-in: each node records its attributes and children, enough to test the selector scope.
function node(attrs = {}, children = []) {
  return {
    attrs,
    children,
    querySelectorAll(sel) {
      const want = sel.replace(/^\[|\]$/g, '')
      const out = []
      const walk = (n) => n.children.forEach((c) => {
        if (want in c.attrs) out.push(c)
        walk(c)
      })
      walk(this)
      return out
    },
  }
}

test('selects only counters inside the component root', () => {
  const inside = node({ 'data-count': '' })
  const outside = node({ 'data-count': '' })
  const root = node({}, [node({}, [inside])])
  const page = node({}, [root, outside])
  const found = counterElements(root)
  assert.deepEqual(found, [inside])
  assert.ok(!found.includes(outside))
  assert.ok(page)
})

test('returns an empty list for a missing root', () => {
  assert.deepEqual(counterElements(null), [])
})
