# Edge Systems Lab

一个围绕 Atlassian 边缘平台公开技术路线构建的中文学习网站，覆盖 Open Service Broker、异步资源控制器、Envoy/xDS、AWS 基础设施、Golden AMI、可观测性与平台技术领导力。

公开课程预览：[GitHub Pages](https://free2way.github.io/atl/)。Vercel 部署提供带登录的完整学习站。

> 本项目依据 Vasilios Syrakis 的公开视频与官方技术文档整理，是教学性复刻路线，不是 Atlassian 官方架构文档，也不代表其当前生产环境的完整实现。

## 课程内容

- 12 个视频核心模块、6 个进阶模块，共 27 个双环境 Lab。
- 进阶实验包含 Envoy RDS 热更新与拒绝、20% 灰度与回滚、TLS 证书轮换、SLO 告警和 Outbox 重放。
- 本机 VM 与 AWS 路线提供独立环境入口。实验手册说明每个环境所需步骤。
- 12 周执行计划与综合 Capstone
- 全文搜索、学习进度、深浅主题和响应式课程导航
- 完整技术手册：[docs/atlassian-edge-platform-roadmap.md](docs/atlassian-edge-platform-roadmap.md)
- 双环境实战手册：[docs/dual-environment-labs.md](docs/dual-environment-labs.md)
- 完整项目实践：[边缘路由发布台、灰度发布与值班演练](docs/project-practice.md)

## 本地运行与登录

```bash
git clone https://github.com/free2way/atl.git
cd atl
npm ci
cp .env.example .env.local
openssl rand -hex 32
```

在 `.env.local` 填写 `ATL_ADMIN_PASSWORD`，把生成的随机值写入 `ATL_SESSION_SECRET`。用户名默认 `admin`。如需保留旧版演示密码，可以在本机设置 `ATL_ADMIN_PASSWORD=admin1234`。

```bash
npm run dev
```

登录请求发送到 `/api/session`，后端使用 `iron-session` 建立约 8 小时的 HttpOnly Cookie 会话，`/api/course` 校验会话后返回 Markdown。模块和实验进度沿用浏览器存储，跨设备分别记录。GitHub 仓库和 Pages 预览中的课程正文公开可读。[iron-session](https://github.com/vvo/iron-session)

## 从零运行 Lab

本机路线使用 Multipass 创建 Ubuntu 24.04 VM；AWS 路线使用 CloudFormation 创建 AL2023 EC2、独立 VPC、最小 SSM Role 和无入站规则的 Security Group。完整入口见 [labs/README.md](labs/README.md)。

```bash
# 本机 VM
./labs/bin/create-local-vm.sh lab-04
multipass shell atl-lab-04

# AWS，需预先完成 AWS SSO 登录
./labs/bin/create-aws-host.sh lab-04 ap-southeast-1 edge-lab
./labs/bin/connect-aws-host.sh lab-04 ap-southeast-1 edge-lab
```

项目使用真实 Envoy 和两个上游容器，执行后自动清理容器与网络，保留 JSON 验收证据。建议依次运行：

```bash
cd labs/advanced/rds
bash exercise.sh platform
bash exercise.sh replay
bash exercise.sh game-day
```

## Vercel 与 GitHub Pages

Vercel 项目使用 Vite preset，构建输出 `dist`，`api/` 下的 Node.js Functions 与前端一起发布。Production 使用一个课程账号，用户名默认是 `admin`。在 Vercel 的 Environment Variables 中设置两项 Secret：

- `ATL_ADMIN_PASSWORD` 保存登录时输入的密码。变量名以 `ATL_` 开头。
- `ATL_SESSION_SECRET` 用于生成和校验会话 Cookie。可用 `openssl rand -hex 32` 生成一次并保存。更换它或删除它会使现有登录会话失效。

仅在需要改变用户名时设置 `ATL_ADMIN_USERNAME`。保存后重新部署，已有部署继续使用其创建时的配置。[Vercel 环境变量](https://vercel.com/docs/environment-variables)

GitHub Pages 工作流使用 `VITE_STATIC_PREVIEW=true` 和 `VITE_BASE_PATH=/atl/`，从同一份课程 Markdown 生成公开预览。Pages 可浏览和记录本地进度，登录和服务端 API 由 Vercel 版本提供。

## 校验与构建

```bash
npm run content:check
npm run check
npm run preview
```

`content:check` 会验证模块编号连续、两份手册的 Lab 编号一致且代码围栏完整。浏览器测试通过环境变量读取 `ATL_ADMIN_PASSWORD`，公开预览模式使用 `ATL_STATIC_PREVIEW=true`。可通过 `ATL_BASE_URL` 指定运行地址。

## 技术栈

React、TypeScript、Vite、React Markdown、Node.js、Vercel Functions、iron-session 与 GitHub Actions。
