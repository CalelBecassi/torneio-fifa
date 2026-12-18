-- Ticket 02: tabela de torneios com leitura pública e escrita só do organizador.
-- Rodar uma vez no SQL Editor do Supabase.

create table if not exists public.torneios (
  id uuid primary key default gen_random_uuid(),
  -- Estado completo do torneio, no formato definido pelo motor do torneio.
  estado jsonb not null,
  -- O torneio que o link mostra. Os anteriores ficam guardados com atual = false.
  atual boolean not null default true,
  criado_em timestamptz not null default now()
);

-- No máximo um torneio atual.
create unique index if not exists torneios_um_atual
  on public.torneios (atual) where atual;

alter table public.torneios enable row level security;

-- Qualquer pessoa com o link lê, sem login.
drop policy if exists "leitura publica" on public.torneios;
create policy "leitura publica" on public.torneios
  for select to anon, authenticated
  using (true);

-- Só quem está logado grava. O cadastro pelo site está desligado,
-- então a única conta que existe é a do organizador.
drop policy if exists "organizador cria" on public.torneios;
create policy "organizador cria" on public.torneios
  for insert to authenticated
  with check (true);

drop policy if exists "organizador altera" on public.torneios;
create policy "organizador altera" on public.torneios
  for update to authenticated
  using (true) with check (true);

-- Garante as permissões de tabela (as políticas acima decidem o resto).
grant select on public.torneios to anon;
grant select, insert, update on public.torneios to authenticated;
