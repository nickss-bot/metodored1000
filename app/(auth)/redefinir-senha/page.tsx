"use client"

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { HandWrittenTitle } from '@/components/HandWrittenTitle'
import { supabase } from '@/lib/supabase'
import { traduzirErro } from '@/lib/erros'
import { Lock, Eye, EyeOff, ArrowRight, CheckCircle2, XCircle } from 'lucide-react'

type Estado = 'verificando' | 'pronto' | 'link-invalido' | 'concluido'

export default function RedefinirSenha() {
  const router = useRouter()
  const [estado, setEstado] = useState<Estado>('verificando')
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    // O link do e-mail traz o token na URL. O cliente do Supabase o lê
    // automaticamente (detectSessionInUrl) e dispara PASSWORD_RECOVERY.
    const url = window.location.hash + window.location.search
    if (/error/.test(url)) {
      setEstado('link-invalido')
      return
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (session && event === 'SIGNED_IN')) {
        setEstado('pronto')
      }
    })

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setEstado('pronto')
      else {
        // Dá um tempo para o cliente processar o token da URL antes de desistir.
        setTimeout(() => {
          supabase.auth.getSession().then(({ data: d }) => {
            setEstado((atual) => (atual === 'verificando' ? (d.session ? 'pronto' : 'link-invalido') : atual))
          })
        }, 2500)
      }
    })

    return () => sub.subscription.unsubscribe()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (senha.length < 6) {
      setError('A senha deve ter no mínimo 6 caracteres.')
      return
    }
    if (senha !== confirmacao) {
      setError('As senhas não conferem.')
      return
    }

    setLoading(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: senha })
      if (updateError) throw updateError
      await supabase.auth.signOut()
      setEstado('concluido')
    } catch (err) {
      console.error('Erro ao redefinir senha:', err)
      setError(traduzirErro(err, 'Não foi possível alterar a senha. Tente novamente.'))
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full pl-10 pr-12 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-black placeholder:text-gray-400'

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="pt-8 px-4">
        <HandWrittenTitle />
      </div>

      <div className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="w-full max-w-md">
          <div className="bg-white/80 backdrop-blur-sm border border-gray-200 rounded-2xl shadow-2xl p-8">
            {estado === 'verificando' && (
              <p className="text-gray-500 text-center">Verificando link...</p>
            )}

            {estado === 'link-invalido' && (
              <div className="text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
                  <XCircle className="w-7 h-7 text-red-600" />
                </div>
                <h2 className="text-2xl font-bold text-black mb-3">Link inválido ou expirado</h2>
                <p className="text-gray-600 leading-relaxed">
                  Este link de redefinição de senha não é mais válido. Solicite um novo link.
                </p>
                <Link
                  href="/esqueci-senha"
                  className="inline-flex items-center justify-center gap-2 mt-6 w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 transition-all"
                >
                  Solicitar novo link
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </div>
            )}

            {estado === 'concluido' && (
              <div className="text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-50">
                  <CheckCircle2 className="w-7 h-7 text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-black mb-3">Senha alterada!</h2>
                <p className="text-gray-600 leading-relaxed">Agora é só entrar com a sua nova senha.</p>
                <button
                  type="button"
                  onClick={() => router.push('/login')}
                  className="inline-flex items-center justify-center gap-2 mt-6 w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 transition-all"
                >
                  Ir para o login
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            )}

            {estado === 'pronto' && (
              <>
                <h2 className="text-2xl font-bold text-black mb-6 text-center">Criar nova senha</h2>

                {error && (
                  <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">{error}</div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-black mb-2">Nova senha</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type={mostrarSenha ? 'text' : 'password'}
                        value={senha}
                        onChange={(e) => setSenha(e.target.value)}
                        required
                        autoComplete="new-password"
                        placeholder="Mínimo de 6 caracteres"
                        className={inputClass}
                      />
                      <button
                        type="button"
                        onClick={() => setMostrarSenha(!mostrarSenha)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black transition-colors"
                      >
                        {mostrarSenha ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-black mb-2">Confirmar nova senha</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type={mostrarSenha ? 'text' : 'password'}
                        value={confirmacao}
                        onChange={(e) => setConfirmacao(e.target.value)}
                        required
                        autoComplete="new-password"
                        placeholder="Repita a nova senha"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                  >
                    {loading ? 'Salvando...' : 'Salvar nova senha'}
                    {!loading && <ArrowRight className="w-5 h-5" />}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
