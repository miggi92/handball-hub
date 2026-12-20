-- Hilfsfunktionen der Policies nicht über die API (/rpc) anbieten: eigenes, nicht freigegebenes Schema.
create schema if not exists private;
grant usage on schema private to authenticated;
alter function public.team_role(uuid) set schema private;
alter function public.coaches_for(uuid) set schema private;
