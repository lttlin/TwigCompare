'use strict'

const $ = (id) => document.getElementById(id)
const t = (key, params) => translate(document.documentElement.lang, key, params)
const views = document.querySelectorAll('[data-view]')
let result
let counts
let view = 'changes'
let errors = {}
let feedback
let feedbackTimer
let copyOrigin
let patch
let patchError

function localize() {
  const focusedPath = document.activeElement.closest('.copy-path')
  const focusIndex = focusedPath
    ? [...document.querySelectorAll('.copy-path')].indexOf(focusedPath)
    : -1
  const selection = $('lang').value
  document.documentElement.lang = selection === 'auto'
    ? detectLanguage(navigator.languages, navigator.language)
    : selection
  for (const node of document.querySelectorAll('[data-text]'))
    node.textContent = t(node.dataset.text)
  for (const node of document.querySelectorAll('[data-label]'))
    node.setAttribute('aria-label', t(node.dataset.label))
  for (const node of document.querySelectorAll('[data-placeholder]'))
    node.placeholder = t(node.dataset.placeholder)
  if (feedback) $('feedback').textContent = t(feedback)
  render()
  if (focusIndex >= 0) document.querySelectorAll('.copy-path')[focusIndex]?.focus()
}

function sample(byId) {
  if (byId) {
    $('before').value = `{
  "cargo": [
    { "id": "A1", "kg": 720 },
    { "id": "B2", "kg": 310 },
    { "id": "C3", "kg": 28 }
  ]
}`
    $('after').value = `{
  "cargo": [
    { "id": "B2", "kg": 310 },
    { "id": "A1", "kg": "720" },
    { "id": "D4", "kg": 96 }
  ]
}`
  } else {
    $('before').value = JSON.stringify({
      ship: 'Plover',
      cargo: { weight: 720, fragile: true },
      stops: ['Kobe', 'Keelung'],
      berth: 4,
    }, null, 2)
    $('after').value = JSON.stringify({
      ship: 'Plover',
      cargo: { weight: '720', fragile: false },
      stops: ['Kobe', 'Shanghai'],
      pier: 6,
    }, null, 2)
  }
  $('matchKey').value = byId ? 'id' : ''
  $('q').value = ''
  $('type').checked = false
  view = 'changes'
  update()
}

function parse(side) {
  const text = $(side).value
  if (text.length > 300000) errors[side] = 'tooLong'
  else if (!text.trim()) errors[side] = 'empty'
  else {
    try {
      return JSON.parse(text)
    } catch {
      errors[side] = 'invalid'
    }
  }
}

function update() {
  result = null
  patch = null
  patchError = null
  $('patchPreview').textContent = ''
  errors = {}
  clearFeedback()
  closeManual()
  const before = parse('before')
  const after = parse('after')
  if (!errors.before && !errors.after) {
    try {
      result = analyze(before, after, $('matchKey').value)
    } catch (error) {
      if (!['depth', 'number'].includes(error.message)) throw error
      errors.global = error.message
    }
  }
  if (result) {
    counts = {
      changes: result.changes.length,
      matches: result.matches.length,
      moved: result.matches.filter((item) => item.moved).length,
      issues: result.issues.length,
    }
    if (!result.field || (view === 'issues' && !counts.issues)) view = 'changes'
  }
  render()
}

function element(tag, className, text) {
  const el = document.createElement(tag)
  el.className = className
  if (text !== undefined) el.textContent = text
  return el
}

function pathButton(path, side) {
  const label = path || t('root')
  const button = element('button', 'copy-path')
  button.dataset.path = path
  const name = t('copy', { path: (side ? t(side) + ' ' : '') + label })
  button.setAttribute('aria-label', name)
  button.title = name
  button.append(element('code', '', label), element('span', 'copy-icon'))
  button.onclick = () => copyPath(button)
  return button
}

function issueMessage(issue) {
  if (issue.reason === 'mixedIds') return t(issue.reason)
  return t(issue.reason, { first: issue.first }) + ' ' + t('fallback')
}

function issueLocation(issue) {
  if (!issue.side) return issue.beforePath || t('root')
  return t(issue.side) + ' ' + issuePath(issue)
}

function preview(value) {
  if (value === undefined) return '—'
  const text = patchJSON(value)
  return text.length > 300 ? text.slice(0, 300) + '…' : text
}

function makeRow(header = false) {
  const row = element('div', header ? 'changes columns' : 'changes')
  row.setAttribute('role', 'row')
  return row
}

function cell(row, label, header = false) {
  const block = element('div', label, header ? t(label) : undefined)
  block.setAttribute('role', header ? 'columnheader' : 'cell')
  if (!header && ['before', 'after'].includes(label))
    block.append(element('span', 'mobile-label', t(label)))
  row.append(block)
  return block
}

function resultRow(item) {
  const row = makeRow()
  const isIssue = view === 'issues'
  const isChange = view === 'changes'
  const key = isIssue ? 'warning' : isChange ? item.change : item.moved ? 'shifted' : 'same'
  row.dataset.k = key
  const info = cell(row, 'info')
  if (isIssue) {
    if (item.side) {
      info.append(element('strong', '', t(item.side)), pathButton(issuePath(item)))
    }
    info.append(element('span', '', issueMessage(item)))
  } else {
    info.append(element('strong', '', t(key)))
    const match = isChange ? item.match : item
    if (match) info.append(element('code', 'id', result.field + ' = ' + preview(match.id)))
  }
  if (!result.field) cell(row, 'path').append(pathButton(item.path))
  for (const side of ['before', 'after']) {
    const block = cell(row, side)
    const path = item[side + 'Path']
    if (result.field && path !== null) block.append(pathButton(path, side))
    if (isChange) block.append(element('code', 'value', preview(item[side])))
  }
  return row
}

function emptyMessage() {
  if (counts[view]) return t('noMatches')
  if (view === 'changes') return t(counts.moved ? 'reordered' : 'identical')
  return t({ matches: 'noPairs', moved: 'noMoves', issues: 'noIssues' }[view])
}

// Compute only on demand. Changing language, result views or filters leaves
// the patch (including the reader's scroll position) untouched.
function renderPatch() {
  const open = !$('patchPanel').hidden
  $('patchToggle').setAttribute('aria-expanded', open)
  $('patchToggle').disabled = !open && !result
  if (!open) {
    $('downloadPatch').disabled = true
    return
  }
  if (result && !patch && !patchError) {
    try {
      patch = createPatch($('before').value, $('after').value, result.field)
      $('patchPreview').textContent = patch.text
      $('patchPreview').scrollTop = 0
    } catch (error) {
      if (!['patchPrecision', 'patchLimit'].includes(error.message)) throw error
      patchError = error.message
    }
  }
  $('patchFallback').hidden = !result?.fallbacks
  $('downloadPatch').disabled = !patch
  $('patchPreview').hidden = !patch
  const status = $('patchStatus')
  status.classList.toggle('error', !patch)
  if (!patch) status.textContent = t(patchError || 'patchInvalid')
  else if (patch.count === 0) status.textContent = t('patchEmpty')
  else status.textContent = t(patch.count === 1 ? 'patchSingle' : 'patchSummary', patch)
}

function render() {
  renderPatch()
  const diff = $('diff')
  diff.replaceChildren()
  $('warning').hidden = true
  $('warning').textContent = ''
  $('save').disabled = !result
  $('views').hidden = !result
  for (const side of ['before', 'after']) {
    $(side).setAttribute('aria-invalid', Boolean(errors[side]))
    $(side + 'Error').textContent = errors[side] ? t(errors[side]) : ''
  }
  if (!result) {
    $('status').textContent = errors.global ? t(errors.global) :
      Object.keys(errors).map((side) => t(side) + ' · ' + t(errors[side])).join(' / ')
    return
  }

  for (const button of views) {
    const name = button.dataset.view
    button.hidden = name !== 'changes' && (!result.field || (name === 'issues' && !counts.issues))
    button.setAttribute('aria-pressed', view === name)
    button.replaceChildren(t(name), element('span', 'count', counts[name]))
  }
  if (counts.issues && view !== 'issues') {
    const issue = result.issues.find((item) => item.side) || result.issues[0]
    $('warning').hidden = false
    $('warning').textContent = issueLocation(issue) + ' · ' + issueMessage(issue)
  }
  const rows = selectRows(result, view, $('q').value, $('type').checked)
  const shown = Math.min(rows.length, 300)
  $('status').textContent = t('shown', { shown, total: rows.length })
  if (!shown) {
    const message = element('p', 'empty', emptyMessage())
    message.setAttribute('role', 'status')
    diff.append(message)
    return
  }

  const table = element('div', result.field ? 'paired' : 'indexed')
  if (view === 'issues') table.classList.add('diagnostics')
  table.setAttribute('role', 'table')
  table.setAttribute('aria-label', t(view))
  const head = makeRow(true)
  const first = view === 'changes' ? 'change' : view === 'issues' ? 'warning' : 'pair'
  cell(head, first, true)
  if (!result.field) cell(head, 'path', true)
  cell(head, 'before', true)
  cell(head, 'after', true)
  table.append(head)
  for (let i = 0; i < shown; i++) table.append(resultRow(rows[i]))
  diff.append(table)
}

function clearFeedback() {
  clearTimeout(feedbackTimer)
  feedback = null
  $('feedback').textContent = ''
}

function notify(key) {
  clearFeedback()
  feedback = key
  $('feedback').textContent = t(key)
  feedbackTimer = setTimeout(clearFeedback, 2400)
}

function closeManual() {
  $('manual').hidden = true
  $('copyText').value = ''
  copyOrigin = null
}

async function copyPath(button) {
  clearFeedback()
  closeManual()
  const path = button.dataset.path
  try {
    await navigator.clipboard.writeText(path)
    notify(path ? 'copied' : 'copiedRoot')
  } catch {
    if (!button.isConnected) return
    if (!path) return notify('rootFailed')
    copyOrigin = button
    $('copyText').value = path
    $('manual').hidden = false
    $('copyText').focus()
    $('copyText').select()
  }
}

function dismissManual() {
  if (copyOrigin?.isConnected) copyOrigin.focus()
  else $('q').focus()
  closeManual()
}

function download(data, name, type) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

$('save').onclick = () => {
  if (result) download(JSON.stringify(makeReport(result), null, 2), 'twig-changes.json', 'application/json')
}
$('patchToggle').onclick = () => {
  $('patchPanel').hidden = !$('patchPanel').hidden
  renderPatch()
  if ($('patchToggle').disabled) $(errors.after && !errors.before ? 'after' : 'before').focus()
}
function closePatchOnEscape(event) {
  if (event.key !== 'Escape' || $('patchPanel').hidden) return
  $('patchToggle').click()
  if (!$('patchToggle').disabled) $('patchToggle').focus()
}
$('patchPanel').onkeydown = closePatchOnEscape
$('patchToggle').onkeydown = closePatchOnEscape
$('downloadPatch').onclick = () => {
  if (!patch || !result) return
  download(patch.text, 'twig-patch.json', 'application/json-patch+json')
  notify('patchRequested')
}
$('swap').onclick = () => {
  const before = $('before').value
  $('before').value = $('after').value
  $('after').value = before
  update()
  notify('swapped')
}

$('lang').value = loadLanguage()
$('lang').onchange = () => {
  saveLanguage($('lang').value)
  localize()
}
window.addEventListener('languagechange', () => {
  if ($('lang').value === 'auto') localize()
})
for (const side of ['before', 'after', 'matchKey']) $(side).oninput = update
$('q').oninput = render
$('type').onchange = () => {
  view = 'changes'
  render()
}
for (const button of views) {
  button.onclick = () => {
    view = button.dataset.view
    if (view !== 'changes') $('type').checked = false
    render()
  }
}
$('example').onclick = () => sample(false)
$('arrayExample').onclick = () => sample(true)
$('closeCopy').onclick = dismissManual
$('manual').onkeydown = (event) => {
  if (event.key === 'Escape') dismissManual()
}
localize()
sample(false)
