import { useState, type FormEvent } from 'react'
import { ArrowRight, Command, Eye, EyeSlash } from '@phosphor-icons/react'
import datacenter from './assets/edge-datacenter.jpg'

type LoginPageProps = {
  onLogin: (username: string, password: string) => Promise<void>
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError('')
    try {
      await onLogin(username.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请重试。')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-intro">
        <img className="hero-photo" src={datacenter} alt="" fetchPriority="high" />
        <div className="login-brand"><span className="brand-mark"><Command size={20} weight="bold" /></span> EDGE SYSTEMS LAB</div>
        <div className="login-story">
          <h2>边缘平台工程实验室</h2>
          <p>在本机 VM 或 AWS 练习 Envoy 发布、流量灰度与故障恢复。</p>
        </div>
      </section>

      <section className="login-form-panel" aria-labelledby="login-title">
        <h1 id="login-title">登录学习环境</h1>
        <p>使用课程账号登录。</p>
        <form onSubmit={submit}>
          <label htmlFor="username">用户名</label>
          <input
            id="username"
            name="username"
            autoComplete="username"
            value={username}
            onChange={(event) => { setUsername(event.target.value); setError('') }}
            placeholder="请输入用户名"
            required
            autoFocus
          />
          <label htmlFor="password">密码</label>
          <div className="password-field">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => { setPassword(event.target.value); setError('') }}
              placeholder="请输入密码"
              required
            />
            <button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? '隐藏密码' : '显示密码'}>
              {showPassword ? <EyeSlash size={19} /> : <Eye size={19} />}
            </button>
          </div>
          <div className="login-error" role="alert" aria-live="polite">{error}</div>
          <button type="submit" className="login-submit" disabled={pending}>{pending ? '正在登录…' : '进入实验室'} <ArrowRight size={18} /></button>
        </form>
      </section>
    </main>
  )
}
