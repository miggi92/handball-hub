-- Wurfbilder: Fotos von Wurfbild-Bögen (Papier) je Gegner, optional mit Spiel verknüpft.
-- Die Bilder liegen im privaten Storage-Bucket "shot-charts" unter <owner_id>/<id>.jpg.

create table public.shot_charts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade, -- eigene Mannschaft
  opponent text not null,               -- Kurzname des Gegners wie im h4a-Spielplan
  game_id text,                         -- h4a-Spiel, in dem die Würfe notiert wurden (optional)
  taken_on date,                        -- Datum (Spieltag), falls kein Spiel gewählt
  notes text,
  storage_path text not null,           -- Pfad im Bucket shot-charts
  width integer not null,
  height integer not null,
  created_at timestamptz not null default now()
);

alter table public.shot_charts enable row level security;

create policy "shot_charts: eigene" on public.shot_charts for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.teams t where t.id = team_id and t.owner_id = (select auth.uid()))
  );

create index shot_charts_team_opponent_idx on public.shot_charts (team_id, opponent);
create index shot_charts_owner_idx on public.shot_charts (owner_id);

-- Privater Bucket, max. 5 MB je Bild (die App verkleinert vor dem Hochladen)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shot-charts', 'shot-charts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Jeder Trainer nur in seinem eigenen Ordner (erster Pfadteil = auth.uid())
create policy "shot-charts: lesen" on storage.objects for select to authenticated
  using (bucket_id = 'shot-charts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "shot-charts: hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'shot-charts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "shot-charts: löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'shot-charts' and (storage.foldername(name))[1] = (select auth.uid())::text);
