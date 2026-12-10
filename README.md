# 次元指南

一个无外部依赖的极简 H5 图鉴，包含粉色 / 紫色渐变、响应式卡片、固定类型筛选、联系方式弹窗和免费入驻入口。

## 本地预览

> **不要直接双击 `index.html`。** `data.json` 是通过 `fetch` 读取的，`file://` 页面会被浏览器的同源策略拦截，从而显示“读取失败”。

请先进入项目文件夹，再启动一个静态服务器：

```bash
cd xining-makeup-atlas
python -m http.server 8000
```

然后**在浏览器地址栏打开** <http://127.0.0.1:8000>。

如果电脑没有 Python，也可以用 Node.js：

```bash
cd xining-makeup-atlas
npx serve -l 8000
```

同样打开 <http://127.0.0.1:8000>。看到 `data.json` 请求返回 200 即表示加载正常。

### 仍然读取失败时

1. 确认终端里运行服务的目录就是包含 `index.html` 和 `data.json` 的 `xining-makeup-atlas`。
2. 确认浏览器访问的是 `http://127.0.0.1:8000`，而不是 `file:///.../index.html`。
3. 检查 `data.json` 是否为合法 JSON（不能有注释和多余的逗号）。
4. 前端实际读取的字段是 `styles`（数组），不是单数 `style`。

## 文件说明

| 文件 | 用途 |
| --- | --- |
| `index.html` | 页面结构、标题与底部声明 |
| `styles.css` | 配色、卡片、动画与响应式样式 |
| `app.js` | 读取数据、筛选、渲染卡片、复制联系方式 |
| `data.json` | 创作者名单，日常只需要改这一个文件 |

## 入驻按钮与表单

页面右下角的「✨ 免费入驻」是一个外链，会通过 `target="_blank"` 在新标签页打开腾讯文档入驻申请表：

```text
https://docs.qq.com/form/page/DTUJHYVJRZVdNZE5Q
```

顶部内测提示中的「查看入驻说明」会打开说明弹窗，弹窗里的「填写入驻表单」也指向同一个腾讯文档链接。

## 添加一位创作者

在 `data.json` 的 `artists` 数组里复制下面这一段，改好内容即可：

```json
{
  "id": "your-id",
  "name": "示例名字",
  "role": "妆娘",
  "avatar": "🌸",
  "location": "城西区",
  "status": "可约",
  "styles": ["甜妹", "古风", "舞台妆"],
  "price": "¥100 起",
  "priceNote": "基础妆面 · 不含假发",
  "contact": {
    "platform": "微信",
    "account": "your_wechat_id",
    "note": "添加请备注「漫展约妆」",
    "url": ""
  }
}
```

### 字段规则

- `name`：必填，卡片标题。
- `role`：显示在名字旁边。支持 `"妆娘"`、`"毛娘"`、`"摄影"`、`"道具"`，也可以写成 `"妆娘 · 毛娘"` 或 `"摄影 · 道具"`。页面顶部固定显示「全部 / 妆娘 / 毛娘 / 摄影 / 道具」，某个分类没有档案时会显示「暂无数据」。
- `avatar`：可以填一个 emoji，也可以填相对路径（如 `./images/xxx.jpg`）或 `https://` 图片地址。
- `location`：常驻区域，可留空。
- `status`：例如 `"可约"`、`"接单中"`、`"排单中"`。包含「可约」或「接单」会显示为绿色，其余显示为暖色。
- `styles`：擅长风格标签，建议 2–4 个，会自动显示成彩色标签。也可以写成用顿号分隔的字符串。
- `price` / `priceNote`：任意的价格文字，例如 `"¥80 起"`。
- `contact.platform`：平台名称，例如 `微信`、`小红书`、`B站`。
- `contact.account`：要展示并复制的账号。
- `contact.note`：联系时的小提示，可留空。
- `contact.url`：可选。填入完整的 `https://` 链接后，弹窗里会出现「打开 Ta 的主页」按钮；不填则只显示复制按钮。

新增条目后，记得同时更新 `meta.updatedAt`。

## 内测提示

当 `meta.demo` 为 `true` 时，页面顶部会显示「本图鉴处于内测招募中，欢迎各位老师入驻。」。

如果需要隐藏这条提示，把 `data.json` 里的 `"demo": true` 改为 `"demo": false` 即可。

## 发布

把整个 `xining-makeup-atlas` 文件夹上传到任意静态网站托管即可，例如 GitHub Pages、Cloudflare Pages、Netlify 或阿里云 OSS。不需要数据库和后端。

## 收录提醒

- 发布真实联系方式前，请先取得本人同意；示例中的账号均为占位内容。
- 建议保留页脚「免费收录、正规平台交易」的声明。
- 如果后续图片较多，可以把图片放进 `images/` 文件夹，并在 `avatar` 中写相对路径。
