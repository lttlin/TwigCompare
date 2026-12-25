# TwigCompare

[简体中文](README.zh-CN.md)  ·  [Why did the total stop adding up? ↗](https://lttlin.github.io/TwigCompare/)

![JSON changes by path](docs/preview.png)

A cargo weight used to be a number. Find where it became text.

## Why did the total stop adding up?

1. Load Example. Compare the five changes.
2. Turn on Type only. The weight changed from 720 to "720".
3. Save the report to isolate this one change.

## Check a nested array

Clear Type only and enter /stops in the filter. The second port changed.

Each report entry carries a JSON Pointer. A slash in a key becomes \`~1\`, and a literal tilde becomes \`~0\`. The root uses an empty path.

### Does key order matter?

Object key order is ignored. Array positions are compared by index, so inserting an item can shift later rows. Uses JavaScript numbers. Keep long IDs in strings. Reports contain actual values, so review them before sharing.

## Run and test

Open \`index.html\` directly in a browser. With Node.js 22 or newer, run \`npm test\` for the core logic and \`npm run build\` for a static copy in \`dist/\`. No package installation is needed.

Inspiration · [AykutSarac/jsoncrack.com](https://github.com/AykutSarac/jsoncrack.com). The implementation and sample data here are independent.

[Walkthrough](https://lttlin.github.io/tools/twigcompare/) · [MIT](LICENSE)
