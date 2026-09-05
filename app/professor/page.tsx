'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import {
  Users, BookOpen, FileCheck, LayoutDashboard, TrendingUp,
  FileText, CheckCircle2, Calendar, Clock, ArrowUpRight,
  CreditCard, MonitorPlay, Edit, Plus, AlertCircle, Upload, Trash2,
  Menu, X
} from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'

import { FileUploadCard, UploadedFile } from '@/components/ui/file-upload-card'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Footer } from '@/components/Footer'
import { useTheme } from 'next-themes'

type Tab = 'dashboard' | 'alunos' | 'temas' | 'correcoes' | 'pagamentos' | 'aulas' | 'materiais'

interface Aluno { id: string; name: string; email: string; created_at: string; modalidade?: 'enem' | 'vestibular' }
interface Tema { id: string; titulo: string; descricao: string; prazo: string; created_at: string; tipo_redacao?: 'enem' | 'vestibular' | 'concurso' }
interface Redacao { id: string; tema_id: string; aluno_id: string; conteudo_texto: string | null; arquivo_url: string | null; status: string; enviado_em: string; temas?: { titulo: string; tipo_redacao?: 'enem' | 'vestibular' | 'concurso' }; users?: { name: string } }
interface Correcao {
  id: string; redacao_id: string
  nota_c1: number; nota_c2: number; nota_c3: number; nota_c4: number; nota_c5: number
  nota_v1?: number; nota_v2?: number; nota_v3?: number; nota_v4?: number
  nota_total: number; corrigido_em: string
  feedback_c1?: string; feedback_c2?: string; feedback_c3?: string; feedback_c4?: string; feedback_c5?: string
  feedback_v1?: string; feedback_v2?: string; feedback_v3?: string; feedback_v4?: string
  correcoes_anexos?: { id: string; url: string; nome_arquivo: string; tipo: string }[]
}

const STATUS_COLORS: Record<string, string> = { corrigida: '#1d4ed8', aguardando: '#f59e0b', rascunho: '#9ca3af' }
const STATUS_LABELS: Record<string, string> = { corrigida: 'Corrigidas', aguardando: 'Aguardando correção', rascunho: 'Rascunhos' }

const CRITERIOS_VESTIBULAR = [
  { nota: 'v1' as const, feedback: 'feedbackV1' as const, label: 'Tema, coletânea e autoria', pergunta: 'A resposta sustenta um ponto de vista próprio?', peso: 3 },
  { nota: 'v2' as const, feedback: 'feedbackV2' as const, label: 'Gênero e tipo textual', pergunta: 'O texto cumpre a composição solicitada?', peso: 2 },
  { nota: 'v3' as const, feedback: 'feedbackV3' as const, label: 'Coesão, coerência e progressão', pergunta: 'Cada etapa faz o raciocínio avançar?', peso: 3 },
  { nota: 'v4' as const, feedback: 'feedbackV4' as const, label: 'Convenções da escrita', pergunta: 'A linguagem é precisa, concisa e formal?', peso: 2 },
]
// Pontuação bruta máxima = soma dos pesos × 3 (nota-base vai de 0 a 3 por critério)
const PONTUACAO_BRUTA_MAXIMA_VESTIBULAR = CRITERIOS_VESTIBULAR.reduce((s, c) => s + c.peso * 3, 0) // = 30
const ESCALA_FINAL_VESTIBULAR = 50 // nota final convertida, pedagogicamente equivalente ao "nota_total" do ENEM (0-1000)

export default function ProfessorDashboard() {
  const router = useRouter()
  const { resolvedTheme } = useTheme()
  const [mountedTheme, setMountedTheme] = useState(false)
  const [activeTab, setActiveTab] = useState<Tab>('dashboard')
  const [checking, setChecking] = useState(true)
  const [alunos, setAlunos] = useState<Aluno[]>([])
  const [loadingAlunos, setLoadingAlunos] = useState(true)
  const [temas, setTemas] = useState<Tema[]>([])
  const [loadingTemas, setLoadingTemas] = useState(true)
  const [professorId, setProfessorId] = useState('')
  const [professorNome, setProfessorNome] = useState('')
  
  const [showForm, setShowForm] = useState(false)
  const [novoTema, setNovoTema] = useState<{ titulo: string; descricao: string; prazo: string; tipoRedacao: 'enem' | 'vestibular' | 'concurso' }>({ titulo: '', descricao: '', prazo: '', tipoRedacao: 'enem' })
  const [editandoTema, setEditandoTema] = useState(false)
  const [formEditarTema, setFormEditarTema] = useState<{ titulo: string; descricao: string; prazo: string; tipoRedacao: 'enem' | 'vestibular' | 'concurso' }>({ titulo: '', descricao: '', prazo: '', tipoRedacao: 'enem' })
  const [salvandoEdicaoTema, setSalvandoEdicaoTema] = useState(false)
  const [erroEdicaoTema, setErroEdicaoTema] = useState('')
  const [arquivosEdicaoTemaUpload, setArquivosEdicaoTemaUpload] = useState<UploadedFile[]>([])
  const [removendoAnexoTema, setRemovendoAnexoTema] = useState<string | null>(null)
  const [alunosSelecionados, setAlunosSelecionados] = useState<string[]>([])
  
  const [arquivosTemaUpload, setArquivosTemaUpload] = useState<UploadedFile[]>([])
  const [arquivosAulaUpload, setArquivosAulaUpload] = useState<UploadedFile[]>([])
  const [arquivosCorrecaoUpload, setArquivosCorrecaoUpload] = useState<UploadedFile[]>([])
  
  const [criandoTema, setCriandoTema] = useState(false)
  const [erroTema, setErroTema] = useState('')
  
  const [redacoesPendentes, setRedacoesPendentes] = useState<Redacao[]>([])
  const [loadingRedacoes, setLoadingRedacoes] = useState(true)
  const [redacaoSelecionada, setRedacaoSelecionada] = useState<Redacao | null>(null)
  const NOTAS_VAZIAS = { c1: '', c2: '', c3: '', c4: '', c5: '', feedbackC1: '', feedbackC2: '', feedbackC3: '', feedbackC4: '', feedbackC5: '', v1: '', v2: '', v3: '', v4: '', feedbackV1: '', feedbackV2: '', feedbackV3: '', feedbackV4: '' }
  const [notas, setNotas] = useState(NOTAS_VAZIAS)
  const [corrigindo, setCorrigindo] = useState(false)
  const [erroCorrecao, setErroCorrecao] = useState('')
  const [subTabCorrecoes, setSubTabCorrecoes] = useState<'pendentes' | 'historico'>('pendentes')
  const [filtroAlunoHistorico, setFiltroAlunoHistorico] = useState('')
  const [correcaoHistoricoAberta, setCorrecaoHistoricoAberta] = useState<{ correcao: Correcao; redacao: Redacao } | null>(null)

  const [mensalidades, setMensalidades] = useState<any[]>([])
  const [loadingMensalidades, setLoadingMensalidades] = useState(true)
  const [editarPagamento, setEditarPagamento] = useState<any>(null)
  const [formPagamento, setFormPagamento] = useState<{ data_ultimo_pagamento: string; data_vencimento: string; status: string; renovarCiclo: boolean }>({ data_ultimo_pagamento: '', data_vencimento: '', status: 'Pendente', renovarCiclo: false })
  const [salvandoPagamento, setSalvandoPagamento] = useState(false)

  const [aulas, setAulas] = useState<any[]>([])
  const [loadingAulas, setLoadingAulas] = useState(true)
  const [showAulaForm, setShowAulaForm] = useState(false)
  const [novaAula, setNovaAula] = useState({ aluno_id: '', data_aula: '', horario: '', assunto: '', observacoes: '' })
  const [salvandoAula, setSalvandoAula] = useState(false)
  const [aulaSelecionada, setAulaSelecionada] = useState<any>(null)
  const [temaSelecionado, setTemaSelecionado] = useState<any>(null)
  const [showGerenciarAlunos, setShowGerenciarAlunos] = useState(false)
  const [novosAlunosParaTema, setNovosAlunosParaTema] = useState<string[]>([])
  const [adicionandoAlunosTema, setAdicionandoAlunosTema] = useState(false)
  const [erroGerenciarAlunos, setErroGerenciarAlunos] = useState('')
  const [materialSelecionado, setMaterialSelecionado] = useState<any>(null)

  // ESTADOS DE MATERIAIS
  const [materiais, setMateriais] = useState<any[]>([])
  const [loadingMateriais, setLoadingMateriais] = useState(true)
  const [showMaterialForm, setShowMaterialForm] = useState(false)
  const [novoMaterial, setNovoMaterial] = useState({ titulo: '', descricao: '' })
  const [editandoMaterial, setEditandoMaterial] = useState(false)
  const [formEditarMaterial, setFormEditarMaterial] = useState({ titulo: '', descricao: '' })
  const [arquivosEdicaoMaterialUpload, setArquivosEdicaoMaterialUpload] = useState<UploadedFile[]>([])
  const [salvandoEdicaoMaterial, setSalvandoEdicaoMaterial] = useState(false)
  const [erroEdicaoMaterial, setErroEdicaoMaterial] = useState('')
  const [alunosMaterialSelecionados, setAlunosMaterialSelecionados] = useState<string[]>([])
  const [arquivosMaterialUpload, setArquivosMaterialUpload] = useState<UploadedFile[]>([])
  const [criandoMaterial, setCriandoMaterial] = useState(false)
  const [erroMaterial, setErroMaterial] = useState('')

  // ESTADOS DE GERENCIAMENTO DE ALUNOS EM MATERIAIS (adicionar/remover sem duplicar material)
  const [showGerenciarAlunosMaterial, setShowGerenciarAlunosMaterial] = useState(false)
  const [novosAlunosParaMaterial, setNovosAlunosParaMaterial] = useState<string[]>([])
  const [adicionandoAlunosMaterial, setAdicionandoAlunosMaterial] = useState(false)
  const [erroGerenciarAlunosMaterial, setErroGerenciarAlunosMaterial] = useState('')
  const [removendoAlunoVinculo, setRemovendoAlunoVinculo] = useState<string | null>(null)

  const [todasRedacoes, setTodasRedacoes] = useState<Redacao[]>([])
  const [todasCorrecoes, setTodasCorrecoes] = useState<Correcao[]>([])
  const [loadingDashboard, setLoadingDashboard] = useState(true)
  const [alunoFiltroDesempenho, setAlunoFiltroDesempenho] = useState('todos')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    setMountedTheme(true)
  }, [])

  useEffect(() => {
    const checkAccess = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      const { data: userData, error: userError } = await supabase.from('users').select('role, name').eq('id', user.id).single()
      if (userError || !userData) {
        await supabase.auth.signOut()
        router.push('/login')
        return
      }
      if (userData.role !== 'professor') { router.push('/aluno'); return }

      setChecking(false)
      setProfessorId(user.id)
      setProfessorNome(userData.name || '')
      fetchAlunos(user.id)
      fetchTemas(user.id)
      fetchRedacoesPendentes(user.id)
      fetchDashboardData(user.id)
      fetchMensalidades()
      fetchAulas(user.id)
      fetchMateriais(user.id)
    }

    const fetchMateriais = async (profId: string) => {
      setLoadingMateriais(true)
      const { data } = await supabase.from('materiais').select('*, materiais_alunos(aluno_id)').eq('professor_id', profId).order('created_at', { ascending: false })
      if (data) setMateriais(data)
      setLoadingMateriais(false)
    }

    const fetchDashboardData = async (profId: string) => {
      setLoadingDashboard(true)
      const { data: temasDoProfessor } = await supabase.from('temas').select('id').eq('professor_id', profId)
      if (temasDoProfessor && temasDoProfessor.length > 0) {
        const temaIds = temasDoProfessor.map((t) => t.id)
        const { data: redacoesData } = await supabase.from('redacoes').select('*, temas(titulo, tipo_redacao), users(name)').in('tema_id', temaIds)
        if (redacoesData) {
          setTodasRedacoes(redacoesData as any)
          const redacaoIds = redacoesData.map((r) => r.id)
          if (redacaoIds.length > 0) {
            const { data: correcoesData } = await supabase.from('correcoes').select('*, correcoes_anexos(*)').in('redacao_id', redacaoIds)
            if (correcoesData) setTodasCorrecoes(correcoesData)
          }
        }
      }
      setLoadingDashboard(false)
    }

    const fetchRedacoesPendentes = async (profId: string) => {
      setLoadingRedacoes(true)
      const { data: temasDoProfessor } = await supabase.from('temas').select('id').eq('professor_id', profId)
      if (temasDoProfessor && temasDoProfessor.length > 0) {
        const temaIds = temasDoProfessor.map((t) => t.id)
        const { data, error } = await supabase.from('redacoes').select('*, temas(titulo, tipo_redacao), users(name)').in('tema_id', temaIds).eq('status', 'aguardando').order('enviado_em', { ascending: true })
        if (!error && data) setRedacoesPendentes(data as any)
      }
      setLoadingRedacoes(false)
    }

    const fetchTemas = async (profId: string) => {
      setLoadingTemas(true)
      const { data, error } = await supabase.from('temas').select('*, temas_alunos(aluno_id), temas_anexos(*)').eq('professor_id', profId).order('created_at', { ascending: false })
      if (!error && data) setTemas(data)
      setLoadingTemas(false)
    }

    const fetchAlunos = async (professorId: string) => {
      setLoadingAlunos(true)
      const { data, error } = await supabase.from('professor_aluno').select('aluno_id, users!professor_aluno_aluno_id_fkey(id, name, email, created_at, modalidade)').eq('professor_id', professorId)
      if (!error && data) {
        const listaAlunos = data.map((item: any) => item.users).filter(Boolean)
        setAlunos(listaAlunos)
      }
      setLoadingAlunos(false)
    }

    const fetchMensalidades = async () => {
      setLoadingMensalidades(true)
      const { data, error } = await supabase.from('mensalidades').select('*')
      if (!error && data) setMensalidades(data)
      setLoadingMensalidades(false)
    }

    const fetchAulas = async (profId: string) => {
      setLoadingAulas(true)
      const { data, error } = await supabase.from('aulas').select('*, users!aulas_aluno_id_fkey(name), aulas_anexos(*)').eq('professor_id', profId).order('data', { ascending: false })
      if (error) console.error('Erro ao buscar aulas:', error)
      if (!error && data) setAulas(data)
      setLoadingAulas(false)
    }

    checkAccess()
  }, [router])


  // --- FUNÇÕES DE UPLOAD DO PROFESSOR ---
  const handleArquivosTemaChange = (newFiles: File[]) => {
    const newUploads = newFiles.map((file) => ({ id: `${file.name}-${Date.now()}`, file, progress: 100, status: "completed" as const }))
    setArquivosTemaUpload((prev) => [...prev, ...newUploads])
  }
  const handleArquivosTemaRemove = (id: string) => setArquivosTemaUpload(prev => prev.filter(f => f.id !== id))

  const handleArquivosEdicaoTemaChange = (newFiles: File[]) => {
    const newUploads = newFiles.map((file) => ({ id: `${file.name}-${Date.now()}`, file, progress: 100, status: "completed" as const }))
    setArquivosEdicaoTemaUpload((prev) => [...prev, ...newUploads])
  }
  const handleArquivosEdicaoTemaRemove = (id: string) => setArquivosEdicaoTemaUpload(prev => prev.filter(f => f.id !== id))

  const handleRemoverAnexoTema = async (anexoId: string) => {
    if (!temaSelecionado) return
    if (!confirm('Remover este anexo do tema? Ele deixará de aparecer para os alunos imediatamente.')) return
    setRemovendoAnexoTema(anexoId)
    try {
      const { error } = await supabase.from('temas_anexos').delete().eq('id', anexoId)
      if (error) throw error
      const atualizarTemaSemAnexo = (t: any) => t.id === temaSelecionado.id ? { ...t, temas_anexos: (t.temas_anexos || []).filter((a: any) => a.id !== anexoId) } : t
      setTemas(prev => prev.map(atualizarTemaSemAnexo))
      setTemaSelecionado((prev: any) => prev ? atualizarTemaSemAnexo(prev) : prev)
    } catch (err: any) {
      alert(`Erro ao remover anexo: ${err.message}`)
    } finally {
      setRemovendoAnexoTema(null)
    }
  }

  const handleArquivosAulaChange = (newFiles: File[]) => {
    const newUploads = newFiles.map((file) => ({ id: `${file.name}-${Date.now()}`, file, progress: 100, status: "completed" as const }))
    setArquivosAulaUpload((prev) => [...prev, ...newUploads])
  }
  const handleArquivosAulaRemove = (id: string) => setArquivosAulaUpload(prev => prev.filter(f => f.id !== id))

  const handleArquivosMaterialChange = (newFiles: File[]) => {
    const newUploads = newFiles.map((file) => ({ id: `${file.name}-${Date.now()}`, file, progress: 100, status: "completed" as const }))
    setArquivosMaterialUpload((prev) => [...prev, ...newUploads])
  }
  const handleArquivosMaterialRemove = (id: string) => setArquivosMaterialUpload(prev => prev.filter(f => f.id !== id))

  const handleArquivosEdicaoMaterialChange = (newFiles: File[]) => {
    const newUploads = newFiles.map((file) => ({ id: `${file.name}-${Date.now()}`, file, progress: 100, status: "completed" as const }))
    setArquivosEdicaoMaterialUpload((prev) => [...prev, ...newUploads])
  }
  const handleArquivosEdicaoMaterialRemove = (id: string) => setArquivosEdicaoMaterialUpload(prev => prev.filter(f => f.id !== id))

  const handleArquivosCorrecaoChange = (newFiles: File[]) => {
    const newUploads = newFiles.map((file) => ({ id: `${file.name}-${Date.now()}`, file, progress: 100, status: "completed" as const }))
    setArquivosCorrecaoUpload((prev) => [...prev, ...newUploads])
  }
  const handleArquivosCorrecaoRemove = (id: string) => setArquivosCorrecaoUpload(prev => prev.filter(f => f.id !== id))
  // ---------------------------------------

  const handleCorrigir = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!redacaoSelecionada) return
    setErroCorrecao('')
    const tipoRedacao = redacaoSelecionada.temas?.tipo_redacao || 'enem'

    let payloadNotas: Record<string, any> = {}
    let notaTotal = 0

    if (tipoRedacao === 'vestibular') {
      const v1 = Number(notas.v1); const v2 = Number(notas.v2); const v3 = Number(notas.v3); const v4 = Number(notas.v4)
      if ([v1, v2, v3, v4].some((n) => isNaN(n) || n < 0 || n > 3)) { setErroCorrecao('Todas as notas devem ser entre 0 e 3'); return }
      const notasPorCriterio: Record<string, number> = { v1, v2, v3, v4 }
      const pontuacaoBruta = CRITERIOS_VESTIBULAR.reduce((s, crit) => s + notasPorCriterio[crit.nota] * crit.peso, 0)
      notaTotal = Math.round((pontuacaoBruta / PONTUACAO_BRUTA_MAXIMA_VESTIBULAR) * ESCALA_FINAL_VESTIBULAR)
      payloadNotas = { nota_v1: v1, nota_v2: v2, nota_v3: v3, nota_v4: v4, feedback_v1: notas.feedbackV1, feedback_v2: notas.feedbackV2, feedback_v3: notas.feedbackV3, feedback_v4: notas.feedbackV4 }
    } else {
      const c1 = Number(notas.c1); const c2 = Number(notas.c2); const c3 = Number(notas.c3); const c4 = Number(notas.c4); const c5 = Number(notas.c5)
      if ([c1, c2, c3, c4, c5].some((n) => isNaN(n) || n < 0 || n > 200)) { setErroCorrecao('Todas as notas devem ser entre 0 e 200'); return }
      notaTotal = c1 + c2 + c3 + c4 + c5
      payloadNotas = { nota_c1: c1, nota_c2: c2, nota_c3: c3, nota_c4: c4, nota_c5: c5, feedback_c1: notas.feedbackC1, feedback_c2: notas.feedbackC2, feedback_c3: notas.feedbackC3, feedback_c4: notas.feedbackC4, feedback_c5: notas.feedbackC5 }
    }

    setCorrigindo(true)
    try {
      const { data: correcaoCriada, error: correcaoError } = await supabase.from('correcoes').insert([{ redacao_id: redacaoSelecionada.id, ...payloadNotas, nota_total: notaTotal }]).select().single()
      if (correcaoError) throw correcaoError

      if (arquivosCorrecaoUpload.length > 0) {
        const falhasAnexo: string[] = []
        for (const uploaded of arquivosCorrecaoUpload) {
          const file = uploaded.file
          const fileExt = file.name.split('.').pop()
          const fileName = `${correcaoCriada.id}-${Math.random()}.${fileExt}`
          const { error: uploadError } = await supabase.storage.from('redacoes').upload(`correcoes/${fileName}`, file)
          if (uploadError) {
            console.error('Erro ao enviar anexo da correção (storage):', uploadError)
            falhasAnexo.push(`"${file.name}" — falha no envio: ${uploadError.message}`)
            continue
          }
          const { data: urlData } = supabase.storage.from('redacoes').getPublicUrl(`correcoes/${fileName}`)
          const { error: anexoError } = await supabase.from('correcoes_anexos').insert([{ correcao_id: correcaoCriada.id, url: urlData.publicUrl, nome_arquivo: file.name, tipo: file.type }])
          if (anexoError) {
            console.error('Erro ao salvar anexo da correção (correcoes_anexos):', anexoError)
            falhasAnexo.push(`"${file.name}" — falha ao vincular: ${anexoError.message}`)
          }
        }
        if (falhasAnexo.length > 0) {
          alert(`⚠️ A correção foi salva, mas houve problema ao salvar ${falhasAnexo.length === 1 ? 'este anexo' : 'estes anexos'}:\n\n${falhasAnexo.join('\n')}\n\nVerifique as políticas de RLS da tabela "correcoes_anexos" e do bucket "redacoes" no Supabase.`)
        }
      }

      const { error: statusError } = await supabase.from('redacoes').update({ status: 'corrigida' }).eq('id', redacaoSelecionada.id)
      if (statusError) throw statusError

      const { data: mensalidadeExistente } = await supabase
        .from('mensalidades')
        .select('id, correcoes_usadas')
        .eq('aluno_id', redacaoSelecionada.aluno_id)
        .maybeSingle()

      if (mensalidadeExistente) {
        const { error: erroContador } = await supabase
          .from('mensalidades')
          .update({ correcoes_usadas: (mensalidadeExistente.correcoes_usadas ?? 0) + 1 })
          .eq('id', mensalidadeExistente.id)
        if (erroContador) console.error('Erro ao atualizar contador de correções:', erroContador)
      } else {
        const { error: erroCriarMensalidade } = await supabase
          .from('mensalidades')
          .insert([{ aluno_id: redacaoSelecionada.aluno_id, professor_id: professorId, correcoes_usadas: 1, status: 'Pendente' }])
        if (erroCriarMensalidade) console.error('Erro ao criar registro de mensalidade:', erroCriarMensalidade)
      }

      setRedacoesPendentes(redacoesPendentes.filter((r) => r.id !== redacaoSelecionada.id))
      setRedacaoSelecionada(null)
      setNotas(NOTAS_VAZIAS)
      setArquivosCorrecaoUpload([])
    } catch (err: any) { setErroCorrecao(err.message) } finally { setCorrigindo(false) }
  }

  const handleAbrirEdicaoTema = () => {
    if (!temaSelecionado) return
    setFormEditarTema({
      titulo: temaSelecionado.titulo,
      descricao: temaSelecionado.descricao,
      prazo: temaSelecionado.prazo ? new Date(temaSelecionado.prazo).toISOString().split('T')[0] : '',
      tipoRedacao: temaSelecionado.tipo_redacao || 'enem',
    })
    setErroEdicaoTema('')
    setArquivosEdicaoTemaUpload([])
    setEditandoTema(true)
  }

  const handleSalvarEdicaoTema = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!temaSelecionado) return
    if (!formEditarTema.titulo.trim()) { setErroEdicaoTema('O título é obrigatório.'); return }
    setErroEdicaoTema('')
    setSalvandoEdicaoTema(true)
    try {
      const { data: temaAtualizado, error } = await supabase.from('temas').update({
        titulo: formEditarTema.titulo,
        descricao: formEditarTema.descricao,
        prazo: formEditarTema.prazo,
        tipo_redacao: formEditarTema.tipoRedacao,
      }).eq('id', temaSelecionado.id).select().single()
      if (error) throw error
      if (!temaAtualizado) throw new Error('Não foi possível confirmar a atualização deste tema (nenhuma linha retornada — verifique as permissões/RLS da tabela "temas" no Supabase).')

      const novosAnexos: any[] = []
      if (arquivosEdicaoTemaUpload.length > 0) {
        for (const uploaded of arquivosEdicaoTemaUpload) {
          const file = uploaded.file
          const fileExt = file.name.split('.').pop()
          const fileName = `${temaSelecionado.id}-${Math.random()}.${fileExt}`
          const { error: uploadError } = await supabase.storage.from('redacoes').upload(`temas/${fileName}`, file)
          if (uploadError) throw new Error(`Tema atualizado, mas falhou ao enviar o anexo "${file.name}": ${uploadError.message}`)
          const { data: urlData } = supabase.storage.from('redacoes').getPublicUrl(`temas/${fileName}`)
          const { data: anexoCriado, error: anexoError } = await supabase.from('temas_anexos').insert([{ tema_id: temaSelecionado.id, url: urlData.publicUrl, nome_arquivo: file.name, tipo: file.type }]).select().single()
          if (anexoError) throw new Error(`Tema atualizado, mas falhou ao salvar o anexo "${file.name}": ${anexoError.message}`)
          if (anexoCriado) novosAnexos.push(anexoCriado)
        }
      }

      const atualizarTema = (t: any) => t.id === temaSelecionado.id ? { ...t, ...formEditarTema, tipo_redacao: formEditarTema.tipoRedacao, temas_anexos: [...(t.temas_anexos || []), ...novosAnexos] } : t
      setTemas(prev => prev.map(atualizarTema))
      setTemaSelecionado((prev: any) => prev ? atualizarTema(prev) : prev)
      setArquivosEdicaoTemaUpload([])
      setEditandoTema(false)
    } catch (err: any) {
      setErroEdicaoTema(err.message)
    } finally {
      setSalvandoEdicaoTema(false)
    }
  }

  const handleCriarTema = async (e: React.FormEvent) => {
    e.preventDefault()
    if (alunosSelecionados.length === 0) { setErroTema('Selecione pelo menos um aluno para enviar o tema.'); return }
    setErroTema('')
    setCriandoTema(true)

    try {
      const { data: temaCriado, error } = await supabase.from('temas').insert([{ professor_id: professorId, titulo: novoTema.titulo, descricao: novoTema.descricao, prazo: novoTema.prazo, tipo_redacao: novoTema.tipoRedacao }]).select().single()
      if (error) throw error

      const vinculacoes = alunosSelecionados.map(id => ({ tema_id: temaCriado.id, aluno_id: id }))
      const { error: vinculoError } = await supabase.from('temas_alunos').insert(vinculacoes)
      if (vinculoError) throw new Error(`Tema criado, mas falhou ao vincular os alunos selecionados: ${vinculoError.message}`)

      const anexosCriados: any[] = []
      if (arquivosTemaUpload.length > 0) {
        for (const uploaded of arquivosTemaUpload) {
          const file = uploaded.file;
          const fileExt = file.name.split('.').pop()
          const fileName = `${temaCriado.id}-${Math.random()}.${fileExt}`
          const { error: uploadError } = await supabase.storage.from('redacoes').upload(`temas/${fileName}`, file)
          if (uploadError) {
            throw new Error(`Tema criado, mas falhou ao enviar o anexo "${file.name}": ${uploadError.message}`)
          }
          const { data: urlData } = supabase.storage.from('redacoes').getPublicUrl(`temas/${fileName}`)
          const { data: anexoCriado, error: anexoError } = await supabase.from('temas_anexos').insert([{ tema_id: temaCriado.id, url: urlData.publicUrl, nome_arquivo: file.name, tipo: file.type }]).select().single()
          if (anexoError) {
            throw new Error(`Tema criado, mas falhou ao salvar o anexo "${file.name}": ${anexoError.message}`)
          }
          if (anexoCriado) anexosCriados.push(anexoCriado)
        }
      }

      setTemas((prevTemas) => [{ ...temaCriado, temas_alunos: alunosSelecionados.map(id => ({ aluno_id: id })), temas_anexos: anexosCriados }, ...prevTemas])
      setNovoTema({ titulo: '', descricao: '', prazo: '', tipoRedacao: 'enem' })
      setAlunosSelecionados([])
      setArquivosTemaUpload([])
      setShowForm(false)
    } catch (err: any) { setErroTema(err.message) } finally { setCriandoTema(false) }
  }

  const handleAbrirEdicaoMaterial = () => {
    if (!materialSelecionado) return
    setFormEditarMaterial({ titulo: materialSelecionado.titulo, descricao: materialSelecionado.descricao || '' })
    setArquivosEdicaoMaterialUpload([])
    setErroEdicaoMaterial('')
    setEditandoMaterial(true)
  }

  const handleSalvarEdicaoMaterial = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!materialSelecionado) return
    if (!formEditarMaterial.titulo.trim()) { setErroEdicaoMaterial('O título é obrigatório.'); return }
    setErroEdicaoMaterial('')
    setSalvandoEdicaoMaterial(true)
    try {
      const updatePayload: any = { titulo: formEditarMaterial.titulo, descricao: formEditarMaterial.descricao }

      // Se o professor anexou um novo arquivo, ele substitui o arquivo atual do material.
      if (arquivosEdicaoMaterialUpload.length > 0) {
        const file = arquivosEdicaoMaterialUpload[0].file
        const fileExt = file.name.split('.').pop()
        const fileName = `material-${Date.now()}.${fileExt}`
        const { error: uploadError } = await supabase.storage.from('redacoes').upload(`materiais/${fileName}`, file)
        if (uploadError) throw uploadError
        const { data: urlData } = supabase.storage.from('redacoes').getPublicUrl(`materiais/${fileName}`)
        updatePayload.arquivo_url = urlData.publicUrl
      }

      const { data: materialAtualizado, error } = await supabase.from('materiais').update(updatePayload).eq('id', materialSelecionado.id).select().single()
      if (error) throw error
      if (!materialAtualizado) throw new Error('Não foi possível confirmar a atualização deste material (nenhuma linha retornada — verifique as permissões/RLS da tabela "materiais" no Supabase).')

      const atualizarMaterial = (m: any) => m.id === materialSelecionado.id ? { ...m, ...updatePayload } : m
      setMateriais(prev => prev.map(atualizarMaterial))
      setMaterialSelecionado((prev: any) => prev ? atualizarMaterial(prev) : prev)
      setArquivosEdicaoMaterialUpload([])
      setEditandoMaterial(false)
    } catch (err: any) {
      setErroEdicaoMaterial(err.message)
    } finally {
      setSalvandoEdicaoMaterial(false)
    }
  }

  const handleCriarMaterial = async (e: React.FormEvent) => {
    e.preventDefault()
    if (alunosMaterialSelecionados.length === 0) { setErroMaterial('Selecione pelo menos um aluno para enviar este material.'); return }
    setErroMaterial('')
    setCriandoMaterial(true)

    try {
      let arquivoUrl = null
      if (arquivosMaterialUpload.length > 0) {
        const file = arquivosMaterialUpload[0].file
        const fileExt = file.name.split('.').pop()
        const fileName = `material-${Date.now()}.${fileExt}`
        const { error: uploadError } = await supabase.storage.from('redacoes').upload(`materiais/${fileName}`, file)
        if (!uploadError) {
          const { data: urlData } = supabase.storage.from('redacoes').getPublicUrl(`materiais/${fileName}`)
          arquivoUrl = urlData.publicUrl
        }
      }

      const { data: materialCriado, error } = await supabase.from('materiais').insert([{
        professor_id: professorId,
        titulo: novoMaterial.titulo,
        descricao: novoMaterial.descricao,
        arquivo_url: arquivoUrl
      }]).select().single()

      if (error) throw error

      const vinculacoes = alunosMaterialSelecionados.map(id => ({ material_id: materialCriado.id, aluno_id: id }))
      const { error: vinculoError } = await supabase.from('materiais_alunos').insert(vinculacoes)
      if (vinculoError) throw new Error(`Material criado, mas falhou ao vincular os alunos selecionados: ${vinculoError.message}`)

      setMateriais([{ ...materialCriado, materiais_alunos: alunosMaterialSelecionados.map(id => ({ aluno_id: id })) }, ...materiais])
      setNovoMaterial({ titulo: '', descricao: '' })
      setAlunosMaterialSelecionados([])
      setArquivosMaterialUpload([])
      setShowMaterialForm(false)
    } catch (err: any) {
      setErroMaterial(err.message)
    } finally {
      setCriandoMaterial(false)
    }
  }

  const handleSalvarPagamento = async (e: React.FormEvent) => {
    e.preventDefault()
    setSalvandoPagamento(true)
    
    try {
      const payload = {
        aluno_id: editarPagamento.aluno_id,
        professor_id: professorId,
        data_ultimo_pagamento: formPagamento.data_ultimo_pagamento || null,
        vencimento: formPagamento.data_vencimento || null,
        status: formPagamento.status,
        ...(formPagamento.renovarCiclo ? { correcoes_usadas: 0 } : {})
      }

      let result;
      
      if (editarPagamento.id) {
        result = await supabase
          .from('mensalidades')
          .update(payload)
          .eq('id', editarPagamento.id)
          .select()
          .single()
      } else {
        result = await supabase
          .from('mensalidades')
          .insert([payload])
          .select()
          .single()
      }

      if (result.error) {
        const errorMsg = result.error.message || JSON.stringify(result.error)
        const errorDetails = result.error.details || 'Nenhum detalhe'
        const errorCode = result.error.code || 'Sem código'
        
        alert(`❌ Erro do Banco [${errorCode}]:\n${errorMsg}\n\nDetalhes: ${errorDetails}`)
        throw new Error(errorMsg)
      }

      setMensalidades((prev) => {
        const existe = prev.find(m => m.aluno_id === editarPagamento.aluno_id)
        if (existe) {
          return prev.map(m => m.aluno_id === editarPagamento.aluno_id ? result.data : m)
        }
        return [...prev, result.data]
      })
      
      setEditarPagamento(null)
    } catch (err: any) { 
      console.error("ERRO COMPLETO CAPTURADO:", err)
    } finally { 
      setSalvandoPagamento(false) 
    }
  }

  const handleSalvarAula = async (e: React.FormEvent) => {
    e.preventDefault()
    setSalvandoAula(true)
    
    try {
      const payload = {
        professor_id: professorId,
        aluno_id: novaAula.aluno_id,
        data: novaAula.data_aula, 
        horario: novaAula.horario,
        assunto: novaAula.assunto,
        observacoes: novaAula.observacoes || null
      }

      const { data: aulaCriada, error } = await supabase
        .from('aulas')
        .insert([payload])
        .select()
        .single()

      if (error) {
        const errorMsg = error.message || JSON.stringify(error)
        const errorDetails = error.details || 'Nenhum detalhe'
        const errorCode = error.code || 'Sem código'
        
        alert(`❌ Erro ao Registrar Aula [${errorCode}]:\n${errorMsg}\n\nDetalhes: ${errorDetails}`)
        throw new Error(errorMsg)
      }

      if (arquivosAulaUpload.length > 0) {
        const falhasAnexo: string[] = []
        for (const uploaded of arquivosAulaUpload) {
          const file = uploaded.file;
          const fileExt = file.name.split('.').pop()
          const fileName = `${aulaCriada.id}-${Math.random()}.${fileExt}`
          const { error: uploadError } = await supabase.storage.from('redacoes').upload(`aulas/${fileName}`, file)
          if (uploadError) {
            console.error('Erro ao enviar anexo da aula (storage):', uploadError)
            falhasAnexo.push(`"${file.name}" — falha no envio: ${uploadError.message}`)
            continue
          }
          const { data: urlData } = supabase.storage.from('redacoes').getPublicUrl(`aulas/${fileName}`)
          const { error: anexoError } = await supabase.from('aulas_anexos').insert([{ aula_id: aulaCriada.id, url: urlData.publicUrl, nome_arquivo: file.name, tipo: file.type }])
          if (anexoError) {
            console.error('Erro ao salvar anexo da aula (aulas_anexos):', anexoError)
            falhasAnexo.push(`"${file.name}" — falha ao vincular: ${anexoError.message}`)
          }
        }
        if (falhasAnexo.length > 0) {
          alert(`⚠️ A aula foi registrada, mas houve problema ao salvar ${falhasAnexo.length === 1 ? 'este anexo' : 'estes anexos'}:\n\n${falhasAnexo.join('\n')}\n\nVerifique as políticas de RLS da tabela "aulas_anexos" e do bucket "redacoes" no Supabase.`)
        }
      }

      const { data: aulasAtualizadas, error: erroRefetch } = await supabase
        .from('aulas')
        .select('*, users!aulas_aluno_id_fkey(name), aulas_anexos(*)')
        .eq('professor_id', professorId)
        .order('data', { ascending: false })

      if (erroRefetch) console.error('Erro ao recarregar aulas:', erroRefetch)
      if (aulasAtualizadas) setAulas(aulasAtualizadas)

      setShowAulaForm(false)
      setNovaAula({ aluno_id: '', data_aula: '', horario: '', assunto: '', observacoes: '' })
      setArquivosAulaUpload([])
    } catch (err: any) { 
      console.error("ERRO COMPLETO NA AULA:", err)
    } finally { 
      setSalvandoAula(false) 
    }
  }

  const handleDeletarMaterial = async (materialId: string) => {
    if (!confirm('Tem certeza de que deseja excluir este material? Esta ação não poderá ser desfeita.')) return
    try {
      // Remove primeiro os vínculos com os alunos, para não deixar resíduo
      // nem esbarrar em restrição de chave estrangeira.
      await supabase.from('materiais_alunos').delete().eq('material_id', materialId)

      const { data: deletado, error } = await supabase.from('materiais').delete().eq('id', materialId).select()
      if (error) throw error

      if (!deletado || deletado.length === 0) {
        throw new Error('O material não foi removido do banco de dados. Verifique as permissões (RLS) de DELETE na tabela "materiais" no Supabase.')
      }

      setMateriais(prev => prev.filter((m) => m.id !== materialId))
    } catch (err: any) {
      alert(`Erro ao excluir material: ${err.message}`)
    }
  }

  const handleDeletarAula = async (aulaId: string) => {
    if (!confirm("Tem certeza que deseja apagar este registro de aula?")) return

    try {
      await supabase.from('aulas_anexos').delete().eq('aula_id', aulaId)

      const { data: deletado, error } = await supabase.from('aulas').delete().eq('id', aulaId).select()
      if (error) throw error

      if (!deletado || deletado.length === 0) {
        throw new Error('O registro de aula não foi removido do banco de dados. Verifique as permissões (RLS) de DELETE na tabela "aulas" no Supabase.')
      }

      setAulas(prev => prev.filter(aula => aula.id !== aulaId))
    } catch (err: any) {
      alert(`Erro ao apagar aula: ${err.message}`)
    }
  }

  const [salvandoModalidade, setSalvandoModalidade] = useState<string | null>(null)
  const handleAtualizarModalidadeAluno = async (alunoId: string, modalidade: 'enem' | 'vestibular') => {
    setSalvandoModalidade(alunoId)
    try {
      const { data: usuarioAtualizado, error } = await supabase.from('users').update({ modalidade }).eq('id', alunoId).select().single()
      if (error) throw error
      if (!usuarioAtualizado) throw new Error('Não foi possível confirmar a atualização (nenhuma linha retornada — verifique as permissões/RLS da tabela "users" no Supabase).')
      setAlunos(prev => prev.map(a => a.id === alunoId ? { ...a, modalidade } : a))
    } catch (err: any) {
      alert(`Erro ao atualizar modalidade: ${err.message}`)
    } finally {
      setSalvandoModalidade(null)
    }
  }

  const handleDeletarAluno = async (alunoId: string) => {
    if (!confirm('Tem certeza de que deseja excluir este registro? Esta ação não poderá ser desfeita.')) return

    try {
      const redacoesDoAluno = todasRedacoes.filter((r) => r.aluno_id === alunoId)
      const redacaoIds = redacoesDoAluno.map((r) => r.id)

      if (redacaoIds.length > 0) {
        await supabase.from('correcoes').delete().in('redacao_id', redacaoIds)
        await supabase.from('redacoes').delete().in('id', redacaoIds)
      }

      await supabase.from('mensalidades').delete().eq('aluno_id', alunoId)
      await supabase.from('aulas').delete().eq('aluno_id', alunoId)
      await supabase.from('materiais_alunos').delete().eq('aluno_id', alunoId)
      await supabase.from('temas_alunos').delete().eq('aluno_id', alunoId)

      // Apaga o usuário ENQUANTO o vínculo com o professor ainda existe,
      // para que a política de RLS consiga validar que esse aluno é
      // realmente do professor logado antes de autorizar a exclusão.
      const { data: usuarioDeletado, error } = await supabase.from('users').delete().eq('id', alunoId).select()
      if (error) throw error
      if (!usuarioDeletado || usuarioDeletado.length === 0) {
        throw new Error('O cadastro do aluno não foi removido da tabela "users". Verifique as permissões (RLS) de DELETE nessa tabela no Supabase.')
      }

      // Só então remove o vínculo (pode já ter sido removido em cascata
      // pela exclusão acima, dependendo da constraint; isso é seguro).
      await supabase.from('professor_aluno').delete().eq('aluno_id', alunoId)

      setAlunos(prev => prev.filter(a => a.id !== alunoId))
      setTodasRedacoes(prev => prev.filter(r => r.aluno_id !== alunoId))
      setTodasCorrecoes(prev => prev.filter(c => !redacaoIds.includes(c.redacao_id)))
      setMensalidades(prev => prev.filter(m => m.aluno_id !== alunoId))
      setAulas(prev => prev.filter(a => a.aluno_id !== alunoId))
    } catch (err: any) {
      alert(`Erro ao excluir aluno: ${err.message}`)
    }
  }

  const handleDeletarTema = async (temaId: string) => {
    if (!confirm('Tem certeza de que deseja excluir este registro? Esta ação não poderá ser desfeita.')) return
    try {
      // Apaga primeiro tudo que depende do tema, para não deixar
      // resíduo nem esbarrar em restrição de chave estrangeira.
      const { data: redacoesDoTema } = await supabase.from('redacoes').select('id').eq('tema_id', temaId)
      const redacaoIds = (redacoesDoTema || []).map((r) => r.id)
      if (redacaoIds.length > 0) {
        await supabase.from('correcoes').delete().in('redacao_id', redacaoIds)
        await supabase.from('redacoes').delete().in('id', redacaoIds)
      }

      await supabase.from('temas_anexos').delete().eq('tema_id', temaId)
      await supabase.from('temas_alunos').delete().eq('tema_id', temaId)

      const { data: deletado, error } = await supabase.from('temas').delete().eq('id', temaId).select()
      if (error) throw error

      // Se nenhuma linha voltou, o banco não apagou nada (RLS bloqueando,
      // por exemplo) — nesse caso avisamos em vez de fingir que deu certo.
      if (!deletado || deletado.length === 0) {
        throw new Error('O registro não foi removido do banco de dados. Verifique as permissões (RLS) da tabela "temas" no Supabase.')
      }

      setTemas(prev => prev.filter(t => t.id !== temaId))
      setTodasRedacoes(prev => prev.filter(r => r.tema_id !== temaId))
      setRedacoesPendentes(prev => prev.filter(r => r.tema_id !== temaId))
    } catch (err: any) {
      alert(`Erro ao excluir tema: ${err.message}`)
    }
  }

  const handleAbrirGerenciarAlunos = () => {
    setNovosAlunosParaTema([])
    setErroGerenciarAlunos('')
    setShowGerenciarAlunos(true)
  }

  const handleAdicionarAlunosAoTema = async () => {
    if (!temaSelecionado) return
    if (novosAlunosParaTema.length === 0) { setErroGerenciarAlunos('Selecione pelo menos um aluno.'); return }
    setErroGerenciarAlunos('')
    setAdicionandoAlunosTema(true)
    try {
      const vinculacoes = novosAlunosParaTema.map(alunoId => ({ tema_id: temaSelecionado.id, aluno_id: alunoId }))
      // Apenas insere as novas vinculações — os alunos que já tinham o tema não são tocados,
      // e nenhum registro novo de "tema" é criado.
      const { data: vinculosCriados, error } = await supabase.from('temas_alunos').insert(vinculacoes).select()
      if (error) throw error

      const atualizarTemaComNovosAlunos = (t: any) => t.id === temaSelecionado.id
        ? { ...t, temas_alunos: [...(t.temas_alunos || []), ...(vinculosCriados || vinculacoes)] }
        : t

      setTemas(prev => prev.map(atualizarTemaComNovosAlunos))
      setTemaSelecionado((prev: any) => prev ? atualizarTemaComNovosAlunos(prev) : prev)
      setNovosAlunosParaTema([])
      setShowGerenciarAlunos(false)
    } catch (err: any) {
      setErroGerenciarAlunos(err.message)
    } finally {
      setAdicionandoAlunosTema(false)
    }
  }

  const handleRemoverAlunoDoTema = async (alunoId: string) => {
    if (!temaSelecionado) return
    if (!confirm('Remover este aluno do tema? Ele perderá acesso imediatamente.')) return
    setRemovendoAlunoVinculo(alunoId)
    try {
      const { error } = await supabase.from('temas_alunos').delete().eq('tema_id', temaSelecionado.id).eq('aluno_id', alunoId)
      if (error) throw error

      const atualizarTemaSemAluno = (t: any) => t.id === temaSelecionado.id
        ? { ...t, temas_alunos: (t.temas_alunos || []).filter((v: any) => v.aluno_id !== alunoId) }
        : t

      setTemas(prev => prev.map(atualizarTemaSemAluno))
      setTemaSelecionado((prev: any) => prev ? atualizarTemaSemAluno(prev) : prev)
    } catch (err: any) {
      alert(`Erro ao remover aluno: ${err.message}`)
    } finally {
      setRemovendoAlunoVinculo(null)
    }
  }

  const handleAbrirGerenciarAlunosMaterial = () => {
    setNovosAlunosParaMaterial([])
    setErroGerenciarAlunosMaterial('')
    setShowGerenciarAlunosMaterial(true)
  }

  const handleAdicionarAlunosAoMaterial = async () => {
    if (!materialSelecionado) return
    if (novosAlunosParaMaterial.length === 0) { setErroGerenciarAlunosMaterial('Selecione pelo menos um aluno.'); return }
    setErroGerenciarAlunosMaterial('')
    setAdicionandoAlunosMaterial(true)
    try {
      const vinculacoes = novosAlunosParaMaterial.map(alunoId => ({ material_id: materialSelecionado.id, aluno_id: alunoId }))
      // Apenas insere as novas vinculações — os alunos que já tinham o material não são tocados,
      // e nenhum material novo é criado.
      const { data: vinculosCriados, error } = await supabase.from('materiais_alunos').insert(vinculacoes).select()
      if (error) throw error

      const atualizarMaterialComNovosAlunos = (m: any) => m.id === materialSelecionado.id
        ? { ...m, materiais_alunos: [...(m.materiais_alunos || []), ...(vinculosCriados || vinculacoes)] }
        : m

      setMateriais(prev => prev.map(atualizarMaterialComNovosAlunos))
      setMaterialSelecionado((prev: any) => prev ? atualizarMaterialComNovosAlunos(prev) : prev)
      setNovosAlunosParaMaterial([])
      setShowGerenciarAlunosMaterial(false)
    } catch (err: any) {
      setErroGerenciarAlunosMaterial(err.message)
    } finally {
      setAdicionandoAlunosMaterial(false)
    }
  }

  const handleRemoverAlunoDoMaterial = async (alunoId: string) => {
    if (!materialSelecionado) return
    if (!confirm('Remover este aluno do material? Ele perderá acesso imediatamente.')) return
    setRemovendoAlunoVinculo(alunoId)
    try {
      const { error } = await supabase.from('materiais_alunos').delete().eq('material_id', materialSelecionado.id).eq('aluno_id', alunoId)
      if (error) throw error

      const atualizarMaterialSemAluno = (m: any) => m.id === materialSelecionado.id
        ? { ...m, materiais_alunos: (m.materiais_alunos || []).filter((v: any) => v.aluno_id !== alunoId) }
        : m

      setMateriais(prev => prev.map(atualizarMaterialSemAluno))
      setMaterialSelecionado((prev: any) => prev ? atualizarMaterialSemAluno(prev) : prev)
    } catch (err: any) {
      alert(`Erro ao remover aluno: ${err.message}`)
    } finally {
      setRemovendoAlunoVinculo(null)
    }
  }

  const handleDeletarRedacaoPendente = async (redacaoId: string) => {
    if (!confirm('Tem certeza de que deseja excluir este registro? Esta ação não poderá ser desfeita.')) return
    try {
      const { error } = await supabase.from('redacoes').delete().eq('id', redacaoId)
      if (error) throw error
      setRedacoesPendentes(prev => prev.filter(r => r.id !== redacaoId))
    } catch (err: any) {
      alert(`Erro ao excluir registro: ${err.message}`)
    }
  }

  const handleDeletarPagamento = async (mensalidadeId: string) => {
    if (!confirm('Tem certeza de que deseja excluir este registro? Esta ação não poderá ser desfeita.')) return
    try {
      const { error } = await supabase.from('mensalidades').delete().eq('id', mensalidadeId)
      if (error) throw error
      setMensalidades(prev => prev.filter(m => m.id !== mensalidadeId))
    } catch (err: any) {
      alert(`Erro ao excluir pagamento: ${err.message}`)
    }
  }

  const toggleAlunoTema = (alunoId: string) => setAlunosSelecionados(prev => prev.includes(alunoId) ? prev.filter(id => id !== alunoId) : [...prev, alunoId])
  const toggleNovoAlunoParaTema = (alunoId: string) => setNovosAlunosParaTema(prev => prev.includes(alunoId) ? prev.filter(id => id !== alunoId) : [...prev, alunoId])
  const toggleNovoAlunoParaMaterial = (alunoId: string) => setNovosAlunosParaMaterial(prev => prev.includes(alunoId) ? prev.filter(id => id !== alunoId) : [...prev, alunoId])
  const toggleAlunoMaterial = (alunoId: string) => setAlunosMaterialSelecionados(prev => prev.includes(alunoId) ? prev.filter(id => id !== alunoId) : [...prev, alunoId])

  const totalAlunos = alunos.length
  const mediaTurma = todasCorrecoes.length > 0 ? Math.round(todasCorrecoes.reduce((sum, c) => sum + c.nota_total, 0) / todasCorrecoes.length) : 0
  const totalEnviadas = todasRedacoes.length
  const totalCorrigidas = todasRedacoes.filter((r) => r.status === 'corrigida').length
  const percentualCorrigidas = totalEnviadas > 0 ? Math.round((totalCorrigidas / totalEnviadas) * 100) : 0

  const mediaCompetenciasTurma = (() => {
    const correcoesEnem = todasCorrecoes.filter((c) => c.nota_c1 !== null && c.nota_c1 !== undefined)
    return correcoesEnem.length > 0 ? {
      c1: Math.round(correcoesEnem.reduce((s, c) => s + c.nota_c1, 0) / correcoesEnem.length),
      c2: Math.round(correcoesEnem.reduce((s, c) => s + c.nota_c2, 0) / correcoesEnem.length),
      c3: Math.round(correcoesEnem.reduce((s, c) => s + c.nota_c3, 0) / correcoesEnem.length),
      c4: Math.round(correcoesEnem.reduce((s, c) => s + c.nota_c4, 0) / correcoesEnem.length),
      c5: Math.round(correcoesEnem.reduce((s, c) => s + c.nota_c5, 0) / correcoesEnem.length),
    } : { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 }
  })()

  const correcoesParaExibir = alunoFiltroDesempenho === 'todos'
    ? todasCorrecoes
    : todasCorrecoes.filter((c) => {
        const redacao = todasRedacoes.find((r) => r.id === c.redacao_id)
        return redacao?.aluno_id === alunoFiltroDesempenho
      })

  const mediaCompetenciasExibida = (() => {
    const correcoesEnem = correcoesParaExibir.filter((c) => c.nota_c1 !== null && c.nota_c1 !== undefined)
    return correcoesEnem.length > 0 ? {
      c1: Math.round(correcoesEnem.reduce((s, c) => s + c.nota_c1, 0) / correcoesEnem.length),
      c2: Math.round(correcoesEnem.reduce((s, c) => s + c.nota_c2, 0) / correcoesEnem.length),
      c3: Math.round(correcoesEnem.reduce((s, c) => s + c.nota_c3, 0) / correcoesEnem.length),
      c4: Math.round(correcoesEnem.reduce((s, c) => s + c.nota_c4, 0) / correcoesEnem.length),
      c5: Math.round(correcoesEnem.reduce((s, c) => s + c.nota_c5, 0) / correcoesEnem.length),
    } : { c1: 0, c2: 0, c3: 0, c4: 0, c5: 0 }
  })()

  const mediaCriteriosVestibularExibida = (() => {
    const correcoesVestibular = correcoesParaExibir.filter((c) => c.nota_v1 !== null && c.nota_v1 !== undefined)
    return correcoesVestibular.length > 0 ? {
      v1: Math.round((correcoesVestibular.reduce((s, c) => s + (c.nota_v1 || 0), 0) / correcoesVestibular.length) * 10) / 10,
      v2: Math.round((correcoesVestibular.reduce((s, c) => s + (c.nota_v2 || 0), 0) / correcoesVestibular.length) * 10) / 10,
      v3: Math.round((correcoesVestibular.reduce((s, c) => s + (c.nota_v3 || 0), 0) / correcoesVestibular.length) * 10) / 10,
      v4: Math.round((correcoesVestibular.reduce((s, c) => s + (c.nota_v4 || 0), 0) / correcoesVestibular.length) * 10) / 10,
    } : { v1: 0, v2: 0, v3: 0, v4: 0 }
  })()

  const evolucaoAlunoSelecionado = (() => {
    if (alunoFiltroDesempenho === 'todos') return { pontos: [] as { data: string; valor: number }[], ehVestibular: false }
    const alunoSel = alunos.find((a) => a.id === alunoFiltroDesempenho)
    const ehVestibular = alunoSel?.modalidade === 'vestibular'
    const redacaoIds = todasRedacoes.filter((r) => r.aluno_id === alunoFiltroDesempenho).map((r) => r.id)
    const pontos = todasCorrecoes
      .filter((c) => redacaoIds.includes(c.redacao_id))
      .filter((c) => ehVestibular ? (c.nota_v1 !== null && c.nota_v1 !== undefined) : (c.nota_c1 !== null && c.nota_c1 !== undefined))
      .filter((c) => c.corrigido_em)
      .sort((a, b) => new Date(a.corrigido_em).getTime() - new Date(b.corrigido_em).getTime())
      .map((c) => {
        const notasPorCriterio: Record<string, number> = { v1: c.nota_v1 || 0, v2: c.nota_v2 || 0, v3: c.nota_v3 || 0, v4: c.nota_v4 || 0 }
        const valor = ehVestibular ? CRITERIOS_VESTIBULAR.reduce((s, crit) => s + notasPorCriterio[crit.nota] * crit.peso, 0) : c.nota_total
        return { data: new Date(c.corrigido_em).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }), valor }
      })
    return { pontos, ehVestibular }
  })()

  const evolucaoPorAluno = alunos.map((aluno) => {
    const redacoesDoAluno = todasRedacoes.filter((r) => r.aluno_id === aluno.id)
    const redacaoIds = redacoesDoAluno.map((r) => r.id)
    const correcoesDoAluno = todasCorrecoes.filter((c) => redacaoIds.includes(c.redacao_id))
    const mediaAtual = correcoesDoAluno.length > 0 ? Math.round(correcoesDoAluno.reduce((s, c) => s + c.nota_total, 0) / correcoesDoAluno.length) : 0
    return { aluno, mediaAtual, totalRedacoes: redacoesDoAluno.length }
  }).filter((item) => item.totalRedacoes > 0).sort((a, b) => b.mediaAtual - a.mediaAtual).slice(0, 5)

  const redacoesPorStatus = (() => {
    const contagem: Record<string, number> = {}
    todasRedacoes.forEach((r) => { const status = r.status || 'aguardando'; contagem[status] = (contagem[status] || 0) + 1 })
    return Object.entries(contagem).map(([status, total]) => ({ status, total, label: STATUS_LABELS[status] || status, color: STATUS_COLORS[status] || '#9ca3af' }))
  })()

  // O prazo é salvo só como data (sem horário), então o JS o interpreta como
  // meia-noite em UTC. Comparamos com "hoje" no mesmo referencial (UTC), para
  // não haver diferença de um dia dependendo do fuso horário do navegador.
  const hojeUTC = new Date(new Date().toISOString().slice(0, 10))
  const proximosPrazos = temas.filter((t) => new Date(t.prazo) >= hojeUTC).sort((a, b) => new Date(a.prazo).getTime() - new Date(b.prazo).getTime()).slice(0, 3).map((t) => {
      const dias = Math.round((new Date(t.prazo).getTime() - hojeUTC.getTime()) / (1000 * 60 * 60 * 24))
      return { ...t, diasRestantes: dias }
    })

  const atividadeRecente = (() => {
    const envios = todasRedacoes.map((r) => ({ tipo: 'envio' as const, data: r.enviado_em, alunoNome: r.users?.name || 'Aluno', temaTitulo: r.temas?.titulo || 'Tema' }))
    const correcoesFeitas = todasCorrecoes.filter((c) => c.corrigido_em).map((c) => {
        const redacao = todasRedacoes.find((r) => r.id === c.redacao_id)
        return { tipo: 'correcao' as const, data: c.corrigido_em, alunoNome: redacao?.users?.name || 'Aluno', nota: c.nota_total }
      })
    return [...envios, ...correcoesFeitas].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime()).slice(0, 5)
  })()

  const historicoCorrecoes = todasCorrecoes
    .filter((c) => c.corrigido_em)
    .map((c) => ({ correcao: c, redacao: todasRedacoes.find((r) => r.id === c.redacao_id) }))
    .filter((item): item is { correcao: Correcao; redacao: Redacao } => !!item.redacao)
    .filter((item) => filtroAlunoHistorico === '' || item.redacao.aluno_id === filtroAlunoHistorico)
    .sort((a, b) => new Date(b.correcao.corrigido_em).getTime() - new Date(a.correcao.corrigido_em).getTime())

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
    { id: 'pagamentos' as Tab, label: 'Pagamentos', icon: CreditCard },
    { id: 'aulas' as Tab, label: 'Histórico de Aulas', icon: MonitorPlay },
    { id: 'materiais' as Tab, label: 'Materiais de Estudo', icon: BookOpen },
  ]

  if (checking) return <div className="min-h-screen bg-background flex items-center justify-center"><p className="text-gray-400 dark:text-gray-500">Carregando...</p></div>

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
        <div className="px-4 py-6 border-b border-gray-100 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <img
              src={mountedTheme && resolvedTheme === 'dark' ? 'https://i.imgur.com/MXtS9VU.png' : 'https://i.imgur.com/tFYX194.png'}
              alt="Red1000"
              className="w-90 h-auto object-contain"
            />
          </div>
          <span className="text-gray-400 dark:text-gray-500 font-normal text-sm">Professor</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <p className="px-3 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-1">Painel</p>
          <button onClick={() => { setActiveTab('dashboard'); setMobileMenuOpen(false) }} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${activeTab === 'dashboard' ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-zinc-800'}`}>
            <LayoutDashboard className="w-4 h-4" /> Dashboard
          </button>

          <p className="px-3 pt-4 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-1">Gerenciar</p>
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button key={tab.id} onClick={() => { setActiveTab(tab.id); setMobileMenuOpen(false) }} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${isActive ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-zinc-800'}`}>
                <Icon className="w-4 h-4" /> {tab.label}
              </button>
            )
          })}
        </nav>
      </aside>

      <div className="flex-1 md:ml-64">
        <header className="bg-white dark:bg-zinc-950 border-b border-gray-200 dark:border-zinc-800 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-2 text-gray-600 dark:text-gray-300"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div>
              <h2 className="text-xl font-bold text-black dark:text-white">Olá, Professor {professorNome.split(' ')[0]}! 👋</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">Aqui está o resumo da sua turma hoje.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-700 dark:text-blue-400 font-semibold text-sm">{professorNome.charAt(0).toUpperCase()}</div>
            <div className="hidden sm:block text-right"><p className="text-sm font-semibold text-black dark:text-white">{professorNome}</p></div>
          </div>
        </header>

        <main className="p-6">
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-5"><div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center mb-3"><Users className="w-5 h-5 text-blue-700 dark:text-blue-400" /></div><p className="text-xs text-gray-500 dark:text-gray-400">Total de Alunos</p><p className="text-2xl font-bold text-black dark:text-white">{totalAlunos}</p></div>
                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-5"><div className="w-10 h-10 rounded-full bg-green-50 dark:bg-green-950/50 flex items-center justify-center mb-3"><TrendingUp className="w-5 h-5 text-green-600 dark:text-green-400" /></div><p className="text-xs text-gray-500 dark:text-gray-400">Média da Turma</p><p className="text-2xl font-bold text-black dark:text-white">{mediaTurma}</p></div>
                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-5"><div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-950/50 flex items-center justify-center mb-3"><FileText className="w-5 h-5 text-purple-600 dark:text-purple-400" /></div><p className="text-xs text-gray-500 dark:text-gray-400">Redações Enviadas</p><p className="text-2xl font-bold text-black dark:text-white">{totalEnviadas}</p></div>
                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-5"><div className="w-10 h-10 rounded-full bg-orange-50 dark:bg-orange-950/50 flex items-center justify-center mb-3"><CheckCircle2 className="w-5 h-5 text-orange-600 dark:text-orange-400" /></div><p className="text-xs text-gray-500 dark:text-gray-400">Redações Corrigidas</p><p className="text-2xl font-bold text-black dark:text-white">{totalCorrigidas}</p><p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{percentualCorrigidas}% do total</p></div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4 gap-2">
                    <div className="flex items-center gap-2"><TrendingUp className="w-5 h-5 text-blue-700 dark:text-blue-400" /><h3 className="font-bold text-black dark:text-white">Evolução da Média</h3></div>
                    <select
                      value={alunoFiltroDesempenho}
                      onChange={(e) => setAlunoFiltroDesempenho(e.target.value)}
                      className="text-xs font-medium text-black dark:text-white border border-gray-300 dark:border-zinc-700 rounded-lg px-2 py-1.5 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-[150px]"
                    >
                      <option value="todos">Selecione um aluno</option>
                      {alunos.map((aluno) => (
                        <option key={aluno.id} value={aluno.id}>{aluno.name}</option>
                      ))}
                    </select>
                  </div>
                  {alunoFiltroDesempenho === 'todos' ? (
                    <p className="text-sm text-gray-400 dark:text-gray-500 py-16 text-center">Selecione um aluno acima para ver a evolução das notas dele.</p>
                  ) : evolucaoAlunoSelecionado.pontos.length > 0 ? (
                    <ResponsiveContainer width="100%" height={240}>
                      <LineChart data={evolucaoAlunoSelecionado.pontos} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" className="dark:opacity-10" />
                        <XAxis dataKey="data" tick={{ fontSize: 11, fill: '#666' }} />
                        <YAxis domain={[0, evolucaoAlunoSelecionado.ehVestibular ? PONTUACAO_BRUTA_MAXIMA_VESTIBULAR : 1000]} tick={{ fontSize: 11, fill: '#666' }} />
                        <Tooltip formatter={(value) => [`${value}/${evolucaoAlunoSelecionado.ehVestibular ? PONTUACAO_BRUTA_MAXIMA_VESTIBULAR : 1000}`, 'Nota']} contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '13px' }} />
                        <Line type="monotone" dataKey="valor" stroke="#1d4ed8" strokeWidth={2} dot={{ fill: '#1d4ed8', r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : <p className="text-sm text-gray-400 dark:text-gray-500 py-16 text-center">Este aluno ainda não tem correções.</p>}
                </div>
                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4 gap-2">
                    <h3 className="font-bold text-black dark:text-white">Desempenho por Competência</h3>
                    <select
                      value={alunoFiltroDesempenho}
                      onChange={(e) => setAlunoFiltroDesempenho(e.target.value)}
                      className="text-xs font-medium text-black dark:text-white border border-gray-300 dark:border-zinc-700 rounded-lg px-2 py-1.5 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-[150px]"
                    >
                      <option value="todos">Turma toda</option>
                      {alunos.map((aluno) => (
                        <option key={aluno.id} value={aluno.id}>{aluno.name}</option>
                      ))}
                    </select>
                  </div>
                  {(() => {
                    const alunoSelecionado = alunoFiltroDesempenho !== 'todos' ? alunos.find(a => a.id === alunoFiltroDesempenho) : null
                    const ehVestibular = alunoSelecionado?.modalidade === 'vestibular'
                    const temDados = ehVestibular
                      ? correcoesParaExibir.some((c) => c.nota_v1 !== null && c.nota_v1 !== undefined)
                      : correcoesParaExibir.length > 0

                    if (!temDados) {
                      return <p className="text-sm text-gray-400 dark:text-gray-500 py-16 text-center">{alunoFiltroDesempenho === 'todos' ? 'Nenhuma correção registrada ainda.' : 'Este aluno ainda não tem correções.'}</p>
                    }

                    if (ehVestibular) {
                      return (
                        <div className="space-y-3">
                          {CRITERIOS_VESTIBULAR.map((crit) => (
                            <div key={crit.nota}>
                              <div className="flex items-center justify-between text-sm mb-1"><span className="text-gray-600 dark:text-gray-400">{crit.label}</span><span className="font-semibold text-black dark:text-white">{mediaCriteriosVestibularExibida[crit.nota]} / 3</span></div>
                              <div className="w-full bg-gray-100 dark:bg-zinc-800 rounded-full h-2"><div className="bg-blue-700 h-2 rounded-full" style={{ width: `${(mediaCriteriosVestibularExibida[crit.nota] / 3) * 100}%` }} /></div>
                            </div>
                          ))}
                        </div>
                      )
                    }

                    return (
                      <div className="space-y-3">
                        {[ { label: 'C1 - Norma padrão', valor: mediaCompetenciasExibida.c1 }, { label: 'C2 - Compreensão da proposta', valor: mediaCompetenciasExibida.c2 }, { label: 'C3 - Argumentação', valor: mediaCompetenciasExibida.c3 }, { label: 'C4 - Coesão', valor: mediaCompetenciasExibida.c4 }, { label: 'C5 - Intervenção', valor: mediaCompetenciasExibida.c5 } ].map((c) => (
                          <div key={c.label}>
                            <div className="flex items-center justify-between text-sm mb-1"><span className="text-gray-600 dark:text-gray-400">{c.label}</span><span className="font-semibold text-black dark:text-white">{c.valor} / 200</span></div>
                            <div className="w-full bg-gray-100 dark:bg-zinc-800 rounded-full h-2"><div className="bg-blue-700 h-2 rounded-full" style={{ width: `${(c.valor / 200) * 100}%` }} /></div>
                          </div>
                        ))}
                      </div>
                    )
                  })()}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-1 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                  <h3 className="font-bold text-black dark:text-white mb-4">Melhores Médias</h3>
                  {evolucaoPorAluno.length > 0 ? (
                    <div className="space-y-4">
                      {evolucaoPorAluno.map((item) => (
                        <div key={item.aluno.id} className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-700 dark:text-blue-400 font-semibold text-xs flex-shrink-0">{item.aluno.name.charAt(0).toUpperCase()}</div>
                          <div className="flex-1 min-w-0"><p className="text-sm font-medium text-black dark:text-white truncate">{item.aluno.name}</p><p className="text-xs text-gray-400 dark:text-gray-500">{item.totalRedacoes} redações</p></div>
                          <p className="text-sm font-bold text-black dark:text-white">{item.mediaAtual}</p>
                        </div>
                      ))}
                    </div>
                  ) : <p className="text-sm text-gray-400 dark:text-gray-500 py-8 text-center">Nenhum dado ainda.</p>}
                </div>

                <div className="lg:col-span-1 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                  <h3 className="font-bold text-black dark:text-white mb-4">Redações por Status</h3>
                  {redacoesPorStatus.length > 0 ? (
                    <div>
                      <ResponsiveContainer width="100%" height={160}>
                        <PieChart><Pie data={redacoesPorStatus} dataKey="total" nameKey="label" innerRadius={45} outerRadius={70} paddingAngle={2}>{redacoesPorStatus.map((entry, index) => <Cell key={index} fill={entry.color} />)}</Pie><Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '13px' }} /></PieChart>
                      </ResponsiveContainer>
                      <div className="space-y-2 mt-2">
                        {redacoesPorStatus.map((s) => (
                          <div key={s.status} className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} /><span className="text-gray-600 dark:text-gray-400">{s.label}</span></div><span className="font-semibold text-black dark:text-white">{s.total}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : <p className="text-sm text-gray-400 dark:text-gray-500 py-8 text-center">Nenhuma redação ainda.</p>}
                </div>

                <div className="lg:col-span-1 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                  <h3 className="font-bold text-black dark:text-white mb-4">Próximos Prazos</h3>
                  {proximosPrazos.length > 0 ? (
                    <div className="space-y-3">
                      {proximosPrazos.map((tema) => (
                        <div key={tema.id} className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center flex-shrink-0"><Calendar className="w-4 h-4 text-blue-700 dark:text-blue-400" /></div>
                          <div className="flex-1 min-w-0"><p className="text-sm font-medium text-black dark:text-white truncate">{tema.titulo}</p><p className="text-xs text-gray-400 dark:text-gray-500">Entrega até {new Date(tema.prazo).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</p></div>
                          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">{tema.diasRestantes} {tema.diasRestantes === 1 ? 'dia' : 'dias'}</span>
                        </div>
                      ))}
                    </div>
                  ) : <p className="text-sm text-gray-400 dark:text-gray-500 py-8 text-center">Nenhum prazo futuro.</p>}
                </div>
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl p-6">
                <h3 className="font-bold text-black dark:text-white mb-4">Atividade Recente</h3>
                {atividadeRecente.length > 0 ? (
                  <div className="space-y-3">
                    {atividadeRecente.map((item, i) => (
                      <div key={i} className="flex items-center gap-3 pb-3 border-b border-gray-100 dark:border-zinc-800 last:border-0 last:pb-0">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${item.tipo === 'envio' ? 'bg-purple-50 dark:bg-purple-950/50' : 'bg-green-50 dark:bg-green-950/50'}`}>{item.tipo === 'envio' ? <FileText className="w-4 h-4 text-purple-600 dark:text-purple-400" /> : <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />}</div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-black dark:text-white"><span className="font-medium">{item.alunoNome}</span>{item.tipo === 'envio' ? <> enviou uma redação — <span className="text-gray-500 dark:text-gray-400">{item.temaTitulo}</span></> : <> recebeu correção — <span className="text-gray-500 dark:text-gray-400">Nota: {item.nota}</span></>}</p>
                          <p className="text-xs text-gray-400 dark:text-gray-500">{formatarTempoRelativo(item.data)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-sm text-gray-400 dark:text-gray-500 py-4 text-center">Nenhuma atividade recente.</p>}
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button onClick={() => { setActiveTab('temas'); setShowForm(true) }} className="flex-1 bg-blue-700 text-white py-3 rounded-xl font-semibold text-sm hover:bg-blue-800 transition-all flex items-center justify-center gap-2">+ Novo Tema / Proposta</button>
                <button onClick={() => setActiveTab('correcoes')} className="flex-1 border border-gray-300 dark:border-zinc-700 text-black dark:text-white py-3 rounded-xl font-semibold text-sm hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all flex items-center justify-center gap-2"><ArrowUpRight className="w-4 h-4" />Ver Correções Pendentes</button>
              </div>
            </div>
          )}

          {activeTab === 'alunos' && (
            <div>
              <h2 className="text-lg font-bold text-black dark:text-white mb-4">Meus Alunos</h2>
              {loadingAlunos && <p className="text-gray-500 dark:text-gray-400">Carregando alunos...</p>}
              {!loadingAlunos && alunos.length === 0 && <p className="text-gray-500 dark:text-gray-400">Nenhum aluno cadastrado ainda.</p>}
              {!loadingAlunos && alunos.length > 0 && (
                <div className="space-y-3">
                  {alunos.map((aluno) => (
                    <div key={aluno.id} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-4 flex items-center justify-between">
                      <div><p className="font-semibold text-black dark:text-white">{aluno.name}</p><p className="text-sm text-gray-500 dark:text-gray-400">{aluno.email}</p></div>
                      <div className="flex items-center gap-3">
                        <select
                          value={aluno.modalidade || 'enem'}
                          disabled={salvandoModalidade === aluno.id}
                          onChange={(e) => handleAtualizarModalidadeAluno(aluno.id, e.target.value as 'enem' | 'vestibular')}
                          title="Modalidade de estudo — define o modelo de correção e o painel de desempenho deste aluno"
                          className="text-xs font-semibold text-black dark:text-white border border-gray-300 dark:border-zinc-700 rounded-lg px-2 py-1.5 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                        >
                          <option value="enem">ENEM</option>
                          <option value="vestibular">Vestibular</option>
                        </select>
                        <span className="text-xs text-gray-400 dark:text-gray-500">Desde {new Date(aluno.created_at).toLocaleDateString('pt-BR')}</span>
                        <button onClick={() => handleDeletarAluno(aluno.id)} className="p-2 text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-all" title="Excluir aluno">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'pagamentos' && (
            <div>
              <h2 className="text-lg font-bold text-black dark:text-white mb-4">Controle de Pagamentos</h2>
              {loadingAlunos || loadingMensalidades ? <p className="text-gray-500 dark:text-gray-400">Carregando dados financeiros...</p> : (
                <div className="space-y-3">
                  {alunos.map((aluno) => {
                    const statusFinanceiro = mensalidades.find(m => m.aluno_id === aluno.id) || { status: 'Pendente', data_ultimo_pagamento: null, vencimento: null }
                    return (
                      <div key={aluno.id} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-4 flex items-center justify-between">
                        <div className="flex-1">
                          <p className="font-semibold text-black dark:text-white">{aluno.name}</p>
                          <div className="flex gap-4 mt-1 text-sm text-gray-500 dark:text-gray-400">
                            <p>Vencimento: <span className="text-black dark:text-white font-medium">{statusFinanceiro.vencimento ? new Date(statusFinanceiro.vencimento).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : 'Não definido'}</span></p>
                            <p>Último Pagamento: <span className="text-black dark:text-white font-medium">{statusFinanceiro.data_ultimo_pagamento ? new Date(statusFinanceiro.data_ultimo_pagamento).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : 'Nenhum'}</span></p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${statusFinanceiro.status === 'Atrasada' ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-900' : statusFinanceiro.status === 'Pendente' ? 'bg-yellow-50 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-400 border-yellow-200 dark:border-yellow-900' : 'bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-400 border-green-200 dark:border-green-900'}`}>{statusFinanceiro.status}</span>
                          <button onClick={() => { setEditarPagamento({ ...statusFinanceiro, aluno_id: aluno.id }); setFormPagamento({ data_ultimo_pagamento: statusFinanceiro.data_ultimo_pagamento || '', data_vencimento: statusFinanceiro.vencimento || '', status: statusFinanceiro.status || 'Pendente', renovarCiclo: false }) }} className="p-2 text-gray-500 dark:text-gray-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-all"><Edit className="w-4 h-4" /></button>
                          {statusFinanceiro.id && (
                            <button onClick={() => handleDeletarPagamento(statusFinanceiro.id)} className="p-2 text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-all" title="Excluir registro de pagamento">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {editarPagamento && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                  <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full max-w-md">
                    <h3 className="font-bold text-black dark:text-white mb-4 text-lg">Atualizar Pagamento</h3>
                    <form onSubmit={handleSalvarPagamento} className="space-y-4">
                      <div><label className="block text-sm font-medium text-black dark:text-white mb-1">Status</label><select value={formPagamento.status} onChange={e => setFormPagamento({...formPagamento, status: e.target.value})} className="w-full px-4 py-2 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white"><option value="Em dia">Em dia</option><option value="Pendente">Pendente</option><option value="Atrasada">Atrasada</option></select></div>
                      <div><label className="block text-sm font-medium text-black dark:text-white mb-1">Data de Vencimento</label><input type="date" value={formPagamento.data_vencimento} onChange={e => setFormPagamento({...formPagamento, data_vencimento: e.target.value})} className="w-full px-4 py-2 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" required /></div>
                      <div><label className="block text-sm font-medium text-black dark:text-white mb-1">Data do Último Pagamento</label><input type="date" value={formPagamento.data_ultimo_pagamento} onChange={e => setFormPagamento({...formPagamento, data_ultimo_pagamento: e.target.value})} className="w-full px-4 py-2 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" /></div>
                      <label className="flex items-center gap-2 text-sm text-black dark:text-white">
                        <input type="checkbox" checked={formPagamento.renovarCiclo} onChange={e => setFormPagamento({ ...formPagamento, renovarCiclo: e.target.checked })} className="w-4 h-4 rounded border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800" />
                        Renovar ciclo (zerar correções usadas do mês)
                      </label>
                      <div className="flex gap-3 mt-6">
                        <button type="button" onClick={() => setEditarPagamento(null)} className="flex-1 py-2 border border-gray-300 dark:border-zinc-700 rounded-lg text-black dark:text-white font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800">Cancelar</button>
                        <button type="submit" disabled={salvandoPagamento} className="flex-1 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 disabled:opacity-50">{salvandoPagamento ? 'Salvando...' : 'Salvar'}</button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'aulas' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-black dark:text-white">Histórico de Aulas</h2>
                <button onClick={() => setShowAulaForm(true)} className="bg-black dark:bg-white text-white dark:text-black px-4 py-2 rounded-lg text-sm font-semibold hover:bg-black/90 dark:hover:bg-gray-200 transition-all flex items-center gap-2"><Plus className="w-4 h-4" /> Nova Aula</button>
              </div>

              {showAulaForm && (
                <form onSubmit={handleSalvarAula} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-5 mb-6 space-y-4">
                  <h3 className="font-bold text-black dark:text-white border-b border-gray-200 dark:border-zinc-800 pb-2 mb-4">Registrar Nova Aula</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div><label className="block text-sm font-medium text-black dark:text-white mb-1">Aluno</label><select required value={novaAula.aluno_id} onChange={e => setNovaAula({...novaAula, aluno_id: e.target.value})} className="w-full px-4 py-2 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white"><option value="">Selecione um aluno...</option>{alunos.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
                    <div><label className="block text-sm font-medium text-black dark:text-white mb-1">Assunto / Tópico</label><input type="text" required value={novaAula.assunto} onChange={e => setNovaAula({...novaAula, assunto: e.target.value})} className="w-full px-4 py-2 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" /></div>
                    <div><label className="block text-sm font-medium text-black dark:text-white mb-1">Data da Aula</label><input type="date" required value={novaAula.data_aula} onChange={e => setNovaAula({...novaAula, data_aula: e.target.value})} className="w-full px-4 py-2 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" /></div>
                    <div><label className="block text-sm font-medium text-black dark:text-white mb-1">Horário</label><input type="time" required value={novaAula.horario} onChange={e => setNovaAula({...novaAula, horario: e.target.value})} className="w-full px-4 py-2 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" /></div>
                  </div>
                  <div><label className="block text-sm font-medium text-black dark:text-white mb-1">Observações do Professor</label><textarea rows={3} value={novaAula.observacoes} onChange={e => setNovaAula({...novaAula, observacoes: e.target.value})} className="w-full px-4 py-2 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500" /></div>
                  
                  <div className="border-t border-gray-200 dark:border-zinc-800 pt-4">
                    <label className="block text-sm font-bold text-black dark:text-white mb-2 flex items-center gap-2">Anexar Materiais de Aula (Opcional)</label>
                    <FileUploadCard files={arquivosAulaUpload} onFilesChange={handleArquivosAulaChange} onFileRemove={handleArquivosAulaRemove} className="shadow-none border-gray-200 dark:border-zinc-700 w-full max-w-full" />
                  </div>

                  <div className="flex gap-3 mt-4">
                    <button type="button" onClick={() => setShowAulaForm(false)} className="flex-1 py-2 border border-gray-300 dark:border-zinc-700 rounded-lg text-black dark:text-white font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800">Cancelar</button>
                    <button type="submit" disabled={salvandoAula} className="flex-1 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 disabled:opacity-50">{salvandoAula ? 'Registrando...' : 'Registrar Aula'}</button>
                  </div>
                </form>
              )}

              {loadingAulas ? <p className="text-gray-500 dark:text-gray-400">Carregando aulas...</p> : aulas.length === 0 ? <p className="text-gray-500 dark:text-gray-400">Nenhuma aula registrada ainda.</p> : (
                <div className="space-y-3">
                  {aulas.map((aula) => (
                    <div key={aula.id} onClick={() => setAulaSelecionada(aula)} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-4 relative cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-sm transition-all">
                      <button onClick={(e) => { e.stopPropagation(); handleDeletarAula(aula.id) }} className="absolute top-4 right-4 text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 transition-colors p-1" title="Apagar aula"><Trash2 className="w-4 h-4" /></button>
                      <h3 className="font-semibold text-black dark:text-white flex items-center gap-2 pr-8"><MonitorPlay className="w-4 h-4 text-blue-600 dark:text-blue-400"/> {aula.assunto}</h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Aluno: <span className="font-medium text-black dark:text-white">{aula.users?.name}</span></p>
                      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400 mt-2"><span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {aula.data ? new Date(aula.data).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : 'Data não informada'}</span><span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {aula.horario}</span>{aula.aulas_anexos && aula.aulas_anexos.length > 0 && <span className="flex items-center gap-1"><FileText className="w-3 h-3" /> {aula.aulas_anexos.length} anexo{aula.aulas_anexos.length > 1 ? 's' : ''}</span>}</div>
                      {aula.observacoes && <div className="mt-3 p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg text-sm text-gray-700 dark:text-gray-300 italic border-l-4 border-blue-500">"{aula.observacoes}"</div>}
                      <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mt-3">Clique para ver detalhes →</p>
                    </div>
                  ))}
                </div>
              )}

              {aulaSelecionada && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setAulaSelecionada(null)}>
                  <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-start justify-between mb-1">
                      <h3 className="font-bold text-black dark:text-white flex items-center gap-2 pr-4"><MonitorPlay className="w-5 h-5 text-blue-600 dark:text-blue-400" /> {aulaSelecionada.assunto}</h3>
                      <button onClick={() => setAulaSelecionada(null)} className="text-gray-400 dark:text-gray-500 hover:text-black dark:hover:text-white p-1"><X className="w-5 h-5" /></button>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">Aluno: <span className="font-medium text-black dark:text-white">{aulaSelecionada.users?.name}</span></p>
                    <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400 mt-2">
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {aulaSelecionada.data ? new Date(aulaSelecionada.data).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : 'Data não informada'}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {aulaSelecionada.horario}</span>
                    </div>

                    <div className="mt-4">
                      <h4 className="text-sm font-bold text-black dark:text-white mb-2">Observações</h4>
                      {aulaSelecionada.observacoes ? (
                        <div className="p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg text-sm text-gray-700 dark:text-gray-300 italic border-l-4 border-blue-500">"{aulaSelecionada.observacoes}"</div>
                      ) : (
                        <p className="text-sm text-gray-400 dark:text-gray-500">Nenhuma observação registrada para esta aula.</p>
                      )}
                    </div>

                    <div className="mt-4">
                      <h4 className="text-sm font-bold text-black dark:text-white mb-2">Materiais Anexados</h4>
                      {aulaSelecionada.aulas_anexos && aulaSelecionada.aulas_anexos.length > 0 ? (
                        <div className="space-y-2">
                          {aulaSelecionada.aulas_anexos.map((anexo: any, idx: number) => {
                            const isImagem = anexo.tipo?.startsWith('image/') || anexo.url?.match(/\.(jpg|jpeg|png|webp|gif)$/i)
                            const nomeArquivo = anexo.nome_arquivo || `Anexo ${idx + 1}`
                            return isImagem ? (
                              <a key={anexo.id || idx} href={anexo.url} target="_blank" rel="noopener noreferrer" className="block">
                                <img src={anexo.url} alt={nomeArquivo} className="w-full rounded-lg border border-gray-200 dark:border-zinc-800 mb-2" />
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{nomeArquivo}</p>
                              </a>
                            ) : (
                              <a key={anexo.id || idx} href={anexo.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg text-sm text-blue-700 dark:text-blue-400 font-semibold hover:underline">
                                📄 {nomeArquivo} — Visualizar / Baixar
                              </a>
                            )
                          })}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400 dark:text-gray-500">Nenhum material foi anexado a esta aula.</p>
                      )}
                    </div>

                    <div className="flex gap-3 mt-6">
                      <button onClick={() => setAulaSelecionada(null)} className="flex-1 border border-gray-300 dark:border-zinc-700 text-black dark:text-white py-2 rounded-lg font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all">Fechar</button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'materiais' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-black dark:text-white">Materiais de Aula e Estudo</h2>
                <button onClick={() => setShowMaterialForm(!showMaterialForm)} className="bg-black dark:bg-white text-white dark:text-black px-4 py-2 rounded-lg text-sm font-semibold hover:bg-black/90 dark:hover:bg-gray-200 transition-all">
                  {showMaterialForm ? 'Cancelar' : '+ Novo Material'}
                </button>
              </div>

              {showMaterialForm && (
                <form onSubmit={handleCriarMaterial} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-5 mb-6 space-y-5">
                  {erroMaterial && <div className="p-3 bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 rounded-lg text-sm">{erroMaterial}</div>}
                  <div><label className="block text-sm font-medium text-black dark:text-white mb-2">Título do Material</label><input type="text" required value={novoMaterial.titulo} onChange={e => setNovoMaterial({...novoMaterial, titulo: e.target.value})} className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" /></div>
                  <div><label className="block text-sm font-medium text-black dark:text-white mb-2">Descrição / Instruções</label><textarea rows={3} value={novoMaterial.descricao} onChange={e => setNovoMaterial({...novoMaterial, descricao: e.target.value})} className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" /></div>
                  
                  <div className="border-t border-gray-200 dark:border-zinc-800 pt-4">
                    <label className="block text-sm font-bold text-black dark:text-white mb-2">Anexar Arquivo</label>
                    <FileUploadCard files={arquivosMaterialUpload} onFilesChange={handleArquivosMaterialChange} onFileRemove={handleArquivosMaterialRemove} className="shadow-none border-gray-200 dark:border-zinc-700 w-full max-w-full" />
                  </div>

                  <div className="border-t border-gray-200 dark:border-zinc-800 pt-4">
                    <label className="block text-sm font-bold text-black dark:text-white mb-3">Selecione os Alunos que receberão este material:</label>
                    <div className="bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-lg p-4 max-h-48 overflow-y-auto space-y-2">
                      {alunos.map(aluno => (
                        <label key={aluno.id} className="flex items-center gap-3 p-2 hover:bg-gray-100 dark:hover:bg-zinc-700 rounded cursor-pointer transition-colors">
                          <input type="checkbox" checked={alunosMaterialSelecionados.includes(aluno.id)} onChange={() => toggleAlunoMaterial(aluno.id)} className="w-4 h-4 text-blue-600 rounded border-gray-300 dark:border-zinc-600" />
                          <span className="text-sm text-black dark:text-white font-medium">{aluno.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <button type="submit" disabled={criandoMaterial} className="w-full bg-black dark:bg-white text-white dark:text-black py-3 rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 disabled:opacity-50">{criandoMaterial ? 'Enviando...' : 'Publicar Material'}</button>
                </form>
              )}

              {loadingMateriais ? <p className="text-gray-500 dark:text-gray-400">Carregando materiais...</p> : materiais.length === 0 ? <p className="text-gray-500 dark:text-gray-400">Nenhum material cadastrado ainda.</p> : (
                <div className="space-y-3">
                  {materiais.map((mat) => (
                    <div key={mat.id} onClick={() => { setMaterialSelecionado(mat); setEditandoMaterial(false) }} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-4 relative cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-sm transition-all">
                      <button onClick={(e) => { e.stopPropagation(); handleDeletarMaterial(mat.id) }} className="absolute top-4 right-4 text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 transition-colors p-1" title="Excluir material">
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <h3 className="font-semibold text-black dark:text-white pr-8">{mat.titulo}</h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{mat.descricao}</p>
                      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400 mt-3">
                        <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {mat.materiais_alunos?.length || 0} aluno{mat.materiais_alunos?.length === 1 ? '' : 's'}</span>
                        {mat.created_at && (
                          <>
                            <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(mat.created_at).toLocaleDateString('pt-BR')}</span>
                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(mat.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                          </>
                        )}
                        {mat.arquivo_url && <span className="flex items-center gap-1"><FileText className="w-3 h-3" /> anexo</span>}
                      </div>
                      <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mt-3">Clique para ver detalhes →</p>
                    </div>
                  ))}
                </div>
              )}

              {materialSelecionado && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => { setMaterialSelecionado(null); setEditandoMaterial(false) }}>
                  <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-start justify-between mb-1">
                      <h3 className="font-bold text-black dark:text-white flex items-center gap-2 pr-4"><BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" /> {materialSelecionado.titulo}</h3>
                      <div className="flex items-center gap-1">
                        {!editandoMaterial && (
                          <button onClick={handleAbrirEdicaoMaterial} className="text-gray-400 dark:text-gray-500 hover:text-blue-700 dark:hover:text-blue-400 p-1" title="Editar material"><Edit className="w-4 h-4" /></button>
                        )}
                        <button onClick={() => { setMaterialSelecionado(null); setEditandoMaterial(false) }} className="text-gray-400 dark:text-gray-500 hover:text-black dark:hover:text-white p-1"><X className="w-5 h-5" /></button>
                      </div>
                    </div>
                    {materialSelecionado.created_at && (
                      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400 mt-2">
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(materialSelecionado.created_at).toLocaleDateString('pt-BR')}</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(materialSelecionado.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    )}

                    {editandoMaterial ? (
                      <form onSubmit={handleSalvarEdicaoMaterial} className="mt-4 space-y-4">
                        {erroEdicaoMaterial && <div className="p-3 bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 rounded-lg text-sm">{erroEdicaoMaterial}</div>}
                        <div><label className="block text-sm font-medium text-black dark:text-white mb-2">Título do Material</label><input type="text" required value={formEditarMaterial.titulo} onChange={e => setFormEditarMaterial({ ...formEditarMaterial, titulo: e.target.value })} className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" /></div>
                        <div><label className="block text-sm font-medium text-black dark:text-white mb-2">Descrição / Instruções</label><textarea rows={3} value={formEditarMaterial.descricao} onChange={e => setFormEditarMaterial({ ...formEditarMaterial, descricao: e.target.value })} className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" /></div>
                        <div>
                          <label className="block text-sm font-medium text-black dark:text-white mb-2">Substituir arquivo (opcional)</label>
                          {materialSelecionado.arquivo_url && arquivosEdicaoMaterialUpload.length === 0 && <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Arquivo atual será mantido se nenhum novo arquivo for anexado.</p>}
                          <FileUploadCard files={arquivosEdicaoMaterialUpload} onFilesChange={handleArquivosEdicaoMaterialChange} onFileRemove={handleArquivosEdicaoMaterialRemove} className="shadow-none border-gray-200 dark:border-zinc-700 w-full max-w-full" />
                        </div>
                        <div className="flex gap-3">
                          <button type="button" onClick={() => setEditandoMaterial(false)} className="flex-1 border border-gray-300 dark:border-zinc-700 text-black dark:text-white py-2 rounded-lg font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all">Cancelar</button>
                          <button type="submit" disabled={salvandoEdicaoMaterial} className="flex-1 bg-black dark:bg-white text-white dark:text-black py-2 rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 disabled:opacity-50 transition-all">{salvandoEdicaoMaterial ? 'Salvando...' : 'Salvar alterações'}</button>
                        </div>
                      </form>
                    ) : (
                      <>
                        {materialSelecionado.descricao && (
                          <div className="mt-4">
                            <h4 className="text-sm font-bold text-black dark:text-white mb-2">Descrição / Instruções</h4>
                            <div className="p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{materialSelecionado.descricao}</div>
                          </div>
                        )}
                      </>
                    )}

                    {!editandoMaterial && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-bold text-black dark:text-white">Alunos que receberam este material</h4>
                        <button onClick={handleAbrirGerenciarAlunosMaterial} className="flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
                          <Plus className="w-3 h-3" /> Adicionar alunos
                        </button>
                      </div>
                      {materialSelecionado.materiais_alunos && materialSelecionado.materiais_alunos.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {materialSelecionado.materiais_alunos.map((v: any, idx: number) => (
                            <span key={idx} className="flex items-center gap-1 text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 pl-3 pr-1.5 py-1.5 rounded-full">
                              <Users className="w-3 h-3" /> {alunos.find(a => a.id === v.aluno_id)?.name || 'Aluno'}
                              <button
                                onClick={() => handleRemoverAlunoDoMaterial(v.aluno_id)}
                                disabled={removendoAlunoVinculo === v.aluno_id}
                                title="Remover aluno deste material"
                                className="ml-1 text-blue-700 dark:text-blue-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50 rounded-full hover:bg-blue-100 dark:hover:bg-blue-900/50 p-0.5 transition-colors"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400 dark:text-gray-500">Nenhum aluno vinculado a este material.</p>
                      )}
                    </div>
                    )}

                    {showGerenciarAlunosMaterial && (
                      <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]" onClick={() => setShowGerenciarAlunosMaterial(false)}>
                        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-start justify-between mb-1">
                            <h3 className="font-bold text-black dark:text-white pr-4">Adicionar alunos a este material</h3>
                            <button onClick={() => setShowGerenciarAlunosMaterial(false)} className="text-gray-400 dark:text-gray-500 hover:text-black dark:hover:text-white p-1"><X className="w-5 h-5" /></button>
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 mb-4">Os alunos que já têm este material não serão afetados. Nenhum material novo será criado — apenas o vínculo dos alunos escolhidos abaixo.</p>

                          {erroGerenciarAlunosMaterial && <div className="p-3 bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 rounded-lg text-sm mb-4">{erroGerenciarAlunosMaterial}</div>}

                          <div className="bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-lg p-4 max-h-64 overflow-y-auto space-y-2">
                            {(() => {
                              const idsComMaterial = new Set((materialSelecionado.materiais_alunos || []).map((v: any) => v.aluno_id))
                              const alunosDisponiveis = alunos.filter(a => !idsComMaterial.has(a.id))
                              return alunosDisponiveis.length === 0 ? (
                                <p className="text-sm text-gray-400 dark:text-gray-500">Todos os alunos já receberam este material.</p>
                              ) : alunosDisponiveis.map(aluno => (
                                <label key={aluno.id} className="flex items-center gap-3 p-2 hover:bg-gray-100 dark:hover:bg-zinc-700 rounded cursor-pointer transition-colors">
                                  <input type="checkbox" checked={novosAlunosParaMaterial.includes(aluno.id)} onChange={() => toggleNovoAlunoParaMaterial(aluno.id)} className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 border-gray-300 dark:border-zinc-600" />
                                  <span className="text-sm text-black dark:text-white font-medium">{aluno.name}</span>
                                </label>
                              ))
                            })()}
                          </div>

                          <div className="flex gap-3 mt-6">
                            <button onClick={() => setShowGerenciarAlunosMaterial(false)} className="flex-1 border border-gray-300 dark:border-zinc-700 text-black dark:text-white py-2 rounded-lg font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all">Cancelar</button>
                            <button onClick={handleAdicionarAlunosAoMaterial} disabled={adicionandoAlunosMaterial || novosAlunosParaMaterial.length === 0} className="flex-1 bg-black dark:bg-white text-white dark:text-black py-2 rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 disabled:opacity-50 transition-all">{adicionandoAlunosMaterial ? 'Adicionando...' : 'Adicionar'}</button>
                          </div>
                        </div>
                      </div>
                    )}

                    {!editandoMaterial && (
                    <div className="mt-4">
                      <h4 className="text-sm font-bold text-black dark:text-white mb-2">Arquivo</h4>
                      {materialSelecionado.arquivo_url ? (
                        <a href={materialSelecionado.arquivo_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg text-sm text-blue-700 dark:text-blue-400 font-semibold hover:underline">
                          📄 Visualizar / Baixar Arquivo
                        </a>
                      ) : (
                        <p className="text-sm text-gray-400 dark:text-gray-500">Nenhum arquivo anexado a este material.</p>
                      )}
                    </div>
                    )}

                    {!editandoMaterial && (
                    <div className="flex gap-3 mt-6">
                      <button onClick={() => { setMaterialSelecionado(null); setEditandoMaterial(false) }} className="flex-1 border border-gray-300 dark:border-zinc-700 text-black dark:text-white py-2 rounded-lg font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all">Fechar</button>
                    </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'temas' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-black dark:text-white">Temas de Redação</h2>
                <button onClick={() => setShowForm(!showForm)} className="bg-black dark:bg-white text-white dark:text-black px-4 py-2 rounded-lg text-sm font-semibold hover:bg-black/90 dark:hover:bg-gray-200 transition-all">{showForm ? 'Cancelar' : '+ Novo Tema'}</button>
              </div>

              {showForm && (
                <form onSubmit={handleCriarTema} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-5 mb-6 space-y-5">
                  {erroTema && <div className="p-3 bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 rounded-lg text-sm">{erroTema}</div>}
                  
                  <div><label className="block text-sm font-medium text-black dark:text-white mb-2">Título do Tema</label><input type="text" required value={novoTema.titulo} onChange={(e) => setNovoTema({ ...novoTema, titulo: e.target.value })} className="w-full px-4 py-3 bg-white dark:bg-zinc-800 border border-gray-300 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black dark:text-white" /></div>
                  <div><label className="block text-sm font-medium text-black dark:text-white mb-2">Descricão / Proposta</label><textarea required rows={4} value={novoTema.descricao} onChange={(e) => setNovoTema({ ...novoTema, descricao: e.target.value })} className="w-full px-4 py-3 bg-white dark:bg-zinc-800 border border-gray-300 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black dark:text-white" /></div>
                  <div><label className="block text-sm font-medium text-black dark:text-white mb-2">Prazo de Entrega</label><input type="date" required value={novoTema.prazo} onChange={(e) => setNovoTema({ ...novoTema, prazo: e.target.value })} className="w-full px-4 py-3 bg-white dark:bg-zinc-800 border border-gray-300 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black dark:text-white" /></div>
                  <div>
                    <label className="block text-sm font-medium text-black dark:text-white mb-2">Tipo de Redação</label>
                    <select value={novoTema.tipoRedacao} onChange={(e) => setNovoTema({ ...novoTema, tipoRedacao: e.target.value as 'enem' | 'vestibular' | 'concurso' })} className="w-full px-4 py-3 bg-white dark:bg-zinc-800 border border-gray-300 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-black dark:text-white">
                      <option value="enem">ENEM</option>
                      <option value="vestibular">Vestibular</option>
                      <option value="concurso" disabled>Concurso (em breve)</option>
                    </select>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Define automaticamente o modelo usado na tela de correção deste tema.</p>
                  </div>

                  <div className="border-t border-gray-200 dark:border-zinc-800 pt-4">
                    <label className="block text-sm font-bold text-black dark:text-white mb-2 flex items-center gap-2">Anexar Materiais de Apoio (Opcional)</label>
                    <FileUploadCard files={arquivosTemaUpload} onFilesChange={handleArquivosTemaChange} onFileRemove={handleArquivosTemaRemove} className="shadow-none border-gray-200 dark:border-zinc-700 w-full max-w-full" />
                  </div>

                  <div className="border-t border-gray-200 dark:border-zinc-800 pt-4">
                    <label className="block text-sm font-bold text-black dark:text-white mb-3">Selecione os Alunos que receberão este tema:</label>
                    <div className="bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-lg p-4 max-h-48 overflow-y-auto space-y-2">
                      {alunos.map(aluno => (
                        <label key={aluno.id} className="flex items-center gap-3 p-2 hover:bg-gray-100 dark:hover:bg-zinc-700 rounded cursor-pointer transition-colors">
                          <input type="checkbox" checked={alunosSelecionados.includes(aluno.id)} onChange={() => toggleAlunoTema(aluno.id)} className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 border-gray-300 dark:border-zinc-600" />
                          <span className="text-sm text-black dark:text-white font-medium">{aluno.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <button type="submit" disabled={criandoTema} className="w-full bg-black dark:bg-white text-white dark:text-black py-3 rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 disabled:opacity-50 transition-all">{criandoTema ? 'Criando...' : 'Criar Tema e Enviar'}</button>
                </form>
              )}

              {loadingTemas ? <p className="text-gray-500 dark:text-gray-400">Carregando temas...</p> : temas.length === 0 ? <p className="text-gray-500 dark:text-gray-400">Nenhum tema criado ainda.</p> : (
                <div className="space-y-3">
                  {temas.map((tema: any) => (
                    <div key={tema.id} onClick={() => { setTemaSelecionado(tema); setEditandoTema(false) }} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-4 relative cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-sm transition-all">
                      <div className="flex items-start justify-between">
                        <h3 className="font-semibold text-black dark:text-white pr-16">{tema.titulo}</h3>
                        <div className="flex items-center gap-2 ml-2 absolute top-4 right-4">
                          <button onClick={(e) => { e.stopPropagation(); handleDeletarTema(tema.id) }} className="text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 p-1" title="Excluir tema">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{tema.descricao}</p>
                      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400 mt-3">
                        <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {tema.temas_alunos?.length || 0} aluno{tema.temas_alunos?.length === 1 ? '' : 's'}</span>
                        {tema.created_at && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(tema.created_at).toLocaleDateString('pt-BR')}</span>}
                        {tema.created_at && <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(tema.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>}
                        <span className="text-gray-400 dark:text-gray-500">Prazo: {new Date(tema.prazo).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</span>
                        {tema.temas_anexos && tema.temas_anexos.length > 0 && <span className="flex items-center gap-1"><FileText className="w-3 h-3" /> {tema.temas_anexos.length} anexo{tema.temas_anexos.length > 1 ? 's' : ''}</span>}
                      </div>
                      <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mt-3">Clique para ver detalhes →</p>
                    </div>
                  ))}
                </div>
              )}

              {temaSelecionado && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => { setTemaSelecionado(null); setEditandoTema(false) }}>
                  <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-start justify-between mb-1">
                      <h3 className="font-bold text-black dark:text-white flex items-center gap-2 pr-4"><BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" /> {temaSelecionado.titulo}</h3>
                      <div className="flex items-center gap-1">
                        {!editandoTema && (
                          <button onClick={handleAbrirEdicaoTema} className="text-gray-400 dark:text-gray-500 hover:text-blue-700 dark:hover:text-blue-400 p-1" title="Editar tema"><Edit className="w-4 h-4" /></button>
                        )}
                        <button onClick={() => { setTemaSelecionado(null); setEditandoTema(false) }} className="text-gray-400 dark:text-gray-500 hover:text-black dark:hover:text-white p-1"><X className="w-5 h-5" /></button>
                      </div>
                    </div>
                    {!editandoTema && (
                    <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400 mt-2">
                      {temaSelecionado.created_at && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Enviado em {new Date(temaSelecionado.created_at).toLocaleDateString('pt-BR')}</span>}
                      {temaSelecionado.created_at && <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(temaSelecionado.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>}
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Prazo: {new Date(temaSelecionado.prazo).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</span>
                    </div>
                    )}

                    {editandoTema ? (
                      <form onSubmit={handleSalvarEdicaoTema} className="mt-4 space-y-4">
                        {erroEdicaoTema && <div className="p-3 bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 rounded-lg text-sm">{erroEdicaoTema}</div>}
                        <div><label className="block text-sm font-medium text-black dark:text-white mb-2">Título do Tema</label><input type="text" required value={formEditarTema.titulo} onChange={e => setFormEditarTema({ ...formEditarTema, titulo: e.target.value })} className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" /></div>
                        <div><label className="block text-sm font-medium text-black dark:text-white mb-2">Descrição / Proposta</label><textarea rows={4} value={formEditarTema.descricao} onChange={e => setFormEditarTema({ ...formEditarTema, descricao: e.target.value })} className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" /></div>
                        <div><label className="block text-sm font-medium text-black dark:text-white mb-2">Prazo de Entrega</label><input type="date" required value={formEditarTema.prazo} onChange={e => setFormEditarTema({ ...formEditarTema, prazo: e.target.value })} className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white" /></div>
                        <div>
                          <label className="block text-sm font-medium text-black dark:text-white mb-2">Tipo de Redação</label>
                          <select value={formEditarTema.tipoRedacao} onChange={e => setFormEditarTema({ ...formEditarTema, tipoRedacao: e.target.value as 'enem' | 'vestibular' | 'concurso' })} className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg text-black dark:text-white">
                            <option value="enem">ENEM</option>
                            <option value="vestibular">Vestibular</option>
                            <option value="concurso" disabled>Concurso (em breve)</option>
                          </select>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Atenção: mudar o tipo depois que já existirem correções feitas neste tema não altera as correções já salvas.</p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-black dark:text-white mb-2">Materiais de Apoio (imagens, coletânea, PDFs)</label>
                          {temaSelecionado.temas_anexos && temaSelecionado.temas_anexos.length > 0 && (
                            <div className="space-y-2 mb-3">
                              {temaSelecionado.temas_anexos.map((anexo: any, idx: number) => (
                                <div key={anexo.id || idx} className="flex items-center justify-between gap-2 p-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-lg">
                                  <a href={anexo.url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-700 dark:text-blue-400 font-medium hover:underline truncate">📄 {anexo.nome_arquivo || `Anexo ${idx + 1}`}</a>
                                  <button type="button" onClick={() => handleRemoverAnexoTema(anexo.id)} disabled={removendoAnexoTema === anexo.id} title="Remover este anexo" className="text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50 p-1 shrink-0">
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                          <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Errou a imagem ou o tema errado foi enviado? Remova o anexo acima e/ou envie o arquivo certo abaixo.</p>
                          <FileUploadCard files={arquivosEdicaoTemaUpload} onFilesChange={handleArquivosEdicaoTemaChange} onFileRemove={handleArquivosEdicaoTemaRemove} className="shadow-none border-gray-200 dark:border-zinc-700 w-full max-w-full" />
                        </div>
                        <div className="flex gap-3">
                          <button type="button" onClick={() => setEditandoTema(false)} className="flex-1 border border-gray-300 dark:border-zinc-700 text-black dark:text-white py-2 rounded-lg font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all">Cancelar</button>
                          <button type="submit" disabled={salvandoEdicaoTema} className="flex-1 bg-black dark:bg-white text-white dark:text-black py-2 rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 disabled:opacity-50 transition-all">{salvandoEdicaoTema ? 'Salvando...' : 'Salvar alterações'}</button>
                        </div>
                      </form>
                    ) : (
                    <div className="mt-4">
                      <h4 className="text-sm font-bold text-black dark:text-white mb-2">Descrição / Proposta</h4>
                      <div className="p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{temaSelecionado.descricao}</div>
                    </div>
                    )}

                    {!editandoTema && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-bold text-black dark:text-white">Alunos que receberam este tema</h4>
                        <button onClick={handleAbrirGerenciarAlunos} className="flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
                          <Plus className="w-3 h-3" /> Adicionar alunos
                        </button>
                      </div>
                      {temaSelecionado.temas_alunos && temaSelecionado.temas_alunos.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {temaSelecionado.temas_alunos.map((v: any, idx: number) => (
                            <span key={idx} className="flex items-center gap-1 text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 pl-3 pr-1.5 py-1.5 rounded-full">
                              <Users className="w-3 h-3" /> {alunos.find(a => a.id === v.aluno_id)?.name || 'Aluno'}
                              <button
                                onClick={() => handleRemoverAlunoDoTema(v.aluno_id)}
                                disabled={removendoAlunoVinculo === v.aluno_id}
                                title="Remover aluno deste tema"
                                className="ml-1 text-blue-700 dark:text-blue-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50 rounded-full hover:bg-blue-100 dark:hover:bg-blue-900/50 p-0.5 transition-colors"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400 dark:text-gray-500">Nenhum aluno vinculado a este tema.</p>
                      )}
                    </div>
                    )}

                    {!editandoTema && (
                    <div className="mt-4">
                      <h4 className="text-sm font-bold text-black dark:text-white mb-2">Materiais de Apoio</h4>
                      {temaSelecionado.temas_anexos && temaSelecionado.temas_anexos.length > 0 ? (
                        <div className="space-y-2">
                          {temaSelecionado.temas_anexos.map((anexo: any, idx: number) => {
                            const isImagem = anexo.tipo?.startsWith('image/') || anexo.url?.match(/\.(jpg|jpeg|png|webp|gif)$/i)
                            const nomeArquivo = anexo.nome_arquivo || `Anexo ${idx + 1}`
                            return isImagem ? (
                              <a key={anexo.id || idx} href={anexo.url} target="_blank" rel="noopener noreferrer" className="block">
                                <img src={anexo.url} alt={nomeArquivo} className="w-full rounded-lg border border-gray-200 dark:border-zinc-800 mb-2" />
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{nomeArquivo}</p>
                              </a>
                            ) : (
                              <a key={anexo.id || idx} href={anexo.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg text-sm text-blue-700 dark:text-blue-400 font-semibold hover:underline">
                                📄 {nomeArquivo} — Visualizar / Baixar
                              </a>
                            )
                          })}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400 dark:text-gray-500">Nenhum material de apoio anexado a este tema.</p>
                      )}
                    </div>
                    )}

                    {!editandoTema && (
                    <div className="flex gap-3 mt-6">
                      <button onClick={() => { setTemaSelecionado(null); setEditandoTema(false) }} className="flex-1 border border-gray-300 dark:border-zinc-700 text-black dark:text-white py-2 rounded-lg font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all">Fechar</button>
                    </div>
                    )}

                    {showGerenciarAlunos && (
                      <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]" onClick={() => setShowGerenciarAlunos(false)}>
                        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-start justify-between mb-1">
                            <h3 className="font-bold text-black dark:text-white pr-4">Adicionar alunos a este tema</h3>
                            <button onClick={() => setShowGerenciarAlunos(false)} className="text-gray-400 dark:text-gray-500 hover:text-black dark:hover:text-white p-1"><X className="w-5 h-5" /></button>
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 mb-4">Os alunos que já têm este tema não serão afetados. Nenhum tema novo será criado — apenas o vínculo dos alunos escolhidos abaixo.</p>

                          {erroGerenciarAlunos && <div className="p-3 bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 rounded-lg text-sm mb-4">{erroGerenciarAlunos}</div>}

                          <div className="bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-lg p-4 max-h-64 overflow-y-auto space-y-2">
                            {(() => {
                              const idsComTema = new Set((temaSelecionado.temas_alunos || []).map((v: any) => v.aluno_id))
                              const alunosDisponiveis = alunos.filter(a => !idsComTema.has(a.id))
                              return alunosDisponiveis.length === 0 ? (
                                <p className="text-sm text-gray-400 dark:text-gray-500">Todos os alunos já receberam este tema.</p>
                              ) : alunosDisponiveis.map(aluno => (
                                <label key={aluno.id} className="flex items-center gap-3 p-2 hover:bg-gray-100 dark:hover:bg-zinc-700 rounded cursor-pointer transition-colors">
                                  <input type="checkbox" checked={novosAlunosParaTema.includes(aluno.id)} onChange={() => toggleNovoAlunoParaTema(aluno.id)} className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 border-gray-300 dark:border-zinc-600" />
                                  <span className="text-sm text-black dark:text-white font-medium">{aluno.name}</span>
                                </label>
                              ))
                            })()}
                          </div>

                          <div className="flex gap-3 mt-6">
                            <button onClick={() => setShowGerenciarAlunos(false)} className="flex-1 border border-gray-300 dark:border-zinc-700 text-black dark:text-white py-2 rounded-lg font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all">Cancelar</button>
                            <button onClick={handleAdicionarAlunosAoTema} disabled={adicionandoAlunosTema || novosAlunosParaTema.length === 0} className="flex-1 bg-black dark:bg-white text-white dark:text-black py-2 rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 disabled:opacity-50 transition-all">{adicionandoAlunosTema ? 'Adicionando...' : 'Adicionar'}</button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          
          {activeTab === 'correcoes' && (
            <div>
              <div className="flex gap-2 mb-5 border-b border-gray-200 dark:border-zinc-800">
                <button onClick={() => setSubTabCorrecoes('pendentes')} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all ${subTabCorrecoes === 'pendentes' ? 'border-black dark:border-white text-black dark:text-white' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white'}`}>Pendentes</button>
                <button onClick={() => setSubTabCorrecoes('historico')} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all ${subTabCorrecoes === 'historico' ? 'border-black dark:border-white text-black dark:text-white' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white'}`}>Histórico</button>
              </div>

              {subTabCorrecoes === 'pendentes' && (
                <div>
                  <h2 className="text-lg font-bold text-black dark:text-white mb-4">Redações Pendentes</h2>
                  {loadingRedacoes ? <p className="text-gray-500 dark:text-gray-400">Carregando redações...</p> : redacoesPendentes.length === 0 ? <p className="text-gray-500 dark:text-gray-400">Nenhuma redação pendente de correção.</p> : (
                    <div className="space-y-3">
                      {redacoesPendentes.map((redacao) => (
                        <div key={redacao.id} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-4">
                          <div className="flex items-start justify-between">
                            <div><p className="font-semibold text-black dark:text-white">{redacao.users?.name}</p><p className="text-sm text-gray-500 dark:text-gray-400">{redacao.temas?.titulo}</p></div>
                            <div className="flex items-center gap-2 ml-2">
                              <span className="text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap">{new Date(redacao.enviado_em).toLocaleDateString('pt-BR')}</span>
                              <button onClick={() => handleDeletarRedacaoPendente(redacao.id)} className="text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 p-1" title="Excluir registro">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <button onClick={() => setRedacaoSelecionada(redacao)} className="mt-3 bg-black dark:bg-white text-white dark:text-black px-4 py-2 rounded-lg text-sm font-semibold hover:bg-black/90 dark:hover:bg-gray-200 transition-all">Corrigir</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {subTabCorrecoes === 'historico' && (
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
                    <h2 className="text-lg font-bold text-black dark:text-white">Histórico de Correções</h2>
                    <select value={filtroAlunoHistorico} onChange={(e) => setFiltroAlunoHistorico(e.target.value)} className="sm:ml-auto px-3 py-2 bg-white dark:bg-zinc-900 border border-gray-300 dark:border-zinc-700 rounded-lg text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                      <option value="">Todos os alunos</option>
                      {alunos.map((aluno) => <option key={aluno.id} value={aluno.id}>{aluno.name}</option>)}
                    </select>
                  </div>

                  {historicoCorrecoes.length === 0 ? (
                    <p className="text-gray-500 dark:text-gray-400">Nenhuma correção encontrada.</p>
                  ) : (
                    <div className="space-y-3">
                      {historicoCorrecoes.map(({ correcao, redacao }) => (
                        <div key={correcao.id} className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-black dark:text-white truncate">{redacao.users?.name}</p>
                            <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{redacao.temas?.titulo}</p>
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">Corrigida em {new Date(correcao.corrigido_em).toLocaleDateString('pt-BR')}</p>
                          </div>
                          <div className="flex items-center gap-3 flex-shrink-0">
                            <span className="text-lg font-bold text-blue-700 dark:text-blue-400">{correcao.nota_total}/{correcao.nota_c1 !== null && correcao.nota_c1 !== undefined ? '1000' : '50'}</span>
                            <button onClick={() => setCorrecaoHistoricoAberta({ correcao, redacao })} className="border border-gray-300 dark:border-zinc-700 text-black dark:text-white px-3 py-1.5 rounded-lg text-sm font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all whitespace-nowrap">Ver correção</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {redacaoSelecionada && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                  <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                    <h3 className="font-bold text-black dark:text-white mb-1">{redacaoSelecionada.users?.name} — {redacaoSelecionada.temas?.titulo}</h3>
                    <span className="inline-block text-xs font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded-full mb-2">
                      {redacaoSelecionada.temas?.tipo_redacao === 'vestibular' ? 'Vestibular' : redacaoSelecionada.temas?.tipo_redacao === 'concurso' ? 'Concurso' : 'ENEM'}
                    </span>
                    {redacaoSelecionada.conteudo_texto && <div className="mt-4 p-4 bg-gray-50 dark:bg-zinc-800 rounded-lg text-sm text-black dark:text-white whitespace-pre-wrap max-h-60 overflow-y-auto">{redacaoSelecionada.conteudo_texto}</div>}
                    {redacaoSelecionada.arquivo_url && (
                      <div className="mt-4">
                        {redacaoSelecionada.arquivo_url.match(/\.(jpg|jpeg|png|webp)$/i) ? <img src={redacaoSelecionada.arquivo_url} alt="Redação" className="w-full rounded-lg border border-gray-200 dark:border-zinc-800" /> : <a href={redacaoSelecionada.arquivo_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-4 bg-gray-50 dark:bg-zinc-800 rounded-lg text-sm text-blue-700 dark:text-blue-400 font-semibold hover:underline">📄 Abrir arquivo PDF enviado</a>}
                      </div>
                    )}
                    {erroCorrecao && <div className="mt-4 p-3 bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 rounded-lg text-sm">{erroCorrecao}</div>}

                    <form onSubmit={handleCorrigir} className="mt-4 space-y-4">
                      {redacaoSelecionada.temas?.tipo_redacao === 'vestibular' ? (
                        CRITERIOS_VESTIBULAR.map((crit) => (
                          <div key={crit.nota} className="border border-gray-200 dark:border-zinc-800 rounded-lg p-3">
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-sm font-semibold text-black dark:text-white">{crit.label} <span className="text-xs font-normal text-gray-400 dark:text-gray-500">(peso {crit.peso})</span></label>
                              <div className="flex items-center gap-2">
                                <input type="number" min={0} max={3} step={1} required value={notas[crit.nota]} onChange={(e) => setNotas({ ...notas, [crit.nota]: e.target.value })} className="w-16 px-2 py-1 bg-white dark:bg-zinc-800 border border-gray-300 dark:border-zinc-700 rounded-lg text-black dark:text-white text-center focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                <span className="text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap">/ 3 · {notas[crit.nota] !== '' ? Number(notas[crit.nota]) * crit.peso : 0}/{crit.peso * 3} pts</span>
                              </div>
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{crit.pergunta}</p>
                            <textarea required rows={2} value={notas[crit.feedback]} onChange={(e) => setNotas({ ...notas, [crit.feedback]: e.target.value })} placeholder="O que o aluno pode melhorar aqui..." className="w-full px-3 py-2 bg-white dark:bg-zinc-800 border border-gray-300 dark:border-zinc-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-black dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500" />
                          </div>
                        ))
                      ) : (
                        ([ { nota: 'c1' as const, feedback: 'feedbackC1' as const, label: 'Competência 1 — Norma padrão' }, { nota: 'c2' as const, feedback: 'feedbackC2' as const, label: 'Competência 2 — Compreensão' }, { nota: 'c3' as const, feedback: 'feedbackC3' as const, label: 'Competência 3 — Argumentação' }, { nota: 'c4' as const, feedback: 'feedbackC4' as const, label: 'Competência 4 — Coesão textual' }, { nota: 'c5' as const, feedback: 'feedbackC5' as const, label: 'Competência 5 — Intervenção' } ]).map((comp) => (
                        <div key={comp.nota} className="border border-gray-200 dark:border-zinc-800 rounded-lg p-3">
                          <div className="flex items-center justify-between mb-2"><label className="text-sm font-semibold text-black dark:text-white">{comp.label}</label><input type="number" min={0} max={200} required value={notas[comp.nota]} onChange={(e) => setNotas({ ...notas, [comp.nota]: e.target.value })} className="w-20 px-2 py-1 bg-white dark:bg-zinc-800 border border-gray-300 dark:border-zinc-700 rounded-lg text-black dark:text-white text-center focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
                          <textarea required rows={2} value={notas[comp.feedback]} onChange={(e) => setNotas({ ...notas, [comp.feedback]: e.target.value })} placeholder="O que o aluno pode melhorar aqui..." className="w-full px-3 py-2 bg-white dark:bg-zinc-800 border border-gray-300 dark:border-zinc-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-black dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500" />
                        </div>
                        ))
                      )}
                      {redacaoSelecionada.temas?.tipo_redacao === 'vestibular' && (() => {
                        const notasPorCriterio: Record<string, number> = { v1: Number(notas.v1) || 0, v2: Number(notas.v2) || 0, v3: Number(notas.v3) || 0, v4: Number(notas.v4) || 0 }
                        const pontuacaoBruta = CRITERIOS_VESTIBULAR.reduce((s, crit) => s + notasPorCriterio[crit.nota] * crit.peso, 0)
                        const notaFinalPreview = Math.round((pontuacaoBruta / PONTUACAO_BRUTA_MAXIMA_VESTIBULAR) * ESCALA_FINAL_VESTIBULAR)
                        return (
                          <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 rounded-lg p-3 text-sm text-blue-800 dark:text-blue-300 font-medium">
                            Pontuação bruta: {pontuacaoBruta}/{PONTUACAO_BRUTA_MAXIMA_VESTIBULAR} · Nota final: {notaFinalPreview}/{ESCALA_FINAL_VESTIBULAR}
                          </div>
                        )
                      })()}
                      <div>
                        <label className="text-sm font-semibold text-black dark:text-white mb-2 block">Anexar documentos (opcional)</label>
                        <FileUploadCard files={arquivosCorrecaoUpload} onFilesChange={handleArquivosCorrecaoChange} onFileRemove={handleArquivosCorrecaoRemove} className="shadow-none border-gray-200 dark:border-zinc-700 w-full max-w-full" />
                      </div>
                      <div className="flex gap-3">
                        <button type="button" onClick={() => { setRedacaoSelecionada(null); setErroCorrecao(''); setArquivosCorrecaoUpload([]); }} className="flex-1 border border-gray-300 dark:border-zinc-700 text-black dark:text-white py-3 rounded-lg font-semibold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all">Cancelar</button>
                        <button type="submit" disabled={corrigindo} className="flex-1 bg-black dark:bg-white text-white dark:text-black py-3 rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 disabled:opacity-50 transition-all">{corrigindo ? 'Salvando...' : 'Salvar Correção'}</button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {correcaoHistoricoAberta && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                  <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-bold text-black dark:text-white text-lg">{correcaoHistoricoAberta.redacao.users?.name}</h3>
                      <button onClick={() => setCorrecaoHistoricoAberta(null)} className="text-gray-400 dark:text-gray-500 hover:text-black dark:hover:text-white">✕</button>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{correcaoHistoricoAberta.redacao.temas?.titulo}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mb-4">Corrigida em {new Date(correcaoHistoricoAberta.correcao.corrigido_em).toLocaleDateString('pt-BR')}</p>
                    <p className="font-bold text-blue-700 dark:text-blue-400 mb-4">
                      Nota Total: {correcaoHistoricoAberta.correcao.nota_total}/{correcaoHistoricoAberta.correcao.nota_c1 !== null && correcaoHistoricoAberta.correcao.nota_c1 !== undefined ? '1000' : '50'}
                    </p>

                    <div className="space-y-3">
                      {correcaoHistoricoAberta.correcao.nota_c1 === null || correcaoHistoricoAberta.correcao.nota_c1 === undefined ? (
                        CRITERIOS_VESTIBULAR.map((crit, i) => (
                          <div key={i} className="border border-gray-200 dark:border-zinc-800 rounded-lg p-3">
                            <div className="flex items-center justify-between mb-1">
                              <p className="text-sm font-semibold text-black dark:text-white">{crit.label} <span className="text-xs font-normal text-gray-400 dark:text-gray-500">(peso {crit.peso})</span></p>
                              <span className="text-sm font-bold text-blue-700 dark:text-blue-400">{(correcaoHistoricoAberta.correcao as any)[crit.nota]}/3 · {((correcaoHistoricoAberta.correcao as any)[crit.nota] || 0) * crit.peso}/{crit.peso * 3} pts</span>
                            </div>
                            <p className="text-sm text-gray-600 dark:text-gray-400">{(correcaoHistoricoAberta.correcao as any)[`feedback_${crit.nota}`]}</p>
                          </div>
                        ))
                      ) : (
                        [ { nota: correcaoHistoricoAberta.correcao.nota_c1, feedback: correcaoHistoricoAberta.correcao.feedback_c1, label: 'C1 — Norma padrão' }, { nota: correcaoHistoricoAberta.correcao.nota_c2, feedback: correcaoHistoricoAberta.correcao.feedback_c2, label: 'C2 — Compreensão da proposta' }, { nota: correcaoHistoricoAberta.correcao.nota_c3, feedback: correcaoHistoricoAberta.correcao.feedback_c3, label: 'C3 — Argumentação' }, { nota: correcaoHistoricoAberta.correcao.nota_c4, feedback: correcaoHistoricoAberta.correcao.feedback_c4, label: 'C4 — Coesão textual' }, { nota: correcaoHistoricoAberta.correcao.nota_c5, feedback: correcaoHistoricoAberta.correcao.feedback_c5, label: 'C5 — Intervenção' } ].map((comp, i) => (
                          <div key={i} className="border border-gray-200 dark:border-zinc-800 rounded-lg p-3">
                            <div className="flex items-center justify-between mb-1"><p className="text-sm font-semibold text-black dark:text-white">{comp.label}</p><span className="text-sm font-bold text-blue-700 dark:text-blue-400">{comp.nota}/200</span></div>
                            <p className="text-sm text-gray-600 dark:text-gray-400">{comp.feedback}</p>
                          </div>
                        ))
                      )}
                    </div>

                    {correcaoHistoricoAberta.correcao.correcoes_anexos && correcaoHistoricoAberta.correcao.correcoes_anexos.length > 0 && (
                      <div className="mt-4 space-y-2">
                        <p className="text-sm font-semibold text-black dark:text-white">Documentos anexados</p>
                        {correcaoHistoricoAberta.correcao.correcoes_anexos.map((anexo) => (
                          <a key={anexo.id} href={anexo.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg text-sm text-blue-700 dark:text-blue-400 font-semibold hover:underline">
                            📄 {anexo.nome_arquivo}
                          </a>
                        ))}
                      </div>
                    )}
                    <button onClick={() => setCorrecaoHistoricoAberta(null)} className="w-full mt-4 bg-black dark:bg-white text-white dark:text-black py-3 rounded-lg font-semibold hover:bg-black/90 dark:hover:bg-gray-200 transition-all">Fechar</button>
                  </div>
                </div>
              )}
            </div>
          )}

        </main>

        <Footer />
      </div>
    </div>
  )
}