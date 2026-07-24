'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import {
  Users, BookOpen, FileCheck, LayoutDashboard, TrendingUp,
  FileText, CheckCircle2, Calendar, Clock, ArrowUpRight,
} from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts'

type Tab = 'dashboard' | 'alunos' | 'temas' | 'correcoes'

interface Aluno {
  id: string
  name: string
  email: string
  created_at: string
}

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
  aluno_id: string
  conteudo_texto: string | null
  arquivo_url: string | null
  status: string
  enviado_em: string
  temas?: { titulo: string }
  users?: { name: string }
}

interface Correcao {
  id: string
  redacao_id: string
  nota_c1: number
  nota_c2: number
  nota_c3: number
  nota_c4: number
  nota_c5: number
  nota_total: number
  corrigido_em: string
}

const STATUS_COLORS: Record<string, string> = {
  corrigida: '#1d4ed8',
  aguardando: '#f59e0b',
  rascunho: '#9ca3af',
}

const STATUS_LABELS: Record<string, string> = {
  corrigida: 'Corrigidas',
  aguardando: 'Aguardando correção',
  rascunho: 'Rascunhos',
}

export default function ProfessorDashboard() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<Tab>('dashboard')
  const [checking, setChecking] = useState(true)
  const [alunos, setAlunos] = useState<Aluno[]>([])
  const [loadingAlunos, setLoadingAlunos] = useState(true)
  const [temas, setTemas] = useState<Tema[]>([])
  const [loadingTemas, setLoadingTemas] = useState(true)
  const [professorId, setProfessorId] = useState('')
  const [professorNome, setProfessorNome] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [novoTema, setNovoTema] = useState({ titulo: '', descricao: '', prazo: '' })
  const [criandoTema, setCriandoTema] = useState(false)
  const [erroTema, setErroTema] = useState('')
  const [redacoesPendentes, setRedacoesPendentes] = useState<Redacao[]>([])
  const [loadingRedacoes, setLoadingRedacoes] = useState(true)
  const [redacaoSelecionada, setRedacaoSelecionada] = useState<Redacao | null>(null)
  const [notas, setNotas] = useState({
    c1: '', c2: '', c3: '', c4: '', c5: '',
    feedbackC1: '', feedbackC2: '', feedbackC3: '', feedbackC4: '', feedbackC5: '',
  })
  const [corrigindo, setCorrigindo] = useState(false)
  const [erroCorrecao, setErroCorrecao] = useState('')

  // Dashboard data
  const [todasRedacoes, setTodasRedacoes] = useState<Redacao[]>([])
  const [todasCorrecoes, setTodasCorrecoes] = useState<Correcao[]>([])
  const [loadingDashboard, setLoadingDashboard] = useState(true)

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

      if (userData?.role !== 'professor') {
        router.push('/aluno')
        return
      }

      setChecking(false)
      setProfessorId(user.id)
      setProfessorNome(userData.name || '')
      fetchAlunos(user.id)
      fetchTemas(user.id)
      fetchRedacoesPendentes(user.id)
      fetchDashboardData(user.id)
    }

    const fetchDashboardData = async (profId: string) => {
      setLoadingDashboard(true)

      const { data: temasDoProfessor } = await supabase
        .from('temas')
        .select('id')
        .eq('professor_id', profId)

      if (temasDoProfessor && temasDoProfessor.length > 0) {
        const temaIds = temasDoProfessor.map((t) => t.id)

        const { data: redacoesData } = await supabase
          .from('redacoes')
          .select('*, temas(titulo), users(name)')
          .in('tema_id', temaIds)

        if (redacoesData) {
          setTodasRedacoes(redacoesData as any)

          const redacaoIds = redacoesData.map((r) => r.id)
          if (redacaoIds.length > 0) {
            const { data: correcoesData } = await supabase
              .from('correcoes')
              .select('*')
              .in('redacao_id', redacaoIds)

            if (correcoesData) {
              setTodasCorrecoes(correcoesData)
            }
          }
        }
      }

      setLoadingDashboard(false)
    }

    const fetchRedacoesPendentes = async (profId: string) => {
      setLoadingRedacoes(true)

      const { data: temasDoProfessor } = await supabase
        .from('temas')
        .select('id')
        .eq('professor_id', profId)

      if (temasDoProfessor && temasDoProfessor.length > 0) {
        const temaIds = temasDoProfessor.map((t) => t.id)

        const { data, error } = await supabase
          .from('redacoes')
          .select('*, temas(titulo), users(name)')
          .in('tema_id', temaIds)
          .eq('status', 'aguardando')
          .order('enviado_em', { ascending: true })

        if (!error && data) {
          setRedacoesPendentes(data as any)
        }
      }

      setLoadingRedacoes(false)
    }

    const fetchTemas = async (profId: string) => {
      setLoadingTemas(true)
      const { data, error } = await supabase
        .from('temas')
        .select('*')
        .eq('professor_id', profId)
        .order('created_at', { ascending: false })

      if (!error && data) {
        setTemas(data)
      }
      setLoadingTemas(false)
    }

    const fetchAlunos = async (professorId: string) => {
      setLoadingAlunos(true)

      const { data, error } = await supabase
        .from('professor_aluno')
        .select('aluno_id, users!professor_aluno_aluno_id_fkey(id, name, email, created_at)')
        .eq('professor_id', professorId)

      if (!error && data) {
        const listaAlunos = data
          .map((item: any) => item.users)
          .filter(Boolean)
        setAlunos(listaAlunos)
      }

      setLoadingAlunos(false)
    }

    checkAccess()
  }, [router])

  const handleCorrigir = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!redacaoSelecionada) return

    setErroCorrecao('')

    const c1 = Number(notas.c1)
    const c2 = Number(notas.c2)
    const c3 = Number(notas.c3)
    const c4 = Number(notas.c4)
    const c5 = Number(notas.c5)

    if ([c1, c2, c3, c4, c5].some((n) => isNaN(n) || n < 0 || n > 200)) {
      setErroCorrecao('Todas as notas devem ser entre 0 e 200')
      return
    }

    setCorrigindo(true)

    try {
      const notaTotal = c1 + c2 + c3 + c4 + c5

      const { error: correcaoError } = await supabase.from('correcoes').insert([
        {
          redacao_id: redacaoSelecionada.id,
          nota_c1: c1,
          nota_c2: c2,
          nota_c3: c3,
          nota_c4: c4,
          nota_c5: c5,
          nota_total: notaTotal,
          feedback_c1: notas.feedbackC1,
          feedback_c2: notas.feedbackC2,
          feedback_c3: notas.feedbackC3,
          feedback_c4: notas.feedbackC4,
          feedback_c5: notas.feedbackC5,
        },
      ])

      if (correcaoError) throw correcaoError

      const { error: statusError } = await supabase
        .from('redacoes')
        .update({ status: 'corrigida' })
        .eq('id', redacaoSelecionada.id)

      if (statusError) throw statusError

      setRedacoesPendentes(redacoesPendentes.filter((r) => r.id !== redacaoSelecionada.id))
      setRedacaoSelecionada(null)
      setNotas({
        c1: '', c2: '', c3: '', c4: '', c5: '',
        feedbackC1: '', feedbackC2: '', feedbackC3: '', feedbackC4: '', feedbackC5: '',
      })
    } catch (err: any) {
      setErroCorrecao(err.message)
    } finally {
      setCorrigindo(false)
    }
  }

  const handleCriarTema = async (e: React.FormEvent) => {
    e.preventDefault()
    setErroTema('')
    setCriandoTema(true)

    try {
      const { data, error } = await supabase
        .from('temas')
        .insert([
          {
            professor_id: professorId,
            titulo: novoTema.titulo,
            descricao: novoTema.descricao,
            prazo: novoTema.prazo,
          },
        ])
        .select()
        .single()

      if (error) throw error

      setTemas((prevTemas) => [data, ...prevTemas])
      setNovoTema({ titulo: '', descricao: '', prazo: '' })
      setShowForm(false)
    } catch (err: any) {
      setErroTema(err.message)
    } finally {
      setCriandoTema(false)
    }
  }

  // ---- Cálculos do dashboard (dados reais, sem valores inventados) ----

  const totalAlunos = alunos.length

  const mediaTurma = todasCorrecoes.length > 0
    ? Math.round(todasCorrecoes.reduce((sum, c) => sum + c.nota_total, 0) / todasCorrecoes.length)
    : 0

  const totalEnviadas = todasRedacoes.length
  const totalCorrigidas = todasRedacoes.filter((r) => r.status === 'corrigida').length
  const percentualCorrigidas = totalEnviadas > 0 ? Math.round((totalCorrigidas / totalEnviadas) * 100) : 0

  const mediaCompetenciasTurma = todasCorrecoes.length > 0 ? {
    c1: Math.round(todasCorrecoes.reduce((s, c) => s + c.nota_c1, 0) / todasCorrecoes.length),
    c2: Math.round(todasCorrecoes.reduce((s, c) => s + c.nota_c2, 0) / todasCorrecoes.length),
    c3: Math.round(todasCorrecoes.reduce((s, c) => s + c.nota_c3, 0) / todasCorrecoes.length),
    c4: Math.round(todasCorrecoes.reduce((s, c) => s + c.nota_c4, 0) / todasCorrecoes.length),
    c5: Math.round(todasCorrecoes.reduce((s, c) => s + c.nota_c5, 0) / todasCorrecoes.length),
  } : { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 }

  // Evolução da média da turma por mês (baseado em corrigido_em)
  const evolucaoMensal = (() => {
    const porMes: Record<string, number[]> = {}
    todasCorrecoes
      .filter((c) => c.corrigido_em)
      .sort((a, b) => new Date(a.corrigido_em).getTime() - new Date(b.corrigido_em).getTime())
      .forEach((c) => {
        const data = new Date(c.corrigido_em)
        const chave = data.toLocaleDateString('pt-BR', { month: 'short' })
        if (!porMes[chave]) porMes[chave] = []
        porMes[chave].push(c.nota_total)
      })

    return Object.entries(porMes).map(([mes, notas]) => ({
      mes: mes.charAt(0).toUpperCase() + mes.slice(1).replace('.', ''),
      media: Math.round(notas.reduce((s, n) => s + n, 0) / notas.length),
    }))
  })()

  // Evolução por aluno (média atual e nº de redações)
  const evolucaoPorAluno = alunos.map((aluno) => {
    const redacoesDoAluno = todasRedacoes.filter((r) => r.aluno_id === aluno.id)
    const redacaoIds = redacoesDoAluno.map((r) => r.id)
    const correcoesDoAluno = todasCorrecoes.filter((c) => redacaoIds.includes(c.redacao_id))

    const mediaAtual = correcoesDoAluno.length > 0
      ? Math.round(correcoesDoAluno.reduce((s, c) => s + c.nota_total, 0) / correcoesDoAluno.length)
      : 0

    return {
      aluno,
      mediaAtual,
      totalRedacoes: redacoesDoAluno.length,
    }
  })
    .filter((item) => item.totalRedacoes > 0)
    .sort((a, b) => b.mediaAtual - a.mediaAtual)
    .slice(0, 5)

  // Redações por status
  const redacoesPorStatus = (() => {
    const contagem: Record<string, number> = {}
    todasRedacoes.forEach((r) => {
      const status = r.status || 'aguardando'
      contagem[status] = (contagem[status] || 0) + 1
    })
    return Object.entries(contagem).map(([status, total]) => ({
      status,
      total,
      label: STATUS_LABELS[status] || status,
      color: STATUS_COLORS[status] || '#9ca3af',
    }))
  })()

  // Próximos prazos (temas com prazo futuro)
  const proximosPrazos = temas
    .filter((t) => new Date(t.prazo) >= new Date(new Date().toDateString()))
    .sort((a, b) => new Date(a.prazo).getTime() - new Date(b.prazo).getTime())
    .slice(0, 3)
    .map((t) => {
      const dias = Math.ceil((new Date(t.prazo).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
      return { ...t, diasRestantes: dias }
    })

  // Atividade recente (redações enviadas + correções feitas, unificadas por data)
  const atividadeRecente = (() => {
    const envios = todasRedacoes.map((r) => ({
      tipo: 'envio' as const,
      data: r.enviado_em,
      alunoNome: r.users?.name || 'Aluno',
      temaTitulo: r.temas?.titulo || 'Tema',
    }))

    const correcoesFeitas = todasCorrecoes
      .filter((c) => c.corrigido_em)
      .map((c) => {
        const redacao = todasRedacoes.find((r) => r.id === c.redacao_id)
        return {
          tipo: 'correcao' as const,
          data: c.corrigido_em,
          alunoNome: redacao?.users?.name || 'Aluno',
          nota: c.nota_total,
        }
      })

    return [...envios, ...correcoesFeitas]
      .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())
      .slice(0, 5)
  })()

  const formatarTempoRelativo = (dataISO: string) => {
    const diffMs = new Date().getTime() - new Date(dataISO).getTime()
    const diffHoras = Math.floor(diffMs / (1000 * 60 * 60))
    if (diffHoras < 1) return 'Agora há pouco'
    if (diffHoras < 24) return `Há ${diffHoras} ${diffHoras === 1 ? 'hora' : 'horas'}`
    const diffDias = Math.floor(diffHoras / 24)
    return `Há ${diffDias} ${diffDias === 1 ? 'dia' : 'dias'}`
  }

  const tabs = [
    { id: 'alunos' as Tab, label: 'Alunos', icon: Users },
    { id: 'temas' as Tab, label: 'Temas', icon: BookOpen },
    { id: 'correcoes' as Tab, label: 'Correções', icon: FileCheck },
  ]

  if (checking) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <p className="text-gray-400">Carregando...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 bg-white border-r border-gray-200 flex-col fixed h-screen">
        <div className="px-4 py-6 border-b border-gray-100">
          <div className="flex items-center gap-3">
           <img src="https://i.imgur.com/hAD8vHu.jpeg" alt="Red1000" className="w-90 h-auto object-contain" />
          </div>
          <span className="text-gray-400 font-normal text-sm">Professor</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <p className="px-3 text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Painel</p>
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'dashboard' ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            Dashboard
          </button>

          <p className="px-3 pt-4 text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Gerenciar</p>
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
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
            <h2 className="text-xl font-bold text-black">Olá, Professor {professorNome.split(' ')[0]}! 👋</h2>
            <p className="text-sm text-gray-500">Aqui está o resumo da sua turma hoje.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-semibold text-sm">
              {professorNome.charAt(0).toUpperCase()}
            </div>
            <div className="hidden sm:block text-right">
              <p className="text-sm font-semibold text-black">{professorNome}</p>
            </div>
          </div>
        </header>

        <main className="p-6">
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {loadingDashboard || loadingAlunos ? (
                <p className="text-gray-400">Carregando dashboard...</p>
              ) : (
                <>
                  {/* Cards de métricas */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-gray-200 rounded-2xl p-5">
                      <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center mb-3">
                        <Users className="w-5 h-5 text-blue-700" />
                      </div>
                      <p className="text-xs text-gray-500">Total de Alunos</p>
                      <p className="text-2xl font-bold text-black">{totalAlunos}</p>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-2xl p-5">
                      <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center mb-3">
                        <TrendingUp className="w-5 h-5 text-green-600" />
                      </div>
                      <p className="text-xs text-gray-500">Média da Turma</p>
                      <p className="text-2xl font-bold text-black">{mediaTurma}</p>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-2xl p-5">
                      <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center mb-3">
                        <FileText className="w-5 h-5 text-purple-600" />
                      </div>
                      <p className="text-xs text-gray-500">Redações Enviadas</p>
                      <p className="text-2xl font-bold text-black">{totalEnviadas}</p>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-2xl p-5">
                      <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center mb-3">
                        <CheckCircle2 className="w-5 h-5 text-orange-600" />
                      </div>
                      <p className="text-xs text-gray-500">Redações Corrigidas</p>
                      <p className="text-2xl font-bold text-black">{totalCorrigidas}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{percentualCorrigidas}% do total</p>
                    </div>
                  </div>

                  {/* Gráfico e competências */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white border border-gray-200 rounded-2xl p-6">
                      <div className="flex items-center gap-2 mb-4">
                        <TrendingUp className="w-5 h-5 text-blue-700" />
                        <h3 className="font-bold text-black">Evolução da Média da Turma</h3>
                      </div>
                      {evolucaoMensal.length > 0 ? (
                        <ResponsiveContainer width="100%" height={240}>
                          <LineChart data={evolucaoMensal} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                            <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#666' }} />
                            <YAxis domain={[0, 1000]} tick={{ fontSize: 11, fill: '#666' }} />
                            <Tooltip
                              formatter={(value) => [`${value}/1000`, 'Média']}
                              contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '13px' }}
                            />
                            <Line type="monotone" dataKey="media" stroke="#1d4ed8" strokeWidth={2} dot={{ fill: '#1d4ed8', r: 4 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      ) : (
                        <p className="text-sm text-gray-400 py-16 text-center">Nenhuma correção registrada ainda.</p>
                      )}
                    </div>

                    <div className="bg-white border border-gray-200 rounded-2xl p-6">
                      <h3 className="font-bold text-black mb-4">Desempenho por Competência (Média da Turma)</h3>
                      {todasCorrecoes.length > 0 ? (
                        <div className="space-y-3">
                          {[
                            { label: 'C1 - Norma padrão', valor: mediaCompetenciasTurma.c1 },
                            { label: 'C2 - Compreensão da proposta', valor: mediaCompetenciasTurma.c2 },
                            { label: 'C3 - Argumentação', valor: mediaCompetenciasTurma.c3 },
                            { label: 'C4 - Coesão', valor: mediaCompetenciasTurma.c4 },
                            { label: 'C5 - Intervenção', valor: mediaCompetenciasTurma.c5 },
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
                        <p className="text-sm text-gray-400 py-16 text-center">Nenhuma correção registrada ainda.</p>
                      )}
                    </div>
                  </div>

                  {/* Evolução por aluno, status e prazos */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-1 bg-white border border-gray-200 rounded-2xl p-6">
                      <h3 className="font-bold text-black mb-4">Melhores Médias</h3>
                      {evolucaoPorAluno.length > 0 ? (
                        <div className="space-y-4">
                          {evolucaoPorAluno.map((item) => (
                            <div key={item.aluno.id} className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-semibold text-xs flex-shrink-0">
                                {item.aluno.name.charAt(0).toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-black truncate">{item.aluno.name}</p>
                                <p className="text-xs text-gray-400">{item.totalRedacoes} redações</p>
                              </div>
                              <p className="text-sm font-bold text-black">{item.mediaAtual}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400 py-8 text-center">Nenhum dado ainda.</p>
                      )}
                    </div>

                    <div className="lg:col-span-1 bg-white border border-gray-200 rounded-2xl p-6">
                      <h3 className="font-bold text-black mb-4">Redações por Status</h3>
                      {redacoesPorStatus.length > 0 ? (
                        <div>
                          <ResponsiveContainer width="100%" height={160}>
                            <PieChart>
                              <Pie
                                data={redacoesPorStatus}
                                dataKey="total"
                                nameKey="label"
                                innerRadius={45}
                                outerRadius={70}
                                paddingAngle={2}
                              >
                                {redacoesPorStatus.map((entry, index) => (
                                  <Cell key={index} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '13px' }} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="space-y-2 mt-2">
                            {redacoesPorStatus.map((s) => (
                              <div key={s.status} className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                                  <span className="text-gray-600">{s.label}</span>
                                </div>
                                <span className="font-semibold text-black">{s.total}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400 py-8 text-center">Nenhuma redação ainda.</p>
                      )}
                    </div>

                    <div className="lg:col-span-1 bg-white border border-gray-200 rounded-2xl p-6">
                      <h3 className="font-bold text-black mb-4">Próximos Prazos</h3>
                      {proximosPrazos.length > 0 ? (
                        <div className="space-y-3">
                          {proximosPrazos.map((tema) => (
                            <div key={tema.id} className="flex items-start gap-3">
                              <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                                <Calendar className="w-4 h-4 text-blue-700" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-black truncate">{tema.titulo}</p>
                                <p className="text-xs text-gray-400">
                                  Entrega até {new Date(tema.prazo).toLocaleDateString('pt-BR')}
                                </p>
                              </div>
                              <span className="text-xs font-semibold text-gray-500 whitespace-nowrap">
                                {tema.diasRestantes} {tema.diasRestantes === 1 ? 'dia' : 'dias'}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400 py-8 text-center">Nenhum prazo futuro.</p>
                      )}
                    </div>
                  </div>

                  {/* Atividade recente */}
                  <div className="bg-white border border-gray-200 rounded-2xl p-6">
                    <h3 className="font-bold text-black mb-4">Atividade Recente</h3>
                    {atividadeRecente.length > 0 ? (
                      <div className="space-y-3">
                        {atividadeRecente.map((item, i) => (
                          <div key={i} className="flex items-center gap-3 pb-3 border-b border-gray-100 last:border-0 last:pb-0">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                              item.tipo === 'envio' ? 'bg-purple-50' : 'bg-green-50'
                            }`}>
                              {item.tipo === 'envio'
                                ? <FileText className="w-4 h-4 text-purple-600" />
                                : <CheckCircle2 className="w-4 h-4 text-green-600" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-black">
                                <span className="font-medium">{item.alunoNome}</span>
                                {item.tipo === 'envio'
                                  ? <> enviou uma redação — <span className="text-gray-500">{item.temaTitulo}</span></>
                                  : <> recebeu correção — <span className="text-gray-500">Nota: {item.nota}</span></>}
                              </p>
                              <p className="text-xs text-gray-400">{formatarTempoRelativo(item.data)}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-400 py-4 text-center">Nenhuma atividade recente.</p>
                    )}
                  </div>

                  {/* Ações rápidas */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      onClick={() => { setActiveTab('temas'); setShowForm(true) }}
                      className="flex-1 bg-blue-700 text-white py-3 rounded-xl font-semibold text-sm hover:bg-blue-800 transition-all flex items-center justify-center gap-2"
                    >
                      + Novo Tema / Proposta
                    </button>
                    <button
                      onClick={() => setActiveTab('correcoes')}
                      className="flex-1 border border-gray-300 text-black py-3 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                      Ver Correções Pendentes
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'alunos' && (
            <div>
              <h2 className="text-lg font-bold text-black mb-4">Meus Alunos</h2>

              {loadingAlunos && (
                <p className="text-gray-500">Carregando alunos...</p>
              )}

              {!loadingAlunos && alunos.length === 0 && (
                <p className="text-gray-500">Nenhum aluno cadastrado ainda.</p>
              )}

              {!loadingAlunos && alunos.length > 0 && (
                <div className="space-y-3">
                  {alunos.map((aluno) => (
                    <div
                      key={aluno.id}
                      className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-semibold text-black">{aluno.name}</p>
                        <p className="text-sm text-gray-500">{aluno.email}</p>
                      </div>
                      <span className="text-xs text-gray-400">
                        Desde {new Date(aluno.created_at).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'temas' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-black">Temas de Redação</h2>
                <button
                  onClick={() => setShowForm(!showForm)}
                  className="bg-black text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-black/90 transition-all"
                >
                  {showForm ? 'Cancelar' : '+ Novo Tema'}
                </button>
              </div>

              {showForm && (
                <form
                  onSubmit={handleCriarTema}
                  className="bg-white border border-gray-200 rounded-xl p-4 mb-6 space-y-4"
                >
                  {erroTema && (
                    <div className="p-3 bg-red-100 text-red-700 rounded-lg text-sm">
                      {erroTema}
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-black mb-2">
                      Título do Tema
                    </label>
                    <input
                      type="text"
                      required
                      value={novoTema.titulo}
                      onChange={(e) => setNovoTema({ ...novoTema, titulo: e.target.value })}
                      placeholder="Ex: Os desafios da educação digital no Brasil"
                      className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black placeholder:text-gray-400"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-black mb-2">
                      Descrição / Proposta
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={novoTema.descricao}
                      onChange={(e) => setNovoTema({ ...novoTema, descricao: e.target.value })}
                      placeholder="Descreva a proposta de redação..."
                      className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black placeholder:text-gray-400"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-black mb-2">
                      Prazo de Entrega
                    </label>
                    <input
                      type="date"
                      required
                      value={novoTema.prazo}
                      onChange={(e) => setNovoTema({ ...novoTema, prazo: e.target.value })}
                      className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={criandoTema}
                    className="w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 disabled:opacity-50 transition-all"
                  >
                    {criandoTema ? 'Criando...' : 'Criar Tema'}
                  </button>
                </form>
              )}

              {loadingTemas && <p className="text-gray-500">Carregando temas...</p>}

              {!loadingTemas && temas.length === 0 && (
                <p className="text-gray-500">Nenhum tema criado ainda.</p>
              )}

              {!loadingTemas && temas.length > 0 && (
                <div className="space-y-3">
                  {temas.map((tema) => (
                    <div key={tema.id} className="bg-white border border-gray-200 rounded-xl p-4">
                      <div className="flex items-start justify-between">
                        <h3 className="font-semibold text-black">{tema.titulo}</h3>
                        <span className="text-xs text-gray-400 whitespace-nowrap ml-2">
                          Prazo: {new Date(tema.prazo).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">{tema.descricao}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'correcoes' && (
            <div>
              <h2 className="text-lg font-bold text-black mb-4">Redações Pendentes</h2>

              {loadingRedacoes && <p className="text-gray-500">Carregando redações...</p>}

              {!loadingRedacoes && redacoesPendentes.length === 0 && (
                <p className="text-gray-500">Nenhuma redação pendente de correção.</p>
              )}

              {!loadingRedacoes && redacoesPendentes.length > 0 && (
                <div className="space-y-3">
                  {redacoesPendentes.map((redacao) => (
                    <div key={redacao.id} className="bg-white border border-gray-200 rounded-xl p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-black">{redacao.users?.name}</p>
                          <p className="text-sm text-gray-500">{redacao.temas?.titulo}</p>
                        </div>
                        <span className="text-xs text-gray-400 whitespace-nowrap ml-2">
                          {new Date(redacao.enviado_em).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                      <button
                        onClick={() => setRedacaoSelecionada(redacao)}
                        className="mt-3 bg-black text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-black/90 transition-all"
                      >
                        Corrigir
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {redacaoSelecionada && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                  <div className="bg-white rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                    <h3 className="font-bold text-black mb-1">
                      {redacaoSelecionada.users?.name} — {redacaoSelecionada.temas?.titulo}
                    </h3>

                    {redacaoSelecionada.conteudo_texto && (
                      <div className="mt-4 p-4 bg-gray-50 rounded-lg text-sm text-black whitespace-pre-wrap max-h-60 overflow-y-auto">
                        {redacaoSelecionada.conteudo_texto}
                      </div>
                    )}

                    {redacaoSelecionada.arquivo_url && (
                      <div className="mt-4">
                        {redacaoSelecionada.arquivo_url.match(/\.(jpg|jpeg|png|webp)$/i) ? (
                          <img
                            src={redacaoSelecionada.arquivo_url}
                            alt="Redação enviada"
                            className="w-full rounded-lg border border-gray-200"
                          />
                        ) : (
                          <a
                            href={redacaoSelecionada.arquivo_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 p-4 bg-gray-50 rounded-lg text-sm text-blue-700 font-semibold hover:underline"
                          >
                            📄 Abrir arquivo PDF enviado
                          </a>
                        )}
                      </div>
                    )}

                    {erroCorrecao && (
                      <div className="mt-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">
                        {erroCorrecao}
                      </div>
                    )}

                    <form onSubmit={handleCorrigir} className="mt-4 space-y-4">
                      {([
                        { nota: 'c1' as const, feedback: 'feedbackC1' as const, label: 'Competência 1 — Norma padrão da língua escrita' },
                        { nota: 'c2' as const, feedback: 'feedbackC2' as const, label: 'Competência 2 — Compreensão da proposta' },
                        { nota: 'c3' as const, feedback: 'feedbackC3' as const, label: 'Competência 3 — Argumentação' },
                        { nota: 'c4' as const, feedback: 'feedbackC4' as const, label: 'Competência 4 — Coesão textual' },
                        { nota: 'c5' as const, feedback: 'feedbackC5' as const, label: 'Competência 5 — Proposta de intervenção' },
                      ]).map((comp) => (
                        <div key={comp.nota} className="border border-gray-200 rounded-lg p-3">
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-sm font-semibold text-black">
                              {comp.label}
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={200}
                              required
                              value={notas[comp.nota]}
                              onChange={(e) => setNotas({ ...notas, [comp.nota]: e.target.value })}
                              className="w-20 px-2 py-1 bg-white border border-gray-300 rounded-lg text-black text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <textarea
                            required
                            rows={2}
                            value={notas[comp.feedback]}
                            onChange={(e) => setNotas({ ...notas, [comp.feedback]: e.target.value })}
                            placeholder="O que o aluno pode melhorar aqui..."
                            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-black placeholder:text-gray-400"
                          />
                        </div>
                      ))}

                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setRedacaoSelecionada(null)
                            setNotas({
                              c1: '', c2: '', c3: '', c4: '', c5: '',
                              feedbackC1: '', feedbackC2: '', feedbackC3: '', feedbackC4: '', feedbackC5: '',
                            })
                            setErroCorrecao('')
                          }}
                          className="flex-1 border border-gray-300 text-black py-3 rounded-lg font-semibold hover:bg-gray-50 transition-all"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={corrigindo}
                          className="flex-1 bg-black text-white py-3 rounded-lg font-semibold hover:bg-black/90 disabled:opacity-50 transition-all"
                        >
                          {corrigindo ? 'Salvando...' : 'Salvar Correção'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}