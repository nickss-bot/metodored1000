-- =====================================================================
-- Parte 1 — itens 1, 3 e 7 da análise (já aplicada no Supabase).
-- Compatível com a versão anterior do app.
--   1. correcoes: cada um lê só as correções que lhe dizem respeito
--   3. storage: envio restrito por pasta + limite de 50 MB
--      (+ política de leitura necessária para o bucket privado do item 2)
--   7. excluir_aluno(): exclui o aluno e também a conta de login
-- =====================================================================

-- Funções auxiliares num schema que NÃO é exposto pela API REST.
create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.eh_professor(p_uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.users where id = p_uid and role = 'professor')
$$;

create or replace function private.eh_professor_do_aluno(p_aluno uuid, p_uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.professor_aluno where aluno_id = p_aluno and professor_id = p_uid)
$$;

create or replace function private.pode_ver_redacao(p_redacao uuid, p_uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.redacoes r
    join public.temas t on t.id = r.tema_id
    where r.id = p_redacao and (r.aluno_id = p_uid or t.professor_id = p_uid)
  )
$$;

-- Quem pode LER um arquivo do bucket "redacoes", a partir do caminho:
--   <alunoId>/...                 -> o próprio aluno e o professor dele
--   temas/<temaId>-...            -> professor dono e alunos do tema
--   correcoes/<correcaoId>-...    -> aluno da redação e professor do tema
--   aulas/<aulaId>-...            -> aluno e professor da aula
--   materiais/material-...        -> professor dono e alunos vinculados
-- (quem enviou o arquivo sempre pode lê-lo — ver a política abaixo)
create or replace function private.pode_ler_arquivo(p_nome text, p_uid uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  v_pasta text := split_part(p_nome, '/', 1);
  v_id    text := left(split_part(p_nome, '/', 2), 36);
  v_sufixo text := '/redacoes/' || p_nome;
begin
  if p_uid is null then
    return false;
  end if;

  if v_pasta = 'temas' then
    return exists (
      select 1 from public.temas t
      where t.id::text = v_id
        and (t.professor_id = p_uid
             or exists (select 1 from public.temas_alunos ta where ta.tema_id = t.id and ta.aluno_id = p_uid))
    );
  elsif v_pasta = 'correcoes' then
    return exists (
      select 1 from public.correcoes c
      join public.redacoes r on r.id = c.redacao_id
      join public.temas t on t.id = r.tema_id
      where c.id::text = v_id and (r.aluno_id = p_uid or t.professor_id = p_uid)
    );
  elsif v_pasta = 'aulas' then
    return exists (
      select 1 from public.aulas a
      where a.id::text = v_id and (a.aluno_id = p_uid or a.professor_id = p_uid)
    );
  elsif v_pasta = 'materiais' then
    return exists (
      select 1 from public.materiais m
      where right(m.arquivo_url, length(v_sufixo)) = v_sufixo
        and (m.professor_id = p_uid
             or exists (select 1 from public.materiais_alunos ma where ma.material_id = m.id and ma.aluno_id = p_uid))
    );
  else
    return v_pasta = p_uid::text
        or exists (select 1 from public.professor_aluno pa where pa.aluno_id::text = v_pasta and pa.professor_id = p_uid);
  end if;
end;
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

-- 1. correcoes: antes qualquer usuário logado lia TODAS as correções.
drop policy if exists "Usuários podem ver correções relacionadas" on public.correcoes;
create policy "Aluno e professor veem a correção da redação" on public.correcoes
  for select to authenticated
  using (private.pode_ver_redacao(redacao_id, (select auth.uid())));

-- 7. Exclusão completa de aluno, incluindo a conta de login.
create or replace function public.excluir_aluno(p_aluno_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.eh_professor_do_aluno(p_aluno_id, auth.uid()) then
    raise exception 'Você não tem permissão para excluir este aluno.' using errcode = '42501';
  end if;
  if exists (select 1 from public.users where id = p_aluno_id and role <> 'aluno') then
    raise exception 'Só é possível excluir contas de aluno.' using errcode = '42501';
  end if;

  delete from public.users where id = p_aluno_id;   -- cascata: redações, correções, aulas, vínculos...
  delete from auth.users where id = p_aluno_id;     -- conta de login
end;
$$;
revoke execute on function public.excluir_aluno(uuid) from public, anon;
grant execute on function public.excluir_aluno(uuid) to authenticated;

-- 3. Storage: aluno só envia para a própria pasta; pastas do professor
--    só aceitam envio de professor. Leitura conforme pode_ler_arquivo.
drop policy if exists "Alunos podem enviar arquivos" on storage.objects;
drop policy if exists "redacoes: enviar arquivos" on storage.objects;
drop policy if exists "redacoes: ler arquivos" on storage.objects;

create policy "redacoes: enviar arquivos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'redacoes' and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or ((storage.foldername(name))[1] in ('temas', 'correcoes', 'aulas', 'materiais')
          and private.eh_professor((select auth.uid())))
    )
  );

create policy "redacoes: ler arquivos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'redacoes' and (
      owner_id = (select auth.uid())::text
      or private.pode_ler_arquivo(name, (select auth.uid()))
    )
  );

-- Limite de 50 MB por arquivo.
update storage.buckets set file_size_limit = 52428800 where id in ('redacoes', 'materiais');
