---
title: "内容契约"
description: "version_create 的 content 契约：页面树结构、块类型、样式键、画布与缺省排版、页数与体积上限。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

本页说明 version_create 的 content 写法。页面树结构与字段约束由生成器从工具入参定义展开，排版规则、样式键取值范围与使用建议来自人工维护的说明。

## 页面树结构

字段路径以 content 为根，嵌套对象与数组按 `页[].块[]` 展开。

| 字段 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `content` | `object` | 是 | 页面树快照（整稿） |
| `content.pages` | `object[]` | 是 | 最少项数：1；最多项数：200 |
| `content.pages[].pageId` | `string` | 是 | 最小长度：1 |
| `content.pages[].layout` | `string` | 否 | — |
| `content.pages[].title` | `string` | 否 | — |
| `content.pages[].note` | `string` | 否 | 演讲者备注 |
| `content.pages[].blocks` | `object[]` | 是 | — |
| `content.pages[].blocks[].blockId` | `string` | 是 | 最小长度：1 |
| `content.pages[].blocks[].blockType` | `TEXT \| IMAGE \| PLACEHOLDER` | 是 | — |
| `content.pages[].blocks[].text` | `string` | 否 | — |
| `content.pages[].blocks[].assetId` | `string` | 否 | — |
| `content.pages[].blocks[].style` | `object` | 否 | — |
| `content.pages[].style` | `object` | 否 | — |

## 块类型

| 块类型 | 要求 | 说明 |
| ------ | ------ | ------ |
| `TEXT` | text 字段，换行用 \n。空文本块可以保存，但渲染后为空白。 | 建议每个文本块只写一个要点或一组短句。 |
| `IMAGE` | assetId 字段，指向 asset_add 返回的素材 ID。导出时若找不到素材会失败。 | 图片按对象包含方式缩放到块内，保持原始比例。 |
| `PLACEHOLDER` | 不要求 text 与 assetId，渲染为空白占位块。 | 用于预留版面位置。 |

## 画布尺寸与缺省排版

画布尺寸为 1280×720 px。PDF、图片包与 PPTX 导出共用同一套排版模板，浏览器预览与导出的版式一致。

画布宽 1280 px、高 720 px。

不写 style 时，标题固定渲染在页面顶部（left 64、top 36、宽 1152、高 76，字号 42px、粗体）；
正文块从 y=132 起，按块数均分 520px 高度、左右各留 64px。
页的 layout 字段为可选字符串（例如 TITLE_BODY），随版本快照保存；当前渲染模板按标题加块绝对定位排版，不读取 layout 的值。
页的 note 字段是演讲者备注，会写入 PPTX 备注页，浏览器预览不显示。

## 样式键与取值范围

| 键 | 取值范围 | 说明 |
| ------ | ------ | ------ |
| `x` | 0 到 1279，默认 64 | 块左上角横坐标（px）。 |
| `y` | 0 到 719，默认从 132 起按块序均分 | 块左上角纵坐标（px）。 |
| `width（也接受 w）` | 1 到 1280−x，默认 1152 | 块宽度（px）。 |
| `height（也接受 h）` | 1 到 720−y，默认 520÷块数−12 | 块高度（px）。 |
| `fontSize` | 10 到 100，默认 28 | 文字字号（px）。 |
| `fontFamily` | 字符串，默认 Noto Sans CJK SC | 渲染字体栈会再追加 Microsoft YaHei 与 Noto Sans CJK SC 作为中文回退；PPTX 中 Noto Sans CJK SC 映射为 Microsoft YaHei。 |
| `color` | 6 位十六进制色值，可带或不带 #，默认 1F2937 | 文字颜色；格式非法时使用默认值。 |
| `textAlign` | left、center 或 right，默认 left | 文本对齐方式。 |
| `页级 style.backgroundColor` | 6 位十六进制色值，可带或不带 #，默认 FFFFFF | 写在页对象的 style 上，不是块样式；格式非法时使用白色。 |

## 页数与体积上限

- pages 数量为 1 到 200。
- instruction 长度为 1 到 2000 字。
- content 序列化后默认不超过 2MB，可用环境变量 AGENT_CONTENT_MAX_MB 调整。
- pageId、blockId 与 blockType 每个页与块都必须提供，pageId 与 blockId 在创作物内保持稳定。
- 定向调整要求页数与块数不增不减，非目标页与块逐字节不变，pageId 与 blockId 全部保留。

## 使用建议

- 每页只表达一个论点，标题不超过 20 字，TEXT 块用精炼要点，每行控制在 30 字以内。
- 演讲者备注写在 page 的 note 字段，用于展开讲解，不占用版面。
- 常见页数为 5 到 12 页；大纲中的 pageHint 只是建议，整稿可按要点密度拆页。
- 改稿前先调用 version_get 读取基线，保留全部 pageId 与 blockId，只改需要改的内容。
- 做定向调整时先深拷贝基线 content，只修改目标页或目标块，避免改动非目标内容导致被拒绝。
- 品牌规范中的主色、辅色与字体可用于 style.color 与 style.fontFamily；素材先经 asset_add 上传，再在 IMAGE 块中引用 assetId。
- 绝大多数页面使用缺省排版即可，只在需要特殊版面时覆盖 style。
