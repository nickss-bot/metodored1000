-- =====================================================================
-- Parte 2 — item 2 da análise. Aplicar SOMENTE DEPOIS do deploy do
-- código novo: a versão anterior abre os arquivos pelo link público, que
-- deixa de funcionar com o bucket privado. A versão nova usa URLs
-- assinadas (components/Arquivo.tsx).
-- =====================================================================

update storage.buckets set public = false where id in ('redacoes', 'materiais');
