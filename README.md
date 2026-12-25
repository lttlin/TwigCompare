# TwigCompare

[简体中文](README.zh-CN.md)  ·  [Why did the total stop adding up? ↗](https://lttlin.github.io/TwigCompare/)

![JSON changes by path](docs/preview.png)

Compare two JSON values in your browser. Open `index.html` directly, paste into **Before** and **After**, and the results update as you type. No installation, account or server is needed.

## Why did the total stop adding up?

1. Load **Example** to see five changes.
2. Turn on **Type only**. At `/cargo/weight`, the number `720` became the string `"720"`.
3. Clear **Type only** and filter by `/stops` to see which port changed. Click a path to copy it. If clipboard access is blocked, copy the selected text manually.

## Match objects after a reorder

Choose **Try matching by id**. Two cargo items changed position. **Changes** shows three differences — one type change, one removal and one addition. Filter by `A1` or either path to follow the weight from `/cargo/0/kg` to `/cargo/1/kg`. **Matched** lists all paired items, including unchanged ones. **Moved** lists pairs whose index changed within their array. A reorder alone leaves **Changes** empty.

- Leave **Match arrays by field** blank for the default index comparison. Object key order is always ignored.
- Enter one exact, case-sensitive property name such as `id` or `a/b~c`. Dots and slashes are literal. Each pair of arrays, including nested arrays, uses the same field independently.
- Each item needs its own unique, nonblank string, number or boolean ID. Matching compares both type and value. Mixed ID types trigger a warning. The number `1` and the string `"1"` stay distinct. An ID replaced by a new one appears as a removal and an addition.
- A missing, duplicate, invalid or unsafe integer ID, or a non-object element, makes that array pair fall back to index comparison. **Warnings** identifies the side, position and reason. Other arrays can still match. JavaScript numbers have limited precision, so quote long IDs in the input.

Paths are zero-based JSON Pointers. A key's `/` becomes `~1` and `~` becomes `~0`. The root pointer is the empty string. A dash in the preview indicates a missing side.

## What gets saved?

JSON stays in the browser. **Full report** downloads `twig-changes.json` with the mode, field name, summary, all changes, pairs and warnings, regardless of filters or the 300-row preview limit. Each change records both paths and types. A missing side uses `null`. When available, `matchIndex` points to the nearest enclosing pair in `matches` (zero-based). Original values and ID values are omitted. Review field names and paths before sharing.

Each input accepts up to 300,000 characters and 120 levels of nesting. Invalid input clears the results and disables export until corrected.

The language menu supports English, 简体中文, 繁體中文, 日本語, 한국어 and Español. **Auto** follows browser preferences, with English as the fallback. An explicit Chinese script takes priority over the region. Hong Kong, Macao and Taiwan default to Traditional Chinese. Only a manual language choice is stored, under `twigcompare.ui.language.v1`. **Auto** clears it. Switching languages preserves your comparison even when storage is blocked.

## Run and test

Open `index.html` directly. With Node.js 22 or newer, run `npm test` for the comparison, report and localization tests and `npm run build` for a static copy in `dist/`. No package installation is needed.

Inspiration · [AykutSarac/jsoncrack.com](https://github.com/AykutSarac/jsoncrack.com). The implementation and sample data here are independent.

[Walkthrough](https://lttlin.github.io/tools/twigcompare/) · [MIT](LICENSE)
