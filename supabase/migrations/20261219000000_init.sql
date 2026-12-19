-- Trainerbank: Grundschema
-- Jede Zeile gehört einem Trainer-Account (owner_id = auth.uid()); RLS sorgt dafür, dass jeder nur seine Daten sieht.

-- Mannschaften, die ein Trainer betreut (1–n pro Account)
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  og integer not null,                 -- h4a-Organisation (Verband/Bezirk), z. B. 216 = BWHV
  league_id integer not null,          -- h4a gClassID
  league_short text not null,          -- z. B. F-BOL-NF
  league_name text not null,
  team_name text not null,             -- Kurzname wie im h4a-Spielplan, z. B. "TV Flein 2"
  club text not null,                  -- Vereinsname ohne Mannschaftsnummer, z. B. "TV Flein"
  season text,
  created_at timestamptz not null default now(),
  unique (owner_id, league_id, team_name)
);

-- Zusatzinfos zu Spielerinnen/Spielern (eigene und gegnerische), pro Verein + Name
create table public.players (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  club text not null,
  name text not null,
  name_key text not null,              -- kleingeschrieben, Leerzeichen normalisiert (wie nameKey())
  position text check (position in ('TW', 'LA', 'RL', 'RM', 'RR', 'RA', 'KM')),
  second_position text check (second_position in ('TW', 'LA', 'RL', 'RM', 'RR', 'RA', 'KM')),
  birth_year integer check (birth_year between 1950 and 2030),
  u21 boolean not null default false,
  youth boolean not null default false,
  throwing_hand text check (throwing_hand in ('links', 'rechts')),
  notes text,
  updated_at timestamptz not null default now(),
  unique (owner_id, club, name_key)
);

-- Bewertung + Notizen des Trainers zu einem Spiel
create table public.game_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  game_id text not null,               -- h4a gID
  rating smallint check (rating between 1 and 5),
  notes text,
  updated_at timestamptz not null default now(),
  unique (team_id, game_id)
);

-- Cache der geparsten Spielberichte (öffentliche Daten von handball4all).
-- Schreiben nur der Server mit dem Secret Key (umgeht RLS), lesen alle angemeldeten Nutzer.
create table public.h4a_reports (
  sgid text primary key,
  parser_version integer not null,
  data jsonb not null,
  fetched_at timestamptz not null default now()
);

alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.game_notes enable row level security;
alter table public.h4a_reports enable row level security;

create policy "teams: eigene" on public.teams for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "players: eigene" on public.players for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "game_notes: eigene" on public.game_notes for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.teams t where t.id = team_id and t.owner_id = (select auth.uid()))
  );
create policy "h4a_reports: lesen" on public.h4a_reports for select to authenticated using (true);

create index teams_owner_idx on public.teams (owner_id);
create index players_owner_club_idx on public.players (owner_id, club);
create index game_notes_team_idx on public.game_notes (team_id);

-- updated_at automatisch setzen
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger players_touch before update on public.players for each row execute function public.touch_updated_at();
create trigger game_notes_touch before update on public.game_notes for each row execute function public.touch_updated_at();
