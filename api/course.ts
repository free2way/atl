import { courseRoute } from '../server/routes.ts'

export function GET(request: Request) {
  return courseRoute(request)
}
