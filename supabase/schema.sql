-- Prazos · Feito por Melanie
-- Rode uma vez no Supabase: painel do projeto → SQL Editor → New query → colar → Run.
-- ANTES de rodar, troque SEU_EMAIL_AQUI (no fim do arquivo) pelo e-mail que vai editar.

create table if not exists public.campanhas (
  id text primary key,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);

-- Quem pode editar. A lista não fica visível pelo site.
create table if not exists public.editores (email text primary key);
alter table public.editores enable row level security;

create or replace function public.pode_editar() returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.editores e where lower(e.email) = lower(auth.jwt() ->> 'email'))
$$;

-- Qualquer pessoa com o link vê. Só editores criam, mudam ou excluem.
alter table public.campanhas enable row level security;
drop policy if exists "logado pode tudo" on public.campanhas;
drop policy if exists "todos leem" on public.campanhas;
drop policy if exists "editores escrevem" on public.campanhas;
create policy "todos leem" on public.campanhas
  for select to anon, authenticated using (true);
create policy "editores escrevem" on public.campanhas
  for all to authenticated using (public.pode_editar()) with check (public.pode_editar());

-- Projetos novos do Supabase não liberam as tabelas para o site sozinhos.
grant select on public.campanhas to anon, authenticated;
grant insert, update, delete on public.campanhas to authenticated;
grant execute on function public.pode_editar() to authenticated;

-- Sincronização em tempo real entre aparelhos.
alter table public.campanhas replica identity full;
do $$
begin
  alter publication supabase_realtime add table public.campanhas;
exception when duplicate_object then null;
end $$;

insert into public.editores (email) values ('SEU_EMAIL_AQUI') on conflict do nothing;
