'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import {
  FileText, Send, Upload, Type, TrendingUp, Home, BookOpen,
  BarChart3, Calendar, Target, Flame, ChevronDown, CreditCard, AlertTriangle,
  Menu, X
} from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

// IMPORTANDO O COMPONENTE NOVO
import { FileUploadCard, UploadedFile } from '@/components/ui/file-upload-card'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Footer } from '@/components/Footer'
import { useTheme } from 'next-themes'

interface Tema { id: string; titulo: string; descricao: string; prazo: string; created_at: string; tipo_redacao?: 'enem' | 'vestibular' | 'concurso' }
interface TemaAnexo { id: string; tema_id: string; url: string; nome_arquivo?: string; tipo?: string }
interface Redacao { id: string; tema_id: string; aluno_id: string; conteudo_texto: string | null; arquivo_url: string | null; status: string; enviado_em: string }
interface Correcao { redacao_id: string; nota_c1: number; nota_c2: number; nota_c3: number; nota_c4: number; nota_c5: number; nota_v1?: number; nota_v2?: number; nota_v3?: number; nota_v4?: number; nota_total: number; feedback_c1: string; feedback_c2: string; feedback_c3: string; feedback_c4: string; feedback_c5: string; feedback_v1?: string; feedback_v2?: string; feedback_v3?: string; feedback_v4?: string; correcoes_anexos?: { id: string; url: string; nome_arquivo: string; tipo: string }[] }

const CRITERIOS_VESTIBULAR = [
  { nota: 'nota_v1' as const, feedback: 'feedback_v1' as const, label: 'Tema, coletânea e autoria', peso: 3 },
  { nota: 'nota_v2' as const, feedback: 'feedback_v2' as const, label: 'Gênero e tipo textual', peso: 2 },
  { nota: 'nota_v3' as const, feedback: 'feedback_v3' as const, label: 'Coesão, coerência e progressão', peso: 3 },
  { nota: 'nota_v4' as const, feedback: 'feedback_v4' as const, label: 'Convenções da escrita', peso: 2 },
]

type ModoEnvio = 'texto' | 'foto' | 'pdf'
// ABA DE MATERIAIS ADICIONADA AQUI
type PaginaAtiva = 'inicio' | 'redacoes' | 'temas' | 'desempenho' | 'materiais'

export default function AlunoDashboard() {
  const router = useRouter()
  const { resolvedTheme } = useTheme()
  const [mountedTheme, setMountedTheme] = useState(false)
  const [checking, setChecking] = useState(true)
  const [userId, setUserId] = useState('')
  const [userName, setUserName] = useState('')
  const [modalidadeAluno, setModalidadeAluno] = useState<'enem' | 'vestibular'>('enem')
  const [temas, setTemas] = useState<Tema[]>([])
  const [temaAnexos, setTemaAnexos] = useState<TemaAnexo[]>([])
  const [redacoes, setRedacoes] = useState<Redacao[]>([])
  const [correcoes, setCorrecoes] = useState<Correcao[]>([])
  const [loadingTemas, setLoadingTemas] = useState(true)
  const [temaSelecionado, setTemaSelecionado] = useState<Tema | null>(null)
  const [correcaoVisualizada, setCorrecaoVisualizada] = useState<Correcao | null>(null)
  const [modoEnvio, setModoEnvio] = useState<ModoEnvio>('texto')
  const [textoRedacao, setTextoRedacao] = useState('')
  
  // ESTADOS DE MATERIAIS
  const [materiaisAluno, setMateriaisAluno] = useState<any[]>([])
  const [loadingMateriaisAluno, setLoadingMateriaisAluno] = useState(true)
  
  // ESTADO DO UPLOAD
  const [arquivosUpload, setArquivosUpload] = useState<UploadedFile[]>([])
  
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [paginaAtiva, setPaginaAtiva] = useState<PaginaAtiva>('inicio')

  const [mensalidade, setMensalidade] = useState({ dataVencimento: 'Não definida', status: 'Pendente' })
  const [correcoesAluno, setCorrecoesAluno] = useState({ usadas: 0, total: 4 })
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    setMountedTheme(true)
  }, [])

  useEffect(() => {
    async function fetchMensalidade(alunoId: string) {
      const { data } = await supabase.from('mensalidades').select('*').eq('aluno_id', alunoId).single()
      if (data) {
        setMensalidade({
          dataVencimento: data.vencimento ? new Date(data.vencimento).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : 'Não definida',
          status: data.status || 'Pendente'
        })
        setCorrecoesAluno({ usadas: data.correcoes_usadas ?? 0, total: 4 })
      }
    }

    const checkAccess = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      const { data: userData, error: userError } = await supabase.from('users').select('role, name, modalidade').eq('id', user.id).single()
      if (userError || !userData) {
        await supabase.auth.signOut()
        router.push('/login')
        return
      }
      if (userData.role !== 'aluno') { router.push('/professor'); return }

      setUserId(user.id)
      await fetchMensalidade(user.id)
      setUserName(userData.name || '')
      setModalidadeAluno((userData as any).modalidade === 'vestibular' ? 'vestibular' : 'enem')
      setChecking(false)
      fetchTemas(user.id)
      fetchRedacoes(user.id)
      fetchMateriaisAluno(user.id) // BUSCANDO MATERIAIS DO ALUNO
    }

    const fetchMateriaisAluno = async (alunoId: string) => {
      setLoadingMateriaisAluno(true)
      const { data: vinculos } = await supabase.from('materiais_alunos').select('material_id').eq('aluno_id', alunoId)
      if (vinculos && vinculos.length > 0) {
        const materialIds = vinculos.map(v => v.material_id)
        const { data: mats } = await supabase.from('materiais').select('*').in('id', materialIds).order('created_at', { ascending: false })
        if (mats) setMateriaisAluno(mats)
      }
      setLoadingMateriaisAluno(false)
    }

    const fetchTemas = async (alunoId: string) => {
      setLoadingTemas(true)
      const { data: vinculos, error: vinculosError } = await supabase.from('temas_alunos').select('tema_id').eq('aluno_id', alunoId)
      if (!vinculosError && vinculos && vinculos.length > 0) {
        const temaIds = vinculos.map((v) => v.tema_id)
        const { data, error } = await supabase.from('temas').select('*').in('id', temaIds).order('created_at', { ascending: false })
        if (!error && data) setTemas(data)

        const { data: anexos, error: anexosError } = await supabase.from('temas_anexos').select('*').in('tema_id', temaIds)
        if (!anexosError && anexos) setTemaAnexos(anexos)
      } else {
        setTemas([])
        setTemaAnexos([])
      }
      setLoadingTemas(false)
    }

    const fetchRedacoes = async (alunoId: string) => {
      const { data, error } = await supabase.from('redacoes').select('*').eq('aluno_id', alunoId)
      if (!error && data) {
        setRedacoes(data)
        const redacaoIds = data.map((r) => r.id)
        if (redacaoIds.length > 0) {
          const { data: correcoesData } = await supabase.from('correcoes').select('*, correcoes_anexos(*)').in('redacao_id', redacaoIds)
          if (correcoesData) setCorrecoes(correcoesData)
        }
      }
    }

    checkAccess()
  }, [router])

  const jaEnviouRedacao = (temaId: string) => redacoes.some((r) => r.tema_id === temaId)
  const getRedacaoPorTema = (temaId: string) => redacoes.find((r) => r.tema_id === temaId)
  const getCorrecaoPorRedacao = (redacaoId: string) => correcoes.find((c) => c.redacao_id === redacaoId)
  const getTemaPorId = (temaId: string) => temas.find((t) => t.id === temaId)
  const getAnexosPorTema = (temaId: string) => temaAnexos.filter((a) => a.tema_id === temaId)

  const resetForm = () => {
    setTemaSelecionado(null)
    setTextoRedacao('')
    setArquivosUpload([]) 
    setModoEnvio('texto')
    setErro('')
  }

  // --- FUNÇÕES DE UPLOAD ---
  const handleFilesChange = (newFiles: File[]) => {
    const file = newFiles[0]
    if (!file) return

    setArquivosUpload([{
      id: `${file.name}-${Date.now()}`,
      file,
      progress: 100, 
      status: "completed",
    }])
  }

  const handleFileRemove = (id: string) => {
    setArquivosUpload((prev) => prev.filter((f) => f.id !== id))
  }
  // -------------------------

  const handleEnviarRedacao = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!temaSelecionado) return

    setErro('')

    if (modoEnvio === 'texto' && !textoRedacao.trim()) {
      setErro('Escreva sua redação antes de enviar')
      return
    }

    const arquivoParaUpload = arquivosUpload[0]?.file
    if ((modoEnvio === 'foto' || modoEnvio === 'pdf') && !arquivoParaUpload) {
      setErro('Selecione um arquivo antes de enviar')
      return
    }

    setEnviando(true)

    try {
      let arquivoUrl: string | null = null

      if (arquivoParaUpload) {
        const extensao = arquivoParaUpload.name.split('.').pop()
        const nomeArquivo = `${userId}/${temaSelecionado.id}-${Date.now()}.${extensao}`

        const { error: uploadError } = await supabase.storage.from('redacoes').upload(nomeArquivo, arquivoParaUpload)
        if (uploadError) throw uploadError

        const { data: urlData } = supabase.storage.from('redacoes').getPublicUrl(nomeArquivo)
        arquivoUrl = urlData.publicUrl
      }

      const { data, error } = await supabase.from('redacoes').insert([{
          tema_id: temaSelecionado.id,
          aluno_id: userId,
          conteudo_texto: modoEnvio === 'texto' ? textoRedacao : null,
          arquivo_url: arquivoUrl,
          status: 'aguardando',
        }]).select().single()

      if (error) throw error

      setRedacoes([...redacoes, data])
      resetForm()
    } catch (err: any) {
      setErro(err.message)
    } finally {
      setEnviando(false)
    }
  }

  const redacoesCorrigidas = redacoes.map((r) => ({ redacao: r, correcao: getCorrecaoPorRedacao(r.id) })).filter((item) => item.correcao).sort((a, b) => new Date(a.redacao.enviado_em).getTime() - new Date(b.redacao.enviado_em).getTime())
  const temCorrecaoVestibular = redacoesCorrigidas.some((item) => item.correcao!.nota_v1 !== null && item.correcao!.nota_v1 !== undefined)
  const modalidadeEfetiva = temCorrecaoVestibular ? 'vestibular' : modalidadeAluno
  const redacoesCorrigidasDoTipo = redacoesCorrigidas.filter((item) => modalidadeEfetiva === 'vestibular'
    ? item.correcao!.nota_v1 !== null && item.correcao!.nota_v1 !== undefined
    : item.correcao!.nota_c1 !== null && item.correcao!.nota_c1 !== undefined)
  const dadosGrafico = redacoesCorrigidasDoTipo.map((item) => {
    const tema = getTemaPorId(item.redacao.tema_id)
    return { nome: (tema?.titulo.slice(0, 12) + (tema && tema.titulo.length > 12 ? '...' : '')) || 'Tema', nota: item.correcao!.nota_total, data: item.redacao.enviado_em }
  })
  const metaPontos = modalidadeEfetiva === 'vestibular' ? 50 : 1000
  const mediaAtual = redacoesCorrigidasDoTipo.length > 0 ? Math.round(redacoesCorrigidasDoTipo.reduce((sum, item) => sum + item.correcao!.nota_total, 0) / redacoesCorrigidasDoTipo.length) : 0
  const ultimaCorrecao = redacoesCorrigidas[redacoesCorrigidas.length - 1]
  const mediaCompetencias = (() => {
    const correcoesEnem = redacoesCorrigidas.filter((i) => i.correcao!.nota_c1 !== null && i.correcao!.nota_c1 !== undefined)
    return correcoesEnem.length > 0 ? {
      c1: Math.round(correcoesEnem.reduce((s, i) => s + i.correcao!.nota_c1, 0) / correcoesEnem.length),
      c2: Math.round(correcoesEnem.reduce((s, i) => s + i.correcao!.nota_c2, 0) / correcoesEnem.length),
      c3: Math.round(correcoesEnem.reduce((s, i) => s + i.correcao!.nota_c3, 0) / correcoesEnem.length),
      c4: Math.round(correcoesEnem.reduce((s, i) => s + i.correcao!.nota_c4, 0) / correcoesEnem.length),
      c5: Math.round(correcoesEnem.reduce((s, i) => s + i.correcao!.nota_c5, 0) / correcoesEnem.length),
    } : { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 }
  })()
  const mediaCriteriosVestibular = (() => {
    const correcoesVestibular = redacoesCorrigidas.filter((i) => i.correcao!.nota_v1 !== null && i.correcao!.nota_v1 !== undefined)
    return correcoesVestibular.length > 0 ? {
      nota_v1: Math.round((correcoesVestibular.reduce((s, i) => s + (i.correcao!.nota_v1 || 0), 0) / correcoesVestibular.length) * 10) / 10,
      nota_v2: Math.round((correcoesVestibular.reduce((s, i) => s + (i.correcao!.nota_v2 || 0), 0) / correcoesVestibular.length) * 10) / 10,
      nota_v3: Math.round((correcoesVestibular.reduce((s, i) => s + (i.correcao!.nota_v3 || 0), 0) / correcoesVestibular.length) * 10) / 10,
      nota_v4: Math.round((correcoesVestibular.reduce((s, i) => s + (i.correcao!.nota_v4 || 0), 0) / correcoesVestibular.length) * 10) / 10,
    } : { nota_v1: 0, nota_v2: 0, nota_v3: 0, nota_v4: 0 }
  })()
  const proximoTema = temas.find((t) => !jaEnviouRedacao(t.id))

  const calcularSequencia = () => {
    if (redacoes.length === 0) return 0
    const diasComEnvio = new Set(redacoes.map((r) => new Date(r.enviado_em).toDateString()))
    let sequencia = 0
    let dataAtual = new Date()
    while (diasComEnvio.has(dataAtual.toDateString())) { sequencia++; dataAtual.setDate(dataAtual.getDate() - 1) }
    return sequencia
  }
  const sequenciaEstudos = calcularSequencia()

  if (checking) { return <div className="min-h-screen bg-background flex items-center justify-center"><p className="text-gray-400 dark:text-gray-500">Carregando...</p></div> }

  const menuItems = [
    { id: 'inicio' as PaginaAtiva, label: 'Início', icon: Home },
    { id: 'redacoes' as PaginaAtiva, label: 'Minhas Redações', icon: FileText },
    { id: 'temas' as PaginaAtiva, label: 'Temas', icon: BookOpen },
    { id: 'desempenho' as PaginaAtiva, label: 'Desempenho', icon: BarChart3 },
    { id: 'materiais' as PaginaAtiva, label: 'Materiais', icon: BookOpen },
  ]

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-950 flex">
      {/* Overlay do menu mobile */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`flex w-64 bg-white dark:bg-zinc-900 border-r border-gray-200 dark:border-zinc-800 flex-col fixed h-screen z-50 transform transition-transform duration-300 ease-in-out ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0`}
      >
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="md:hidden absolute top-4 right-4 text-gray-400 dark:text-gray-500 hover:text-black dark:hover:text-white p-1"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="px-3 py-6 border-b border-gray-100 dark:border-zinc-800 flex items-center">
          <img
            src={mountedTheme && resolvedTheme === 'dark' ? 'https://i.imgur.com/MXtS9VU.png' : 'https://i.imgur.com/tFYX194.png'}
            alt="Red1000"
            className="w-full h-auto object-contain"
          />
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon
            const isActive = paginaAtiva === item.id
            return (
              <button
                key={item.id}
                onClick={() => { setPaginaAtiva(item.id); setMobileMenuOpen(false) }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            )
          })}
        </nav>
      </aside>

      <div className="flex-1 md:ml-64">
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between transition-colors dark:bg-zinc-950 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-2 text-gray-600 dark:text-gray-300"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div>
              <h2 className="text-xl font-bold text-black dark:text-white">Olá, {userName.split(' ')[0]}! 👋</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">Continue assim! Você está no caminho da sua melhor versão.</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-700 dark:text-blue-400 font-semibold text-sm">
                {userName.charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-black dark:text-white">{userName}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="p-6">
          {paginaAtiva === 'inicio' && (
            <div className="space-y-6">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`border rounded-xl p-4 flex items-center justify-between transition-all shadow-sm ${mensalidade.status === 'Atrasada' ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900' : 'bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800'}`}>
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${mensalidade.status === 'Atrasada' ? 'bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400' : 'bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-gray-400'}`}>
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className={`text-sm font-bold ${mensalidade.status === 'Atrasada' ? 'text-red-700 dark:text-red-400' : 'text-black dark:text-white'}`}>Mensalidade {mensalidade.status === 'Atrasada' ? 'Atrasada' : mensalidade.status}</h3>
                      <p className={`text-xs mt-0.5 ${mensalidade.status === 'Atrasada' ? 'text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-gray-400'}`}>Vencimento: {mensalidade.dataVencimento}</p>
                    </div>
                  </div>
                  {mensalidade.status === 'Atrasada' && <AlertTriangle className="w-5 h-5 text-red-500 animate-pulse" />}
                </div>

                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 shadow-sm rounded-xl p-4 flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400"><FileText className="w-5 h-5" /></div>
                  <div className="flex-1">
                    <div className="flex justify-between items-center mb-1.5">
                      <h3 className="text-sm font-bold text-black dark:text-white">Correções</h3>
                      <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded-full">{correcoesAluno.total - correcoesAluno.usadas} restantes</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-full bg-gray-100 dark:bg-zinc-800 rounded-full h-1.5"><div className="bg-blue-600 h-1.5 rounded-full transition-all" style={{ width: `${(correcoesAluno.usadas / correcoesAluno.total) * 100}%` }}></div></div>
                      <span className="text-[10px] text-gray-400 dark:text-gray-500 whitespace-nowrap font-medium">{correcoesAluno.usadas}/{correcoesAluno.total}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-bold text-black dark:text-white flex items-center gap-2"><Target className="w-4 h-4 text-blue-700 dark:text-blue-400" />Rumo à sua meta</h3>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">Meta: {metaPontos} pontos</p>
                  <div className="w-full bg-gray-100 dark:bg-zinc-800 rounded-full h-3 mb-2"><div className="bg-blue-700 h-3 rounded-full transition-all" style={{ width: `${Math.min((mediaAtual / metaPontos) * 100, 100)}%` }} /></div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{mediaAtual > 0 ? `Você já alcançou ${mediaAtual} de ${metaPontos} pontos!` : 'Envie sua primeira redação para começar a acompanhar sua evolução.'}</p>
                </div>

                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                  <div className="flex items-center gap-2 mb-2"><Flame className="w-5 h-5 text-orange-500" /><h3 className="font-bold text-black dark:text-white text-sm">Sequência de estudos</h3></div>
                  <p className="text-3xl font-bold text-black dark:text-white">{sequenciaEstudos} {sequenciaEstudos === 1 ? 'dia' : 'dias'}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{sequenciaEstudos > 0 ? 'Bora continuar!' : 'Envie uma redação hoje para começar'}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                  <div className="flex items-center gap-2 mb-4"><TrendingUp className="w-5 h-5 text-blue-700 dark:text-blue-400" /><h3 className="font-bold text-black dark:text-white">Evolução das notas</h3></div>
                  {dadosGrafico.length > 0 ? (
                    <ResponsiveContainer width="100%" height={220}>
                      <LineChart data={dadosGrafico} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" className="dark:opacity-10" />
                        <XAxis dataKey="nome" tick={{ fontSize: 11, fill: '#666' }} />
                        <YAxis domain={[0, metaPontos]} tick={{ fontSize: 11, fill: '#666' }} />
                        <Tooltip formatter={(value) => [`${value}/${metaPontos}`, 'Nota']} contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '13px' }} />
                        <Line type="monotone" dataKey="nota" stroke="#1d4ed8" strokeWidth={2} dot={{ fill: '#1d4ed8', r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : <p className="text-sm text-gray-400 dark:text-gray-500 py-12 text-center">Nenhuma redação corrigida ainda.</p>}
                </div>

                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                  <h3 className="font-bold text-black dark:text-white mb-4">Desempenho por competência</h3>
                  {redacoesCorrigidasDoTipo.length === 0 ? (
                    <p className="text-sm text-gray-400 dark:text-gray-500 py-12 text-center">Nenhuma redação corrigida ainda.</p>
                  ) : modalidadeEfetiva === 'vestibular' ? (
                    <div className="space-y-3">
                      {CRITERIOS_VESTIBULAR.map((crit) => (
                        <div key={crit.nota}>
                          <div className="flex items-center justify-between text-sm mb-1"><span className="text-gray-600 dark:text-gray-400">{crit.label} <span className="text-xs text-gray-400 dark:text-gray-500">(peso {crit.peso})</span></span><span className="font-semibold text-black dark:text-white">{mediaCriteriosVestibular[crit.nota]} / 3</span></div>
                          <div className="w-full bg-gray-100 dark:bg-zinc-800 rounded-full h-2"><div className="bg-blue-700 h-2 rounded-full" style={{ width: `${(mediaCriteriosVestibular[crit.nota] / 3) * 100}%` }} /></div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {[ { label: 'C1 - Norma padrão', valor: mediaCompetencias.c1 }, { label: 'C2 - Compreensão da proposta', valor: mediaCompetencias.c2 }, { label: 'C3 - Argumentação', valor: mediaCompetencias.c3 }, { label: 'C4 - Coesão textual', valor: mediaCompetencias.c4 }, { label: 'C5 - Proposta de intervenção', valor: mediaCompetencias.c5 } ].map((c) => (
                        <div key={c.label}>
                          <div className="flex items-center justify-between text-sm mb-1"><span className="text-gray-600 dark:text-gray-400">{c.label}</span><span className="font-semibold text-black dark:text-white">{c.valor} / 200</span></div>
                          <div className="w-full bg-gray-100 dark:bg-zinc-800 rounded-full h-2"><div className="bg-blue-700 h-2 rounded-full" style={{ width: `${(c.valor / 200) * 100}%` }} /></div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                  <h3 className="font-bold text-black dark:text-white mb-3">Última redação corrigida</h3>
                  {ultimaCorrecao ? (
                    <div className="flex items-center justify-between">
                      <div><p className="text-sm text-gray-500 dark:text-gray-400">Tema: <span className="font-medium text-black dark:text-white">{getTemaPorId(ultimaCorrecao.redacao.tema_id)?.titulo}</span></p><p className="text-xs text-gray-400 dark:text-gray-500">Corrigida em {new Date(ultimaCorrecao.redacao.enviado_em).toLocaleDateString('pt-BR')}</p></div>
                      <div className="text-right"><p className="text-2xl font-bold text-blue-700 dark:text-blue-400">{ultimaCorrecao.correcao!.nota_total}</p><button onClick={() => setCorrecaoVisualizada(ultimaCorrecao.correcao!)} className="text-xs text-blue-700 dark:text-blue-400 font-semibold hover:underline">Ver correção</button></div>
                    </div>
                  ) : <p className="text-sm text-gray-400 dark:text-gray-500">Nenhuma correção ainda.</p>}
                </div>

                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                  <h3 className="font-bold text-black dark:text-white mb-3">Próximo tema</h3>
                  {proximoTema ? (
                    <div className="flex items-center justify-between">
                      <div><p className="font-medium text-black dark:text-white text-sm">{proximoTema.titulo}</p><p className="text-xs text-gray-400 dark:text-gray-500">Disponível até {new Date(proximoTema.prazo).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</p></div>
                      <button onClick={() => setTemaSelecionado(proximoTema)} className="bg-black dark:bg-white text-white dark:text-black px-4 py-2 rounded-lg text-xs font-semibold hover:bg-black/90 dark:hover:bg-gray-200 transition-all">Enviar redação</button>
                    </div>
                  ) : <p className="text-sm text-gray-400 dark:text-gray-500">Nenhum tema pendente. Você está em dia! 🎉</p>}
                </div>
              </div>
            </div>
          )}

          {paginaAtiva === 'temas' && (
            <div>
              <h2 className="text-lg font-bold text-black dark:text-white mb-4">Temas Disponíveis</h2>
              {loadingTemas && <p className="text-gray-500 dark:text-gray-400">Carregando temas...</p>}
              {!loadingTemas && temas.length === 0 && <p className="text-gray-500 dark:text-gray-400">Nenhum tema disponível ainda.</p>}
              {!loadingTemas && temas.length > 0 && (
                <div className="space-y-3">
                  {temas.map((tema) => {
                    const enviado = jaEnviouRedacao(tema.id)
                    const redacaoDoTema = getRedacaoPorTema(tema.id)
                    const correcao = redacaoDoTema ? getCorrecaoPorRedacao(redacaoDoTema.id) : undefined
                    const anexosDoTema = getAnexosPorTema(tema.id)
                    return (
                      <div key={tema.id} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-4">
                        <div className="flex items-start justify-between"><h3 className="font-semibold text-black dark:text-white">{tema.titulo}</h3><span className="text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap ml-2">Prazo: {new Date(tema.prazo).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</span></div>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{tema.descricao}</p>
                        {anexosDoTema.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {anexosDoTema.map((anexo) => (
                              anexo.url.match(/\.(jpg|jpeg|png|webp|gif)$/i) ? (
                                <a key={anexo.id} href={anexo.url} target="_blank" rel="noopener noreferrer">
                                  <img src={anexo.url} alt="Anexo do tema" className="h-20 w-20 object-cover rounded-lg border border-gray-200 dark:border-zinc-800" />
                                </a>
                              ) : (
                                <a key={anexo.id} href={anexo.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-2 bg-gray-50 dark:bg-zinc-800 rounded-lg text-xs text-blue-700 dark:text-blue-400 font-semibold hover:underline">
                                  <FileText className="w-4 h-4" />Ver anexo
                                </a>
                              )
                            ))}
                          </div>
                        )}
                        {enviado ? (
                          correcao ? (
                            <button onClick={() => setCorrecaoVisualizada(correcao)} className="mt-3 flex items-center gap-2 text-sm text-blue-700 dark:text-blue-400 font-semibold hover:underline"><FileText className="w-4 h-4" />Corrigida — Nota: {correcao.nota_total}/{correcao.nota_c1 !== null && correcao.nota_c1 !== undefined ? "1000" : "50"} (ver detalhes)</button>
                          ) : (
                            <div className="mt-3 flex items-center gap-2 text-sm text-green-600 dark:text-green-400 font-medium"><FileText className="w-4 h-4" />Redação enviada — aguardando correção</div>
                          )
                        ) : (
                          <button onClick={() => setTemaSelecionado(tema)} className="mt-3 flex items-center gap-2 bg-black dark:bg-white text-white dark:text-black px-4 py-2 rounded-lg text-sm font-semibold hover:bg-black/90 dark:hover:bg-gray-200 transition-all"><Send className="w-4 h-4" />Enviar Redação</button>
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
              <h2 className="text-lg font-bold text-black dark:text-white mb-4">Minhas Redações</h2>
              {redacoes.length === 0 && <p className="text-gray-500 dark:text-gray-400">Você ainda não enviou nenhuma redação.</p>}
              <div className="space-y-3">
                {redacoes.map((redacao) => {
                  const tema = getTemaPorId(redacao.tema_id)
                  const correcao = getCorrecaoPorRedacao(redacao.id)
                  return (
                    <div key={redacao.id} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <div><p className="font-semibold text-black dark:text-white">{tema?.titulo}</p><p className="text-xs text-gray-400 dark:text-gray-500">Enviada em {new Date(redacao.enviado_em).toLocaleDateString('pt-BR')}</p></div>
                        {correcao ? <button onClick={() => setCorrecaoVisualizada(correcao)} className="text-sm text-blue-700 dark:text-blue-400 font-semibold hover:underline">{correcao.nota_total}/{correcao.nota_c1 !== null && correcao.nota_c1 !== undefined ? "1000" : "50"} — ver correção</button> : <span className="text-sm text-gray-400 dark:text-gray-500">Aguardando correção</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {paginaAtiva === 'desempenho' && (
            <div className="space-y-6">
              <h2 className="text-lg font-bold text-black dark:text-white mb-4">Desempenho</h2>
              <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                <h3 className="font-bold text-black dark:text-white mb-4">Evolução das notas</h3>
                {dadosGrafico.length > 0 ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={dadosGrafico}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" className="dark:opacity-10" />
                      <XAxis dataKey="nome" tick={{ fontSize: 11, fill: '#666' }} />
                      <YAxis domain={[0, metaPontos]} tick={{ fontSize: 11, fill: '#666' }} />
                      <Tooltip formatter={(value) => [`${value}/${metaPontos}`, 'Nota']} contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '13px' }} />
                      <Line type="monotone" dataKey="nota" stroke="#1d4ed8" strokeWidth={2} dot={{ fill: '#1d4ed8', r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : <p className="text-sm text-gray-400 dark:text-gray-500 py-12 text-center">Nenhuma redação corrigida ainda.</p>}
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                <h3 className="font-bold text-black dark:text-white mb-4">Média por competência</h3>
                {redacoesCorrigidasDoTipo.length === 0 ? (
                  <p className="text-sm text-gray-400 dark:text-gray-500 py-12 text-center">Nenhuma redação corrigida ainda.</p>
                ) : modalidadeEfetiva === 'vestibular' ? (
                  <div className="space-y-3">
                    {CRITERIOS_VESTIBULAR.map((crit) => (
                      <div key={crit.nota}>
                        <div className="flex items-center justify-between text-sm mb-1"><span className="text-gray-600 dark:text-gray-400">{crit.label} <span className="text-xs text-gray-400 dark:text-gray-500">(peso {crit.peso})</span></span><span className="font-semibold text-black dark:text-white">{mediaCriteriosVestibular[crit.nota]} / 3</span></div>
                        <div className="w-full bg-gray-100 dark:bg-zinc-800 rounded-full h-2"><div className="bg-blue-700 h-2 rounded-full" style={{ width: `${(mediaCriteriosVestibular[crit.nota] / 3) * 100}%` }} /></div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {[ { label: 'C1 - Norma padrão', valor: mediaCompetencias.c1 }, { label: 'C2 - Compreensão da proposta', valor: mediaCompetencias.c2 }, { label: 'C3 - Argumentação', valor: mediaCompetencias.c3 }, { label: 'C4 - Coesão textual', valor: mediaCompetencias.c4 }, { label: 'C5 - Proposta de intervenção', valor: mediaCompetencias.c5 } ].map((c) => (
                      <div key={c.label}>
                        <div className="flex items-center justify-between text-sm mb-1"><span className="text-gray-600 dark:text-gray-400">{c.label}</span><span className="font-semibold text-black dark:text-white">{c.valor} / 200</span></div>
                        <div className="w-full bg-gray-100 dark:bg-zinc-800 rounded-full h-2"><div className="bg-blue-700 h-2 rounded-full" style={{ width: `${(c.valor / 200) * 100}%` }} /></div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* NOVA ABA DE MATERIAIS PARA O ALUNO */}
          {paginaAtiva === 'materiais' && (
            <div>
              <h2 className="text-lg font-bold text-black dark:text-white mb-4">Materiais de Estudo Disponíveis</h2>
              {loadingMateriaisAluno && <p className="text-gray-500 dark:text-gray-400">Carregando materiais...</p>}
              {!loadingMateriaisAluno && materiaisAluno.length === 0 && <p className="text-gray-500 dark:text-gray-400">Nenhum material disponível para você no momento.</p>}
              {!loadingMateriaisAluno && materiaisAluno.length > 0 && (
                <div className="space-y-3">
                  {materiaisAluno.map((mat) => (
                    <div key={mat.id} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-4">
                      <h3 className="font-semibold text-black dark:text-white">{mat.titulo}</h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{mat.descricao}</p>
                      {mat.arquivo_url && (
                        <a href={mat.arquivo_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 mt-3 text-sm text-blue-700 dark:text-blue-400 font-semibold hover:underline">
                          📄 Acessar Material
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>

        <Footer />
      </div>

      {correcaoVisualizada && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-black dark:text-white text-lg">
                Nota Total: {correcaoVisualizada.nota_total}/{correcaoVisualizada.nota_c1 !== null && correcaoVisualizada.nota_c1 !== undefined ? '1000' : '50'}
              </h3>
              <button onClick={() => setCorrecaoVisualizada(null)} className="text-gray-400 dark:text-gray-500 hover:text-black dark:hover:text-white">✕</button>
            </div>
            <div className="space-y-3">
              {correcaoVisualizada.nota_c1 === null || correcaoVisualizada.nota_c1 === undefined ? (
                CRITERIOS_VESTIBULAR.map((crit, i) => (
                  <div key={i} className="border border-gray-200 dark:border-zinc-800 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-semibold text-black dark:text-white">{crit.label} <span className="text-xs font-normal text-gray-400 dark:text-gray-500">(peso {crit.peso})</span></p>
                      <span className="text-sm font-bold text-blue-700 dark:text-blue-400">{(correcaoVisualizada as any)[crit.nota]}/3 · {((correcaoVisualizada as any)[crit.nota] || 0) * crit.peso}/{crit.peso * 3} pts</span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{correcaoVisualizada[crit.feedback]}</p>
                  </div>
                ))
              ) : (
                [ { nota: correcaoVisualizada.nota_c1, feedback: correcaoVisualizada.feedback_c1, label: 'C1 — Norma padrão' }, { nota: correcaoVisualizada.nota_c2, feedback: correcaoVisualizada.feedback_c2, label: 'C2 — Compreensão da proposta' }, { nota: correcaoVisualizada.nota_c3, feedback: correcaoVisualizada.feedback_c3, label: 'C3 — Argumentação' }, { nota: correcaoVisualizada.nota_c4, feedback: correcaoVisualizada.feedback_c4, label: 'C4 — Coesão textual' }, { nota: correcaoVisualizada.nota_c5, feedback: correcaoVisualizada.feedback_c5, label: 'C5 — Intervenção' } ].map((comp, i) => (
                <div key={i} className="border border-gray-200 dark:border-zinc-800 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-1"><p className="text-sm font-semibold text-black dark:text-white">{comp.label}</p><span className="text-sm font-bold text-blue-700 dark:text-blue-400">{comp.nota}/200</span></div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{comp.feedback}</p>
                </div>
                ))
              )}
            </div>
            {correcaoVisualizada.correcoes_anexos && correcaoVisualizada.correcoes_anexos.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-sm font-semibold text-black dark:text-white">Documentos do professor</p>
                {correcaoVisualizada.correcoes_anexos.map((anexo) => (
                  <a key={anexo.id} href={anexo.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg text-sm text-blue-700 dark:text-blue-400 font-semibold hover:underline">
                    📄 {anexo.nome_arquivo}
                  </a>
                ))}
              </div>
            )}
            <button onClick={() => setCorrecaoVisualizada(null)} className="w-full mt-4 bg-black dark:bg-white text-white dark:text-black py-3 rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 transition-all">Fechar</button>
          </div>
        </div>
      )}

      {/* MODAL DE ENVIO */}
      {temaSelecionado && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-black dark:text-white mb-1">{temaSelecionado.titulo}</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">{temaSelecionado.descricao}</p>

            {getAnexosPorTema(temaSelecionado.id).length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {getAnexosPorTema(temaSelecionado.id).map((anexo) => (
                  anexo.url.match(/\.(jpg|jpeg|png|webp|gif)$/i) ? (
                    <a key={anexo.id} href={anexo.url} target="_blank" rel="noopener noreferrer">
                      <img src={anexo.url} alt="Anexo do tema" className="h-24 w-24 object-cover rounded-lg border border-gray-200 dark:border-zinc-800" />
                    </a>
                  ) : (
                    <a key={anexo.id} href={anexo.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-2 bg-gray-50 dark:bg-zinc-800 rounded-lg text-xs text-blue-700 dark:text-blue-400 font-semibold hover:underline">
                      <FileText className="w-4 h-4" />Ver anexo
                    </a>
                  )
                ))}
              </div>
            )}

            <div className="flex gap-2 mb-4">
              <button type="button" onClick={() => { setModoEnvio('texto'); setArquivosUpload([]) }} className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg text-xs font-semibold border-2 transition-all ${modoEnvio === 'texto' ? 'border-blue-700 dark:border-blue-500 text-black dark:text-white bg-blue-50 dark:bg-blue-950/40' : 'border-gray-200 dark:border-zinc-700 text-gray-400 dark:text-gray-500'}`}><Type className="w-5 h-5" />Texto</button>
              <button type="button" onClick={() => { setModoEnvio('foto'); setTextoRedacao('') }} className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg text-xs font-semibold border-2 transition-all ${modoEnvio === 'foto' ? 'border-blue-700 dark:border-blue-500 text-black dark:text-white bg-blue-50 dark:bg-blue-950/40' : 'border-gray-200 dark:border-zinc-700 text-gray-400 dark:text-gray-500'}`}><Upload className="w-5 h-5" />Foto</button>
              <button type="button" onClick={() => { setModoEnvio('pdf'); setTextoRedacao('') }} className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg text-xs font-semibold border-2 transition-all ${modoEnvio === 'pdf' ? 'border-blue-700 dark:border-blue-500 text-black dark:text-white bg-blue-50 dark:bg-blue-950/40' : 'border-gray-200 dark:border-zinc-700 text-gray-400 dark:text-gray-500'}`}><FileText className="w-5 h-5" />PDF</button>
            </div>

            {erro && <div className="mb-4 p-3 bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 rounded-lg text-sm">{erro}</div>}

            <form onSubmit={handleEnviarRedacao} className="space-y-4">
              {modoEnvio === 'texto' && (
                <textarea rows={12} value={textoRedacao} onChange={(e) => setTextoRedacao(e.target.value)} placeholder="Escreva sua redação aqui..." className="w-full px-4 py-3 bg-white dark:bg-zinc-800 border border-gray-300 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500" />
              )}

              {(modoEnvio === 'foto' || modoEnvio === 'pdf') && (
                <FileUploadCard
                  files={arquivosUpload}
                  onFilesChange={handleFilesChange}
                  onFileRemove={handleFileRemove}
                  className="shadow-none border-gray-200 dark:border-zinc-700 w-full max-w-full"
                />
              )}

              <div className="flex gap-3">
                <button type="button" onClick={resetForm} className="flex-1 border border-gray-300 dark:border-zinc-700 text-black dark:text-white py-3 rounded-lg font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all">Cancelar</button>
                <button type="submit" disabled={enviando} className="flex-1 bg-black dark:bg-white text-white dark:text-black py-3 rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 disabled:opacity-50 transition-all">{enviando ? 'Enviando...' : 'Enviar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}