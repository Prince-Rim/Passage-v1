-- Passaged initial schema: user_profiles, alarm_rules, dynamic_calculation_logs

create extension if not exists "pgcrypto";

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  timezone text not null default 'UTC',
  home_coords jsonb,
  prep_blocks jsonb not null default '[]'::jsonb,
  sleep_cycle_prefs jsonb not null default '{"enabled": false, "cycleLengthMins": 90, "maxEarlySnapMins": 12}'::jsonb,
  push_token text,
  platform text check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.alarm_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  label text not null,
  is_active boolean not null default true,
  days_of_week integer[] not null default '{1,2,3,4,5}',
  destination jsonb not null,
  transport_mode text not null default 'DRIVE' check (transport_mode in ('DRIVE', 'TRANSIT', 'WALK', 'BICYCLE')),
  calendar_sync_enabled boolean not null default false,
  default_arrival_time time not null,
  earliest_wake_time time not null,
  latest_wake_time time not null,
  planned_prep_mins integer not null default 40,
  learned_prep_offset_mins double precision not null default 0,
  learned_commute_offset_mins double precision not null default 0,
  max_learned_prep_offset_mins integer not null default 25,
  weather_buffer_enabled boolean not null default true,
  current_scheduled_wake_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint alarm_bounds_valid check (earliest_wake_time <= latest_wake_time)
);

create table if not exists public.dynamic_calculation_logs (
  id uuid primary key default gen_random_uuid(),
  alarm_rule_id uuid not null references public.alarm_rules(id) on delete cascade,
  checkpoint text not null check (checkpoint in ('NIGHT_BEFORE', 'T-2h', 'T-1h', 'T-30m', 'MANUAL')),
  run_at timestamptz not null default now(),
  calendar_event_snapshot jsonb,
  commute_duration_mins integer not null,
  baseline_commute_mins integer,
  weather_summary text,
  weather_buffer_mins integer not null default 0,
  raw_deterministic_wake timestamptz not null,
  ai_adjustment_mins integer not null default 0,
  final_clamped_wake timestamptz not null,
  confidence_score double precision,
  wake_reason_summary text,
  push_status text not null default 'PENDING' check (push_status in ('PENDING', 'NOOP', 'SENT', 'ACKED', 'FALLBACK_SENT', 'FAILED')),
  device_ack_at timestamptz,
  actual_wake_at timestamptz,
  actual_departure_at timestamptz,
  actual_arrival_at timestamptz,
  arrival_delta_mins double precision
);

create index if not exists idx_alarm_rules_user_id on public.alarm_rules(user_id);
create index if not exists idx_calc_logs_rule_run on public.dynamic_calculation_logs(alarm_rule_id, run_at desc);

alter table public.user_profiles enable row level security;
alter table public.alarm_rules enable row level security;
alter table public.dynamic_calculation_logs enable row level security;

create policy "Users manage own profile"
  on public.user_profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users manage own alarm rules"
  on public.alarm_rules for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users view own calculation logs"
  on public.dynamic_calculation_logs for select
  using (
    exists (
      select 1 from public.alarm_rules ar
      where ar.id = dynamic_calculation_logs.alarm_rule_id
        and ar.user_id = auth.uid()
    )
  );
