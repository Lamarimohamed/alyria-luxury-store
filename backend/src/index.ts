import { Hono } from 'hono'
import type { AppEnv } from './types'
import { authRoutes } from './routes/auth'
import { mediaRoutes } from './routes/media'
import { publicRoutes } from './routes/public'
import { adminRoutes } from './routes/admin'

const app = new Hono<AppEnv>()

app.get('/api/health', (c) =>
  c.json({
    ok: true,
    service: 'alyria-api',
    timestamp: new Date().toISOString(),
  }),
)

app.route('/api/auth', authRoutes)
app.route('/api/media', mediaRoutes)
app.route('/api/admin', adminRoutes)
app.route('/api', publicRoutes)

app.notFound((c) => c.json({ error: 'Route not found' }, 404))

app.onError((err, c) => {
  console.error('Unhandled Worker error:', err)
  return c.json({ error: 'Internal server error' }, 500)
})

export default app
