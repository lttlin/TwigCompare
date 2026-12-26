import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'

const { analyze, createPatch, makeReport, selectRows } = core

// Independent consumer of the four RFC 6902 operations emitted by TwigCompare.
// Enforce existence and index bounds against the document at each step.
function apply(document, patch) {
  function locate(path) {
    assert.match(path, /^\//)
    assert.doesNotMatch(path, /~(?![01])/)
    const tokens = path.slice(1).split('/').map((s) => s.replaceAll('~1', '/').replaceAll('~0', '~'))
    const key = tokens.pop()
    let parent = document
    for (const token of tokens) {
      assert.ok(Object.hasOwn(parent, token))
      parent = parent[token]
    }
    if (Array.isArray(parent)) {
      assert.match(key, /^(0|[1-9]\d*)$/)
      assert.ok(Number(key) <= parent.length)
    }
    return { parent, key }
  }

  function remove(path) {
    const { parent, key } = locate(path)
    assert.ok(Object.hasOwn(parent, key))
    const item = parent[key]
    if (Array.isArray(parent)) parent.splice(Number(key), 1)
    else delete parent[key]
    return item
  }

  assert.ok(Array.isArray(patch))
  for (const op of patch) {
    const { path } = op
    assert.ok(['add', 'remove', 'replace', 'move'].includes(op.op))
    if (op.op === 'remove') {
      remove(path)
      continue
    }
    const value = op.op === 'move' ? remove(op.from) : op.value
    assert.notEqual(value, undefined)
    if (path === '') {
      document = value
      continue
    }
    const { parent, key } = locate(path)
    if (op.op === 'replace') assert.ok(Object.hasOwn(parent, key))
    if (Array.isArray(parent)) {
      parent.splice(Number(key), op.op === 'replace' ? 1 : 0, value)
    } else {
      Object.defineProperty(parent, key, {
        value, writable: true, enumerable: true, configurable: true,
      })
    }
  }
  return document
}

function verify(left, right, field = '') {
  const { text, bytes, count } = createPatch(left, right, field)
  const ops = JSON.parse(text)
  assert.equal(count, ops.length)
  assert.equal(bytes, Buffer.byteLength(text))
  assert.deepEqual(apply(JSON.parse(left), ops), JSON.parse(right))
  return ops
}

function bothWays(before, after, field = '') {
  const a = JSON.stringify(before)
  const b = JSON.stringify(after)
  verify(b, a, field)
  return verify(a, b, field)
}

test('ordinary example produces a full five-operation patch even when filters hide rows', () => {
  const a = { ship: 'Plover', cargo: { weight: 720, fragile: true }, stops: ['Kobe', 'Keelung'], berth: 4 }
  const b = { ship: 'Plover', cargo: { weight: '720', fragile: false }, stops: ['Kobe', 'Shanghai'], pier: 6 }
  const result = analyze(a, b)
  assert.equal(selectRows(result, 'changes', '', true).length, 1)
  const ops = bothWays(a, b)
  assert.equal(ops.length, 5)
  assert.equal(ops.filter((op) => op.op === 'replace').length, 3)
  assert.doesNotMatch(JSON.stringify(ops), /Plover|Kobe|Keelung/)
  assert.doesNotMatch(JSON.stringify(makeReport(result)), /720|Shanghai/)
})

test('ID example removes, moves, edits at the new path and adds in application order', () => {
  const a = { cargo: [{ id: 'A1', kg: 720 }, { id: 'B2', kg: 310 }, { id: 'C3', kg: 28 }] }
  const b = { cargo: [{ id: 'B2', kg: 310 }, { id: 'A1', kg: '720' }, { id: 'D4', kg: 96 }] }
  const ops = bothWays(a, b, 'id')
  assert.deepEqual(ops, [
    { op: 'remove', path: '/cargo/2' },
    { op: 'move', from: '/cargo/1', path: '/cargo/0' },
    { op: 'replace', path: '/cargo/1/kg', value: '720' },
    { op: 'add', path: '/cargo/2', value: { id: 'D4', kg: 96 } },
  ])
  const result = analyze(a, b, 'id')
  assert.equal(selectRows(result, 'moved', 'no_match').length, 0)
  assert.equal(makeReport(result).changes.length, 3)
  assert.doesNotMatch(JSON.stringify(makeReport(result)), /A1|D4|720/)
})

test('root replacements, identical data, object key order and null vs missing', () => {
  for (const [a, b] of [[null, true], ['foo', 0], [1, [false]], [{}, null], [[], { '': 2 }]]) {
    assert.deepEqual(bothWays(a, b), [{ op: 'replace', path: '', value: b }])
  }
  assert.deepEqual(bothWays({ x: 1, y: false }, { y: false, x: 1 }), [])
  assert.deepEqual(createPatch('null', 'null'), { text: '[]', count: 0, bytes: 2 })
  assert.deepEqual(bothWays({}, { '': null }), [{ op: 'add', path: '/', value: null }])
})

test('JSON Pointer escaping, arbitrary property names and prototype safety', () => {
  const old = JSON.parse('{"__proto__":{"marker":0},"constructor":{"prototype":false},"a/b~":{"~1":0}}')
  const next = JSON.parse('{"__proto__":{"marker":1},"constructor":{"prototype":true},"a/b~":{"~1":2}}')
  next[''] = { ['__proto__']: 1, '-': null, '01': false }
  next['😄\n"\\\u0000'] = '</pre><b>text</b>'
  const ops = bothWays(old, next)
  assert.deepEqual(ops.map((op) => op.path), [
    '/__proto__/marker', '/constructor/prototype', '/a~1b~0/~01', '/', '/😄\n"\\\u0000',
  ])
  bothWays({}, next)
  assert.ok(!Object.hasOwn(Object.prototype, 'marker'))
  bothWays({ '0': 1, '-': 0, toString: false }, { '0': null, '-': 2, hasOwnProperty: true })
})

test('index comparison removes descending and adds ascending, including nested and middle shifts', () => {
  const ops = bothWays([1, 2, 3, 4, 5], [1, 4])
  assert.deepEqual(ops.filter((x) => x.op === 'remove').map((x) => x.path), ['/4', '/3', '/2'])
  bothWays([1, [2, 3], 'x'], [1, 2, [2, 6], 'x', null, 'end'])
  bothWays([[], [[{}, {}, {}]]], [[2], []])
  bothWays([], [null, false, 0, {}], 'id')
  bothWays([{ id: 'a' }, { id: 'b' }], [{ id: 'b' }, { id: 'a' }])
})

test('pure reorders are executable even when there are zero content changes', () => {
  const a = [0, false, '0', 2, '2'].map((id) => ({ id }))
  const b = [a[4], a[2], a[0], a[3], a[1]]
  assert.equal(analyze(a, b, 'id').changes.length, 0)
  const ops = bothWays(a, b, 'id')
  assert.ok(ops.length && ops.every((x) => x.op === 'move'))
  assert.ok(!JSON.stringify(ops).includes('value'))
})

test('nested moves use live indices after deletions, insertions and earlier moves', () => {
  const field = 'a./~'
  const row = (id, children) => ({ [field]: id, 'a/b~': children.map((i) => ({ [field]: i })) })
  const left = [row(1, [1]), row(2, [1, 2]), row(3, []), row(4, [1, 2, 3, 4])]
  const right = [row(5, []), row(4, [5, 4, 3, 1]), row(2, [2]), row(6, []), row(1, [2])]
  const ops = bothWays(left, right, field)
  assert.ok(ops.some((op) => op.op === 'move' && op.from === '/1/a~1b~0/3'))
  for (const id of ['__proto__', 'constructor', 'hasOwnProperty']) {
    const a = [{ [id]: true, x: 4 }, { [id]: false }]
    bothWays(a, [a[1], { [id]: true, x: 5 }], id)
  }
})

test('invalid keys fall back to index for just their own array pair', () => {
  for (const item of [null, false, {}, { id: [] }, { id: 1 }, { id: ' ' }, { id: 9007199254740992 }]) {
    const left = { bad: [{ id: 1 }, item], good: [{ id: 'a' }, { id: 'b' }] }
    const right = { bad: [{ id: 2 }, { id: 1 }], good: left.good.toReversed() }
    assert.equal(analyze(left, right, 'id').fallbacks, 1)
    const ops = bothWays(left, right, 'id')
    assert.deepEqual(ops.filter((op) => op.op === 'move').map((op) => op.path), ['/good/0'])
  }
})

test('no epsilon tolerance, signed zero and numeric spelling survive serialization', () => {
  verify('0.3', '0.30000000000000004')
  verify('0', '-0')
  verify('-0.0', '0')
  verify('false', '{"nested":[-0,0.1,5e-324,1.7976931348623157e308]}')
  assert.deepEqual(verify('[1.2000e+1,0.001000,1000.0]', '[12,1e-3,1e3]'), [])
  verify('{"1e999":1}', '{"1e999":"\\"9007199254740993\\""}')
  for (const number of ['9007199254740993', '1e-400', '1.00000000000000001', '-4.7e-324']) {
    assert.throws(() => createPatch('0', number), /patchPrecision/)
    assert.throws(() => createPatch(number, '0'), /patchPrecision/)
  }
  assert.throws(() => createPatch('0', '1e999'), /number/)
})

test('resource limits reject entire patches and leave subsequent generation usable', () => {
  const many = (count) => JSON.stringify(Array(count).fill(1))
  const full = createPatch('[]', many(10000))
  assert.equal(JSON.parse(full.text).length, 10000)
  assert.throws(() => createPatch(many(10001), '[]'), /patchLimit/)
  const repeated = (length) => {
    const key = '界'.repeat(length)
    return createPatch(JSON.stringify({ [key]: [] }), JSON.stringify({ [key]: Array(100).fill(1) }))
  }
  const large = repeated(6800)
  assert.equal(Buffer.byteLength(large.text), large.bytes)
  assert.throws(() => repeated(7100), /patchLimit/)
  assert.throws(() => createPatch('1', '[1,'), SyntaxError)
  assert.throws(() => createPatch('1', ' '.repeat(300001)), /tooLong/)
  assert.throws(() => createPatch('1', '['.repeat(121) + '0' + ']'.repeat(121)), /depth/)
  assert.equal(verify('1', '2').length, 1)
})

test('large ID reversals remain compact and deterministic', () => {
  const list = Array.from({ length: 8000 }, (_, id) => ({ id }))
  const patch = createPatch(JSON.stringify(list), JSON.stringify(list.toReversed()), 'id')
  assert.equal(patch.count, list.length - 1)
  assert.ok(patch.bytes < 500000)
  assert.doesNotMatch(patch.text, /"value"/)
})

test('seeded permutations with insertions, removals and edits round trip in both modes', () => {
  let seed = 47
  const random = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % n
  }
  const draw = () => {
    const pool = Array.from({ length: 12 }, (_, id) => id)
    const list = []
    for (let n = random(13); n > 0; n--) {
      const id = pool.splice(random(pool.length), 1)[0]
      list.push({ id, value: random(4), more: [{ id: random(4), data: [random(3)] }] })
    }
    return list
  }
  for (let i = 0; i < 180; i++) {
    const a = draw(), b = draw()
    bothWays(a, b, 'id')
    bothWays(a, b)
  }
})
