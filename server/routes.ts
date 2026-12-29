import { readCourse } from './course.js'
import { currentUser, handleSession, json } from './session.js'

export async function sessionRoute(request: Request, env = process.env) {
  return handleSession(request, env)
}

export async function courseRoute(request: Request, env = process.env) {
  if (request.method !== 'GET') return json({ error: '方法不受支持。' }, 405, { Allow: 'GET' })
  if (!await currentUser(request, env)) return json({ error: '请先登录。' }, 401)
  return json(readCourse())
}
