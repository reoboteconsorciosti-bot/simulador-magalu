/*
 * Service worker do Simulador Método 3A (PWA / uso offline).
 *
 * O que ele faz:
 *  - Telas (HTML): busca na rede primeiro e guarda uma cópia; sem rede, serve a cópia.
 *  - Navegação interna do Next (RSC): rede primeiro; sem rede, usa a cópia guardada.
 *    Se não houver cópia, a resposta falha e o Next recarrega a tela inteira (que vem do cache).
 *  - Arquivos do app (/_next/static): cache primeiro (em produção os nomes mudam a cada build).
 *  - Imagens: cache, atualizando em segundo plano.
 *
 * Acesso: a cópia offline só vale por OFFLINE_MAX_AGE_MS depois do último acesso online
 * autorizado. Se o servidor negar o acesso (404/401/403) numa tela do app, tudo é apagado.
 */

const VERSION = 'v1'
const PREFIX = 'm3a-'
const PAGES = `${PREFIX}pages-${VERSION}`
const RSC = `${PREFIX}rsc-${VERSION}`
const STATIC = `${PREFIX}static-${VERSION}`
const MEDIA = `${PREFIX}media-${VERSION}`
const META = `${PREFIX}meta-${VERSION}`
const ALL_CACHES = [PAGES, RSC, STATIC, MEDIA, META]

const START_URL = '/dashboard/simulacao'
// Telas guardadas para uso offline (as mesmas do menu)
const APP_ROUTES = [
  '/dashboard/simulacao',
  '/dashboard/alavancagem-financeira',
  '/dashboard/alavancagem-patrimonial',
  '/dashboard/aposentadoria',
  '/dashboard/simulacoes',
]
const EXTRA_MEDIA = [
  '/manifest.webmanifest',
  '/icons/pwa-192.png',
  '/icons/pwa-512.png',
  '/favicon/reobote_favicon_v4.png',
]

const DAY = 24 * 60 * 60 * 1000
const OFFLINE_MAX_AGE_MS = 7 * DAY // mesma duração da sessão de login
const WARM_INTERVAL_MS = 10 * 60 * 1000
const NETWORK_TIMEOUT_MS = 4000
const STATIC_MAX_ENTRIES = 400
const STATIC_KEEP_ENTRIES = 250

// Em desenvolvimento os arquivos do app não têm nome versionado: usa rede primeiro
const DEV_MODE = new URL(self.location.href).searchParams.get('dev') === '1'

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names.filter((n) => n.startsWith(PREFIX) && !ALL_CACHES.includes(n)).map((n) => caches.delete(n))
      )
      await self.clients.claim()
    })()
  )
})

self.addEventListener('message', (event) => {
  const type = event.data && event.data.type
  if (type === 'warm') {
    const assets = Array.isArray(event.data.assets) ? event.data.assets : []
    event.waitUntil(
      (async () => {
        await cacheStaticList(assets)
        await warm({ force: false })
      })().catch(() => {})
    )
  }
  if (type === 'clear') event.waitUntil(revokeAccess())
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)

  // Imagens de outros sites (ex.: fotos do Unsplash)
  if (url.origin !== self.location.origin) {
    if (req.destination === 'image') event.respondWith(cacheFirst(req, MEDIA))
    return
  }

  if (url.pathname === '/sw.js' || url.pathname.startsWith('/auth') || url.pathname.startsWith('/_vercel')) return

  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(DEV_MODE ? networkFirst(req, STATIC) : cacheFirst(req, STATIC))
    return
  }

  if (req.mode === 'navigate') {
    event.respondWith(handleNavigation(event, url))
    return
  }

  if (req.headers.get('rsc') === '1') {
    event.respondWith(handleRsc(req, url))
    return
  }

  if (url.pathname.startsWith('/_next/')) return

  if (req.destination === 'image' || /\.(png|jpe?g|gif|svg|webp|ico|webmanifest)$/i.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event, req, MEDIA))
  }
})

/* ----------------------------- utilidades ----------------------------- */

function normalizePath(pathname) {
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
}

function isHtml(res) {
  return (res.headers.get('content-type') || '').includes('text/html')
}

function isDenied(res) {
  return res.status === 401 || res.status === 403 || res.status === 404
}

async function getMeta(key) {
  try {
    const cache = await caches.open(META)
    const res = await cache.match(`/__m3a/meta/${key}`)
    return res ? await res.json() : null
  } catch {
    return null
  }
}

async function setMeta(key, value) {
  try {
    const cache = await caches.open(META)
    await cache.put(
      `/__m3a/meta/${key}`,
      new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } })
    )
  } catch {}
}

async function markOnline() {
  await setMeta('lastOnline', Date.now())
}

// A cópia offline só pode ser usada dentro do prazo desde o último acesso online autorizado
async function offlineAllowed() {
  const last = await getMeta('lastOnline')
  return typeof last === 'number' && Date.now() - last <= OFFLINE_MAX_AGE_MS
}

async function revokeAccess() {
  await Promise.all([caches.delete(PAGES), caches.delete(RSC), caches.delete(META)])
}

async function safePut(cacheName, key, res) {
  try {
    const cache = await caches.open(cacheName)
    await cache.put(key, res)
  } catch {}
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(req, { ignoreVary: true })
  if (cached) return cached
  const res = await fetch(req)
  if (res.ok || res.type === 'opaque') safePut(cacheName, req, res.clone())
  return res
}

async function networkFirst(req, cacheName) {
  try {
    const res = await fetch(req)
    if (res.ok) safePut(cacheName, req, res.clone())
    return res
  } catch (err) {
    const cache = await caches.open(cacheName)
    const cached = await cache.match(req, { ignoreVary: true })
    if (cached) return cached
    throw err
  }
}

async function staleWhileRevalidate(event, req, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(req, { ignoreVary: true })
  const network = fetch(req)
    .then((res) => {
      if (res.ok) safePut(cacheName, req, res.clone())
      return res
    })
    .catch(() => null)
  if (cached) {
    event.waitUntil(network)
    return cached
  }
  const res = await network
  return res || Response.error()
}

/* ------------------------------- telas -------------------------------- */

async function handleNavigation(event, url) {
  const path = normalizePath(url.pathname)
  const isAppRoute = APP_ROUTES.includes(path)

  const allowed = await offlineAllowed()
  const cached = isAppRoute && allowed ? await (await caches.open(PAGES)).match(path) : undefined

  const network = fetch(event.request).then(async (res) => {
    if (isAppRoute || path === '/') {
      if (isDenied(res)) {
        // Servidor negou o acesso (sessão expirada, usuário desativado, logout): apaga a cópia offline
        await revokeAccess()
      } else if (isAppRoute && res.ok && isHtml(res)) {
        // Guarda a cópia em segundo plano, sem atrasar a exibição da tela
        event.waitUntil(storeNavigation(res.clone(), path).catch(() => {}))
      }
    }
    return res
  })

  if (cached) {
    // Rede lenta ou sem rede: não deixa a pessoa esperando se já existe cópia
    const winner = await Promise.race([
      network.catch(() => null),
      new Promise((resolve) => setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS)),
    ])
    if (winner) return winner
    event.waitUntil(network.catch(() => {}))
    return cached
  }

  try {
    return await network
  } catch {
    return offlineFallback(path, allowed)
  }
}

async function storeNavigation(res, path) {
  const html = await res.clone().text()
  await safePut(PAGES, path, res)
  await markOnline()

  // Build novo (arquivos que ainda não estão guardados) ou aquecimento vencido: atualiza tudo
  const assets = extractStaticAssets(html)
  const staticCache = await caches.open(STATIC)
  let newBuild = false
  for (const asset of assets) {
    if (!(await staticCache.match(asset, { ignoreVary: true }))) {
      newBuild = true
      break
    }
  }
  await cacheAssetsFromHtml(html)
  await warm({ force: newBuild, newBuild })
}

async function offlineFallback(path, allowed) {
  if (allowed && path !== START_URL) {
    const start = await (await caches.open(PAGES)).match(START_URL)
    if (start) return Response.redirect(START_URL, 302)
  }
  return offlinePage(allowed)
}

function offlinePage(allowed) {
  const title = allowed ? 'Sem conexão' : 'Conecte-se para continuar'
  const message = allowed
    ? 'Esta tela ainda não foi guardada neste aparelho. Abra o simulador uma vez com internet para usá-lo offline.'
    : 'O acesso offline deste aparelho expirou ou ainda não foi liberado. Conecte-se à internet e entre no simulador para renovar.'
  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} - Método 3A</title>
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#17212d;color:#f8fafc;font-family:Arial,Helvetica,sans-serif;padding:24px;box-sizing:border-box}
  main{max-width:420px;text-align:center}
  h1{font-size:24px;margin:0 0 12px}
  p{font-size:16px;line-height:1.5;color:#cbd5e1;margin:0 0 24px}
  button{background:#2563eb;color:#fff;border:0;border-radius:10px;padding:12px 24px;font-size:16px;font-weight:700;cursor:pointer}
</style></head>
<body><main><h1>${title}</h1><p>${message}</p><button onclick="location.reload()">Tentar novamente</button></main></body></html>`
  return new Response(html, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } })
}

/* ---------------------- navegação interna (RSC) ----------------------- */

function rscGenericKey(path) {
  return `/__m3a/rsc${path}`
}

function referrerPath(req) {
  try {
    return req.referrer ? normalizePath(new URL(req.referrer).pathname) : null
  } catch {
    return null
  }
}

async function handleRsc(req, url) {
  const path = normalizePath(url.pathname)
  const isAppRoute = APP_ROUTES.includes(path)
  const isPrefetch =
    req.headers.has('next-router-prefetch') || req.headers.has('next-router-segment-prefetch')
  const from = referrerPath(req)
  // Troca de uma tela do menu para outra: a resposta é a mesma, venha de qual tela vier
  const siblingNav = !isPrefetch && isAppRoute && !!from && from !== path && APP_ROUTES.includes(from)

  try {
    const res = await fetch(req)
    if (isAppRoute && isDenied(res)) {
      await revokeAccess()
      return res
    }
    if (res.ok && (res.headers.get('content-type') || '').startsWith('text/x-component')) {
      await safePut(RSC, req, res.clone())
      if (siblingNav) await safePut(RSC, rscGenericKey(path), res.clone())
      if (isAppRoute) await markOnline()
    }
    return res
  } catch {
    if (!(await offlineAllowed())) return Response.error()
    const cache = await caches.open(RSC)
    const exact = await cache.match(req, { ignoreVary: true })
    if (exact) return exact
    if (siblingNav) {
      const generic = await cache.match(rscGenericKey(path))
      if (generic) return generic
    }
    // Sem cópia: o Next recarrega a tela inteira, que é servida pelo cache de telas
    return Response.error()
  }
}

/* ---------------------------- aquecimento ----------------------------- */

function extractStaticAssets(html) {
  const found = html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) || []
  return [...new Set(found.map((u) => u.replace(/&amp;/g, '&')))]
}

function extractImages(html) {
  const out = new Set()
  const re = /<img\b[^>]*?\ssrc="([^"]+)"/g
  let m
  while ((m = re.exec(html))) out.add(m[1].replace(/&amp;/g, '&'))
  return [...out]
}

// Guarda arquivos do app (só os do próprio site, dentro de /_next/static/)
async function cacheStaticList(list) {
  const staticCache = await caches.open(STATIC)
  await Promise.all(
    list.slice(0, 300).map(async (asset) => {
      try {
        const abs = new URL(asset, self.location.origin)
        if (abs.origin !== self.location.origin || !abs.pathname.startsWith('/_next/static/')) return
        if (!DEV_MODE && (await staticCache.match(abs.href, { ignoreVary: true }))) return
        const res = await fetch(abs.href)
        if (res.ok) await staticCache.put(abs.href, res)
      } catch {}
    })
  )
}

async function cacheAssetsFromHtml(html) {
  await cacheStaticList(extractStaticAssets(html))

  const mediaCache = await caches.open(MEDIA)
  await Promise.all(
    extractImages(html).map(async (src) => {
      try {
        const abs = new URL(src, self.location.origin)
        if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return
        const sameOrigin = abs.origin === self.location.origin
        const req = new Request(abs.href, sameOrigin ? {} : { mode: 'no-cors' })
        if (await mediaCache.match(req, { ignoreVary: true })) return
        const res = await fetch(req)
        if (res.ok || res.type === 'opaque') await mediaCache.put(req, res)
      } catch {}
    })
  )
}

async function pruneStatic() {
  try {
    const cache = await caches.open(STATIC)
    const keys = await cache.keys()
    if (keys.length <= STATIC_MAX_ENTRIES) return
    // keys() vem na ordem de inserção: remove os mais antigos
    await Promise.all(keys.slice(0, keys.length - STATIC_KEEP_ENTRIES).map((k) => cache.delete(k)))
  } catch {}
}

let warming = null

// Guarda todas as telas do menu (e seus arquivos) para que funcionem offline
// mesmo que a pessoa ainda não tenha aberto cada uma delas.
function warm({ force, newBuild }) {
  if (warming) return warming
  warming = (async () => {
    const warmedAt = await getMeta('warmedAt')
    if (!force && typeof warmedAt === 'number' && Date.now() - warmedAt < WARM_INTERVAL_MS) return

    // Respostas de navegação do build anterior não servem mais
    if (newBuild) await caches.delete(RSC)

    let ok = 0
    for (const route of APP_ROUTES) {
      try {
        const res = await fetch(route, { credentials: 'same-origin', cache: 'no-store' })
        if (!res.ok || res.redirected || !isHtml(res)) continue
        const html = await res.clone().text()
        await safePut(PAGES, route, res)
        await cacheAssetsFromHtml(html)
        ok++
      } catch {}
    }

    const mediaCache = await caches.open(MEDIA)
    await Promise.all(
      EXTRA_MEDIA.map(async (u) => {
        try {
          if (await mediaCache.match(u, { ignoreVary: true })) return
          const res = await fetch(u)
          if (res.ok) await mediaCache.put(u, res)
        } catch {}
      })
    )

    if (ok > 0) {
      await markOnline()
      await setMeta('warmedAt', Date.now())
    }
    await pruneStatic()
  })().finally(() => {
    warming = null
  })
  return warming
}
