-- Push-Benachrichtigungen: Abos pro Gerät + Snapshots der Ligen zur Änderungserkennung

-- Ein Eintrag pro Gerät/Browser eines Trainers (Web-Push-Abo) inkl. Einstellungen je Ereignistyp
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  device text,                          -- grobe Gerätebeschreibung für die Anzeige
  notify_results boolean not null default true,   -- Ergebnis / Spielbericht da
  notify_changes boolean not null default true,   -- Spiel verlegt (Datum, Zeit, Halle)
  notify_reminders boolean not null default true, -- Erinnerung am Vortag
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, endpoint)
);

alter table public.push_subscriptions enable row level security;

create policy "push_subscriptions: eigene" on public.push_subscriptions for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create trigger push_subscriptions_touch before update on public.push_subscriptions
  for each row execute function public.touch_updated_at();

-- Letzter bekannter Spielplan je Liga (nur der Server mit Secret Key liest/schreibt; keine Policies)
create table public.league_snapshots (
  og integer not null,
  league_id integer not null,
  games jsonb not null,
  reminded text[] not null default '{}', -- gIDs, für die die Vortags-Erinnerung schon verschickt wurde
  checked_at timestamptz not null default now(),
  primary key (og, league_id)
);

alter table public.league_snapshots enable row level security;
