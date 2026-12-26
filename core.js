'use strict'

const kind = (value) =>
  value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value

function pointer(parent, key) {
  return parent + '/' + String(key).replaceAll('~', '~0').replaceAll('/', '~1')
}

// Check even subtrees that would be displayed as a single added/removed value.
function validate(value, depth = 0) {
  if (depth > 120) throw Error('depth')
  if (typeof value === 'number' && !Number.isFinite(value)) throw Error('number')
  if (value && typeof value === 'object')
    for (const key of Object.keys(value)) validate(value[key], depth + 1)
}

// Use the same eligibility rules for the comparison and the patch. Never
// partially match an array with duplicate, inherited or ambiguous IDs.
function indexItems(items, field, report) {
  const indices = new Map()
  let reportedNonObject = false
  items.forEach((item, index) => {
    const warn = (reason, first) => report?.(reason, index, first)
    if (kind(item) !== 'object') {
      if (!reportedNonObject) warn('nonObject')
      reportedNonObject = true
      return
    }
    if (!Object.hasOwn(item, field)) return warn('missing')
    const id = item[field]
    if (
      !['string', 'number', 'boolean'].includes(typeof id) ||
      (typeof id === 'string' && !id.trim())
    ) return warn('invalidId')
    if (Number.isInteger(id) && !Number.isSafeInteger(id)) return warn('unsafeId')
    if (indices.has(id)) return warn('duplicate', indices.get(id))
    indices.set(id, index)
  })
  return indices.size === items.length ? indices : null
}

function analyze(before, after, field = '') {
  validate(before)
  validate(after)
  const changes = []
  const matches = []
  const issues = []
  let fallbacks = 0

  // Validate both complete arrays before pairing anything. A duplicate on
  // either side invalidates this pair of arrays, never its siblings.
  function align(left, right, beforePath, afterPath) {
    const report = (side) => (reason, index, first) => {
      issues.push({ reason, beforePath, afterPath, side, index, first })
    }
    const from = indexItems(left, field, report('before'))
    const to = indexItems(right, field, report('after'))
    if (!from || !to) {
      fallbacks++
      return false
    }
    const types = new Set()
    for (const id of from.keys()) types.add(typeof id)
    for (const id of to.keys()) types.add(typeof id)
    if (types.size > 1) issues.push({ reason: 'mixedIds', beforePath, afterPath })
    for (const [id, i] of from) {
      const j = to.get(id)
      const source = pointer(beforePath, i)
      if (j === undefined) {
        change('removed', left[i], undefined, source, null, { id })
        continue
      }
      const target = pointer(afterPath, j)
      const match = { id, beforePath: source, afterPath: target, moved: i !== j }
      matches.push(match)
      visit(left[i], right[j], source, target, match)
    }
    for (const [id, j] of to)
      if (!from.has(id))
        change('added', undefined, right[j], null, pointer(afterPath, j), { id })
    return true
  }

  function change(type, x, y, beforePath, afterPath, match) {
    changes.push({
      change: type,
      path: afterPath ?? beforePath,
      beforePath,
      afterPath,
      before: x,
      after: y,
      match,
    })
  }

  function visit(x, y, beforePath, afterPath, match) {
    if (Object.is(x, y) && (!field || x === null || typeof x !== 'object')) return
    const l = kind(x)
    const r = kind(y)
    if (l === r && (l === 'object' || l === 'array')) {
      if (field && l === 'array' && align(x, y, beforePath, afterPath)) return
      for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
        const hasLeft = Object.hasOwn(x, key)
        const hasRight = Object.hasOwn(y, key)
        visit(
          hasLeft ? x[key] : undefined,
          hasRight ? y[key] : undefined,
          hasLeft ? pointer(beforePath, key) : null,
          hasRight ? pointer(afterPath, key) : null,
          match,
        )
      }
    } else {
      const type =
        x === undefined ? 'added' :
        y === undefined ? 'removed' :
        l === r ? 'value' : 'type'
      change(type, x, y, beforePath, afterPath, match)
    }
  }
  visit(before, after, '', '')
  return { field, changes, matches, issues, fallbacks }
}

// Keep the original array-returning API for callers comparing by index.
function compare(a, b) {
  return analyze(a, b).changes.map(({ change, path, before, after }) => ({
    change, path, before, after,
  }))
}

function issuePath(issue) {
  return issue.side
    ? pointer(issue[issue.side + 'Path'], issue.index)
    : issue.beforePath
}

function selectRows(result, view, query, typeOnly) {
  const rows = view === 'moved' ? result.matches : result[view]
  const term = query.toLowerCase()
  return rows.filter((row) => {
    if (typeOnly && row.change !== 'type') return false
    if (view === 'moved' && !row.moved) return false
    if (!term) return true
    const extra = view === 'issues' ? issuePath(row) : row.match?.id ?? row.id
    return [row.beforePath, row.afterPath, extra].some(
      (value) => value != null && String(value).toLowerCase().includes(term),
    )
  })
}

// Explicit allowlist: the preview holds original values and IDs, the file
// only needs structural metadata and the two pointers to locate each change.
function makeReport({ field, changes, matches, issues, fallbacks }) {
  const matchIndices = new Map(matches.map((item, i) => [item, i]))
  return {
    mode: field ? 'field' : 'index',
    field: field || null,
    summary: {
      changes: changes.length,
      matched: matches.length,
      moved: matches.filter((m) => m.moved).length,
      fallbackArrays: fallbacks,
      issues: issues.length,
    },
    changes: changes.map((row) => ({
      change: row.change,
      path: row.path,
      beforePath: row.beforePath,
      afterPath: row.afterPath,
      beforeType: row.beforePath === null ? null : kind(row.before),
      afterType: row.afterPath === null ? null : kind(row.after),
      matchIndex: matchIndices.get(row.match) ?? null,
    })),
    matches: matches.map(({ beforePath, afterPath, moved }) => ({ beforePath, afterPath, moved })),
    issues: issues.map(({ reason, beforePath, afterPath, side, index, first }) => ({
      reason, beforePath, afterPath, side, index, first,
    })),
  }
}

// Normalize decimal notation without converting the significant digits to a
// Number. This distinguishes rounding/underflow from a harmless exponent or
// trailing fractional zeros when checking JSON.parse's round trip.
function decimalForm(token) {
  const [base, exponent = '0'] = token.toLowerCase().split('e')
  const [whole, fraction = ''] = base.replace(/^-/, '').split('.')
  const digits = (whole + fraction).replace(/^0+/, '')
  if (!digits) return '0'
  let end = digits.length
  while (digits[end - 1] === '0') end--
  return digits.slice(0, end) + 'e' + (Number(exponent) - fraction.length + digits.length - end)
}

function parsePatchInput(text) {
  if (text.length > 300000) throw Error('tooLong')
  const value = JSON.parse(text)
  validate(value)
  // The input is already valid JSON. Skip complete strings (keys included).
  const tokens = /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?/g
  for (const [token] of text.matchAll(tokens)) {
    if (token[0] === '"') continue
    const serialized = String(Number(token))
    if (token !== serialized && decimalForm(token) !== decimalForm(serialized))
      throw Error('patchPrecision')
  }
  return value
}

// JSON.stringify normally changes -0 to 0, even inside a new subtree.
function patchJSON(value) {
  if (Object.is(value, -0)) return '-0'
  if (Array.isArray(value)) return '[' + value.map(patchJSON).join(',') + ']'
  if (kind(value) !== 'object') return JSON.stringify(value)
  const pairs = Object.keys(value).map((key) => JSON.stringify(key) + ':' + patchJSON(value[key]))
  return '{' + pairs.join(',') + '}'
}

// A Fenwick tree counts retained source items not yet placed. Finding a
// moving item's current position costs O(log n), even for a reversed array.
function remainingItems(length) {
  const tree = new Int32Array(length + 1)
  return {
    adjust(index, delta) {
      for (let i = index + 1; i <= length; i += i & -i) tree[i] += delta
    },
    before(index) {
      let count = 0
      for (let i = index; i > 0; i -= i & -i) count += tree[i]
      return count
    },
  }
}

// Emit RFC 6902 in application order. A displayed difference may refer to
// an old index, so the report's filtered rows cannot be used as operations.
function createPatch(beforeText, afterText, field = '') {
  const before = parsePatchInput(beforeText)
  const after = parsePatchInput(afterText)
  const encoder = new TextEncoder()
  const lines = []
  let bytes = 2 // []
  function emit(operation) {
    if (lines.length >= 10000) throw Error('patchLimit')
    const line = patchJSON(operation)
    bytes += encoder.encode(line).length + 4 // newline, indent and comma or final newline
    if (bytes > 2 * 1024 * 1024) throw Error('patchLimit')
    lines.push(line)
  }

  function byField(left, right, path) {
    const from = indexItems(left, field)
    const to = indexItems(right, field)
    if (!from || !to) return false
    const remaining = remainingItems(left.length)
    for (let i = left.length - 1; i >= 0; i--) {
      if (to.has(left[i][field])) remaining.adjust(i, 1)
      else emit({ op: 'remove', path: pointer(path, i) })
    }
    // The first j positions are final. The rest are still in source order.
    for (const [id, j] of to) {
      const target = pointer(path, j)
      const i = from.get(id)
      if (i === undefined) {
        emit({ op: 'add', path: target, value: right[j] })
        continue
      }
      const current = j + remaining.before(i)
      if (current !== j) emit({ op: 'move', from: pointer(path, current), path: target })
      remaining.adjust(i, -1)
      visit(left[i], right[j], target)
    }
    return true
  }

  function visit(left, right, path) {
    if (Object.is(left, right)) return
    if (Array.isArray(left) && Array.isArray(right)) {
      if (field && byField(left, right, path)) return
      for (let i = left.length - 1; i >= right.length; i--)
        emit({ op: 'remove', path: pointer(path, i) })
      for (let i = 0; i < right.length; i++) {
        const target = pointer(path, i)
        if (i < left.length) visit(left[i], right[i], target)
        else emit({ op: 'add', path: target, value: right[i] })
      }
    } else if (kind(left) === 'object' && kind(right) === 'object') {
      for (const key of Object.keys(left))
        if (!Object.hasOwn(right, key)) emit({ op: 'remove', path: pointer(path, key) })
      for (const key of Object.keys(right)) {
        const target = pointer(path, key)
        if (Object.hasOwn(left, key)) visit(left[key], right[key], target)
        else emit({ op: 'add', path: target, value: right[key] })
      }
    } else emit({ op: 'replace', path, value: right })
  }

  visit(before, after, '')
  const text = lines.length ? '[\n  ' + lines.join(',\n  ') + '\n]' : '[]'
  return { text, count: lines.length, bytes }
}

if (typeof module !== 'undefined')
  module.exports = { analyze, compare, selectRows, makeReport, createPatch }
