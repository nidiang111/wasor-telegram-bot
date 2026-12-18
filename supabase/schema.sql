-- Jalankan seluruh isi file ini di Supabase Dashboard > SQL Editor.
-- Tabel hanya diakses oleh Vercel menggunakan SUPABASE_SERVICE_ROLE_KEY.
-- Jangan pernah menaruh service role key di HTML/browser.

create table if not exists public.tracker_state (
  id text primary key check (id = 'main'),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.telegram_updates (
  update_id bigint primary key,
  created_at timestamptz not null default now()
);

alter table public.tracker_state enable row level security;
alter table public.telegram_updates enable row level security;

revoke all on table public.tracker_state from anon, authenticated;
revoke all on table public.telegram_updates from anon, authenticated;
grant all on table public.tracker_state to service_role;
grant all on table public.telegram_updates to service_role;

insert into public.tracker_state (id, data)
values (
  'main',
  jsonb_build_object(
    'topics', jsonb_build_array(
      jsonb_build_object('id','topik-1','name','SITB','tg','','doc','','sheet',''),
      jsonb_build_object('id','topik-2','name','SPM','tg','','doc','','sheet',''),
      jsonb_build_object('id','topik-3','name','PKP','tg','','doc','','sheet',''),
      jsonb_build_object('id','topik-4','name','MONEV TBC','tg','','doc','','sheet',''),
      jsonb_build_object('id','topik-5','name','ASET, LOGISTIK OAT DAN NON OAT','tg','','doc','','sheet',''),
      jsonb_build_object('id','topik-6','name','PERENCANAAN','tg','','doc','','sheet',''),
      jsonb_build_object('id','topik-7','name','PERMINTAAN DATA','tg','','doc','','sheet',''),
      jsonb_build_object('id','topik-8','name','TRACING TBC INTEGRASI CKG','tg','','doc','','sheet',''),
      jsonb_build_object('id','topik-9','name','INSENTIF SWAKELOLA PROVINSI','tg','','doc','','sheet',''),
      jsonb_build_object('id','topik-10','name','KLAIM SPESIMEN TCM','tg','','doc','','sheet','')
    ),
    'tasks', '[]'::jsonb,
    'logs', '[]'::jsonb,
    'refs', '[]'::jsonb,
    'telegram', '{}'::jsonb
  )
)
on conflict (id) do nothing;
