-- Mannschaften teilen: Co-Trainer:innen (lesen + bearbeiten) und Spieler:innen (lesen + Wurfbilder erfassen).
-- Wer die Mannschaft angelegt hat (teams.owner_id), bleibt Trainer:in und verwaltet Mitglieder und Einladungen.
-- Spielerinfos (players) und Spielnotizen gehören weiter dem Trainer-Account; Co-Trainer:innen pflegen sie mit,
-- Spieler:innen sehen sie nicht.

create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('coach', 'player')),
  name text,                            -- Anzeigename (beim Annehmen angegeben)
  email text,                           -- zur Unterscheidung in der Mitgliederliste
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index team_members_user_idx on public.team_members (user_id);

-- Einladungslinks (mehrfach nutzbar, bis sie ablaufen oder gelöscht werden)
create table public.team_invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  role text not null check (role in ('coach', 'player')),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days'
);
create index team_invites_team_idx on public.team_invites (team_id);

alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;

-- Rolle des angemeldeten Nutzers in einer Mannschaft: owner | coach | player | null.
-- security definer: liest teams/team_members ohne RLS (sonst Rekursion in den Policies).
create function public.team_role(p_team uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.teams t where t.id = p_team and t.owner_id = (select auth.uid())) then 'owner'
    else (select m.role from public.team_members m where m.team_id = p_team and m.user_id = (select auth.uid()))
  end
$$;

-- Darf der Nutzer die Daten (Spielerinfos) dieses Trainer-Accounts mitpflegen? (selbst oder Co-Trainer:in)
create function public.coaches_for(p_owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_owner = (select auth.uid()) or exists (
    select 1 from public.team_members m join public.teams t on t.id = m.team_id
    where t.owner_id = p_owner and m.user_id = (select auth.uid()) and m.role = 'coach'
  )
$$;

-- Vorschau für die Einladungsseite (ohne Mitglied zu sein)
create function public.invite_info(p_token text) returns table (team_name text, league_name text, role text, expired boolean)
language sql stable security definer set search_path = '' as $$
  select t.team_name, t.league_name, i.role, i.expires_at < now()
  from public.team_invites i join public.teams t on t.id = i.team_id
  where i.token = p_token
$$;

-- Einladung annehmen: legt die Mitgliedschaft an (eine bestehende Co-Trainer-Rolle wird nicht herabgestuft)
create function public.accept_invite(p_token text, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_invite public.team_invites;
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'Nicht angemeldet'; end if;
  select * into v_invite from public.team_invites where token = p_token;
  if v_invite is null then raise exception 'Einladung nicht gefunden'; end if;
  if v_invite.expires_at < now() then raise exception 'Einladung abgelaufen'; end if;
  if exists (select 1 from public.teams where id = v_invite.team_id and owner_id = v_uid) then return v_invite.team_id; end if;
  insert into public.team_members (team_id, user_id, role, name, email)
  values (v_invite.team_id, v_uid, v_invite.role, nullif(trim(p_name), ''), (select auth.jwt() ->> 'email'))
  on conflict (team_id, user_id) do update
    set role = case when public.team_members.role = 'coach' then 'coach' else excluded.role end,
        name = coalesce(excluded.name, public.team_members.name);
  return v_invite.team_id;
end $$;

revoke all on function public.team_role(uuid), public.coaches_for(uuid), public.invite_info(text), public.accept_invite(text, text) from public, anon;
grant execute on function public.team_role(uuid), public.coaches_for(uuid), public.invite_info(text), public.accept_invite(text, text) to authenticated;

-- teams: Mitglieder lesen, nur Trainer:in ändert/löscht
drop policy "teams: eigene" on public.teams;
create policy "teams: lesen" on public.teams for select to authenticated using (public.team_role(id) is not null);
create policy "teams: anlegen" on public.teams for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "teams: ändern" on public.teams for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "teams: löschen" on public.teams for delete to authenticated using ((select auth.uid()) = owner_id);

-- team_members: alle Mitglieder sehen die Liste; Trainer:in ändert Rollen/entfernt, jede:r kann austreten
create policy "team_members: lesen" on public.team_members for select to authenticated using (public.team_role(team_id) is not null);
create policy "team_members: Rolle ändern" on public.team_members for update to authenticated
  using (public.team_role(team_id) = 'owner') with check (public.team_role(team_id) = 'owner');
create policy "team_members: entfernen" on public.team_members for delete to authenticated
  using (public.team_role(team_id) = 'owner' or user_id = (select auth.uid()));

-- team_invites: nur Trainer:in
create policy "team_invites: Trainer" on public.team_invites for all to authenticated
  using (public.team_role(team_id) = 'owner') with check (public.team_role(team_id) = 'owner');

-- players: Eigentümer und Co-Trainer:innen
drop policy "players: eigene" on public.players;
create policy "players: Trainer und Co" on public.players for all to authenticated
  using (public.coaches_for(owner_id)) with check (public.coaches_for(owner_id));

-- game_notes: Trainer:in und Co-Trainer:innen der Mannschaft (eine gemeinsame Notiz je Spiel)
drop policy "game_notes: eigene" on public.game_notes;
create policy "game_notes: Trainer und Co" on public.game_notes for all to authenticated
  using (public.team_role(team_id) in ('owner', 'coach')) with check (public.team_role(team_id) in ('owner', 'coach'));

-- shot_charts: alle Mitglieder lesen und legen an; ändern/löschen eigene, Trainer:in und Co-Trainer:innen alle
drop policy "shot_charts: eigene" on public.shot_charts;
create policy "shot_charts: lesen" on public.shot_charts for select to authenticated using (public.team_role(team_id) is not null);
create policy "shot_charts: anlegen" on public.shot_charts for insert to authenticated
  with check ((select auth.uid()) = owner_id and public.team_role(team_id) is not null);
create policy "shot_charts: ändern" on public.shot_charts for update to authenticated
  using ((select auth.uid()) = owner_id or public.team_role(team_id) in ('owner', 'coach'))
  with check (public.team_role(team_id) is not null);
create policy "shot_charts: löschen" on public.shot_charts for delete to authenticated
  using ((select auth.uid()) = owner_id or public.team_role(team_id) in ('owner', 'coach'));

-- Storage: Fotos liegen im Ordner der Person, die sie hochgeladen hat. Mitglieder lesen über das Wurfbild,
-- Trainer:in/Co-Trainer:innen dürfen auch fremde Fotos ihrer Mannschaft löschen.
drop policy "shot-charts: lesen" on storage.objects;
drop policy "shot-charts: löschen" on storage.objects;
create policy "shot-charts: lesen" on storage.objects for select to authenticated using (
  bucket_id = 'shot-charts' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.shot_charts c where c.storage_path = name and public.team_role(c.team_id) is not null)
  )
);
create policy "shot-charts: löschen" on storage.objects for delete to authenticated using (
  bucket_id = 'shot-charts' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.shot_charts c where c.storage_path = name and public.team_role(c.team_id) in ('owner', 'coach'))
  )
);
create index shot_charts_storage_path_idx on public.shot_charts (storage_path);
