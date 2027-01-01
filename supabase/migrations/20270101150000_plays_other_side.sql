-- Eigene Version der anderen Seite; null = gespiegelt aus steps (Normalfall)
alter table public.plays add column other_steps jsonb check (jsonb_typeof(other_steps) = 'array');
