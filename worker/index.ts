/**
 * Cloudflare Worker entrypoint for the ALYRIA storefront deployment.
 *
 * - Routes all `/api/*` requests directly to the `alyria-api` Worker via a
 *   Cloudflare Service Binding (`env.API`) — zero network hop, no error 1042,
 *   and keeps HttpOnly auth cookies strictly first-party in IG/FB in-app browsers.
 * - Serves the Vite SPA static bundle (`dist/`) via `env.ASSETS`.
 */

interface FetcherLike {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>
}

interface StorefrontWorkerEnv {
  ASSETS: FetcherLike
  API: FetcherLike
}

export default {
  async fetch(request: Request, env: StorefrontWorkerEnv): Promise<Response> {
    const incomingUrl = new URL(request.url)

    if (incomingUrl.pathname.startsWith('/api/')) {
      return env.API.fetch(request)
    }

    return env.ASSETS.fetch(request)
  },
}
