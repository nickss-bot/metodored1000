'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { urlAssinada } from '@/lib/storage'

interface EstadoUrl { origem: string; url: string | null; erro: boolean }

// Troca a URL guardada no banco por uma URL assinada (bucket privado).
export function useUrlAssinada(url: string): { url: string | null; erro: boolean } {
  const [estado, setEstado] = useState<EstadoUrl>({ origem: '', url: null, erro: false })

  useEffect(() => {
    let ativo = true
    urlAssinada(url)
      .then((assinada) => { if (ativo) setEstado({ origem: url, url: assinada, erro: false }) })
      .catch(() => { if (ativo) setEstado({ origem: url, url: null, erro: true }) })
    return () => { ativo = false }
  }, [url])

  return estado.origem === url ? estado : { url: null, erro: false }
}

// Link para um arquivo do storage (abre em nova aba).
export function ArquivoLink({ url, className, children }: { url: string; className?: string; children: ReactNode }) {
  const { url: assinada, erro } = useUrlAssinada(url)
  if (erro) {
    return <span className={`${className ?? ''} opacity-60`} title="Você não tem acesso a este arquivo ou ele foi removido.">{children} (indisponível)</span>
  }
  return (
    <a
      href={assinada ?? undefined}
      aria-disabled={!assinada}
      target="_blank"
      rel="noopener noreferrer"
      className={`${className ?? ''} ${assinada ? '' : 'pointer-events-none opacity-60'}`}
    >
      {children}
    </a>
  )
}

// Imagem do storage; ao clicar, abre o arquivo original em nova aba.
export function ArquivoImagem({ url, alt, className, children }: { url: string; alt: string; className?: string; children?: ReactNode }) {
  const { url: assinada, erro } = useUrlAssinada(url)
  if (erro) {
    return <div className={`${className ?? ''} flex items-center justify-center bg-gray-100 dark:bg-zinc-800 text-xs text-gray-400`}>Imagem indisponível</div>
  }
  if (!assinada) return <div className={`${className ?? ''} min-h-20 animate-pulse bg-gray-100 dark:bg-zinc-800`} />
  return (
    <a href={assinada} target="_blank" rel="noopener noreferrer" className="block">
      {/* eslint-disable-next-line @next/next/no-img-element -- URL assinada e temporária; não passa pelo otimizador */}
      <img src={assinada} alt={alt} className={className} />
      {children}
    </a>
  )
}
