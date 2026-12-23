-- Fertig ermittelte Festspiel-Daten je Verein (Männer; Frauen kommen fertig aus dem Festspielen-Projekt).
-- Nur der Server mit Secret Key liest/schreibt; bewusst keine Policies.
create table public.festspielen_cache (
  key text primary key, -- "m-<og>-<verein>"
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.festspielen_cache enable row level security;
