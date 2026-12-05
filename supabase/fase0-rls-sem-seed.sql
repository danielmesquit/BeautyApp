-- ============================================================================
-- Zandell — Fase 0: RLS SEM seed (rodar no SQL Editor do Supabase)
-- ============================================================================
-- USE ESTE ARQUIVO QUANDO OS DADOS REAIS JÁ ESTÃO NO BANCO.
--   É a versão do fase0-rls-e-seed.sql sem a seção (c) de seed de exemplo.
--   Use-o se o script ZandellBase já rodou com sucesso antes — ele já tem
--   os serviços reais da Stephanie (ex.: Total Blond R$ 350, depilação,
--   unha e estética, vistos no print do SQL Editor em 2026-12-05).
--
-- O QUE ISTO FAZ
--   1. Garante as tabelas/colunas exatas que src/app/page.tsx usa, sem apagar
--      nenhum dado existente (create table if not exists + add column if not
--      exists).
--   2. Ativa o RLS e cria as políticas que faltavam para a chave anon ler
--      saloes/servicos/profissionais e inserir agendamentos/logs_whatsapp.
--   3. NÃO cria salão, serviço ou profissional nenhum — não soma dados de
--      exemplo aos reais.
--
-- COMO RODAR
--   Supabase > SQL Editor > clique no + ao lado da aba ZandellBase para
--   criar uma query nova (não apague/substitua o ZandellBase) > cole este
--   arquivo inteiro > Run.
--   Pode rodar mais de uma vez: o script é idempotente (não duplica nada
--   nem apaga dados).
-- ============================================================================

-- --------------------------------------------------------------------------
-- (a) Tabelas e colunas exatas usadas pelo código
-- --------------------------------------------------------------------------

create table if not exists public.saloes (
  id uuid primary key default gen_random_uuid(),
  nome_salao text not null
);
alter table public.saloes add column if not exists id uuid default gen_random_uuid();
alter table public.saloes add column if not exists nome_salao text;

create table if not exists public.servicos (
  id uuid primary key default gen_random_uuid(),
  salao_id uuid not null references public.saloes (id),
  setor text,
  servico text not null,
  valor_padrao numeric(10, 2) not null default 0
);
alter table public.servicos add column if not exists id uuid default gen_random_uuid();
alter table public.servicos add column if not exists salao_id uuid;
alter table public.servicos add column if not exists setor text;
alter table public.servicos add column if not exists servico text;
alter table public.servicos add column if not exists valor_padrao numeric(10, 2) default 0;

create table if not exists public.profissionais (
  id uuid primary key default gen_random_uuid(),
  salao_id uuid not null references public.saloes (id),
  nome text not null,
  comissao_padrao_pct numeric(5, 2),
  ativo boolean not null default true
);
alter table public.profissionais add column if not exists id uuid default gen_random_uuid();
alter table public.profissionais add column if not exists salao_id uuid;
alter table public.profissionais add column if not exists nome text;
alter table public.profissionais add column if not exists comissao_padrao_pct numeric(5, 2);
alter table public.profissionais add column if not exists ativo boolean default true;

create table if not exists public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  salao_id uuid not null references public.saloes (id),
  cliente_nome text,
  cliente_telefone text,
  profissional_nome text,
  servico_nome text,
  data_hora timestamptz,
  oferta_upsell_aceita boolean not null default false,
  item_upsell text,
  status text not null default 'PENDENTE'
);
alter table public.agendamentos add column if not exists id uuid default gen_random_uuid();
alter table public.agendamentos add column if not exists salao_id uuid;
alter table public.agendamentos add column if not exists cliente_nome text;
alter table public.agendamentos add column if not exists cliente_telefone text;
alter table public.agendamentos add column if not exists profissional_nome text;
alter table public.agendamentos add column if not exists servico_nome text;
alter table public.agendamentos add column if not exists data_hora timestamptz;
alter table public.agendamentos add column if not exists oferta_upsell_aceita boolean default false;
alter table public.agendamentos add column if not exists item_upsell text;
alter table public.agendamentos add column if not exists status text default 'PENDENTE';

create table if not exists public.logs_whatsapp (
  id uuid primary key default gen_random_uuid(),
  salao_id uuid not null references public.saloes (id),
  cliente_nome text,
  telefone text,
  tipo text,
  mensagem text,
  status text
);
alter table public.logs_whatsapp add column if not exists id uuid default gen_random_uuid();
alter table public.logs_whatsapp add column if not exists salao_id uuid;
alter table public.logs_whatsapp add column if not exists cliente_nome text;
alter table public.logs_whatsapp add column if not exists telefone text;
alter table public.logs_whatsapp add column if not exists tipo text;
alter table public.logs_whatsapp add column if not exists mensagem text;
alter table public.logs_whatsapp add column if not exists status text;

-- --------------------------------------------------------------------------
-- (b) RLS + políticas para a chave anon (pública)
-- --------------------------------------------------------------------------
-- Por que a lista ficava vazia: com o RLS ativado e sem política de leitura
-- para anon, o Supabase devolve "sem linhas" em vez de erro — e o código
-- antigo ignorava o erro da consulta, então a tela só ficava vazia.
--
-- ATENÇÃO — INSERT ANÔNIMO INTENCIONAL (POR ENQUANTO)
--   O agendamento é público: a cliente agenda sem login, então a chave anon
--   precisa inserir em agendamentos e logs_whatsapp. Isso é intencional
--   nesta fase. Quando houver autenticação (login por salão/usuário), estas
--   duas políticas devem ser restringidas ou o INSERT deve ser movido para
--   o servidor (route handler com service_role, nunca no navegador).

alter table public.saloes enable row level security;
alter table public.servicos enable row level security;
alter table public.profissionais enable row level security;
alter table public.agendamentos enable row level security;
alter table public.logs_whatsapp enable row level security;

drop policy if exists "anon_select_saloes" on public.saloes;
create policy "anon_select_saloes"
  on public.saloes for select to anon using (true);

drop policy if exists "anon_select_servicos" on public.servicos;
create policy "anon_select_servicos"
  on public.servicos for select to anon using (true);

drop policy if exists "anon_select_profissionais" on public.profissionais;
create policy "anon_select_profissionais"
  on public.profissionais for select to anon using (true);

drop policy if exists "anon_insert_agendamentos" on public.agendamentos;
create policy "anon_insert_agendamentos"
  on public.agendamentos for insert to anon with check (true);

drop policy if exists "anon_insert_logs_whatsapp" on public.logs_whatsapp;
create policy "anon_insert_logs_whatsapp"
  on public.logs_whatsapp for insert to anon with check (true);

-- --------------------------------------------------------------------------
-- (c) Verificação — rodar e conferir os resultados no SQL Editor
-- --------------------------------------------------------------------------
-- Esperado agora: os números são os DADOS REAIS que já estavam no banco
-- (do ZandellBase), não 1 salão / 3 serviços / 2 profissionais — esses
-- números eram só do seed de exemplo, que este arquivo NÃO roda.
-- Confira na listagem abaixo se os serviços reais aparecem (ex.: Total
-- Blond R$ 350). Se saloes/servicos/profissionais vierem zerados, aí sim
-- o banco está vazio e vale rodar o fase0-rls-e-seed.sql com o seed.
-- OBS: o SQL Editor roda com permissões elevadas e ignora o RLS, então
-- estas contagens confirmam os DADOS, não as políticas. O teste do RLS é
-- abrir a tela em http://localhost:3000: se as listas carregarem com os
-- serviços reais, as políticas anon estão valendo; se aparecer a mensagem
-- vermelha de "Erro de acesso", o erro real estará escrito nela e no
-- console (F12).

select 'saloes' as tabela, count(*) as total from public.saloes
union all select 'servicos', count(*) from public.servicos
union all select 'profissionais', count(*) from public.profissionais
union all select 'agendamentos', count(*) from public.agendamentos
union all select 'logs_whatsapp', count(*) from public.logs_whatsapp;

select s.id as salao_id, s.nome_salao
from public.saloes s
order by s.nome_salao;

select v.servico, v.setor, v.valor_padrao
from public.servicos v
join public.saloes s on s.id = v.salao_id
where s.nome_salao = 'Stephanie Cabelos'
order by v.servico;

select p.nome, p.comissao_padrao_pct, p.ativo
from public.profissionais p
join public.saloes s on s.id = p.salao_id
where s.nome_salao = 'Stephanie Cabelos'
order by p.nome;
