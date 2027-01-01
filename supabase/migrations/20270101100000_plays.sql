-- Spielzüge (Taktiktafel) je Mannschaft. steps: [{ p: { Figur: [x, y] }, b: Ball, n: Ansage }] – siehe shared/plays/types.ts
-- Alle Mitglieder sehen die Spielzüge, Trainer:in und Co-Trainer:innen legen an, ändern und löschen.
create table public.plays (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  owner_id uuid default auth.uid() references auth.users (id) on delete set null, -- wer den Spielzug angelegt hat
  name text check (char_length(name) <= 60), -- null = automatischer Name
  defense text not null check (defense in ('6:0', '5:1', '3:2:1', 'ohne')),
  steps jsonb not null check (jsonb_typeof(steps) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index plays_team_idx on public.plays (team_id);
create index plays_owner_idx on public.plays (owner_id);

create trigger plays_touch before update on public.plays
  for each row execute function public.touch_updated_at();

alter table public.plays enable row level security;

create policy "plays: lesen" on public.plays for select to authenticated using (private.team_role(team_id) is not null);
create policy "plays: anlegen" on public.plays for insert to authenticated
  with check ((select auth.uid()) = owner_id and private.team_role(team_id) in ('owner', 'coach'));
create policy "plays: ändern" on public.plays for update to authenticated
  using (private.team_role(team_id) in ('owner', 'coach')) with check (private.team_role(team_id) in ('owner', 'coach'));
create policy "plays: löschen" on public.plays for delete to authenticated using (private.team_role(team_id) in ('owner', 'coach'));
