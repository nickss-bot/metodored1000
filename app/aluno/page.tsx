'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import {
  FileText, Send, Upload, Type, TrendingUp, Home, BookOpen,
  BarChart3, Calendar, Target, Flame, ChevronDown
} from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

interface Tema {
  id: string
  titulo: string
  descricao: string
  prazo: string
  created_at: string
}

interface Redacao {
  id: string
  tema_id: string
  conteudo_texto: string | null
  arquivo_url: string | null
  status: string
  enviado_em: string
}

interface Correcao {
  redacao_id: string
  nota_c1: number
  nota_c2: number
  nota_c3: number
  nota_c4: number
  nota_c5: number
  nota_total: number
  feedback_c1: string
  feedback_c2: string
  feedback_c3: string
  feedback_c4: string
  feedback_c5: string
}

type ModoEnvio = 'texto' | 'foto' | 'pdf'
type PaginaAtiva = 'inicio' | 'redacoes' | 'temas' | 'desempenho'

export default function AlunoDashboard() {
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  const [userId, setUserId] = useState('')
  const [userName, setUserName] = useState('')
  const [temas, setTemas] = useState<Tema[]>([])
  const [redacoes, setRedacoes] = useState<Redacao[]>([])
  const [correcoes, setCorrecoes] = useState<Correcao[]>([])
  const [loadingTemas, setLoadingTemas] = useState(true)
  const [temaSelecionado, setTemaSelecionado] = useState<Tema | null>(null)
  const [correcaoVisualizada, setCorrecaoVisualizada] = useState<Correcao | null>(null)
  const [modoEnvio, setModoEnvio] = useState<ModoEnvio>('texto')
  const [textoRedacao, setTextoRedacao] = useState('')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [paginaAtiva, setPaginaAtiva] = useState<PaginaAtiva>('inicio')

  useEffect(() => {
    const checkAccess = async () => {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      const { data: userData } = await supabase
        .from('users')
        .select('role, name')
        .eq('id', user.id)
        .single()

      if (userData?.role !== 'aluno') {
        router.push('/professor')
        return
      }

      setUserId(user.id)
      setUserName(userData.name || '')
      setChecking(false)
      fetchTemas(user.id)
      fetchRedacoes(user.id)
    }

    const fetchTemas = async (alunoId: string) => {
      setLoadingTemas(true)

      const { data: vinculo } = await supabase
        .from('professor_aluno')
        .select('professor_id')
        .eq('aluno_id', alunoId)
        .single()

      if (vinculo) {
        const { data, error } = await supabase
          .from('temas')
          .select('*')
          .eq('professor_id', vinculo.professor_id)
          .order('created_at', { ascending: false })

        if (!error && data) {
          setTemas(data)
        }
      }

      setLoadingTemas(false)
    }

    const fetchRedacoes = async (alunoId: string) => {
      const { data, error } = await supabase
        .from('redacoes')
        .select('*')
        .eq('aluno_id', alunoId)

      if (!error && data) {
        setRedacoes(data)

        const redacaoIds = data.map((r) => r.id)
        if (redacaoIds.length > 0) {
          const { data: correcoesData } = await supabase
            .from('correcoes')
            .select('*')
            .in('redacao_id', redacaoIds)

          if (correcoesData) {
            setCorrecoes(correcoesData)
          }
        }
      }
    }

    checkAccess()
  }, [router])

  const jaEnviouRedacao = (temaId: string) => {
    return redacoes.some((r) => r.tema_id === temaId)
  }

  const getRedacaoPorTema = (temaId: string) => {
    return redacoes.find((r) => r.tema_id === temaId)
  }

  const getCorrecaoPorRedacao = (redacaoId: string) => {
    return correcoes.find((c) => c.redacao_id === redacaoId)
  }

  const getTemaPorId = (temaId: string) => {
    return temas.find((t) => t.id === temaId)
  }

  const resetForm = () => {
    setTemaSelecionado(null)
    setTextoRedacao('')
    setArquivo(null)
    setModoEnvio('texto')
    setErro('')
  }

  const handleEnviarRedacao = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!temaSelecionado) return

    setErro('')

    if (modoEnvio === 'texto' && !textoRedacao.trim()) {
      setErro('Escreva sua redação antes de enviar')
      return
    }

    if ((modoEnvio === 'foto' || modoEnvio === 'pdf') && !arquivo) {
      setErro('Selecione um arquivo antes de enviar')
      return
    }

    setEnviando(true)

    try {
      let arquivoUrl: string | null = null

      if (arquivo) {
        const extensao = arquivo.name.split('.').pop()
        const nomeArquivo = `${userId}/${temaSelecionado.id}-${Date.now()}.${extensao}`

        const { error: uploadError } = await supabase.storage
          .from('redacoes')
          .upload(nomeArquivo, arquivo)

        if (uploadError) throw uploadError

        const { data: urlData } = supabase.storage
          .from('redacoes')
          .getPublicUrl(nomeArquivo)

        arquivoUrl = urlData.publicUrl
      }

      const { data, error } = await supabase
        .from('redacoes')
        .insert([
          {
            tema_id: temaSelecionado.id,
            aluno_id: userId,
            conteudo_texto: modoEnvio === 'texto' ? textoRedacao : null,
            arquivo_url: arquivoUrl,
            status: 'aguardando',
          },
        ])
        .select()
        .single()

      if (error) throw error

      setRedacoes([...redacoes, data])
      resetForm()
    } catch (err: any) {
      setErro(err.message)
    } finally {
      setEnviando(false)
    }
  }

  // Dados calculados
  const redacoesCorrigidas = redacoes
    .map((r) => ({ redacao: r, correcao: getCorrecaoPorRedacao(r.id) }))
    .filter((item) => item.correcao)
    .sort((a, b) => new Date(a.redacao.enviado_em).getTime() - new Date(b.redacao.enviado_em).getTime())

  const dadosGrafico = redacoesCorrigidas.map((item) => {
    const tema = getTemaPorId(item.redacao.tema_id)
    return {
      nome: (tema?.titulo.slice(0, 12) + (tema && tema.titulo.length > 12 ? '...' : '')) || 'Tema',
      nota: item.correcao!.nota_total,
      data: item.redacao.enviado_em,
    }
  })

  const mediaAtual = redacoesCorrigidas.length > 0
    ? Math.round(redacoesCorrigidas.reduce((sum, item) => sum + item.correcao!.nota_total, 0) / redacoesCorrigidas.length)
    : 0

  const ultimaCorrecao = redacoesCorrigidas[redacoesCorrigidas.length - 1]

  const mediaCompetencias = redacoesCorrigidas.length > 0 ? {
    c1: Math.round(redacoesCorrigidas.reduce((s, i) => s + i.correcao!.nota_c1, 0) / redacoesCorrigidas.length),
    c2: Math.round(redacoesCorrigidas.reduce((s, i) => s + i.correcao!.nota_c2, 0) / redacoesCorrigidas.length),
    c3: Math.round(redacoesCorrigidas.reduce((s, i) => s + i.correcao!.nota_c3, 0) / redacoesCorrigidas.length),
    c4: Math.round(redacoesCorrigidas.reduce((s, i) => s + i.correcao!.nota_c4, 0) / redacoesCorrigidas.length),
    c5: Math.round(redacoesCorrigidas.reduce((s, i) => s + i.correcao!.nota_c5, 0) / redacoesCorrigidas.length),
  } : { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 }

  const proximoTema = temas.find((t) => !jaEnviouRedacao(t.id))

  // Sequência de estudos: dias distintos em que houve envio de redação, contados a partir de hoje pra trás sem quebrar
  const calcularSequencia = () => {
    if (redacoes.length === 0) return 0

    const diasComEnvio = new Set(
      redacoes.map((r) => new Date(r.enviado_em).toDateString())
    )

    let sequencia = 0
    let dataAtual = new Date()

    while (diasComEnvio.has(dataAtual.toDateString())) {
      sequencia++
      dataAtual.setDate(dataAtual.getDate() - 1)
    }

    return sequencia
  }

  const sequenciaEstudos = calcularSequencia()

  if (checking) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <p className="text-gray-400">Carregando...</p>
      </div>
    )
  }

  const menuItems = [
    { id: 'inicio' as PaginaAtiva, label: 'Início', icon: Home },
    { id: 'redacoes' as PaginaAtiva, label: 'Minhas Redações', icon: FileText },
    { id: 'temas' as PaginaAtiva, label: 'Temas', icon: BookOpen },
    { id: 'desempenho' as PaginaAtiva, label: 'Desempenho', icon: BarChart3 },
  ]

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 bg-white border-r border-gray-200 flex-col fixed h-screen">
<div className="px-3 py-6 border-b border-gray-100 flex items-center">
  <img src="https://i.imgur.com/hAD8vHu.jpeg" alt="Red1000" className="w-full h-auto object-contain" />
</div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon
            const isActive = paginaAtiva === item.id
            return (
              <button
                key={item.id}
                onClick={() => setPaginaAtiva(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            )
          })}
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex-1 md:ml-64">
        {/* Top header */}
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-black">Olá, {userName.split(' ')[0]}! 👋</h2>
            <p className="text-sm text-gray-500">Continue assim! Você está no caminho da sua melhor versão.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-semibold text-sm">
              {userName.charAt(0).toUpperCase()}
            </div>
            <div className="hidden sm:block text-right">
              <p className="text-sm font-semibold text-black">{userName}</p>
            </div>
          </div>
        </header>

        <main className="p-6">
          {paginaAtiva === 'inicio' && (
            <div className="space-y-6">
              {/* Cards de meta e previsão */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 bg-white border border-gray-200 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-bold text-black flex items-center gap-2">
                      <Target className="w-4 h-4 text-blue-700" />
                      Rumo à sua meta
                    </h3>
                  </div>
                  <p className="text-sm text-gray-500 mb-3">Meta: 1000 pontos</p>
                  <div className="w-full bg-gray-100 rounded-full h-3 mb-2">
                    <div
                      className="bg-blue-700 h-3 rounded-full transition-all"
                      style={{ width: `${Math.min((mediaAtual / 1000) * 100, 100)}%` }}
                    />
                  </div>
                  <p className="text-sm text-gray-600">
                    {mediaAtual > 0
                      ? `Você já alcançou ${mediaAtual} de 1000 pontos!`
                      : 'Envie sua primeira redação para começar a acompanhar sua evolução.'}
                  </p>
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-6">
                  <div className="flex items-center gap-2 mb-2">
                    <Flame className="w-5 h-5 text-orange-500" />
                    <h3 className="font-bold text-black text-sm">Sequência de estudos</h3>
                  </div>
                  <p className="text-3xl font-bold text-black">{sequenciaEstudos} {sequenciaEstudos === 1 ? 'dia' : 'dias'}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {sequenciaEstudos > 0 ? 'Bora continuar!' : 'Envie uma redação hoje para começar'}
                  </p>
                </div>
              </div>

              {/* Gráfico e competências */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border border-gray-200 rounded-2xl p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="w-5 h-5 text-blue-700" />
                    <h3 className="font-bold text-black">Evolução das notas</h3>
                  </div>
                  {dadosGrafico.length > 0 ? (
                    <ResponsiveContainer width="100%" height={220}>
                      <LineChart data={dadosGrafico} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="nome" tick={{ fontSize: 11, fill: '#666' }} />
                        <YAxis domain={[0, 1000]} tick={{ fontSize: 11, fill: '#666' }} />
                        <Tooltip
                         formatter={(value) => [`${value}/1000`, 'Nota']}
                          contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '13px' }}
                        />
                        <Line type="monotone" dataKey="nota" stroke="#1d4ed8" strokeWidth={2} dot={{ fill: '#1d4ed8', r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-sm text-gray-400 py-12 text-center">Nenhuma redação corrigida ainda.</p>
                  )}
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-6">
                  <h3 className="font-bold text-black mb-4">Desempenho por competência</h3>
                  {redacoesCorrigidas.length > 0 ? (
                    <div className="space-y-3">
                      {[
                        { label: 'C1 - Norma padrão', valor: mediaCompetencias.c1 },
                        { label: 'C2 - Compreensão da proposta', valor: mediaCompetencias.c2 },
                        { label: 'C3 - Argumentação', valor: mediaCompetencias.c3 },
                        { label: 'C4 - Coesão', valor: mediaCompetencias.c4 },
                        { label: 'C5 - Intervenção', valor: mediaCompetencias.c5 },
                      ].map((c) => (
                        <div key={c.label}>
                          <div className="flex items-center justify-between text-sm mb-1">
                            <span className="text-gray-600">{c.label}</span>
                            <span className="font-semibold text-black">{c.valor} / 200</span>
                          </div>
                          <div className="w-full bg-gray-100 rounded-full h-2">
                            <div
                              className="bg-blue-700 h-2 rounded-full"
                              style={{ width: `${(c.valor / 200) * 100}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400 py-12 text-center">Nenhuma redação corrigida ainda.</p>
                  )}
                </div>
              </div>

              {/* Última corrigida e próximo tema */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-gray-200 rounded-2xl p-6">
                  <h3 className="font-bold text-black mb-3">Última redação corrigida</h3>
                  {ultimaCorrecao ? (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500">
                          Tema: <span className="font-medium text-black">{getTemaPorId(ultimaCorrecao.redacao.tema_id)?.titulo}</span>
                        </p>
                        <p className="text-xs text-gray-400">
                          Corrigida em {new Date(ultimaCorrecao.redacao.enviado_em).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-blue-700">{ultimaCorrecao.correcao!.nota_total}</p>
                        <button
                          onClick={() => setCorrecaoVisualizada(ultimaCorrecao.correcao!)}
                          className="text-xs text-blue-700 font-semibold hover:underline"
                        >
                          Ver correção
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400">Nenhuma correção ainda.</p>
                  )}
                </div>

                <div className="bg-white border border-gray-200 rounded-2xl p-6">
                  <h3 className="font-bold text-black mb-3">Próximo tema</h3>
                  {proximoTema ? (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-black text-sm">{proximoTema.titulo}</p>
                        <p className="text-xs text-gray-400">
                          Disponível até {new Date(proximoTema.prazo).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <button
                        onClick={() => setTemaSelecionado(proximoTema)}
                        className="bg-black text-white px-4 py-2 rounded-lg text-xs font-semibold hover:bg-black/90 transition-all"
                      >
                        Enviar redação
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400">Nenhum tema pendente. Você está em dia! 🎉</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {paginaAtiva === 'temas' && (
            <div>
              <h2 className="text-lg font-bold text-black mb-4">Temas Disponíveis</h2>

              {loadingTemas && <p className="text-gray-500">Carregando temas...</p>}

              {!loadingTemas && temas.length === 0 && (
                <p className="text-gray-500">Nenhum tema disponível ainda.</p>
              )}

              {!loadingTemas && temas.length > 0 && (
                <div className="space-y-3">
                  {temas.map((tema) => {
                    const enviado = jaEnviouRedacao(tema.id)
                    const redacaoDoTema = getRedacaoPorTema(tema.id)
                    const correcao = redacaoDoTema ? getCorrecaoPorRedacao(redacaoDoTema.id) : undefined

                    return (
                      <div key={tema.id} className="bg-white border border-gray-200 rounded-xl p-4">
                        <div className="flex items-start justify-between">
                          <h3 className="font-semibold text-black">{tema.titulo}</h3>
                          <span className="text-xs text-gray-400 whitespace-nowrap ml-2">
                            Prazo: {new Date(tema.prazo).toLocaleDateString('pt-BR')}
                          </span>
                        </div>
                        <p className="text-sm text-gray-500 mt-1">{tema.descricao}</p>

                        {enviado ? (
                          correcao ? (
                            <button
                              onClick={() => setCorrecaoVisualizada(correcao)}
                              className="mt-3 flex items-center gap-2 text-sm text-blue-700 font-semibold hover:underline"
                            >
                              <FileText className="w-4 h-4" />
                              Corrigida — Nota: {correcao.nota_total}/1000 (ver detalhes)
                            </button>
                          ) : (
                            <div className="mt-3 flex items-center gap-2 text-sm text-green-600 font-medium">
                              <FileText className="w-4 h-4" />
                              Redação enviada — aguardando correção
                            </div>
                          )
                        ) : (
                          <button
                            onClick={() => setTemaSelecionado(tema)}
                            className="mt-3 flex items-center gap-2 bg-black text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-black/90 transition-all"
                          >
                            <Send className="w-4 h-4" />
                            Enviar Redação
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {paginaAtiva === 'redacoes' && (
            <div>
              <h2 className="text-lg font-bold text-black mb-4">Minhas Redações</h2>
              {redacoes.length === 0 && (
                <p className="text-gray-500">Você ainda não enviou nenhuma redação.</p>
              )}
              <div className="space-y-3">
                {redacoes.map((redacao) => {
                  const tema = getTemaPorId(redacao.tema_id)
                  const correcao = getCorrecaoPorRedacao(redacao.id)
                  return (
                    <div key={redacao.id} className="bg-white border border-gray-200 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-black">{tema?.titulo}</p>
                          <p className="text-xs text-gray-400">
                            Enviada em {new Date(redacao.enviado_em).toLocaleDateString('pt-BR')}
                          </p>
                        </div>
                        {correcao ? (
                          <button
                            onClick={() => setCorrecaoVisualizada(correcao)}
                            className="text-sm text-blue-700 font-semibold hover:underline"
                          >
                            {correcao.nota_total}/1000 — ver correção
                          </button>
                        ) : (
                          <span className="text-sm text-gray-400">Aguardando correção</span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {paginaAtiva === 'desempenho' && (
            <div className="space-y-6">
              <h2 className="text-lg font-bold text-black mb-4">Desempenho</h2>

              <div className="bg-white border border-gray-200 rounded-2xl p-6">
                <h3 className="font-bold text-black mb-4">Evolução das notas</h3>
                {dadosGrafico.length > 0 ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={dadosGrafico}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="nome" tick={{ fontSize: 11, fill: '#666' }} />
                      <YAxis domain={[0, 1000]} tick={{ fontSize: 11, fill: '#666' }} />
                      <Tooltip
                       formatter={(value) => [`${value}/1000`, 'Nota']}
                        contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '13px' }}
                      />
                      <Line type="monotone" dataKey="nota" stroke="#1d4ed8" strokeWidth={2} dot={{ fill: '#1d4ed8', r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-gray-400 py-12 text-center">Nenhuma redação corrigida ainda.</p>
                )}
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl p-6">
                <h3 className="font-bold text-black mb-4">Média por competência</h3>
                {redacoesCorrigidas.length > 0 ? (
                  <div className="space-y-3">
                    {[
                      { label: 'C1 - Norma padrão da língua escrita', valor: mediaCompetencias.c1 },
                      { label: 'C2 - Compreensão da proposta', valor: mediaCompetencias.c2 },
                      { label: 'C3 - Argumentação', valor: mediaCompetencias.c3 },
                      { label: 'C4 - Coesão textual', valor: mediaCompetencias.c4 },
                      { label: 'C5 - Proposta de intervenção', valor: mediaCompetencias.c5 },
                    ].map((c) => (
                      <div key={c.label}>
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-gray-600">{c.label}</span>
                          <span className="font-semibold text-black">{c.valor} / 200</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-2">
                          <div className="bg-blue-700 h-2 rounded-full" style={{ width: `${(c.valor / 200) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 py-12 text-center">Nenhuma redação corrigida ainda.</p>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modal de correção visualizada */}
      {correcaoVisualizada && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-black text-lg">
                Nota Total: {correcaoVisualizada.nota_total}/1000
              </h3>
              <button onClick={() => setCorrecaoVisualizada(null)} className="text-gray-400 hover:text-black">
                ✕
              </button>
            </div>

            <div className="space-y-3">
              {[
                { nota: correcaoVisualizada.nota_c1, feedback: correcaoVisualizada.feedback_c1, label: 'Competência 1 — Norma padrão da língua escrita' },
                { nota: correcaoVisualizada.nota_c2, feedback: correcaoVisualizada.feedback_c2, label: 'Competência 2 — Compreensão da proposta' },
                { nota: correcaoVisualizada.nota_c3, feedback: correcaoVisualizada.feedback_c3, label: 'Competência 3 — Argumentação' },
                { nota: correcaoVisualizada.nota_c4, feedback: correcaoVisualizada.feedback_c4, label: 'Competência 4 — Coesão textual' },
                { nota: correcaoVisualizada.nota_c5, feedback: correcaoVisualizada.feedback_c5, label: 'Competência 5 — Proposta de intervenção' },
              ].map((comp, i) => (
                <div key={i} className="border border-gray-200 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-semibold text-black">{comp.label}</p>
                    <span className="text-sm font-bold text-blue-700">{comp.nota}/200</span>
                  </div>
                  <p className="text-sm text-gray-600">{comp.feedback}</p>
                </div>
              ))}
            </div>

            <button
              onClick={() => setCorrecaoVisualizada(null)}
              className="w-full mt-4 bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 transition-all"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Modal de envio de redação */}
      {temaSelecionado && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-black mb-1">{temaSelecionado.titulo}</h3>
            <p className="text-sm text-gray-500 mb-4">{temaSelecionado.descricao}</p>

            <div className="flex gap-2 mb-4">
              <button
                type="button"
                onClick={() => { setModoEnvio('texto'); setArquivo(null) }}
                className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg text-xs font-semibold border-2 transition-all ${
                  modoEnvio === 'texto' ? 'border-blue-700 text-black bg-blue-50' : 'border-gray-200 text-gray-400'
                }`}
              >
                <Type className="w-5 h-5" />
                Texto
              </button>
              <button
                type="button"
                onClick={() => { setModoEnvio('foto'); setTextoRedacao('') }}
                className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg text-xs font-semibold border-2 transition-all ${
                  modoEnvio === 'foto' ? 'border-blue-700 text-black bg-blue-50' : 'border-gray-200 text-gray-400'
                }`}
              >
                <Upload className="w-5 h-5" />
                Foto
              </button>
              <button
                type="button"
                onClick={() => { setModoEnvio('pdf'); setTextoRedacao('') }}
                className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg text-xs font-semibold border-2 transition-all ${
                  modoEnvio === 'pdf' ? 'border-blue-700 text-black bg-blue-50' : 'border-gray-200 text-gray-400'
                }`}
              >
                <FileText className="w-5 h-5" />
                PDF
              </button>
            </div>

            {erro && (
              <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">
                {erro}
              </div>
            )}

            <form onSubmit={handleEnviarRedacao} className="space-y-4">
              {modoEnvio === 'texto' && (
                <textarea
                  rows={12}
                  value={textoRedacao}
                  onChange={(e) => setTextoRedacao(e.target.value)}
                  placeholder="Escreva sua redação aqui..."
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black placeholder:text-gray-400"
                />
              )}

              {modoEnvio === 'foto' && (
                <div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setArquivo(e.target.files?.[0] || null)}
                    className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-black text-sm"
                  />
                  {arquivo && <p className="text-xs text-gray-500 mt-2">Selecionado: {arquivo.name}</p>}
                </div>
              )}

              {modoEnvio === 'pdf' && (
                <div>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setArquivo(e.target.files?.[0] || null)}
                    className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-black text-sm"
                  />
                  {arquivo && <p className="text-xs text-gray-500 mt-2">Selecionado: {arquivo.name}</p>}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={resetForm}
                  className="flex-1 border border-gray-300 text-black py-3 rounded-lg font-semibold hover:bg-gray-50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={enviando}
                  className="flex-1 bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 disabled:opacity-50 transition-all"
                >
                  {enviando ? 'Enviando...' : 'Enviar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}