-- Family Expense Tracker schema.
-- Lives in its own schema inside a shared Supabase project. The app connects
-- as role fet_app, which can only use this schema. The schema is not exposed
-- through Supabase's Data API, and RLS is on with no policies as a second lock.
--
-- Role creation (run once, outside migrations, so the password is not stored
-- in migration history):
--   create role fet_app login password '<random>';

create schema if not exists family_expenses;

create table family_expenses.family_settings (
  id int primary key default 1 check (id = 1),
  family_name text not null check (length(trim(family_name)) between 1 and 60),
  currency text not null default 'GHS' check (currency = 'GHS'),
  timezone text not null default 'Africa/Accra' check (timezone = 'Africa/Accra'),
  created_at timestamptz not null default now()
);

create table family_expenses.members (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (length(trim(display_name)) between 1 and 40),
  color text not null default '#64748b',
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create unique index members_display_name_key on family_expenses.members (lower(display_name));

create table family_expenses.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 50),
  color text not null default '#64748b',
  icon text not null default 'circle-ellipsis',
  sort_order int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index categories_name_key on family_expenses.categories (lower(name));

create table family_expenses.expenses (
  id uuid primary key default gen_random_uuid(),
  client_request_id uuid not null unique,
  description text not null check (length(trim(description)) between 1 and 120),
  amount_pesewas bigint not null check (amount_pesewas > 0 and amount_pesewas <= 1000000000),
  category_id uuid not null references family_expenses.categories (id) on delete restrict,
  expense_date date not null,
  recorded_by uuid not null references family_expenses.members (id) on delete restrict,
  purchased_by uuid references family_expenses.members (id) on delete restrict,
  notes text check (notes is null or length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references family_expenses.members (id) on delete restrict,
  deleted_at timestamptz
);
create index expenses_date_idx on family_expenses.expenses (expense_date) where deleted_at is null;
create index expenses_category_idx on family_expenses.expenses (category_id) where deleted_at is null;
create index expenses_recorded_by_idx on family_expenses.expenses (recorded_by) where deleted_at is null;
create index expenses_deleted_idx on family_expenses.expenses (deleted_at) where deleted_at is not null;

create table family_expenses.budgets (
  category_id uuid primary key references family_expenses.categories (id) on delete cascade,
  monthly_limit_pesewas bigint not null check (monthly_limit_pesewas > 0 and monthly_limit_pesewas <= 1000000000)
);

create function family_expenses.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger expenses_touch_updated_at
before update on family_expenses.expenses
for each row execute function family_expenses.touch_updated_at();

alter table family_expenses.family_settings enable row level security;
alter table family_expenses.members enable row level security;
alter table family_expenses.categories enable row level security;
alter table family_expenses.expenses enable row level security;
alter table family_expenses.budgets enable row level security;

-- Nobody but the owner and fet_app may use this schema.
revoke all on schema family_expenses from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema family_expenses from anon, authenticated';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'fet_app') then
    raise exception 'create role fet_app first (see header)';
  end if;
end;
$$;

grant usage on schema family_expenses to fet_app;
grant select, insert, update, delete on all tables in schema family_expenses to fet_app;
-- fet_app owns no tables, so RLS would block it; let it bypass RLS on this app's tables only by policy.
create policy fet_app_all on family_expenses.family_settings for all to fet_app using (true) with check (true);
create policy fet_app_all on family_expenses.members for all to fet_app using (true) with check (true);
create policy fet_app_all on family_expenses.categories for all to fet_app using (true) with check (true);
create policy fet_app_all on family_expenses.expenses for all to fet_app using (true) with check (true);
create policy fet_app_all on family_expenses.budgets for all to fet_app using (true) with check (true);

alter role fet_app set search_path = family_expenses;
