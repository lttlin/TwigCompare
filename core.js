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
    const types = new Set()
    const start = issues.length
    function index(items, side) {
      const indices = new Map()
      let reportedNonObject = false
      items.forEach((item, index) => {
        const warn = (reason, extra) =>
          issues.push({ reason, beforePath, afterPath, side, index, ...extra })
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
        if (indices.has(id)) return warn('duplicate', { first: indices.get(id) })
        indices.set(id, index)
        types.add(typeof id)
      })
      return indices
    }

    const from = index(left, 'before')
    const to = index(right, 'after')
    if (issues.length !== start) {
      fallbacks++
      return false
    }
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
    if (x === y && (!field || x === null || typeof x !== 'object')) return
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

if (typeof module !== 'undefined') module.exports = { analyze, compare, selectRows, makeReport }
