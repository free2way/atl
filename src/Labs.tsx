import { useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle, Circle, Cloud, Desktop } from '@phosphor-icons/react'
import type { Course, Lab } from './content'
import { MarkdownView } from './MarkdownView'

export function LabCatalog({ course, completed, navigate }: { course: Course; completed: Set<string>; navigate: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const [module, setModule] = useState('all')
  const labs = course.labs.filter((lab) => (module === 'all' || Number(module) === lab.number)
    && `${lab.code} ${lab.title} ${lab.summary}`.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <article className="lesson-page lab-catalog">
      <header className="lesson-header">
        <h1>实验目录</h1>
        <p className="lesson-summary">{course.labs.length} 个实验，覆盖本机虚拟机和 AWS。每个实验都包含执行命令和验收标准。</p>
        <button className="complete-button" onClick={() => navigate('dual-environment-labs')}>环境准备与清理 <ArrowRight size={17} /></button>
      </header>
      <div className="lab-filters">
        <label>查找实验<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="例如 RDS、证书、Outbox" /></label>
        <label>所属模块<select value={module} onChange={(event) => setModule(event.target.value)}>
          <option value="all">全部模块</option>
          {course.modules.map((item) => <option key={item.id} value={item.number}>{item.number} · {item.title}</option>)}
        </select></label>
      </div>
      <p className="lab-result" role="status">显示 {labs.length} / {course.labs.length} 个实验</p>
      <div className="lab-list">
        {labs.map((lab) => <button type="button" key={lab.id} onClick={() => navigate(lab.id)}>
          <span className="module-number">Lab {lab.code}</span>
          <span><strong>{lab.title}</strong><small>{lab.summary}</small></span>
          {completed.has(lab.id) ? <CheckCircle aria-label="已完成" size={22} /> : <ArrowRight aria-hidden size={19} />}
        </button>)}
      </div>
      {!labs.length && <div className="lab-empty">
        <p>没有匹配的实验。</p>
        <button type="button" className="complete-button" onClick={() => { setQuery(''); setModule('all') }}>清除筛选</button>
      </div>}
    </article>
  )
}

function environmentMarkdown(markdown: string, environment: 'local' | 'aws') {
  const localStart = markdown.search(/^### 本机 VM$/m)
  const awsStart = markdown.search(/^### AWS$/m)
  const sharedStart = markdown.search(/^### 实验步骤$/m)
  if (localStart < 0 || awsStart < localStart || sharedStart < awsStart) return markdown
  const setup = environment === 'local' ? markdown.slice(localStart, awsStart) : markdown.slice(awsStart, sharedStart)
  return `${markdown.slice(0, localStart)}${setup}${markdown.slice(sharedStart)}`
}

export function LabDetail({ lab, completed, toggleComplete, navigate }: { lab: Lab; completed: boolean; toggleComplete: () => void; navigate: (id: string) => void }) {
  const [environment, setEnvironment] = useState<'local' | 'aws'>(() => localStorage.getItem('atl-lab-environment') === 'aws' ? 'aws' : 'local')
  function choose(next: 'local' | 'aws') {
    setEnvironment(next)
    localStorage.setItem('atl-lab-environment', next)
  }

  return (
    <article className="lesson-page">
      <header className="lesson-header">
        <button className="back-link" onClick={() => navigate('labs')}><ArrowLeft size={16} /> 实验目录</button>
        <p className="lesson-kicker">Lab {lab.code} / Module {lab.number}</p>
        <h1>{lab.title}</h1>
        <button className={`complete-button ${completed ? 'is-complete' : ''}`} onClick={toggleComplete} aria-pressed={completed}>
          {completed ? <CheckCircle size={18} /> : <Circle size={18} />}{completed ? '已完成实验' : '标记实验完成'}
        </button>
      </header>
      {lab.markdown.includes('### 本机 VM\n') && <div className="lab-environments" role="group" aria-label="实验环境">
        <button onClick={() => choose('local')} aria-pressed={environment === 'local'}><Desktop size={19} /> 本机 VM</button>
        <button onClick={() => choose('aws')} aria-pressed={environment === 'aws'}><Cloud size={19} /> AWS</button>
      </div>}
      <MarkdownView markdown={environmentMarkdown(lab.markdown, environment)} />
    </article>
  )
}
