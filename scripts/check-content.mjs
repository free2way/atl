import { readFile } from 'node:fs/promises'

const path = new URL('../docs/atlassian-edge-platform-roadmap.md', import.meta.url)
const dualLabsPath = new URL('../docs/dual-environment-labs.md', import.meta.url)
const source = await readFile(path, 'utf8')
const dualLabsSource = await readFile(dualLabsPath, 'utf8')
const modules = [...source.matchAll(/^## Module (\d+)：(.+)$/gm)]
const failures = []

const courseLabIds = []
if (modules.length !== 16) failures.push(`应有 16 个模块，实际找到 ${modules.length} 个`)

for (let index = 0; index < modules.length; index += 1) {
  const start = modules[index].index
  const end = modules[index + 1]?.index ?? source.indexOf('\n## 5. 十二周执行计划')
  const body = source.slice(start, end < 0 ? source.length : end)
  const number = Number(modules[index][1])
  const expectedNumber = index
  if (number !== expectedNumber) failures.push(`模块编号不连续：期望 ${expectedNumber}，实际 ${number}`)
  if (!/^### Lab /m.test(body)) failures.push(`Module ${number} 缺少 Lab`)
  for (const match of body.matchAll(/^### Lab (\d+[A-Z]?)：/gm)) courseLabIds.push(match[1])
  if (!/```(?:bash|sh|shell|yaml|yml|json|python|go|rust|hcl|dockerfile|text|envoy)/i.test(body)) {
    failures.push(`Module ${number} 缺少可执行命令或配置代码块`)
  }
}

const fences = (source.match(/^```/gm) ?? []).length
if (fences % 2 !== 0) failures.push('Markdown 代码围栏数量不成对')
if (/—|–/.test(source)) failures.push('内容中包含不符合站点排版规范的长破折号')

const dualLabs = [...dualLabsSource.matchAll(/^## Lab ([^：]+)：(.+)$/gm)]
const dualIds = dualLabs.map((entry) => entry[1])
if (new Set(dualIds).size !== dualIds.length || courseLabIds.join(',') !== dualIds.join(',')) failures.push('模块与双环境手册的 Lab 编号不匹配或重复')

for (let index = 0; index < dualLabs.length; index += 1) {
  const start = dualLabs[index].index
  const end = dualLabs[index + 1]?.index ?? dualLabsSource.indexOf('\n## 每次都必须清理')
  const body = dualLabsSource.slice(start, end < 0 ? dualLabsSource.length : end)
  const id = dualLabs[index][1]
  if (!/本机/.test(body)) failures.push(`双环境 Lab ${id} 缺少本机路线`)
  if (!/AWS/.test(body)) failures.push(`双环境 Lab ${id} 缺少 AWS 路线`)
  if (!/通过条件/.test(body)) failures.push(`双环境 Lab ${id} 缺少通过条件`)
  if (Number.parseInt(id, 10) >= 12 && !['### 本机 VM', '### AWS', '### 实验步骤', '### 清理'].every((section) => body.includes(section))) {
    failures.push(`进阶 Lab ${id} 缺少环境、步骤或清理章节`)
  }
  if (!/```(?:bash|sh|shell|yaml|yml|json|python|go|rust|hcl|dockerfile|text)/i.test(body)) {
    failures.push(`双环境 Lab ${id} 缺少可执行命令或配置`)
  }
}

const dualFences = (dualLabsSource.match(/^```/gm) ?? []).length
if (dualFences % 2 !== 0) failures.push('双环境手册 Markdown 代码围栏数量不成对')
if (/—|–/.test(dualLabsSource)) failures.push('双环境手册包含不符合站点排版规范的长破折号')

if (failures.length) {
  console.error(failures.map((failure) => `- ${failure}`).join('\n'))
  process.exit(1)
}

console.log(`内容校验通过：${modules.length} 个模块与 ${dualLabs.length} 个双环境 Lab。`)
