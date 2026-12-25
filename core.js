'use strict'
function compare(a, b) {
  const result = [],
    kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v)
  function visit(x, y, path, depth) {
    if (x === y) return
    if (depth > 120) throw Error('depth')
    const l = kind(x),
      r = kind(y)
    if (l === r && (l === 'object' || l === 'array')) {
      const keys = new Set([...Object.keys(x), ...Object.keys(y)])
      for (const k of keys)
        visit(
          Object.hasOwn(x, k) ? x[k] : undefined,
          Object.hasOwn(y, k) ? y[k] : undefined,
          path + '/' + k.replaceAll('~', '~0').replaceAll('/', '~1'),
          depth + 1,
        )
    } else
      result.push({
        change:
          x === undefined
            ? 'added'
            : y === undefined
              ? 'removed'
              : l === r
                ? 'value'
                : 'type',
        path,
        before: x,
        after: y,
      })
  }
  visit(a, b, '', 0)
  return result
}
if (typeof module !== 'undefined') module.exports = { compare }
