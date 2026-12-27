export type CourseSources = { roadmap: string; labs: string; projects: string }

export type ModuleMeta = {
  id: string
  number: number
  title: string
  summary: string
  duration: string
  level: '基础' | '进阶' | '生产实践'
  track: string
  labCount: number
  markdown: string
}

export type ResourcePage = {
  id: string
  title: string
  summary: string
  markdown: string
}

export type Lab = {
  id: string
  code: string
  number: number
  title: string
  summary: string
  markdown: string
}

const moduleInfo: Array<Omit<ModuleMeta, 'id' | 'number' | 'title' | 'markdown'>> = [
  { summary: '准备 Docker、Python、Go、Rust、AWS CLI 和 Packer，建立统一实验规范。', duration: '2 小时', level: '基础', track: '工作站', labCount: 1 },
  { summary: '从 DNS、TCP、TLS 和 HTTP 分层定位故障，建立平台工程师的排障顺序。', duration: '5 小时', level: '基础', track: '网络基础', labCount: 1 },
  { summary: '实现 OSB 2.17 生命周期接口、异步操作合同、幂等与冲突检测。', duration: '8 小时', level: '进阶', track: '开发者平台', labCount: 1 },
  { summary: '使用 SQS、Worker 和 DynamoDB 构建至少一次交付的资源控制器。', duration: '10 小时', level: '进阶', track: '分布式系统', labCount: 1 },
  { summary: '理解 Listener、Route、Cluster、Endpoint，并完成路由与故障注入。', duration: '8 小时', level: '进阶', track: 'Envoy 数据面', labCount: 1 },
  { summary: '实现 xDS ADS 控制面，处理模板、上下文、版本、ACK 和 NACK。', duration: '12 小时', level: '生产实践', track: 'Envoy 控制面', labCount: 2 },
  { summary: '用 CloudFormation、Launch Template 和 ASG 描述长期运行的代理集群。', duration: '8 小时', level: '生产实践', track: 'AWS 基础设施', labCount: 2 },
  { summary: '使用 Packer 与 Salt 3008 LTS 构建可追溯、无密钥的 Golden AMI。', duration: '10 小时', level: '生产实践', track: '镜像工程', labCount: 2 },
  { summary: '设计安全的多租户开发者接口、策略校验和产品迁移流水线。', duration: '8 小时', level: '生产实践', track: '平台产品化', labCount: 1 },
  { summary: '通过 ext_authz、限流、日志和 Rust sidecar 前移共性能力。', duration: '12 小时', level: '生产实践', track: '边缘能力', labCount: 3 },
  { summary: '建立 SLI、SLO、Prometheus 观测面和覆盖控制面/数据面的 Game Day。', duration: '10 小时', level: '生产实践', track: '可靠性', labCount: 1 },
  { summary: '用 RFC、runbook、代码 churn 分析与 mentoring 推动大型平台长期演进。', duration: '6 小时', level: '生产实践', track: '技术领导力', labCount: 2 },
  { summary: '验证 RDS 文件订阅与拒绝计数，再演练流量灰度和运行中回滚。', duration: '5 小时', level: '生产实践', track: '渐进发布', labCount: 2 },
  { summary: '用实验 CA 验证 SAN、信任链和证书轮换。', duration: '3 小时', level: '进阶', track: '流量安全', labCount: 1 },
  { summary: '用可重复的时序数据验收多窗口 SLO 告警。', duration: '4 小时', level: '生产实践', track: '错误预算', labCount: 1 },
  { summary: '模拟队列中断与消费重放，用事务 Outbox 保护期望状态。', duration: '4 小时', level: '生产实践', track: '控制面可靠性', labCount: 1 },
  { summary: '实现可重试的发布控制器，把状态持久化与 Envoy 路由版本连起来。', duration: '5 小时', level: '生产实践', track: '配置收敛', labCount: 3 },
  { summary: '用实际流量设定灰度闸门，完成故障回退与交接。', duration: '4 小时', level: '生产实践', track: '发布值班', labCount: 1 },
]

export function parseCourse({ roadmap: roadmapSource, labs: dualEnvironmentLabsSource, projects }: CourseSources) {
const tailMarker = '\n## 5. 十二周执行计划'
const tailStart = roadmapSource.indexOf(tailMarker)
const mainSource = tailStart >= 0 ? roadmapSource.slice(0, tailStart) : roadmapSource
const tailSource = tailStart >= 0 ? roadmapSource.slice(tailStart + 1) : ''

const modulePattern = /^## Module (\d+)：(.+)$/gm
const matches = [...mainSource.matchAll(modulePattern)]
const firstModuleIndex = matches[0]?.index ?? mainSource.length

const overviewMarkdown = mainSource
  .slice(0, firstModuleIndex)
  .replace(/^# .*\n+/, '')
  .replace(/^版本：.*\n适用对象：.*\n建议周期：.*\n+/m, '')
  .trim()

const modules: ModuleMeta[] = matches.map((match, index) => {
  const number = Number(match[1])
  const start = match.index ?? 0
  const end = matches[index + 1]?.index ?? mainSource.length
  const raw = mainSource.slice(start, end).trim()
  const title = match[2].trim()
  const markdown = raw.replace(/^## Module \d+：.+\n+/, '')
  return {
    id: `module-${number}`,
    number,
    title,
    markdown,
    ...moduleInfo[number],
  }
})

function splitTail(source: string, heading: string, nextHeading?: string) {
  const start = source.indexOf(heading)
  if (start < 0) return ''
  const end = nextHeading ? source.indexOf(nextHeading, start + heading.length) : source.length
  return source.slice(start, end < 0 ? source.length : end).trim()
}

const labPattern = /^## Lab (\d+[A-Z]?)：(.+)$/gm
const labMatches = [...dualEnvironmentLabsSource.matchAll(labPattern)]
const cleanup = dualEnvironmentLabsSource.indexOf('\n## 每次都必须清理')
const labs: Lab[] = labMatches.map((match, index) => {
  const markdown = dualEnvironmentLabsSource.slice(match.index + match[0].length, labMatches[index + 1]?.index ?? cleanup).trim()
  return {
    id: `lab-${match[1].toLowerCase()}`,
    code: match[1],
    number: Number.parseInt(match[1], 10),
    title: match[2],
    summary: markdown.split('\n')[0].replace(/^场景：/, ''),
    markdown,
  }
})
const resourcePages: ResourcePage[] = [
  {
    id: 'projects',
    title: '落地项目实践',
    summary: '从发布控制器出发，完成真实 Envoy 灰度、故障回退和值班交接。',
    markdown: '## 项目入口\n\n- [项目 A：边缘路由发布台](#/project-release-platform)\n- [项目 B：灰度发布与值班演练](#/project-game-day)\n\n' + splitTail(projects, '## 交付记录模板'),
  },
  {
    id: 'project-release-platform',
    title: '项目 A：边缘路由发布台',
    summary: '实现请求幂等、配置发布、断点恢复和拒绝后的重启保护。',
    markdown: splitTail(projects, '## 项目 A：', '## 项目 B：').replace(/^## .*\n+/, ''),
  },
  {
    id: 'project-game-day',
    title: '项目 B：灰度发布与值班演练',
    summary: '用请求样本执行灰度闸门、回滚与故障交接。',
    markdown: splitTail(projects, '## 项目 B：', '## 交付记录模板').replace(/^## .*\n+/, ''),
  },
  {
    id: 'dual-environment-labs',
    title: '双环境实战 Lab',
    summary: `${labs.length} 个本机 VM 与 AWS 实验，以及通用准备和清理流程。`,
    markdown: dualEnvironmentLabsSource.replace(/^# .*\n+/, ''),
  },
  {
    id: 'schedule',
    title: '十二周执行计划',
    summary: '视频核心路线的 12 周计划，以及新增的进阶练习顺序。',
    markdown: splitTail(tailSource, '## 5. 十二周执行计划', '## 6. Capstone 规格').replace(/^## 5\. /, '## '),
  },
  {
    id: 'capstone',
    title: 'Capstone 项目',
    summary: '把控制闭环与请求闭环连接成一个可演示的边缘平台。',
    markdown: splitTail(tailSource, '## 6. Capstone 规格', '## 7. 推荐阅读顺序').replace(/^## 6\. /, '## '),
  },
  {
    id: 'references',
    title: '资料与学习方法',
    summary: '官方资料阅读顺序、练习方法与学习纪律。',
    markdown: splitTail(tailSource, '## 7. 推荐阅读顺序').replace(/^## 7\. /, '## '),
  },
]

const searchDocuments: SearchDocument[] = [
  ...modules.map((item) => ({
    id: item.id,
    title: `Module ${item.number}: ${item.title}`,
    summary: item.summary,
    text: `${item.title}\n${item.summary}\n${item.markdown}`,
    group: '模块' as const,
  })),
  ...labs.map((item) => ({ ...item, title: `Lab ${item.code} ${item.title}`, text: `${item.title}\n${item.markdown}`, group: '实验' as const })),
  ...resourcePages.map((item) => ({ ...item, text: `${item.title}\n${item.summary}${item.id.startsWith('project-') ? '\n' + item.markdown : ''}`, group: '资源' as const })),
]
return { modules, labs, overviewMarkdown, resourcePages, searchDocuments }
}

export type Course = ReturnType<typeof parseCourse>

export type SearchDocument = {
  id: string
  title: string
  summary: string
  text: string
  group: '模块' | '实验' | '资源'
}

export function extractHeadings(markdown: string) {
  return [...markdown.matchAll(/^(##|###)\s+(.+)$/gm)].map((match) => ({
    level: match[1].length,
    text: match[2].replace(/`/g, ''),
    id: slugify(match[2]),
  }))
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-|-$/g, '')
}
