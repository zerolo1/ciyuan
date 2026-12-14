/**
 * 飞书数据源配置
 *
 * 这个文件只保存公开的 Worker 地址，不保存飞书 app_secret。
 * 当前前端会直接请求 Worker 返回的原始飞书记录，并在 app.js 中映射字段。
 */
window.CIYUAN_CONFIG = {
  dataEndpoint: "https://feishu.3449529491.workers.dev/",
  imageEndpoint: "https://feishu.3449529491.workers.dev/image/"
};
