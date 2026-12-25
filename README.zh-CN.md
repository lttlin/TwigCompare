# TwigCompare

[English](README.md)  ·  [总重为什么加不起来了？ ↗](https://lttlin.github.io/TwigCompare/)

![按路径对比 JSON](docs/preview.zh.png)

货物重量从数字变成了字符串，哪一处出了问题？

## 总重为什么加不起来了？

1. 载入示例，查看五处变化。
2. 勾选仅类型变化，重量从 720 变成了 "720"。
3. 导出报告，只留下这一处变化。

## 检查嵌套数组

取消仅类型变化，搜索 /stops，查看第二个港口发生了什么变化。

### 键的顺序会影响结果吗？

对象键的顺序不影响结果，数组按下标对比。中间插入一项可能引起多行变化。 使用 JavaScript 数字。长编号请用字符串。报告带有真实字段值，分享前请核对。

## 本地运行

浏览器打开 \`index.html\` 即可。使用 Node.js 22 或更新版本可以运行 \`npm test\` 检查核心逻辑，或用 \`npm run build\` 生成静态目录 \`dist/\`。无需安装依赖。

灵感来自 [AykutSarac/jsoncrack.com](https://github.com/AykutSarac/jsoncrack.com)。本项目的实现和示例均独立编写。

[图文指南](https://lttlin.github.io/zh/tools/twigcompare/) · [MIT](LICENSE)
