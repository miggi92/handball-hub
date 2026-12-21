-- KI-Zusammenfassungen je Mannschaft: Spiel (subject = h4a gID) oder Gegner (subject = Kurzname).
-- Enthalten Inhalte aus Trainer-Notizen -> nur Trainer:in und Co-Trainer:innen (wie game_notes).
create table public.ai_summaries (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  kind text not null check (kind in ('game', 'opponent')),
  subject text not null,
  content jsonb not null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (team_id, kind, subject)
);

alter table public.ai_summaries enable row level security;

create policy "ai_summaries: Trainer und Co" on public.ai_summaries for all to authenticated
  using (private.team_role(team_id) in ('owner', 'coach'))
  with check (private.team_role(team_id) in ('owner', 'coach'));

-- Fremdschlüssel indizieren (Performance-Advisor)
create index ai_summaries_created_by_idx on public.ai_summaries (created_by);
