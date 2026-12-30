/**
 * 飞书数据源配置
 *
 * 手机网络无法访问 workers.dev，所以前端改为读取由 GitHub Actions
 * 从 Worker 自动同步下来的快照。数据仍来自飞书，不需要手工修改。
 * imageEndpoint 仅作为没有本地图片时的兜底，不保存任何飞书密钥。
 */
window.CIYUAN_CONFIG = {
  dataEndpoint: "./feishu-snapshot.json",
  imageEndpoint: "https://feishu.3449529491.workers.dev/image/"
};
