/**
 * Cloudflare Pages Function — Same-Origin API Proxy (/api/*)
 *
 * Forwards all `/api/*` requests and `Cookie` / `Set-Cookie` headers server-side
 * to the ALYRIA Cloudflare Worker (`env.API_URL`), keeping HttpOnly auth cookies
 * strictly first-party in Instagram/Facebook in-app browsers and Safari.
 */

interface PagesProxyEnv {
  API_URL: string
}

interface PagesFunctionContext {
  request: Request
  env: PagesProxyEnv
  params: { path?: string | string[] }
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

export const onRequest = async (context: PagesFunctionContext): Promise<Response> => {
  const { request, env } = context

  if (!env.API_URL) {
    return new Response(
      JSON.stringify({ error: 'Pages proxy misconfigured: API_URL is not set.' }),
      {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      },
    )
  }

  const incomingUrl = new URL(request.url)
  const upstreamBase = env.API_URL.replace(/\/+$/, '')
  const targetUrl = `${upstreamBase}${incomingUrl.pathname}${incomingUrl.search}`

  const forwardedHeaders = new Headers()
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
      forwardedHeaders.set(key, value)
    }
  })

  // Preserve original client IP & host for Worker rate limiting and logging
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

  // Stream response body untouched and forward all headers including multiple Set-Cookie headers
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
}
