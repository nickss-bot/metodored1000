"use client"

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { HandWrittenTitle } from '@/components/HandWrittenTitle'
import { CheckCircle2, XCircle, ArrowRight } from 'lucide-react'

export default function Confirmado() {
  const [status, setStatus] = useState<'checking' | 'success' | 'error'>('checking')

  useEffect(() => {
    // O Supabase retorna o resultado da confirmação na URL (hash ou query string).
    // Se vier algum parâmetro de erro, avisamos o usuário; caso contrário,
    // consideramos que a confirmação foi bem-sucedida.
    const hash = window.location.hash
    const search = window.location.search
    const hasError = hash.includes('error') || search.includes('error')
    setStatus(hasError ? 'error' : 'success')
  }, [])

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="pt-8 px-4">
        <HandWrittenTitle />
      </div>

      <div className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="w-full max-w-md">
          <div className="bg-white/80 backdrop-blur-sm border border-gray-200 rounded-2xl shadow-2xl p-8 text-center">
            {status === 'checking' && (
              <p className="text-gray-500">Verificando confirmação...</p>
            )}

            {status === 'success' && (
              <>
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-50">
                  <CheckCircle2 className="w-7 h-7 text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-black mb-3">
                  E-mail confirmado com sucesso!
                </h2>
                <p className="text-gray-600 leading-relaxed">
                  Sua conta foi ativada. Agora você já pode acessar a
                  plataforma normalmente.
                </p>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 mt-6 w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 transition-all"
                >
                  Ir para o login
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </>
            )}

            {status === 'error' && (
              <>
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
                  <XCircle className="w-7 h-7 text-red-600" />
                </div>
                <h2 className="text-2xl font-bold text-black mb-3">
                  Não foi possível confirmar seu e-mail
                </h2>
                <p className="text-gray-600 leading-relaxed">
                  Esse link pode ter expirado ou já ter sido usado. Tente
                  fazer login normalmente ou cadastre-se novamente.
                </p>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 mt-6 w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 transition-all"
                >
                  Ir para o login
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
