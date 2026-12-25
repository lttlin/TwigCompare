'use strict'
const $ = (id) => document.getElementById(id)
const val = (id) => Number($(id).value)
let cn = navigator.language.toLowerCase().startsWith('zh')
const tr = (en, zh) => (cn ? zh : en)
function update() {
  document.documentElement.lang = tr('en', 'zh')
  $('lang').textContent = tr('中文', 'EN')
  document
    .querySelectorAll('input[type=range]')
    .forEach((el) => ($(el.id + 'Value').textContent = el.value))
  render()
}
function init() {
  $('lang').onclick = () => {
    cn = !cn
    update()
  }
  document.querySelector('main').addEventListener('input', (event) => {
    if (event.target.type !== 'file') update()
  })
  update()
}
function download(name, data, type) {
  const url = URL.createObjectURL(
    data instanceof Blob ? data : new Blob([data], { type }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

function sample() {
  $('before').value = JSON.stringify(
    {
      ship: 'Plover',
      cargo: { weight: 720, fragile: true },
      stops: ['Kobe', 'Keelung'],
      berth: 4,
    },
    null,
    2,
  )
  $('after').value = JSON.stringify(
    {
      ship: 'Plover',
      cargo: { weight: '720', fragile: false },
      stops: ['Kobe', 'Shanghai'],
      pier: 6,
    },
    null,
    2,
  )
  $('q').value = ''
  $('type').checked = false
  update()
}
let rows = []
function render() {
  const diff = $('diff')
  diff.replaceChildren()
  const row = (texts, key = '') => {
    const block = document.createElement('div')
    block.className = 'changes'
    texts.forEach((t, i) => {
      const el = document.createElement(i === 0 ? 'strong' : 'code')
      el.textContent = t
      el.dataset.k = key
      block.append(el)
    })
    diff.append(block)
  }
  let where = ''
  try {
    const parse = (id) => {
      where = id
      const t = $(id).value
      if (t.length > 300000) throw Error()
      return JSON.parse(t)
    }
    const a = parse('before'),
      b = parse('after')
    where = ''
    const all = compare(a, b)
    rows = all.filter(
      (r) =>
        r.path.toLowerCase().includes($('q').value.toLowerCase()) &&
        (!$('type').checked || r.change === 'type'),
    )
    $('save').disabled = false
    row(
      cn
        ? ['变化', '路径', '之前', '之后']
        : ['Change', 'Pointer', 'Before', 'After'],
    )
    const fmt = (v) => (v === undefined ? '—' : JSON.stringify(v).slice(0, 300))
    for (const r of rows.slice(0, 300))
      row(
        [
          tr(
            r.change,
            { added: '新增', removed: '删除', type: '类型', value: '值' }[
              r.change
            ],
          ),
          r.path || '(root)',
          fmt(r.before),
          fmt(r.after),
        ],
        r.change,
      )
    if (!rows.length)
      diff.append(
        all.length
          ? tr('No matches', '无匹配结果')
          : tr('Identical JSON', '两份数据相同'),
      )
    $('status').textContent =
      Math.min(300, rows.length) +
      ' / ' +
      all.length +
      tr(' differences shown', ' 处差异已显示')
  } catch {
    $('save').disabled = true
    rows = []
    $('status').textContent = where
      ? tr(
          'Invalid JSON in ' + where,
          (where === 'before' ? '修改前' : '修改后') + ' JSON 无效',
        )
      : tr('Nested too deeply', '嵌套太深')
  }
}
$('example').onclick = sample
$('save').onclick = () =>
  download(
    'twig-changes.json',
    JSON.stringify(rows, null, 2),
    'application/json',
  )
sample()

init()
