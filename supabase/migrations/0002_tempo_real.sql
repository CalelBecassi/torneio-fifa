-- Ticket 04: avisa a página, em tempo real, quando um torneio muda.
-- Rodar uma vez no SQL Editor do Supabase.
-- As regras de leitura da 0001 continuam valendo: cada pessoa só recebe o que já pode ler.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'torneios'
  ) then
    alter publication supabase_realtime add table public.torneios;
  end if;
end $$;
