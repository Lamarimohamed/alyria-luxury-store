/**
 * Cloudflare Worker entrypoint for the ALYRIA storefront deployment.
 *
 * - Proxies all `/api/*` requests and `Cookie` / `Set-Cookie` headers server-side
 *   to `env.API_URL` (keeping HttpOnly auth cookies strictly first-party in
 *   Instagram/Facebook in-app browsers and Safari).
 * - Serves the Vite SPA static bundle (`dist/`) via `env.ASSETS`.
 */

interface FetcherLike {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>
}

interface StorefrontWorkerEnv {
  ASSETS: FetcherLike
  API_URL?: string
}

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
])

export default {
  async fetch(request: Request, env: StorefrontWorkerEnv): Promise<Response> {
    const incomingUrl = new URL(request.url)

    if (!incomingUrl.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request)
    }

    const upstreamBase = (env.API_URL || 'https://alyria-api.lamarimohamed92.workers.dev').replace(
      /\/+$/,
      '',
    )
    const targetUrl = `${upstreamBase}${incomingUrl.pathname}${incomingUrl.search}`

    const forwardedHeaders = new Headers()
    request.headers.forEach((value, key) => {
      if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
        forwardedHeaders.set(key, value)
      }
    })

    const clientIp = request.headers.get('cf-connecting-ip')
    if (clientIp) {
      forwardedHeaders.set('x-forwarded-for', clientIp)
      forwardedHeaders.set('x-real-ip', clientIp)
    }
    forwardedHeaders.set('x-forwarded-host', incomingUrl.host)
    forwardedHeaders.set('x-forwarded-proto', incomingUrl.protocol.replace(':', ''))

    const method = request.method.toUpperCase()
    const hasBody = method !== 'GET' && method !== 'HEAD'

    const upstreamResponse = await fetch(targetUrl, {
      method,
      headers: forwardedHeaders,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    })

    const responseHeaders = new Headers()
    upstreamResponse.headers.forEach((value, key) => {
      if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
        responseHeaders.append(key, value)
      }
    })

    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    })
  },
}
