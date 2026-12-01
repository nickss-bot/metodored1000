"use client"

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { HandWrittenTitle } from '@/components/HandWrittenTitle'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import { Mail, Lock, User, Eye, EyeOff, ArrowRight } from 'lucide-react'

// Erros 502/503/504 do Supabase Auth chegam com message "{}" (o supabase-js
// serializa o objeto Response). Isso costuma ser timeout no envio do e-mail
// de confirmação (SMTP) ou em trigger lento no banco.
function traduzirErroCadastro(err: any): string {
  const status: number | undefined = err?.status
  const msg: string = typeof err?.message === 'string' ? err.message : ''

  if (status && [502, 503, 504].includes(status)) {
    return 'O servidor demorou para responder ao criar a conta (provavelmente no envio do e-mail de confirmação). Verifique sua caixa de entrada ou tente novamente em alguns minutos.'
  }
  if (/already registered|already exists/i.test(msg)) {
    return 'Este e-mail já está cadastrado.'
  }
  if (/rate limit/i.test(msg) || status === 429) {
    return 'Muitas tentativas de cadastro. Aguarde alguns minutos e tente novamente.'
  }
  if (/error sending confirmation email/i.test(msg)) {
    return 'Não foi possível enviar o e-mail de confirmação. Tente novamente mais tarde.'
  }
  if (/database error saving new user/i.test(msg)) {
    return 'Erro ao salvar o usuário no banco de dados. Tente novamente mais tarde.'
  }
  if (/password should be at least/i.test(msg)) {
    return 'A senha deve ter no mínimo 6 caracteres.'
  }
  if (!msg || msg === '{}') {
    return `Erro inesperado ao criar a conta${status ? ` (código ${status})` : ''}. Tente novamente.`
  }
  return msg
}

export default function Cadastro() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    if (formData.password !== formData.confirmPassword) {
      setError('Senhas não conferem')
      setLoading(false)
      return
    }

    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            nome: formData.name
          }
        }
      })

      if (authError) throw authError
      if (!authData.user) throw new Error('Erro ao criar usuário')

      alert('Cadastro realizado com sucesso! Verifique seu e-mail.')
      router.push('/login')
    } catch (err: any) {
      console.error('Erro no cadastro:', err)
      setError(traduzirErroCadastro(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <div className="pt-8 px-4">
        <HandWrittenTitle />
      </div>

      {/* Form Container */}
      <div className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="w-full max-w-md">
          <div className="bg-white/80 backdrop-blur-sm border border-gray-200 rounded-2xl shadow-2xl p-8">
            <h2 className="text-2xl font-bold text-black mb-6 text-center">
              Criar Conta
            </h2>

            {error && (
              <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Nome */}
              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Nome Completo
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    placeholder="Seu nome"
                    className="w-full pl-10 pr-4 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-black placeholder:text-gray-400"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    placeholder="seu@email.com"
                    className="w-full pl-10 pr-4 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-black placeholder:text-gray-400"
                  />
                </div>
              </div>

              {/* Senha */}
              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Senha
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    placeholder="Mínimo 6 caracteres"
                    className="w-full pl-10 pr-12 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-black placeholder:text-gray-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Confirmar Senha */}
              <div>
                <label className="block text-sm font-medium text-black mb-2">
                  Confirmar Senha
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    required
                    placeholder="Confirme sua senha"
                    className="w-full pl-10 pr-12 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-black placeholder:text-gray-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black transition-colors"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading || !mounted}
                className="w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 disabled:opacity-50 transition-all flex items-center justify-center gap-2 mt-6"
              >
                {!mounted ? 'Carregando...' : loading ? 'Criando conta...' : 'Criar Conta'}
                {mounted && !loading && <ArrowRight className="w-5 h-5" />}
              </button>
            </form>

            {/* Login Link */}
            <p className="text-center mt-6 text-black text-sm">
              Já tem conta?{' '}
              <Link href="/login" className="text-black hover:underline font-semibold">
                Faça login
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
