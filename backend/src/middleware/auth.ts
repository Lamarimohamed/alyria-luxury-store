import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../types'
import { parseCookieValue, SESSION_COOKIE_NAME, verifyAdminJwt } from '../lib/jwt'

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const secret = c.env.JWT_SECRET
  if (!secret || secret.length < 16) {
    return c.json({ error: 'Server auth configuration error.' }, 500)
  }

  const token = parseCookieValue(c.req.header('cookie'), SESSION_COOKIE_NAME)
  if (!token) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  const admin = await verifyAdminJwt(token, secret)
  if (!admin) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  c.set('admin', admin)
  await next()
}
