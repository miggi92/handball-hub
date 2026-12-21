-- Neue Mannschaft anlegen schlug fehl ("new row violates row-level security policy for table teams"):
-- Der Client liest die neue Zeile direkt zurück (insert … returning). Die Lese-Policy prüfte nur
-- private.team_role(id); die Funktion sieht die gerade eingefügte Zeile im selben Statement noch nicht.
-- Eigentümer:innen dürfen ihre Mannschaft deshalb direkt über owner_id lesen.

drop policy "teams: lesen" on public.teams;
create policy "teams: lesen" on public.teams for select to authenticated
  using ((select auth.uid()) = owner_id or private.team_role(id) is not null);
