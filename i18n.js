'use strict'

const languages = ['en', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'es']
const preferenceKey = 'twigcompare.ui.language.v1'

function detectLanguage(preferred, fallback) {
  for (const tag of [...(preferred || []), fallback]) {
    if (!tag) continue
    const [base, ...parts] = tag.toLowerCase().split(/[-_]/)
    if (languages.includes(base)) return base
    if (base !== 'zh') continue
    // Stop at extensions so e.g. a Unicode region override isn't a script.
    let traditional = false
    for (const part of parts) {
      if (part.length === 1) break
      if (part === 'hant') return 'zh-Hant'
      if (part === 'hans') return 'zh-Hans'
      if (['tw', 'hk', 'mo'].includes(part)) traditional = true
    }
    return traditional ? 'zh-Hant' : 'zh-Hans'
  }
  return 'en'
}

function loadLanguage() {
  try {
    const saved = localStorage.getItem(preferenceKey)
    if (languages.includes(saved)) return saved
  } catch {
    // Some browsers block storage on file URLs or in private windows.
  }
  return 'auto'
}

function saveLanguage(value) {
  try {
    if (value === 'auto') localStorage.removeItem(preferenceKey)
    else localStorage.setItem(preferenceKey, value)
  } catch {
    // The select still holds the current choice for this page.
  }
}

// Each message follows the language order above. Interpolation is text-only.
const messages = {
  language: ['Language', '语言', '語言', '言語', '언어', 'Idioma'],
  auto: ['Auto', '自动', '自動', '自動', '자동', 'Automático'],
  inspector: ['JSON inspector', 'JSON 检查器', 'JSON 檢查器', 'JSON 比較ツール', 'JSON 비교 도구', 'Inspector de JSON'],
  heading: [
    'Which field changed type?', '哪个字段变了类型？', '哪個欄位的型別變了？',
    'どのフィールドの型が変わった？', '어느 필드의 타입이 바뀌었나요?', '¿Qué campo cambió de tipo?',
  ],
  intro: [
    'Paste two JSON values. If objects changed order, enter a unique field like id to match them.',
    '粘贴两段 JSON。若数组中的对象顺序变了，输入 id 等唯一字段来匹配。',
    '貼上兩段 JSON。若陣列中的物件順序改變，請輸入 id 等唯一欄位來配對。',
    '2 つの JSON を貼り付けます。配列の順序が違う場合は、id などの一意なフィールドで照合できます。',
    'JSON 두 개를 붙여넣으세요. 배열 순서가 달라졌다면 id처럼 각 항목을 구분하는 필드로 연결하세요.',
    'Pega dos valores JSON. Si los objetos cambiaron de orden, usa un campo único como id para emparejarlos.',
  ],
  example: ['Example', '示例', '範例', 'サンプル', '예제', 'Ejemplo'],
  arrayExample: ['Try matching by id', '试试按 id 匹配', '試用 id 配對', 'id で照合する例', 'id로 연결하는 예제', 'Probar con id'],
  swap: ['Swap inputs', '互换两侧', '交換兩側', '入れ替え', '입력 바꾸기', 'Intercambiar'],
  swapped: ['Inputs swapped', '已互换两侧输入', '已交換兩側輸入', '入力を入れ替えました', '두 입력을 서로 바꿨습니다', 'Entradas intercambiadas'],
  before: ['Before', '修改前', '修改前', '変更前', '변경 전', 'Antes'],
  after: ['After', '修改后', '修改後', '変更後', '변경 후', 'Después'],
  key: ['Match arrays by field', '按字段匹配数组', '依欄位配對陣列', '配列の照合フィールド', '배열을 연결할 필드', 'Campo para emparejar'],
  byIndex: ['By index (default)', '按索引（默认）', '依索引（預設）', 'インデックス順（既定）', '인덱스 순서 (기본값)', 'Por índice (predeterminado)'],
  filter: ['Filter by path or ID', '筛选路径或标识', '篩選路徑或識別碼', 'パスまたは ID で絞り込み', '경로 또는 ID로 필터링', 'Filtrar por ruta o ID'],
  typeOnly: ['Type only', '仅类型变化', '僅型別變更', '型の変更のみ', '타입 변경만', 'Solo cambios de tipo'],
  save: ['Full report', '导出完整报告', '匯出完整報告', '全件を出力', '전체 보고서 저장', 'Informe completo'],
  patchToggle: ['Preview patch', '预览补丁', '預覽修補檔', 'パッチのプレビュー', '패치 미리보기', 'Ver parche'],
  downloadPatch: ['Download patch', '下载补丁', '下載修補檔', 'パッチをダウンロード', '패치 다운로드', 'Descargar parche'],
  patchRequested: [
    'Patch download requested', '已请求下载补丁', '已要求下載修補檔',
    'パッチのダウンロードをリクエストしました', '패치 다운로드를 요청했습니다', 'Se solicitó la descarga del parche',
  ],
  patchScope: [
    'The patch includes all changes, regardless of filters. Added and replaced values may contain sensitive data.',
    '补丁包含全部变化，不受筛选影响。新增和替换的值可能包含敏感信息。',
    '修補檔包含所有變更，不受篩選影響。新增和取代的值可能包含敏感資訊。',
    '絞り込みに関係なく、すべての変更がパッチに含まれます。追加・置換する値に機密情報がないか確認してください。',
    '패치에는 필터와 관계없이 모든 변경 사항이 포함됩니다. 추가하거나 교체하는 값에 민감한 정보가 있을 수 있습니다.',
    'El parche incluye todos los cambios, independientemente de los filtros. Los valores añadidos o sustituidos pueden contener datos sensibles.',
  ],
  patchFallback: [
    'Some arrays use index matching. See Warnings for details.',
    '部分数组已按索引处理，详见「提示」。',
    '部分陣列已依索引處理，詳見「提示」。',
    '一部の配列はインデックス順に処理しました。「注意」で詳細を確認できます。',
    '일부 배열은 인덱스 순서로 처리했습니다. 자세한 내용은 ‘주의’에서 확인하세요.',
    'Algunos arrays se procesaron por índice. Consulta «Avisos» para ver los detalles.',
  ],
  patchSingle: [
    '1 operation · {bytes} bytes', '1 步操作 · {bytes} 字节', '1 項操作 · {bytes} 位元組',
    '操作 1 件 · {bytes} バイト', '작업 1개 · {bytes}바이트', '1 operación · {bytes} bytes',
  ],
  patchSummary: [
    '{count} operations · {bytes} bytes', '{count} 步操作 · {bytes} 字节', '{count} 項操作 · {bytes} 位元組',
    '操作 {count} 件 · {bytes} バイト', '작업 {count}개 · {bytes}바이트', '{count} operaciones · {bytes} bytes',
  ],
  patchEmpty: [
    'The inputs match. The empty patch makes no changes.',
    '两侧内容相同，空补丁不会修改数据。',
    '兩側內容相同，空白修補檔不會修改資料。',
    '入力は一致しています。空のパッチによる変更はありません。',
    '두 입력이 같습니다. 빈 패치는 데이터를 변경하지 않습니다.',
    'Las entradas coinciden. El parche vacío no modifica los datos.',
  ],
  patchInvalid: [
    'Correct the inputs to regenerate the patch.', '请修正输入，补丁会自动重新生成。', '請修正輸入，修補檔會自動重新產生。',
    '入力を修正すると、パッチが再生成されます。', '입력을 수정하면 패치가 다시 생성됩니다.', 'Corrige las entradas para volver a generar el parche.',
  ],
  patchPrecision: [
    'A number would be rounded. To generate a reliable patch, use a string or reduce its precision.',
    '有数字会被舍入。请改用字符串或减少有效位数，再生成补丁。',
    '有數字會被捨入。請改用字串或減少有效位數，再產生修補檔。',
    '丸めにより数値が変わります。文字列にするか有効桁数を減らすと、パッチを生成できます。',
    '반올림으로 값이 달라지는 숫자가 있습니다. 문자열로 바꾸거나 유효 자릿수를 줄이면 패치를 생성할 수 있습니다.',
    'Se perdería precisión al redondear un número. Usa una cadena de texto o menos cifras significativas para generar el parche.',
  ],
  patchLimit: [
    'Patch too large. Compare smaller sections to stay within 10,000 operations and 2 MiB.',
    '补丁过大。请分段比较，每份补丁最多 10,000 步操作、2 MiB。',
    '修補檔過大。請分段比較，每份修補檔最多 10,000 項操作、2 MiB。',
    'パッチが大きすぎます。操作が 10,000 件以内、サイズが 2 MiB 以内になるように分割して比較してください。',
    '패치가 너무 큽니다. 작업 10,000개와 2 MiB 한도를 넘지 않도록 입력을 나누어 비교하세요.',
    'El parche es demasiado grande. Compara secciones más pequeñas para no superar las 10 000 operaciones ni los 2 MiB.',
  ],
  results: ['Comparison results', '对比结果', '比較結果', '比較結果', '비교 결과', 'Resultados de la comparación'],
  views: ['Result views', '结果视图', '結果檢視', '表示する結果', '결과 보기', 'Vistas de resultados'],
  changes: ['Changes', '差异', '差異', '差分', '차이', 'Cambios'],
  matches: ['Matched', '已匹配', '已配對', '一致した項目', '연결된 항목', 'Emparejados'],
  moved: ['Moved', '位置变化', '位置變更', '位置変更', '위치 변경', 'Reubicados'],
  issues: ['Warnings', '提示', '提示', '注意', '주의', 'Avisos'],
  shown: [
    'Showing {shown} of {total}', '显示 {shown} / {total} 条', '顯示 {shown} / {total} 筆',
    '{total} 件中 {shown} 件を表示', '전체 {total}개 중 {shown}개 표시', 'Se muestran {shown} de {total}',
  ],
  change: ['Change', '变化', '變更', '変更内容', '변경 사항', 'Cambio'],
  path: ['Path', '路径', '路徑', 'パス', '경로', 'Ruta'],
  added: ['Added', '新增', '新增', '追加', '추가', 'Añadido'],
  removed: ['Removed', '删除', '刪除', '削除', '삭제', 'Eliminado'],
  type: ['Type', '类型', '型別', '型', '타입', 'Tipo'],
  value: ['Value', '值', '值', '値', '값', 'Valor'],
  pair: ['Match', '匹配结果', '配對結果', '照合結果', '연결 결과', 'Correspondencia'],
  same: ['Same index', '原位匹配', '同位置配對', '同じ位置', '같은 위치', 'Mismo índice'],
  shifted: ['Moved', '位置变化', '位置變更', '位置変更', '위치 변경', 'Otra posición'],
  warning: ['Warning', '提示', '提示', '注意', '주의', 'Aviso'],
  root: ['(root)', '（根节点）', '（根節點）', '（ルート）', '(루트)', '(raíz)'],
  identical: ['Identical JSON', '两份数据相同', '兩份資料相同', 'JSON は同一です', '두 JSON이 동일합니다', 'Los JSON son idénticos'],
  reordered: [
    'Only the order changed. See Moved for both positions.',
    '仅顺序变化。点击“位置变化”查看前后位置。',
    '只有順序改變。點選「位置變更」查看前後位置。',
    '順序だけが変わりました。「位置変更」で前後の位置を確認できます。',
    '순서만 달라졌습니다. ‘위치 변경’에서 이전과 이후 위치를 확인하세요.',
    'Solo cambió el orden. Consulta «Reubicados» para ver ambas posiciones.',
  ],
  noMatches: ['No results for this filter', '没有符合筛选条件的结果', '沒有符合篩選條件的結果', '条件に合う結果はありません', '필터 조건에 맞는 결과가 없습니다', 'No hay resultados para este filtro'],
  noPairs: ['No objects matched by field', '没有按字段匹配的对象', '沒有依欄位配對的物件', 'フィールドで一致する項目はありません', '필드로 연결된 항목이 없습니다', 'No se emparejó ningún objeto por campo'],
  noMoves: ['No matched objects moved', '已匹配对象的位置未变', '已配對物件的位置未變', '位置が変わった項目はありません', '위치가 바뀐 항목이 없습니다', 'Ningún objeto emparejado cambió de posición'],
  noIssues: ['No warnings', '没有提示', '沒有提示', '注意事項はありません', '주의 사항이 없습니다', 'No hay avisos'],
  nonObject: [
    'This item is not an object.', '此项不是对象。', '此項不是物件。',
    'この要素はオブジェクトではありません。', '이 항목은 객체가 아닙니다.', 'Este elemento no es un objeto.',
  ],
  missing: [
    'The match field is missing.', '此项缺少匹配字段。', '此項缺少配對欄位。',
    '照合フィールドがありません。', '연결할 필드가 없습니다.', 'Falta el campo de emparejamiento.',
  ],
  invalidId: [
    'Use a nonblank string, number or boolean as the ID.',
    '标识必须是非空白字符串、数字或布尔值。', '識別碼須為非空白字串、數字或布林值。',
    'ID には空白以外の文字列、数値、真偽値を使ってください。',
    'ID에는 공백이 아닌 문자열, 숫자 또는 불리언 값을 사용하세요.',
    'Usa un texto que no esté en blanco, un número o un booleano como ID.',
  ],
  unsafeId: [
    'This integer ID may lose precision. Use a string.',
    '整数标识可能丢失精度，请使用字符串。', '整數識別碼可能失去精度，請改用字串。',
    '整数 ID の精度が失われるため、文字列にしてください。',
    '정수 ID의 정밀도가 손실될 수 있습니다. 문자열을 사용하세요.',
    'Este ID entero puede perder precisión. Usa una cadena de texto.',
  ],
  duplicate: [
    'Duplicate ID, first seen at index {first}.', '标识重复，首次出现在索引 {first}。', '識別碼重複，首次出現在索引 {first}。',
    'インデックス {first} と ID が重複しています。', '인덱스 {first}의 ID와 중복됩니다.', 'ID repetido. Apareció primero en el índice {first}.',
  ],
  fallback: [
    'Comparing this array by index.', '该数组已按索引对比。', '此陣列已改依索引比較。',
    'この配列はインデックス順に比較します。', '이 배열은 인덱스 순서로 비교합니다.', 'Este array se compara por índice.',
  ],
  mixedIds: [
    'Mixed ID types. Matching requires the same type and value.',
    '标识类型混用。仅类型和值都相同才会匹配。', '識別碼的型別不一。須型別與值皆相同才能配對。',
    'ID の型が混在しています。型と値の両方が一致する場合のみ照合します。',
    'ID 타입이 섞여 있습니다. 타입과 값이 모두 같아야 연결됩니다.',
    'Hay ID de distintos tipos. Solo se emparejan si coinciden el tipo y el valor.',
  ],
  invalid: ['Invalid JSON', 'JSON 无效', 'JSON 無效', 'JSON の形式が正しくありません', 'JSON 형식이 올바르지 않습니다', 'JSON no válido'],
  empty: ['Paste JSON here', '请粘贴 JSON', '請貼上 JSON', 'JSON を貼り付けてください', 'JSON을 붙여넣으세요', 'Pega el JSON aquí'],
  tooLong: [
    'Exceeds 300,000 characters', '超过 300,000 个字符', '超過 300,000 個字元',
    '300,000 文字を超えています', '300,000자를 초과했습니다', 'Supera los 300 000 caracteres',
  ],
  depth: ['More than 120 levels of nesting', '嵌套超过 120 层', '巢狀結構超過 120 層', '入れ子が 120 階層を超えています', '중첩 깊이가 120단계를 넘었습니다', 'Se superan los 120 niveles de anidamiento'],
  number: ['Number out of range', '数字超出范围', '數字超出範圍', '数値が範囲外です', '숫자가 범위를 벗어났습니다', 'Número fuera de rango'],
  copy: ['Copy path {path}', '复制路径 {path}', '複製路徑 {path}', 'パス {path} をコピー', '경로 {path} 복사', 'Copiar ruta {path}'],
  copied: ['Path copied', '已复制路径', '已複製路徑', 'パスをコピーしました', '경로를 복사했습니다', 'Ruta copiada'],
  copiedRoot: [
    'Root path copied (empty string)', '已复制根路径（空字符串）', '已複製根路徑（空字串）',
    'ルートパス（空文字列）をコピーしました', '루트 경로(빈 문자열)를 복사했습니다', 'Ruta raíz copiada (cadena vacía)',
  ],
  manual: [
    'Copy failed. Copy the selected path manually.', '自动复制失败，请手动复制所选路径。', '自動複製失敗，請手動複製選取的路徑。',
    'コピーできませんでした。選択したパスを手動でコピーしてください。', '복사하지 못했습니다. 선택된 경로를 직접 복사하세요.', 'No se pudo copiar. Copia la ruta seleccionada manualmente.',
  ],
  rootFailed: [
    'Copy failed. The root path is an empty string.', '复制失败。根路径是空字符串。', '複製失敗。根路徑是空字串。',
    'コピーできませんでした。ルートパスは空文字列です。', '복사하지 못했습니다. 루트 경로는 빈 문자열입니다.', 'No se pudo copiar. La ruta raíz es una cadena vacía.',
  ],
  close: ['Close', '关闭', '關閉', '閉じる', '닫기', 'Cerrar'],
  limits: [
    'Local only · 300,000 characters per input · Up to 300 rows shown',
    '仅在本机处理 · 每段最多 300,000 个字符 · 最多显示 300 行',
    '僅在本機處理 · 每段最多 300,000 個字元 · 最多顯示 300 列',
    'ブラウザー内のみで処理 · 各入力は 300,000 文字まで · 最大 300 行を表示',
    '브라우저에서만 처리 · 입력당 최대 300,000자 · 최대 300행 표시',
    'Procesamiento local · 300 000 caracteres por entrada · Hasta 300 filas visibles',
  ],
  reportNote: [
    'The report includes all changes, matches and warnings. Values and IDs are omitted.',
    '报告包含全部差异、匹配和提示，省略字段值和标识值。',
    '報告包含所有差異、配對和提示，省略欄位值與識別碼。',
    'レポートには全差分、照合結果、注意事項を含み、値と ID は含みません。',
    '보고서에는 모든 차이, 연결 결과, 주의 사항이 포함되며 값과 ID는 제외됩니다.',
    'El informe incluye todos los cambios, emparejamientos y avisos. Se omiten los valores y los ID.',
  ],
}

function translate(language, key, params = {}) {
  return messages[key][languages.indexOf(language)].replace(/\{(\w+)\}/g, (_, name) => params[name])
}

if (typeof module !== 'undefined')
  module.exports = { languages, detectLanguage, messages, translate, loadLanguage, saveLanguage, preferenceKey }
