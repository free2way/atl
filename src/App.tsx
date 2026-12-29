import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CaretRight,
  Check,
  CheckCircle,
  Circle,
  Command,
  FloppyDisk,
  GitBranch,
  GithubLogo,
  List,
  MagnifyingGlass,
  Moon,
  Stack,
  SignOut,
  Sun,
  TerminalWindow,
  X,
} from '@phosphor-icons/react'
import { extractHeadings, type Course, type ModuleMeta, type SearchDocument } from './content'
import { useHashRoute, useLocalStorageSet } from './hooks'
import { MarkdownView } from './MarkdownView'
import { scrollToHeading } from './scroll'
import { LabCatalog, LabDetail } from './Labs'
import datacenter from './assets/edge-datacenter.jpg'

export default function CourseApp({ course, onLogout, signingOut, theme, toggleTheme }: {
  course: Course
  onLogout?: () => void
  signingOut: boolean
  theme: 'light' | 'dark'
  toggleTheme: () => void
}) {
  const { modules, labs, resourcePages, searchDocuments } = course
  const { route, navigate } = useHashRoute()
  const { items: completed, toggle: toggleComplete } = useLocalStorageSet('atl-completed-modules')
  const { items: completedLabs, toggle: toggleLab } = useLocalStorageSet('atl-completed-labs')
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen((current) => !current)
      }
      if (event.key === 'Escape') {
        setSearchOpen(false)
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const activeModule = modules.find((item) => item.id === route)
  const activeResource = resourcePages.find((item) => item.id === route)
  const activeLab = labs.find((item) => item.id === route)
  const markdown = activeModule?.markdown ?? activeResource?.markdown ?? ''
  const headings = markdown && route !== 'projects' ? extractHeadings(markdown).slice(0, 12) : []

  function go(next: string) {
    navigate(next)
    setMenuOpen(false)
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button type="button" className="mobile-menu" onClick={() => setMenuOpen(true)} aria-label="打开课程目录" aria-expanded={menuOpen} aria-controls="course-navigation">
          <List size={22} />
        </button>
        <a className="brand" href="#/overview" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark"><Command size={20} weight="bold" /></span>
          <span><strong>EDGE SYSTEMS</strong><small>Atlassian 技术路线实验室</small></span>
        </a>
        <div className="topbar-context">
          <span>学习工作台</span><CaretRight size={12} aria-hidden />
          <strong>{activeModule?.title ?? activeResource?.title ?? activeLab?.title ?? (route === 'labs' ? '实验目录' : '路线总览')}</strong>
        </div>
        <div className="topbar-actions">
          <button type="button" className="search-trigger" aria-label="搜索模块、实验与项目" onClick={() => setSearchOpen(true)}>
            <MagnifyingGlass size={17} />
            <span>搜索课程</span>
            <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
          </button>
          <button type="button" className="icon-button" onClick={toggleTheme} aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}>
            {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <a className="icon-button repo-button" href="https://github.com/free2way/atl" target="_blank" rel="noreferrer" aria-label="打开 GitHub 仓库">
            <GithubLogo size={20} />
          </a>
          {onLogout && <button type="button" className="icon-button" onClick={onLogout} disabled={signingOut} aria-label="退出登录">
            <SignOut size={20} />
          </button>}
        </div>
      </header>

      <div className={`workspace ${headings.length ? 'has-toc' : ''}`}>
        {menuOpen && <button type="button" className="nav-scrim" onClick={() => setMenuOpen(false)} aria-label="关闭课程目录" />}
        <aside id="course-navigation" className={`course-nav ${menuOpen ? 'is-open' : ''}`}>
          <div className="mobile-nav-head">
            <span>课程目录</span>
            <button type="button" className="icon-button" onClick={() => setMenuOpen(false)} aria-label="关闭课程目录"><X size={20} /></button>
          </div>
          <nav aria-label="课程导航">
            <p className="nav-label">工作台</p>
            <NavButton active={route === 'overview'} icon={<BookOpen size={18} />} onClick={() => go('overview')}>路线总览</NavButton>
            <NavButton active={route === 'labs' || Boolean(activeLab)} icon={<TerminalWindow size={18} />} onClick={() => go('labs')}>实验目录</NavButton>
            <NavButton active={route === 'projects' || route.startsWith('project-')} icon={<GitBranch size={18} />} onClick={() => go('projects')}>落地项目实践</NavButton>
          </nav>
          <ProgressSummary completed={modules.filter((item) => completed.has(item.id)).length} total={modules.length} labProgress={`${labs.filter((item) => completedLabs.has(item.id)).length}/${labs.length}`} />
          <nav aria-label="模块与课程资料">
            {['视频核心路线', '进阶路线'].map((label, index) => <div key={label}>
              <p className="nav-label">{label}</p>
              <div className="module-list">
              {modules.filter((item) => index === 0 ? item.number < 12 : item.number >= 12).map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={route === item.id ? 'active' : ''}
                  aria-current={route === item.id ? 'page' : undefined}
                  onClick={() => go(item.id)}
                >
                  <span className="module-number">{String(item.number).padStart(2, '0')}</span>
                  <span>{item.title}</span>
                  {completed.has(item.id) ? <CheckCircle className="completed-icon" size={17} weight="fill" /> : null}
                </button>
              ))}
              </div>
            </div>)}
            <p className="nav-label">项目与资料</p>
            {resourcePages.filter((item) => item.id !== 'projects' && !item.id.startsWith('project-')).map((item) => (
              <NavButton key={item.id} active={route === item.id} onClick={() => go(item.id)}>{item.title}</NavButton>
            ))}
          </nav>
        </aside>

        <main className="main-content" id="course-main">
          {route === 'labs' ? (
            <LabCatalog course={course} completed={completedLabs} navigate={go} />
          ) : activeLab ? (
            <LabDetail key={activeLab.id} lab={activeLab} completed={completedLabs.has(activeLab.id)} toggleComplete={() => toggleLab(activeLab.id)} navigate={go} />
          ) : activeModule ? (
            <ModulePage module={activeModule} course={course} completed={completed.has(activeModule.id)} toggleComplete={() => toggleComplete(activeModule.id)} navigate={go} />
          ) : activeResource ? (
            <ResourcePage resource={activeResource} projectPages={resourcePages.filter((item) => item.id.startsWith('project-'))} navigate={go} />
          ) : <OverviewPage course={course} navigate={go} completed={completed} />}
        </main>

        {headings.length > 0 && (
          <aside className="toc" aria-label="本页目录">
            <p>本页内容</p>
            {headings.map((heading) => (
              <a
                key={`${heading.id}-${heading.level}`}
                className={heading.level === 3 ? 'toc-sub' : ''}
                href={`#${heading.id}`}
                onClick={(event) => { event.preventDefault(); scrollToHeading(heading.id) }}
              >{heading.text}</a>
            ))}
          </aside>
        )}
      </div>

      {searchOpen && <SearchDialog documents={searchDocuments} onClose={() => setSearchOpen(false)} navigate={go} />}
    </div>
  )
}
function ProgressSummary({ completed, total, labProgress }: { completed: number; total: number; labProgress: string }) {
  const percentage = Math.round((completed / total) * 100)
  return (
    <div className="progress-summary">
      <div><span>模块进度</span><strong>{completed}/{total}</strong></div>
      <div className="progress-track" aria-label={`课程完成 ${percentage}%`}><span style={{ width: `${percentage}%` }} /></div>
      <div className="lab-progress"><span>实验进度</span><strong>{labProgress}</strong></div>
    </div>
  )
}
function NavButton({ active, icon, children, onClick }: { active: boolean; icon?: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
  return <button type="button" className={`nav-button ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={onClick}>{icon}{children}</button>
}

function OverviewPage({ course, navigate, completed }: { course: Course; navigate: (id: string) => void; completed: Set<string> }) {
  const { modules, labs, overviewMarkdown, resourcePages } = course
  const nextModule = modules.find((item) => !completed.has(item.id)) ?? modules[0]
  const projects = resourcePages.filter((item) => item.id.startsWith('project-'))
  return (
    <div className="overview-page">
      <section className="overview-hero">
        <img className="hero-photo" src={datacenter} alt="" fetchPriority="high" />
        <div className="hero-copy">
          <p className="hero-kicker">边缘平台工程</p>
          <h1>从服务申请到<br />全球边缘流量</h1>
          <p>从 Open Service Broker 到 Envoy xDS，在本机或 AWS 搭建并运行一套边缘平台。</p>
          <div className="hero-actions">
            <button type="button" className="primary-button" onClick={() => navigate(nextModule.id)}>
              {completed.size ? '继续学习' : '开始学习'}<ArrowRight size={17} />
            </button>
            <button type="button" className="complete-button" onClick={() => navigate('labs')}><TerminalWindow size={17} /> 查看实验</button>
          </div>
        </div>
      </section>

      <section className="course-facts" aria-label="课程概况">
        <div><strong>{modules.length}</strong><span>课程模块</span></div>
        <div><strong>{labs.length}</strong><span>可复现实验</span></div>
        <div><strong>{projects.length}</strong><span>落地项目</span></div>
        <div><strong>02</strong><span>本机 VM 与 AWS</span></div>
      </section>

      <section className="study-home" aria-label="接续学习与项目">
        <article className="next-study">
          <div className="section-heading"><h2>{completed.size ? '接着学' : '从这里开始'}</h2></div>
          <button type="button" className="next-study-link" onClick={() => navigate(nextModule.id)}>
            <span className="study-icon"><Stack size={24} /></span>
            <span><small>MODULE {String(nextModule.number).padStart(2, '0')}</small><strong>{nextModule.title}</strong></span>
            <ArrowRight size={19} />
          </button>
          <p>{nextModule.summary}</p>
        </article>
        <div className="study-projects">
          <div className="section-heading"><h2>项目实践</h2></div>
          {projects.map((project) => <a href={`#/${project.id}`} key={project.id}><GitBranch size={17} /><span>{project.title}</span><ArrowRight size={16} /></a>)}
        </div>
      </section>

      <section className="module-index">
        <div className="section-heading">
          <h2>按依赖顺序完成模块</h2>
          <p>每个模块都有配置、命令、故障注入和可检查的通过条件。</p>
        </div>
        <div className="module-index-groups">
          {['视频核心路线', '进阶路线'].map((label, index) => <section key={label}>
            <h3>{label}</h3>
            <div className="module-index-grid">
          {modules.filter((module) => (module.number < 12) === (index === 0)).map((item) => (
            <button type="button" key={item.id} onClick={() => navigate(item.id)}>
              <span>{String(item.number).padStart(2, '0')}</span>
              <div><strong>{item.title}</strong><small>{item.track} / {item.duration}</small></div>
              {completed.has(item.id) ? <CheckCircle size={20} weight="fill" /> : <ArrowRight size={20} />}
            </button>
          ))}
            </div>
          </section>)}
        </div>
      </section>

      <section className="source-note">
        <MarkdownView markdown={overviewMarkdown} />
      </section>
    </div>
  )
}

function ModulePage({ module, course, completed, toggleComplete, navigate }: { module: ModuleMeta; course: Course; completed: boolean; toggleComplete: () => void; navigate: (id: string) => void }) {
  const { modules, labs } = course
  const previous = modules[module.number - 1]
  const next = modules[module.number + 1]
  return (
    <article className="lesson-page">
      <header className="lesson-header">
        <p>Module {String(module.number).padStart(2, '0')} / {module.track}</p>
        <h1>{module.title}</h1>
        <p className="lesson-summary">{module.summary}</p>
        <div className="lesson-meta">
          <span>{module.duration}</span><span>{module.level}</span><span>{module.labCount} 个 Lab</span>
        </div>
        <button type="button" className={`complete-button ${completed ? 'is-complete' : ''}`} onClick={toggleComplete} aria-pressed={completed}>
          {completed ? <Check size={18} weight="bold" /> : <Circle size={18} />}
          {completed ? '已完成本模块' : '标记为已完成'}
        </button>
      </header>
      <section className="module-lab-links" aria-label="模块实验">
        {labs.filter((lab) => lab.number === module.number).map((lab) => <button key={lab.id} className="complete-button" onClick={() => navigate(lab.id)}><TerminalWindow size={17} /> Lab {lab.code} · {lab.title}</button>)}
      </section>
      <MarkdownView markdown={module.markdown} />
      <footer className="lesson-pager">
        {previous ? <button type="button" onClick={() => navigate(previous.id)}><ArrowLeft size={18} /><span><small>上一模块</small>{previous.title}</span></button> : <span />}
        {next ? <button type="button" className="next" onClick={() => navigate(next.id)}><span><small>下一模块</small>{next.title}</span><ArrowRight size={18} /></button> : <button type="button" className="next" onClick={() => navigate('capstone')}><span><small>完成路线</small>Capstone 项目</span><ArrowRight size={18} /></button>}
      </footer>
    </article>
  )
}

function ResourcePage({ resource, projectPages, navigate }: { resource: Course['resourcePages'][number]; projectPages: Course['resourcePages']; navigate: (id: string) => void }) {
  const { id, title, summary, markdown } = resource
  const projectIndex = id === 'projects'
  return (
    <article className="lesson-page resource-page">
      <header className="lesson-header">
        {id.startsWith('project-') && <button className="back-link" type="button" onClick={() => navigate('projects')}><ArrowLeft size={16} /> 落地项目实践</button>}
        <h1>{title}</h1>
        <p className="lesson-summary">{summary}</p>
      </header>
      {projectIndex && <div className="project-index">
        {projectPages.map((project) => <a href={`#/${project.id}`} key={project.id}>
          <span className="study-icon">{project.id === 'project-release-platform' ? <GitBranch size={25} /> : <FloppyDisk size={25} />}</span>
          <span><strong>{project.title}</strong><small>{project.summary}</small></span>
          <ArrowRight size={19} />
        </a>)}
      </div>}
      <MarkdownView markdown={projectIndex ? markdown.slice(markdown.indexOf('## 交付记录模板')) : markdown} />
    </article>
  )
}

function SearchDialog({ documents, onClose, navigate }: { documents: SearchDocument[]; onClose: () => void; navigate: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    inputRef.current?.focus()
    return () => dialog?.close()
  }, [])

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return documents.slice(0, 6)
    return documents
      .map((doc) => ({ ...doc, score: normalized.split(/\s+/).reduce((score, term) => score + (doc.text.toLowerCase().includes(term) ? 1 : 0), 0) }))
      .filter((doc) => doc.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
  }, [query, documents])

  function select(id: string) {
    navigate(id)
    onClose()
  }

  return (
    <dialog ref={dialogRef} className="search-overlay" aria-label="搜索课程"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="search-dialog">
        <div className="search-input-wrap">
          <MagnifyingGlass size={21} />
          <input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索 Envoy、幂等、NACK、CloudFormation..." aria-label="搜索课程内容" />
          <button type="button" className="icon-button" onClick={onClose} aria-label="关闭搜索"><X size={19} /></button>
        </div>
        <div className="search-results">
          {results.length ? results.map((result) => (
            <button type="button" key={result.id} onClick={() => select(result.id)}>
              <span>{result.group}</span>
              <strong>{result.title}</strong>
              <p>{result.summary}</p>
              <ArrowRight size={18} />
            </button>
          )) : (
            <div className="search-empty"><MagnifyingGlass size={30} /><strong>没有匹配结果</strong><p>试试 “xDS”、“SQS” 或 “限流”。</p></div>
          )}
        </div>
      </div>
    </dialog>
  )
}
