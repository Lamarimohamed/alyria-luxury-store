import { Hono } from 'hono'
import type { AppEnv } from '../types'

export const mediaRoutes = new Hono<AppEnv>()

mediaRoutes.get('/*', async (c) => {
  const rawPath = c.req.path.replace(/^\/api\/media\/?/, '')
  let key: string
  try {
    key = decodeURIComponent(rawPath)
  } catch {
    return c.json({ error: 'Invalid media path.' }, 400)
  }

  if (!key || key.startsWith('/') || key.includes('..') || key.includes('\\')) {
    return c.json({ error: 'Invalid media key.' }, 400)
  }

  const object = await c.env.MEDIA_BUCKET.get(key)
  if (!object) {
    return c.json({ error: 'Not found' }, 404)
  }

  const ifNoneMatch = c.req.header('if-none-match')
  if (ifNoneMatch && ifNoneMatch === object.httpEtag) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: object.httpEtag,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  }

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set('ETag', object.httpEtag)
  headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/octet-stream')
  }

  return new Response(object.body, { status: 200, headers })
})
