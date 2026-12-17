// Tradutor central de erros: toda mensagem de erro exibida ao usuário deve
// passar por aqui, para nunca mostrar texto cru em inglês do Supabase ou do
// navegador (ex.: "Load failed", "Invalid login credentials").

type Regra = [RegExp, string]

const ERROS_REDE: RegExp =
  /load failed|failed to fetch|networkerror|network request failed|fetch failed|err_network|err_internet_disconnected|the network connection was lost|timed? ?out|aborterror|the operation was aborted/i

const REGRAS_MENSAGEM: Regra[] = [
  // Auth
  [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/email not confirmed/i, 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada (e o spam) e clique no link de confirmação.'],
  [/user already registered|already been registered|already exists/i, 'Este e-mail já está cadastrado.'],
  [/user not found/i, 'Usuário não encontrado.'],
  [/user (is )?banned/i, 'Esta conta está bloqueada. Fale com o professor.'],
  [/new password should be different/i, 'A nova senha deve ser diferente da senha atual.'],
  [/password should be at least (\d+)/i, 'A senha deve ter no mínimo $1 caracteres.'],
  [/password is known to be weak|weak password/i, 'Essa senha é muito fraca. Escolha uma senha mais segura.'],
  [/password should contain/i, 'A senha não atende aos requisitos mínimos de segurança.'],
  [/unable to validate email address|invalid format|email address .* is invalid/i, 'E-mail inválido.'],
  [/signups? not allowed|signup is disabled/i, 'Novos cadastros estão desativados no momento.'],
  [/for security purposes, you can only request this after (\d+) seconds?/i, 'Por segurança, aguarde $1 segundos antes de tentar novamente.'],
  [/email rate limit exceeded|over_email_send_rate_limit/i, 'Muitos e-mails enviados em pouco tempo. Aguarde alguns minutos e tente novamente.'],
  [/rate limit|too many requests/i, 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.'],
  [/error sending (confirmation|recovery|magic link)? ?email|error sending email/i, 'Não foi possível enviar o e-mail. Tente novamente mais tarde.'],
  [/database error saving new user/i, 'Erro ao salvar o usuário. Tente novamente mais tarde.'],
  [/auth session missing|session.*(expired|not found)|invalid refresh token|refresh token not found|jwt expired/i, 'Sua sessão expirou. Faça login novamente.'],
  [/(email link|token|otp).*(invalid|expired)|(invalid|expired).*(token|link|otp)/i, 'Este link é inválido ou expirou. Solicite um novo.'],
  [/invalid jwt|jwt/i, 'Sua sessão é inválida. Faça login novamente.'],
  // Storage
  [/payload too large|exceeded the maximum allowed size|entity too large/i, 'O arquivo é grande demais.'],
  [/invalid mime type|mime type .* is not supported/i, 'Tipo de arquivo não permitido.'],
  [/the resource already exists|duplicate/i, 'Esse registro ou arquivo já existe.'],
  [/object not found|bucket not found|not found/i, 'Item não encontrado.'],
  // Banco (PostgREST)
  [/row-level security|violates row-level|permission denied|not authorized|unauthorized|forbidden/i, 'Você não tem permissão para realizar esta ação.'],
  [/violates foreign key/i, 'Não foi possível concluir: este item está vinculado a outros registros.'],
  [/violates unique constraint|duplicate key/i, 'Esse registro já existe.'],
  [/violates not-null constraint|null value in column/i, 'Preencha todos os campos obrigatórios.'],
  [/violates check constraint/i, 'Algum valor informado não é válido.'],
  [/invalid input syntax/i, 'Algum valor informado está em formato inválido.'],
]

const REGRAS_CODIGO: Record<string, string> = {
  PGRST116: 'Registro não encontrado.',
  PGRST301: 'Sua sessão expirou. Faça login novamente.',
  '23505': 'Esse registro já existe.',
  '23503': 'Não foi possível concluir: este item está vinculado a outros registros.',
  '23502': 'Preencha todos os campos obrigatórios.',
  '23514': 'Algum valor informado não é válido.',
  '22P02': 'Algum valor informado está em formato inválido.',
  '42501': 'Você não tem permissão para realizar esta ação.',
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada (e o spam) e clique no link de confirmação.',
  user_already_exists: 'Este e-mail já está cadastrado.',
  email_exists: 'Este e-mail já está cadastrado.',
  weak_password: 'Essa senha é muito fraca. Escolha uma senha mais segura.',
  same_password: 'A nova senha deve ser diferente da senha atual.',
  over_email_send_rate_limit: 'Muitos e-mails enviados em pouco tempo. Aguarde alguns minutos e tente novamente.',
  over_request_rate_limit: 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.',
  session_not_found: 'Sua sessão expirou. Faça login novamente.',
  session_expired: 'Sua sessão expirou. Faça login novamente.',
  otp_expired: 'Este link é inválido ou expirou. Solicite um novo.',
  user_banned: 'Esta conta está bloqueada. Fale com o professor.',
  signup_disabled: 'Novos cadastros estão desativados no momento.',
}

const MSG_REDE =
  'Falha de conexão. Verifique sua internet e tente novamente. Se o problema continuar, desative VPN ou bloqueadores de conteúdo do navegador.'

const MSG_GENERICA = 'Ocorreu um erro inesperado. Tente novamente.'

export function traduzirErro(err: unknown, fallback: string = MSG_GENERICA): string {
  if (!err) return fallback
  if (typeof err === 'string') return traduzirTexto(err, false) ?? fallback

  const e = err as { message?: unknown; code?: unknown; status?: unknown; name?: unknown }
  const msg = typeof e.message === 'string' ? e.message : ''
  const code = typeof e.code === 'string' ? e.code : ''
  const status = typeof e.status === 'number' ? e.status : undefined
  const name = typeof e.name === 'string' ? e.name : ''

  if (name === 'AuthRetryableFetchError' || ERROS_REDE.test(msg) || (name === 'TypeError' && /fetch|load/i.test(msg))) {
    return MSG_REDE
  }

  const porMensagem = traduzirTexto(msg, true)
  if (porMensagem) return porMensagem

  if (code && REGRAS_CODIGO[code]) return REGRAS_CODIGO[code]

  if (status === 429) return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.'
  if (status && [502, 503, 504].includes(status)) {
    return 'O servidor demorou para responder. Tente novamente em alguns minutos.'
  }
  if (status && status >= 500) return 'O servidor está com problemas no momento. Tente novamente em alguns minutos.'

  // Erros lançados pelo próprio app com `new Error('mensagem em português')`
  // não têm code/status e já estão traduzidos: exibimos como vieram.
  if (msg && name === 'Error' && !code && status === undefined && !pareceIngles(msg)) return msg

  return fallback
}

function traduzirTexto(msg: string, deErro: boolean): string | null {
  if (!msg || msg === '{}') return null
  if (ERROS_REDE.test(msg)) return MSG_REDE
  for (const [regex, traducao] of REGRAS_MENSAGEM) {
    const m = msg.match(regex)
    if (m) return traducao.replace('$1', m[1] ?? '')
  }
  if (!deErro && !pareceIngles(msg)) return msg
  return null
}

// Heurística simples: mensagens do app têm acentos ou palavras em português.
function pareceIngles(msg: string): boolean {
  if (/[áàâãéêíóôõúç]/i.test(msg)) return false
  if (/\b(erro|não|falh|tente|senha|aluno|tema|arquivo|registro|usuário|usuario|ao|de|para|com)\b/i.test(msg)) return false
  return true
}
