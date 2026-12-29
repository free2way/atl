import { lazy, Suspense, useEffect, useState } from 'react'
import { parseCourse, type Course, type CourseSources } from './content'
import { LoginPage } from './LoginPage'
import { useTheme } from './hooks'

const Workspace = lazy(() => import('./App'))
const staticPreview = import.meta.env.VITE_STATIC_PREVIEW === 'true'

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/${path}`, { ...init, signal: AbortSignal.timeout(10000) })
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('暂时无法访问课程服务。')
  const body = await response.json()
  if (!response.ok) throw new Error(body.error ?? '暂时无法访问课程服务。')
  return body as T
}

const loadCourse = async () => parseCourse(staticPreview
  ? (await import('./static-course')).default
  : await api<CourseSources>('course'))

export default function CourseEntry() {
  const { theme, toggleTheme } = useTheme()
  const [course, setCourse] = useState<Course | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    let active = true
    async function initialize() {
      try {
        if (staticPreview || (await api<{ username: string | null }>('session')).username) {
          const next = await loadCourse()
          if (active) setCourse(next)
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : '载入失败。')
      } finally {
        if (active) setLoading(false)
      }
    }
    void initialize()
    return () => { active = false }
  }, [attempt])

  async function login(username: string, password: string) {
    await api('session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) })
    setCourse(await loadCourse())
  }

  async function logout() {
    setSigningOut(true)
    setError('')
    try {
      await api('session', { method: 'DELETE' })
      setCourse(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : '退出失败，请重试。')
    } finally {
      setSigningOut(false)
    }
  }

  const loadingMessage = <main className="app-status" role="status">正在载入学习环境…</main>
  if (loading) return loadingMessage
  if (course) return (
    <Suspense fallback={loadingMessage}>
      {error && <p className="app-error" role="alert">{error}</p>}
      <Workspace course={course} onLogout={staticPreview ? undefined : logout} signingOut={signingOut} theme={theme} toggleTheme={toggleTheme} />
    </Suspense>
  )
  if (error) return (
    <main className="app-status">
      <p role="alert">{error}</p>
      <button className="primary-button" onClick={() => { setError(''); setLoading(true); retry((value) => value + 1) }}>重试</button>
    </main>
  )
  return <LoginPage onLogin={login} />
}
