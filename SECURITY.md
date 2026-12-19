# Security / 安全说明

## 本机边界

Sidecar 通过 Antigravity 的 DevToolsActivePort 发现本机 CDP，仅连接回环地址，不修改 app.asar。HTTP 服务监听 127.0.0.1。服务检查请求携带的 Origin，拒绝不受信任的来源。受保护的接口还会验证进程启动时生成的随机令牌。公开健康检查仅提供基础状态，守护进程另用 nonce 确认实例身份。

请勿转发调试端口或公开守护进程文件。同一用户权限下的本机进程可能读取配置或访问调试接口。仅安装可信来源的发布包。

## 隐私

插件不发送使用遥测，不自动上传诊断、对话或项目文件。「复制诊断」只写入系统剪贴板。分享前请复核内容。命令行请使用 `node doctor.mjs --sanitize`，源码目录使用 `npm run doctor -- --sanitize`。

天气默认关闭。主动启用后，IP 定位请求会联系 ipwho.is，天气查询会将近似坐标发送至 Open-Meteo。可在设置中撤回授权。

## 私下报告

请使用仓库 Security 页的 Report a vulnerability 私下联系维护者。若该入口不可用，请通过维护者 GitHub 个人资料中的联系方式索取私密渠道。请提供版本、影响范围和最小复现步骤。不要在公开 Issue 中发布漏洞细节、令牌、nonce、原始日志或私人对话。
