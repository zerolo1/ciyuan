# 次元指南

一个无需额外框架的极简 H5 图鉴。视觉采用奶白色底、马卡龙粉与浅紫点缀、Noto Serif SC 标题和非对称毛玻璃卡片；包含开屏动画、Swiper 自由拖拽 / 滚轮横向浏览的动态风格筛选轨道、上图下文作品卡片、固定类型筛选、联系方式弹窗和无需登录的站内入驻申请表。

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
| `join.html` | 无需登录的站内入驻申请表 |
| `join.css` | 入驻申请表的独立样式 |
| `join.js` | 入驻申请提交、成功和失败状态 |

## 入驻按钮与 Netlify Forms

页面右下角的「免费入驻」会在新标签页打开 [join.html](join.html)，表单会直接提交到 Netlify Forms。

表单使用 **Netlify Forms** 收集，表单名为 `join-application`，访客不需要登录腾讯文档。要让它真正收到提交，需满足：

1. 网站确实部署在 Netlify，而不是只部署在 GitHub Pages。
2. 部署后进入 Netlify 后台 → **Forms**，确认能看到 `join-application`。
3. 在 **Forms → Form notifications** 中配置邮件通知（可选，但建议开启）。
4. 本地 `python -m http.server` 或 GitHub Pages 环境下，表单界面可以预览，但提交接口只有 Netlify 提供。

如果 Netlify 后台没有出现表单，重新触发一次 Netlify 部署，并确认 `join.html` 包含在发布目录中。

作品图片使用三个独立的文件字段（`work_image_1` / `work_image_2` / `work_image_3`），每张不超过 2MB、合计不超过 6MB。Netlify Forms 的规则是每个字段只能接收一个文件，整次提交上限 8MB；AJAX 提交文件时不要手动设置 `Content-Type`。

## 添加一位创作者

在 `data.json` 的 `artists` 数组里复制下面这一段，改好内容即可：

```json
{
  "id": "your-id",
  "name": "示例名字",
  "role": "妆娘",
  "avatar": "🌸",
  "image": "https://picsum.photos/id/64/1200/800",
  "location": "城西区",
  "status": "可约",
  "style": ["甜妹", "古风", "舞台妆", "少年感"],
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
- `avatar`：联系弹窗中使用，可以填 emoji、相对路径或 `https://` 图片地址。
- `image`：可选，卡片顶部的作品展示图。当前示例使用 `picsum.photos` 的固定图片作占位；加载失败时会自动回退到奶白 / 浅粉渐变，并显示「作品展示」。
- `location`：常驻区域，可留空。
- `status`：例如 `"可约"`、`"接单中"`、`"排单中"`。包含「可约」或「接单」会显示为粉色圆点，其余显示为暖灰色圆点。
- `style`：`Array` 形式的风格标签，可填多个。页面会把所有创作者的去重风格动态生成圆形分类，点击即可实时筛选；也兼容旧字段名 `styles`。数组也可以用顿号分隔的字符串代替。风格筛选可与上方「类型」筛选叠加；点击类型栏或风格栏的「全部」都会同时清空两类筛选，并恢复全部创作者。
- `price` / `priceNote`：任意的价格文字，例如 `"¥80 起"`。
- `contact.platform`：平台名称，例如 `微信`、`小红书`、`B站`。
- `contact.account`：要展示并复制的账号。
- `contact.note`：联系时的小提示，可留空。
- `contact.url`：可选。填入完整的 `https://` 链接后，弹窗里会出现「打开 Ta 的主页」按钮；不填则只显示复制按钮。

新增条目后保存 `data.json`，刷新页面即可看到更新。

## 发布

主图鉴页面可以部署到任意静态托管，但**站内入驻申请表必须部署在 Netlify 上**才能收到提交。推荐把整个 `xining-makeup-atlas` 文件夹部署到同一个 Netlify 站点，这样表单和主图鉴都能正常工作。

如果只部署到 GitHub Pages 等其他静态托管，`join.html` 的界面可以打开，但提交会因为缺少 Netlify Forms 接口而失败。

## 收录提醒

- 发布真实联系方式前，请先取得本人同意；示例中的账号均为占位内容。
- 建议保留页脚「免费收录、正规平台交易」的声明。
- 如果后续图片较多，可以把图片放进 `images/` 文件夹，并在 `avatar` 中写相对路径。
