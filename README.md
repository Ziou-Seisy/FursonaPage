# 兽设设定表 · Character Sheet

一套纯静态的角色设定表页面，代码写一次，角色靠数据切换。

打开 `index.html?name=<角色id>` 即可渲染对应角色，所有文案、配色、版式参数都来自 `index/data/<角色id>/data.json`，渲染器不做任何硬编码。

<table>
<tr>
<td align="center"><img src="index/data/LiDengYue/assets/view_front.webp" width="240" alt="利戥玥"><br><sub>利戥玥 · 龙狼狐拟态</sub></td>
<td align="center"><img src="index/data/FanLizi/assets/view_front.webp" width="240" alt="范栗子"><br><sub>范栗子 · 默认示例兽太</sub></td>
</tr>
</table>

## 特点

- **零构建、零依赖**：原生 HTML / CSS / JS，丢进任何静态托管即可运行
- **数据驱动**：页面结构、章节顺序、导航、页脚全部由 JSON 决定
- **版式可调**：三视图高度、卡片宽度、色块尺寸等通过 JSON 下发 CSS 变量
- **多角色共存**：同一套代码，按 `?name=` 切换角色，互不影响
- **错误页内置**：缺参数、id 非法、数据 404、JSON 损坏各有对应提示
- **富文本白名单**：数据里的文本会转义，仅放行 `<wbr> <br> <b> <strong> <em> <i> <sub> <sup>`

## 目录结构

```
.
├── README.md
├── LICENSE                 代码为 MIT；角色素材版权保留
└── index/
    ├── index.html          页面骨架，只有容器，无任何文案
    ├── style.css           全部样式与响应式断点
    ├── script.js           读参数 → 取数据 → 渲染
    └── data/
        ├── LiDengYue/
        │   ├── data.json   该角色的全部文案、配色、图片文件名
        │   └── assets/     透明底图（view_*.webp / detail_*.webp）
        └── FanLizi/
            ├── data.json
            └── assets/
```

## 本地预览

页面用 `fetch` 读取 JSON，直接双击 HTML（`file://`）会被浏览器的同源策略拦下，需要起一个本地服务：

```bash
# 任选其一，在 index/ 目录下执行
python -m http.server 8000
npx serve .
```

然后访问：

```
http://localhost:8000/index.html?name=LiDengYue
http://localhost:8000/index.html?name=FanLizi
```

部署到 GitHub Pages 时两种放法都行：

- 仓库根目录作为站点根 → 访问 `/index/index.html?name=LiDengYue`
- 只发布 `index/` 目录（Pages 的目录选择或用单独分支）→ 访问 `/index.html?name=LiDengYue`

两种方式都不需要任何构建步骤。

## 新增一个角色

1. 复制 `index/data/LiDengYue`，目录改名为新角色 `<id>`（只用字母、数字、`-`、`_`，需与 `meta.id` 一致）。
2. 改写 `data.json`：`meta`、`info`、`sections`、`footer` 全部替换；`img` 只写文件名，路径由脚本拼成 `data/<id>/assets/<file>`。
3. 把透明底图放进 `data/<id>/assets/`，文件名与 `img` 对应。
4. 访问 `index.html?name=<id>`。

## data.json 结构

```jsonc
{
  "meta": {          // 页面标题、页头、页脚小字
    "id": "FanLizi",
    "name": "范栗子",
    "sheetTitle": "兽设设定表",
    "titleSep": " · ",
    "navSub": "兽设设定表",
    "subtitle": "犬狐混合 · 通用示例兽太",
    "subtitleEn": "Default Example Cub",
    "eyebrow": "兽设设定表 / 2026.12.10 / v1.0"
  },
  "nav": [           // 顶部锚点导航，留空则由章节标题自动生成
    { "id": "views", "label": "三面设图" }
  ],
  "info": {          // 页头基础信息网格，columns 可填 4 / 3 / 2
    "columns": 3,
    "items": [ { "k": "拟态", "v": "犬狐混合", "em": true } ]
  },
  "sections": [ /* 见下表 */ ],
  "footer": { "left": "…", "right": "…" }
}
```

### 区块类型

| `type` | 用途 | 主要字段 |
| --- | --- | --- |
| `views` | 三视图（网格纸底）及演化标签 | `items[]`、`tags[]`、`gap`、`tagMin` |
| `palette` | 配色分组，每组可独立设色块尺寸 | `groups[].colors[]`、`chipMin`、`chipHeight` |
| `cards` | 等宽卡片网格，适合细节特写 | `items[]`、`cardMin`、`imgHeight`、`gap` |
| `notes` | 多栏说明列表 | `items[].items[]`、`noteMin` |
| `text` | 纯文字段落 | `items[].body`、`blockMin` |

三视图的每张图可以单独给尺寸：

```jsonc
{
  "img": "view_front.webp",
  "caption": "正视",
  "captionEn": "主视图",
  "height": "clamp(240px,34vw,382px)",   // 桌面端高度
  "mobileWidth": "min(62vw,232px)"       // 窄屏宽度
}
```

同一角色的三视图建议**裁到画面边缘并统一 `height`**，这样三个视图渲染出来的实际高度才一致；`mobileWidth` 按各视图的宽高比换算，手机上同样等高。

## 图片规范

- 格式：透明底 PNG，同目录再放一份 WebP，`data.json` 引用 `.webp`
- 命名：`view_front` / `view_side` / `view_back`、`detail_*`
- 只写文件名，不能写绝对路径或外链
- 留白尽量裁掉，避免三视图在页面上大小不一

## 文字排版规则

`body` 默认 `word-break: keep-all`，中文不会在任意字间断行，**换行点由数据决定**：在 `data.json` 的文本里用 `<wbr>` 标出允许断开的位置（通常放在 `·，。；：` 之后）。不写断点，长句在窄屏上会被裁掉。

个别段落想恢复浏览器自动换行，可在手写 HTML 时加 `class="allow-wrap"`。

## 已有角色

| 角色 | id | 说明 |
| --- | --- | --- |
| 范栗子 | `FanLizi` | 默认示例兽太 / 通用占位角色 |

### 范栗子的使用声明

范栗子是通用示例角色：不绑定 CP、不绑定世界观、无独立故事线，可任意改名、改色、改物种、改服装。

**禁止成人化 / 性化使用。** 仅作为其它工具、提示词、UI、分镜或模型测试中的默认示例存在。

## 已知限制

- 没有角色列表页，需要手动输入 `?name=<id>`
- 主题配色写在 `style.css` 的 `:root`，所有角色共用一套；`<html data-character="<id>">` 已挂在根节点上，需要按角色换色时可以据此写规则
- 无后端、无鉴权，所有数据都是公开静态文件

## 许可

代码和角色素材分开授权，别混用：

| 内容 | 范围 | 授权 |
| --- | --- | --- |
| 代码 | `index.html`、`style.css`、`script.js`、`README.md`、`data.json` 的字段结构与渲染逻辑 | MIT，见 [LICENSE](LICENSE) |
| 角色设定与立绘 | `index/data/` 下各 `data.json` 的角色文案、`assets/` 下的全部图片 | 版权保留（All rights reserved） |
| 范栗子 | `index/data/FanLizi/` | 通用示例，可任意改设、替换；禁止成人化 / 性化使用 |

具体来说：

- **可以直接用的**：把代码拿去搭自己的设定表、改样式、加字段、部署到自己的域名；用范栗子当占位角色做 UI、分镜、提示词或模型测试
- **不允许的**：对任何角色做成人化、性化处理或相关衍生

字体方面，页面通过 CDN 引入 Noto Serif SC / Noto Sans SC，遵循 SIL Open Font License 1.1，可自由使用。

发现有人违反上述约定，欢迎提 issue 告知。
