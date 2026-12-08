'use client'

import { useEffect } from 'react'

const SW_URL = '/sw.js'

// Em desenvolvimento o PWA fica desligado, para o cache não atrapalhar as alterações.
// Para testar o modo offline no `npm run dev`, defina NEXT_PUBLIC_PWA_DEV=1.
const isProduction = process.env.NODE_ENV === 'production'
const devEnabled = process.env.NEXT_PUBLIC_PWA_DEV === '1'

export function PwaRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return

    if (!isProduction && !devEnabled) {
      // Remove um service worker deixado por um teste anterior neste mesmo endereço
      navigator.serviceWorker
        .getRegistrations()
        .then(regs => regs.forEach(reg => reg.unregister()))
        .catch(() => {})
      if ('caches' in window) {
        caches
          .keys()
          .then(names => names.filter(n => n.startsWith('m3a-')).forEach(n => caches.delete(n)))
          .catch(() => {})
      }
      return
    }

    const register = async () => {
      try {
        await navigator.serviceWorker.register(isProduction ? SW_URL : `${SW_URL}?dev=1`, { scope: '/' })
        const ready = await navigator.serviceWorker.ready
        if (!navigator.onLine) return
        // Arquivos que esta tela já carregou (inclusive antes de o service worker assumir)
        const assets = performance
          .getEntriesByType('resource')
          .map(entry => entry.name)
          .filter(name => name.startsWith(`${location.origin}/_next/static/`))
        // Pede para guardar esses arquivos e todas as telas do menu para uso offline
        ready.active?.postMessage({ type: 'warm', assets })
      } catch {
        // Sem service worker o simulador continua funcionando normalmente, só não offline
      }
    }

    if (document.readyState === 'complete') {
      register()
    } else {
      window.addEventListener('load', register, { once: true })
      return () => window.removeEventListener('load', register)
    }
  }, [])

  return null
}
