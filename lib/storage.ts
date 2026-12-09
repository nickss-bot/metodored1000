import { supabase } from './supabase'

const BUCKET = 'redacoes'

// O banco guarda a URL "pública" do arquivo. Com o bucket privado esse
// link não abre mais, então extraímos o caminho do arquivo e geramos uma
// URL assinada, válida por pouco tempo, só para quem tem permissão.
const PADRAO_URL = new RegExp(`/storage/v1/object/(?:public|sign|authenticated)/${BUCKET}/([^?#]+)`)

export function caminhoDoArquivo(url: string): string | null {
  const m = url.match(PADRAO_URL)
  return m ? decodeURIComponent(m[1]) : null
}

const VALIDADE_SEGUNDOS = 60 * 60
const cache = new Map<string, { url: string; expira: number }>()

export async function urlAssinada(url: string): Promise<string> {
  const caminho = caminhoDoArquivo(url)
  if (!caminho) return url

  const emCache = cache.get(caminho)
  if (emCache && emCache.expira > Date.now()) return emCache.url

  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(caminho, VALIDADE_SEGUNDOS)
  if (error || !data) throw error ?? new Error('Não foi possível abrir o arquivo.')

  // Renova 5 minutos antes de expirar.
  cache.set(caminho, { url: data.signedUrl, expira: Date.now() + (VALIDADE_SEGUNDOS - 300) * 1000 })
  return data.signedUrl
}
