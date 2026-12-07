import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../types'
import {
  buildClearSessionCookie,
  buildSessionCookie,
  parseCookieValue,
  SESSION_COOKIE_NAME,
  signAdminJwt,
  verifyAdminJwt,
} from '../lib/jwt'
import { verifyPassword } from '../lib/password'

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(200),
})

export const authRoutes = new Hono<AppEnv>()

authRoutes.post('/login', async (c) => {
  const secret = c.env.JWT_SECRET
  if (!secret || secret.length < 16) {
    return c.json({ error: 'Server auth configuration error.' }, 500)
  }

  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400)
  }

  const parsed = loginSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Email et mot de passe requis.' }, 400)
  }

  const email = parsed.data.email.toLowerCase()
  const user = await c.env.DB.prepare(
    'SELECT id, email, password_hash, role FROM admin_users WHERE lower(email) = ? LIMIT 1',
  )
    .bind(email)
    .first<{ id: string; email: string; password_hash: string; role: string }>()

  if (!user || user.role !== 'admin') {
    return c.json({ error: 'Identifiants invalides.' }, 401)
  }

  const valid = await verifyPassword(parsed.data.password, user.password_hash)
  if (!valid) {
    return c.json({ error: 'Identifiants invalides.' }, 401)
  }

  const token = await signAdminJwt({ sub: user.id, email: user.email }, secret)
  c.header('Set-Cookie', buildSessionCookie(token))

  return c.json({
    ok: true,
    admin: {
      id: user.id,
      email: user.email,
      role: 'admin' as const,
    },
  })
})

authRoutes.post('/logout', (c) => {
  c.header('Set-Cookie', buildClearSessionCookie())
  return c.json({ ok: true })
})

authRoutes.get('/me', async (c) => {
  const secret = c.env.JWT_SECRET
  if (!secret || secret.length < 16) {
    return c.json({ authenticated: false }, 401)
  }

  const token = parseCookieValue(c.req.header('cookie'), SESSION_COOKIE_NAME)
  if (!token) {
    return c.json({ authenticated: false }, 401)
  }

  const admin = await verifyAdminJwt(token, secret)
  if (!admin) {
    return c.json({ authenticated: false }, 401)
  }

  return c.json({
    authenticated: true,
    admin: {
      id: admin.sub,
      email: admin.email,
      role: admin.role,
    },
  })
})
