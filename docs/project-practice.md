# 落地项目实践

两个项目使用同一套 Envoy、blue 和 green 上游。项目 A 负责把发布申请可靠地变成生效配置，项目 B 负责判断变更能否继续，并生成值班交接记录。

## 项目 A：边缘路由发布台

**对应模块** Module 2、3、5、12、15、16。建议先完成 [Lab 16A](#/lab-16a)、[Lab 16B](#/lab-16b) 和 [Lab 16C](#/lab-16c)。

### 场景与范围

产品团队希望自主申请路由变更，平台团队需要知道变更是否真的被代理加载。项目交付一个可运行的单节点控制器。请求和任务记录保存在 SQLite，快照由文件 RDS 发布，Envoy 配置和流量分别作为验收证据。

```text
发布请求 → SQLite 发布记录 → reconcile → 文件 RDS → Envoy
                                     ↑              │
                                     └─ 版本与拒绝计数 ┘
```

### 从零准备环境

本机 VM 在宿主机执行以下命令。非默认分支先按 [双环境手册](#/dual-environment-labs) 设置 `ATL_REPO_REF`。

```bash
./labs/bin/create-local-vm.sh project-release
multipass shell atl-project-release
cd ~/atl/labs/advanced/rds
```

AWS 在工作站创建一台独立 EC2，通过 SSM 进入实例。在主机内克隆当前正在使用的分支，再进入实验目录。

```bash
./labs/bin/create-aws-host.sh project-release "$AWS_REGION" "$AWS_PROFILE"
./labs/bin/connect-aws-host.sh project-release "$AWS_REGION" "$AWS_PROFILE"
```

```bash
sudo cloud-init status --wait
sudo -iu ec2-user
git clone https://github.com/free2way/atl.git ~/atl
cd ~/atl/labs/advanced/rds
```

### 实施与验收

1. 阅读 `release.py` 的提交和 reconcile 两个入口，标出请求 ID、配置版本和发布状态分别由谁维护。
2. 运行两组演练，并保留输出的证据目录。两组分别使用新数据库和独立 Compose project，请顺序执行，避免争用本机端口。

```bash
bash exercise.sh platform
bash exercise.sh replay
```

3. 核对 `submitted.json` 与 `retried.json` 字节一致，`releases.json` 只有一条稳定发布及一条拒绝记录。
4. 核对拒绝前后的流量，确认最后良好快照写回磁盘，Envoy 重启后仍能提供原路由。
5. 对比重放前后的状态文件，确认 DB 中的任务从 queued 到 applied，Envoy 版本 ID 一致。

### 手动执行一次发布

自动演练通过后，可以用下面的命令逐步操作。同一主机上的此练习和自动演练应顺序运行。使用新的临时目录，避免读取上一次练习的数据库。

```bash
cd ~/atl/labs/advanced/rds
export ATL_RDS_RUNTIME="$(mktemp -d)"
chmod 755 "$ATL_RDS_RUNTIME"
python3 publish.py baseline 0
docker compose -p atl-manual-release up -d
curl -fsS --retry 16 --retry-all-errors --retry-delay 1 \
  http://127.0.0.1:18080/ -o /dev/null

python3 release.py submit orders-v2 20
python3 release.py status
python3 release.py reconcile
curl -fsS -D - http://127.0.0.1:18080/ -o /dev/null
python3 gate.py --requests 200 --expect-green 0.2

python3 release.py submit orders-rollback 0
python3 release.py reconcile
python3 gate.py --requests 50 --expect-green 0
docker compose -p atl-manual-release down
```

在调用 reconcile 前后对比 `release.py status`。响应头 `x-atl-release` 显示路由快照版本，响应正文中的 blue 或 green 表示实际返回该响应的上游。两项证据一起记录。

### 交付物

| 交付物 | 验收标准 |
|---|---|
| 架构图 | 标出写入边界、RDS 发布边界以及 Envoy 证据来源 |
| 发布证据 | 保存两次演练的 JSON、配置快照和容器日志 |
| 架构决策记录 | 解释为何使用请求 ID、如何识别配置已加载、何时需要发布队列 |
| 生产迁移设计 | 说明 OSB 请求与发布记录的映射、SQS 重放、DynamoDB 去重以及 ADS 每节点确认的责任边界 |

### 清理

演练退出时会停止并移除本次容器与网络。保存证据后，退出会话并执行与所选环境对应的销毁命令。

```bash
./labs/bin/destroy-local-vm.sh project-release
./labs/bin/destroy-aws-host.sh project-release "$AWS_REGION" "$AWS_PROFILE"
```

## 项目 B：灰度发布与值班演练

**对应模块** Module 8、10、11、12、14、17。建议先完成 [Lab 14](#/lab-14) 和 [Lab 17](#/lab-17)。

### 场景与目标

为现有应用接入新版上游，先放入 20% 流量。模拟新版丢失，按短样本闸门暂停发布、恢复全量 blue，输出其他值班人员可复核的事故时间线。

### 从零准备环境

本机在宿主机创建临时 VM。两个项目可以独立执行。

```bash
./labs/bin/create-local-vm.sh project-game-day
multipass shell atl-project-game-day
cd ~/atl/labs/advanced/rds
```

AWS 在工作站创建并连接独立实例。

```bash
./labs/bin/create-aws-host.sh project-game-day "$AWS_REGION" "$AWS_PROFILE"
./labs/bin/connect-aws-host.sh project-game-day "$AWS_REGION" "$AWS_PROFILE"
```

在 AWS 会话中克隆仓库。若工作站使用非默认分支，在克隆命令中加入相同的分支。

```bash
sudo cloud-init status --wait
sudo -iu ec2-user
git clone https://github.com/free2way/atl.git ~/atl
cd ~/atl/labs/advanced/rds
```

### 发布规则与演练

| 阶段 | 样本 | 决策 |
|---|---:|---|
| 基线 | 50 个请求 | 全部由 blue 响应 |
| 灰度 | 200 个请求 | green 接近 20%，错误率不超过 2% |
| 故障 | 100 个请求 | green 停止后闸门返回 hold，发布进入回滚 |
| 恢复 | 50 个请求 | 全部由 blue 响应且 Envoy 容器 ID 保持一致 |

```bash
cd ~/atl/labs/advanced/rds
bash exercise.sh game-day
```

依次阅读 `baseline.json`、`canary.json`、`incident.json` 和 `recovery.json`，记下错误率、版本比例、p95 和每次采样的 UTC 时间。对照 `releases.json` 确认回滚是一次新发布。上线前应将短样本闸门与 Module 14 的长期 SLO 分开配置。

### 交付物与复盘

- 提交发布单，包含负责人、变更范围、短样本停线门槛和回退版本。
- 提交事故时间线，列出发现、暂停、回滚和恢复四个时间点，并附 JSON 文件作为证据。
- 交付一页 Runbook。让另一位同学按步骤识别超阈值、找到当前版本并说明如何回退。
- 写出扩展到生产的三个条件，例如多可用区、租户边界和持续告警，注明哪些场景仍需额外验证。

### 清理

保存 JSON 和日志，退出会话，再执行所选环境的销毁命令。

```bash
./labs/bin/destroy-local-vm.sh project-game-day
./labs/bin/destroy-aws-host.sh project-game-day "$AWS_REGION" "$AWS_PROFILE"
```

## 交付记录模板

```markdown
# 发布与故障演练报告

- 提交 SHA / 环境 / 负责人
- 变更目的 / 配置版本 / 回退版本
- 请求数 / 错误率 / p95 / green 比例
- 发现时间 / 停线时间 / 回滚时间 / 恢复时间
- 证据路径 / 未覆盖场景 / 后续事项
```
