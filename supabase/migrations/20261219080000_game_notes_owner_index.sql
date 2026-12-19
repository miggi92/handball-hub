-- RLS auf game_notes filtert nach owner_id; Fremdschlüssel ohne Index (Supabase-Linter 0001)
create index game_notes_owner_idx on public.game_notes (owner_id);
