-- Wurfbilder digital: Würfe als JSON am Wurfbild; Foto wird optional (selbst eingetragene Wurfbilder ohne Foto).
-- shots: [{ id, nr, x, y, gx, gy, result: goal|saved|miss|blocked, sevenM }] – Koordinaten siehe shared/shotcharts/types.ts
alter table public.shot_charts add column shots jsonb not null default '[]'::jsonb;
alter table public.shot_charts alter column storage_path drop not null;
alter table public.shot_charts alter column width drop not null;
alter table public.shot_charts alter column height drop not null;
alter table public.shot_charts add column updated_at timestamptz not null default now();

create trigger shot_charts_touch before update on public.shot_charts
  for each row execute function public.touch_updated_at();
