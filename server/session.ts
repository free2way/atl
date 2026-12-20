import { createHash, timingSafeEqual } from 'node:crypto'
import { sealData, unsealData } from 'iron-session'

const cookieName = 'atl_session'
const ttl = 8 * 60 * 60

export function json(data: unknown, status = 200, headers?: Record<string, string>) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } })
}

function config(env: NodeJS.ProcessEnv) {
  const username = env.ATL_ADMIN_USERNAME || 'admin'
  const password = env.ATL_ADMIN_PASSWORD
  const secret = env.ATL_SESSION_SECRET
  return password && secret && secret.length >= 32 ? { username, password, secret } : null
}

function equal(left: string, right: string) {
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(left), digest(right))
}

export async function currentUser(request: Request, env: NodeJS.ProcessEnv) {
  const settings = config(env)
  if (!settings) return null
  const cookie = request.headers.get('cookie')?.split(';').map((item) => item.trim())
    .find((item) => item.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1)
  if (!cookie || cookie.length > 3000) return null
  const session = await unsealData<{ username?: string }>(cookie, { password: settings.secret, ttl }).catch(() => null)
  return session?.username === settings.username ? session.username : null
}

export async function handleSession(request: Request, env: NodeJS.ProcessEnv) {
  const settings = config(env)
  if (!settings) return json({ error: '登录服务尚未配置。' }, 503)
  if (request.method === 'GET') return json({ username: await currentUser(request, env) })
  if (request.method !== 'POST' && request.method !== 'DELETE') return json({ error: '方法不受支持。' }, 405, { Allow: 'GET, POST, DELETE' })

  const url = new URL(request.url)
  if (request.headers.get('origin') !== url.origin) return json({ error: '请求来源无效。' }, 403)
  const attributes = `Path=/; HttpOnly; SameSite=Strict${url.protocol === 'https:' || env.VERCEL ? '; Secure' : ''}`
  if (request.method === 'DELETE') return json({ username: null }, 200, { 'set-cookie': `${cookieName}=; ${attributes}; Max-Age=0` })
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({ error: '需要 JSON 请求。' }, 415)

  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || !('username' in body) || !('password' in body)
    || typeof body.username !== 'string' || typeof body.password !== 'string' || body.username.length > 128 || body.password.length > 256) {
    return json({ error: '请检查用户名和密码格式。' }, 400)
  }
  const validUsername = equal(body.username, settings.username)
  const validPassword = equal(body.password, settings.password)
  if (!validUsername || !validPassword) return json({ error: '用户名或密码错误，请重新输入。' }, 401)
  const seal = await sealData({ username: settings.username }, { password: settings.secret, ttl })
  return json({ username: settings.username }, 200, { 'set-cookie': `${cookieName}=${seal}; ${attributes}; Max-Age=${ttl - 60}` })
}
