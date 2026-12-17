"use client"

import { useState } from 'react'
import Link from 'next/link'
import { HandWrittenTitle } from '@/components/HandWrittenTitle'
import { supabase } from '@/lib/supabase'
import { traduzirErro } from '@/lib/erros'
import { Mail, ArrowRight, ArrowLeft, MailCheck } from 'lucide-react'

export default function EsqueciSenha() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [enviado, setEnviado] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      })
      if (resetError) throw resetError
      setEnviado(true)
    } catch (err) {
      console.error('Erro ao solicitar redefinição de senha:', err)
      setError(traduzirErro(err, 'Não foi possível enviar o e-mail de redefinição. Tente novamente.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="pt-8 px-4">
        <HandWrittenTitle />
      </div>

      <div className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="w-full max-w-md">
          <div className="bg-white/80 backdrop-blur-sm border border-gray-200 rounded-2xl shadow-2xl p-8">
            {enviado ? (
              <div className="text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-50">
                  <MailCheck className="w-7 h-7 text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-black mb-3">Verifique seu e-mail</h2>
                <p className="text-gray-600 leading-relaxed">
                  Se existir uma conta com o e-mail <strong className="text-black break-all">{email.trim()}</strong>,
                  você vai receber um link para criar uma nova senha. Confira também a caixa de spam.
                </p>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 mt-6 w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 transition-all"
                >
                  Voltar para o login
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-bold text-black mb-2 text-center">Esqueci minha senha</h2>
                <p className="text-sm text-gray-600 text-center mb-6">
                  Informe o e-mail da sua conta e enviaremos um link para você criar uma nova senha.
                </p>

                {error && (
                  <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">{error}</div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-black mb-2">E-mail</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        autoComplete="email"
                        placeholder="seu@email.com"
                        className="w-full pl-10 pr-4 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-black placeholder:text-gray-400"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                  >
                    {loading ? 'Enviando...' : 'Enviar link'}
                    {!loading && <ArrowRight className="w-5 h-5" />}
                  </button>
                </form>

                <p className="text-center mt-6 text-sm">
                  <Link href="/login" className="inline-flex items-center gap-1 text-black hover:underline font-semibold">
                    <ArrowLeft className="w-4 h-4" />
                    Voltar para o login
                  </Link>
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
