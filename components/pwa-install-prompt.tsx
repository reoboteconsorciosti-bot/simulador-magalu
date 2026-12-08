'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Download, Share, WifiOff, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

// Evento do Chrome/Edge que permite abrir a instalação a partir de um botão nosso
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'm3a-install-dismissed-at'
const DISMISS_DAYS = 7

// Mesmo critério do registro do service worker: só oferece instalar onde o offline está ligado
const pwaEnabled =
  process.env.NODE_ENV === 'production' || process.env.NEXT_PUBLIC_PWA_DEV === '1'

function isInstalled() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function wasDismissedRecently() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY))
    return at > 0 && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000
  } catch {
    return false
  }
}

function isIosSafari() {
  const ua = navigator.userAgent
  const isIos = /iphone|ipad|ipod/i.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
  return isIos && /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua)
}

export function PwaInstallPrompt() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIosHelp, setShowIosHelp] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!pwaEnabled || isInstalled() || wasDismissedRecently()) return

    const onBeforeInstall = (event: Event) => {
      // Segura o aviso padrão do navegador para mostrar o nosso
      event.preventDefault()
      setInstallEvent(event as BeforeInstallPromptEvent)
      setVisible(true)
    }
    const onInstalled = () => {
      setVisible(false)
      setInstallEvent(null)
      toast.success('Método 3A instalado! Agora ele também funciona sem internet.')
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)

    // iPhone/iPad não têm botão de instalar: mostra o caminho pelo menu Compartilhar
    if (isIosSafari()) {
      setShowIosHelp(true)
      setVisible(true)
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const dismiss = () => {
    setVisible(false)
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()))
    } catch {}
  }

  const install = async () => {
    if (!installEvent) return
    await installEvent.prompt()
    const choice = await installEvent.userChoice
    // O evento só pode ser usado uma vez
    setInstallEvent(null)
    if (choice.outcome === 'accepted') setVisible(false)
    else dismiss()
  }

  if (!visible || (!installEvent && !showIosHelp)) return null

  return (
    <div
      role="dialog"
      aria-labelledby="pwa-install-title"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:mx-0"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Fechar"
        className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-4 pr-6">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-lg">
          <WifiOff className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h2 id="pwa-install-title" className="text-base font-extrabold tracking-tight text-foreground">
            Instale o Método 3A
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Com o aplicativo instalado, você faz simulações <strong className="font-semibold text-foreground">mesmo sem internet</strong>, direto do seu computador ou celular.
          </p>
        </div>
      </div>

      {installEvent ? (
        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={dismiss}>
            Agora não
          </Button>
          <Button onClick={install} className="bg-blue-600 font-bold text-white hover:bg-blue-700">
            <Download className="h-4 w-4" />
            Instalar aplicativo
          </Button>
        </div>
      ) : (
        <p className="mt-4 flex items-start gap-2 rounded-lg bg-accent/60 p-3 text-sm text-foreground">
          <Share className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            No iPhone ou iPad: toque em <strong className="font-semibold">Compartilhar</strong> e depois em{' '}
            <strong className="font-semibold">Adicionar à Tela de Início</strong>.
          </span>
        </p>
      )}
    </div>
  )
}
