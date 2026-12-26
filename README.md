# TwigCompare

[简体中文](README.zh-CN.md)  ·  [Why did the total stop adding up? ↗](https://lttlin.github.io/TwigCompare/)

![JSON changes by path](docs/preview.png)

<details>
<summary>View the worked example</summary>

![A four-operation JSON Patch for changes to a reordered cargo array](docs/practice.png)

</details>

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

## Generate a JSON Patch

1. Choose **Try matching by id**, then **Preview patch**. The patch transforms the entire **Before** document into **After**. Filters, result views and the 300-row limit only affect the comparison display.
2. Review the four operations in order. The example removes the last item, moves the second item to the front, replaces the weight at its new path and adds a new item. Even a reorder with no content edits can require a `move`.
3. Choose **Download patch** to save exactly the preview as `twig-patch.json` (RFC 6902, `application/json-patch+json`). Apply the array of operations in order to the original **Before** document. **Swap inputs** regenerates the reverse patch and keeps the match field and filters. Swap again to restore the original direction.

**Check the values before sharing.** The patch includes new and replacement values, which can contain sensitive data. Use **Full report** for a structural summary without those values.

Index matching edits shared positions, removes excess items from the end and appends new ones in order. Field matching computes moves at the positions each operation will see. Invalid IDs trigger the same per-array fallback as in the comparison. A root replacement uses `"path": ""`. Equal inputs produce `[]`. Keys such as `__proto__` are literal JSON members. Use a patch consumer that treats them as own properties.

The preview and download share a limit of 10,000 operations and 2 MiB of UTF-8 JSON. If either limit is exceeded, compare smaller sections. Patch generation also stops if a number would change during JSON parsing and serialization. Quote identifiers or reduce the number of significant digits. These checks leave the comparison and report available. Fixing the input refreshes the preview automatically.

## What gets saved?

JSON stays in the browser. **Full report** downloads `twig-changes.json` with the mode, field name, summary, all changes, pairs and warnings, regardless of filters or the 300-row preview limit. Each change records both paths and types. A missing side uses `null`. When available, `matchIndex` points to the nearest enclosing pair in `matches` (zero-based). Original values and ID values are omitted. Review field names and paths before sharing.

Each input accepts up to 300,000 characters and 120 levels of nesting. Invalid input clears the results and disables export until corrected.

The language menu supports English, 简体中文, 繁體中文, 日本語, 한국어 and Español. **Auto** follows browser preferences, with English as the fallback. An explicit Chinese script takes priority over the region. Hong Kong, Macao and Taiwan default to Traditional Chinese. Only a manual language choice is stored, under `twigcompare.ui.language.v1`. **Auto** clears it. Switching languages preserves your comparison even when storage is blocked.

## Run and test

Open `index.html` directly. With Node.js 22 or newer, run `npm test` for comparison, two-way patch application, report and localization tests and `npm run build` for a static copy in `dist/`. No package installation is needed.

Inspiration · [AykutSarac/jsoncrack.com](https://github.com/AykutSarac/jsoncrack.com). The implementation and sample data here are independent.

[Walkthrough](https://lttlin.github.io/tools/twigcompare/) · [MIT](LICENSE)
