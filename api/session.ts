import { sessionRoute } from '../server/routes.js'

export function GET(request: Request) {
  return sessionRoute(request)
}

export function POST(request: Request) {
  return sessionRoute(request)
}

export function DELETE(request: Request) {
  return sessionRoute(request)
}
