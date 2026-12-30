# 次元指南

一个无需额外框架的极简 H5 图鉴。视觉采用奶白色底、马卡龙粉与浅紫点缀、Noto Serif SC 标题和非对称毛玻璃卡片；包含开屏动画、Swiper 自由拖拽 / 滚轮横向浏览的动态风格筛选轨道、上图下文作品卡片、固定类型筛选、联系方式弹窗和无需登录的站内入驻申请表。

## 数据源：飞书多维表格

手机网络无法直接访问 `workers.dev`（DNS 被污染/连接被重置），所以前端不再直接请求 Worker，而是读取由 GitHub Actions 自动同步的飞书快照：

```text
feishu-snapshot.json
images/feishu/
```

`.github/workflows/sync-feishu.yml` 每 15 分钟运行一次（也可在 Actions 页手动触发 `Sync Feishu creators`）：

1. 在 GitHub 外网环境请求 `https://feishu.3449529491.workers.dev/`。
2. 下载 `作品` 字段里的附件到 `images/feishu/`。
3. 写入 `feishu-snapshot.json`（同步状态只写入工作流日志，不提交到仓库）。
4. 自动提交并触发 GitHub Pages 重新部署。

前端读取 `feishu-snapshot.json`，`app.js` 会把 `data.items[].fields` 映射成现有卡片结构：

- `名字` → `name`
- `服务类型` → `role` / `type`
- `价格` → `price`（纯数字会显示为“¥xxx 起”）
- `地区` → `location`（“无”会视为空）
- `风格` → `style` 数组
- `联系方式` → `contact`
- `自动编号` / `record_id` → `id`
- 如果后续加入 `作品图` / `图片` / `头像` 字段，也会自动识别
- `作品` 字段里的附件使用同步下来的 `local_url` 作为卡片图片；没有本地图片时才会回退到 Worker 图片代理

启动静态服务器预览：

```bash
cd xining-makeup-atlas
python -m http.server 8000
```

然后打开 <http://127.0.0.1:8000>。

> 不要把飞书 `app_secret` 写进前端或仓库。`feishu-config.js` 只保存公开的数据快照地址；如果 Worker 地址变化，修改同步脚本里的 `WORKER`。

## 文件说明

| 文件 | 用途 |
| --- | --- |
| `index.html` | 页面结构、标题与底部声明 |
| `styles.css` | 配色、卡片、动画与响应式样式 |
| `app.js` | 读取飞书快照、筛选、渲染卡片、复制联系方式 |
| `feishu-config.js` | 飞书快照地址与图片兜底地址 |
| `feishu-snapshot.json` | 自动同步的飞书数据快照 |
| `images/feishu/` | 自动同步的作品图片 |
| `.github/workflows/sync-feishu.yml` | 每 15 分钟同步飞书并触发 Pages 部署 |
| `data.json` | 旧版静态数据，仅保留备份，前端不再读取 |

## 免费入驻表单

页面右下角的「免费入驻」会通过 `target="_blank"` 在新标签页打开飞书收集表：

<https://pcnpmolfqqy4.feishu.cn/share/base/form/shrcniZ9bSAJhHzuIKkarU9pDv6>

按钮只做外链跳转，不再使用 Web3Forms，也没有站内申请弹窗。

## 旧版静态数据维护（已停用）

当前请直接在飞书多维表格中新增创作者记录；前端会通过 Worker 自动读取。下面是旧版 `data.json` 的字段示例，仅作历史参考：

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

在飞书多维表格中新增或修改记录后，刷新页面即可看到更新（Worker 会重新读取）。

## 发布

主图鉴可以部署到任意静态托管。入驻申请通过飞书外部收集表完成，不需要额外的后端或 Web3Forms 配置。

## 收录提醒

- 发布真实联系方式前，请先取得本人同意；示例中的账号均为占位内容。
- 建议保留页脚「免费收录、正规平台交易」的声明。
- 如果后续图片较多，可以把图片放进 `images/` 文件夹，并在 `avatar` 中写相对路径。
