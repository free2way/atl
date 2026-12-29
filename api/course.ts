import { courseRoute } from '../server/routes.js'

export function GET(request: Request) {
  return courseRoute(request)
}
