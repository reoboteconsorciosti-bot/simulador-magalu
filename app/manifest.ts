import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Método 3A - Reobote Consórcios',
    short_name: 'Método 3A',
    description: 'Sistema de simulação e propostas para Magalu Consórcio',
    lang: 'pt-BR',
    start_url: '/dashboard/simulacao',
    scope: '/',
    display: 'standalone',
    background_color: '#17212d',
    theme_color: '#17212d',
    icons: [
      { src: '/icons/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
