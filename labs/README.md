# ATL 双环境实验入口

每个 Lab 遵循 `CREATE → VERIFY → EXERCISE → BREAK → DESTROY`，不复用上一个实验的主机状态。详细场景、命令、故障注入和验收标准见 [双环境从零 Lab 手册](../docs/dual-environment-labs.md)。

## 本机虚拟机

需要 Multipass。脚本会创建 Ubuntu 24.04 VM，通过 cloud-init 安装 Docker、Compose、Git、Python 和网络诊断工具，并在 VM 的 `/home/ubuntu/atl` 克隆本仓库。

```bash
./labs/bin/create-local-vm.sh lab-04
multipass shell atl-lab-04
cd ~/atl/labs/sandbox
docker compose up -d --build

# 实验结束后在宿主机执行
./labs/bin/destroy-local-vm.sh lab-04
```

## AWS 临时主机

需要 AWS CLI、SSO Profile 和 CloudFormation/IAM/EC2/SSM 权限。Stack 创建独立 VPC、Subnet、无入站规则的 Security Group、最小 SSM Role、加密 EBS 和 AL2023 EC2。AWS 会产生费用。

```bash
aws sso login --profile edge-lab
./labs/bin/create-aws-host.sh lab-04 ap-southeast-1 edge-lab
./labs/bin/connect-aws-host.sh lab-04 ap-southeast-1 edge-lab

# 实验结束后删除整个 Stack
./labs/bin/destroy-aws-host.sh lab-04 ap-southeast-1 edge-lab
```

## 通用沙箱

`sandbox/` 提供可运行的最小平台：OSB 风格 Broker、SQS 兼容队列、异步 Worker、DynamoDB Local、Envoy、鉴权边车、蓝绿上游和 Prometheus。

```bash
cd labs/sandbox
docker compose up -d --build
curl -fsS http://localhost:8000/healthz
curl -i http://localhost:8080/ \
  -H 'Authorization: Bearer lab-token' \
  -H 'x-tenant-id: team-a'
docker compose down --volumes --remove-orphans
```

所有创建脚本都拒绝覆盖同名环境。销毁脚本只处理传入的精确 Lab ID。

## 进阶实验

| Lab | 实验目录 | 验收证据 |
|---|---|---|
| 12A | `advanced/rds` | 拒绝计数上升，已生效路由继续服务 |
| 12B | `advanced/rds` | 20% 权重采样，故障出现，回滚后全量恢复 |
| 13 | `advanced/tls` | 信任根、SAN 和轮换前后证书序列号 |
| 14 | `advanced/slo` | Promtool 测试通过，回归规则触发误报 |
| 15 | `advanced/outbox` | 模拟重放去重，旧 generation 无法覆盖已应用状态 |
| 16A–16C | `advanced/rds` | 发布幂等、控制器中断续跑、拒绝坏配置与代理重启后的恢复 |
| 17 | `advanced/rds` | 灰度放量、上游故障、闸门暂停与运行中回滚 |

按[项目实践手册](../docs/project-practice.md)完成边缘路由发布台、值班演练和交付物。
