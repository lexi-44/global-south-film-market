# 全球南方电影市场分析 (Global South Film Market)

按大洲分类、统一美元口径的全球南方（Global South）电影市场分析报告，覆盖非洲、亚洲、拉丁美洲主要国家的人口、票房与本土电影产业数据。

## 内容结构

- [`index.html`](./index.html) — 分析报告正文（可直接在浏览器打开，或通过 GitHub Pages 在线查看）
- [`md/source-downloads.md`](./md/source-downloads.md) — 数据来源清单，记录每条引用的原始链接、抓取状态（HTTP 200/失败）及对应本地文件路径
- [`md/download_sources.mjs`](./md/download_sources.mjs) — 用于批量抓取 `source/` 下原始网页快照的脚本
- [`source/`](./source) — 按大洲/国家分类保存的原始来源网页快照（Wikipedia、Statista、Variety、Screen Daily 等），以及 [`sources-manifest.json`](./source/sources-manifest.json) 来源清单

覆盖国家：中国、印度、印尼（亚洲）；尼日利亚、埃及、南非（非洲）；巴西、墨西哥、阿根廷（拉丁美洲）。
