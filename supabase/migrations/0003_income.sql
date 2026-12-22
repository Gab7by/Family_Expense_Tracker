-- Income: money the family receives. Additive only: two new tables and one new column with a default,
-- so the app version already running keeps working while this is applied.

create table family_expenses.income_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 50),
  color text not null default '#64748b',
  icon text not null default 'circle-ellipsis',
  sort_order int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index income_sources_name_key on family_expenses.income_sources (lower(name));

create table family_expenses.income (
  id uuid primary key default gen_random_uuid(),
  client_request_id uuid not null unique,
  description text not null check (length(trim(description)) between 1 and 120),
  amount_pesewas bigint not null check (amount_pesewas > 0 and amount_pesewas <= 1000000000),
  source_id uuid not null references family_expenses.income_sources (id) on delete restrict,
  received_date date not null,
  recorded_by uuid not null references family_expenses.members (id) on delete restrict,
  received_by uuid references family_expenses.members (id) on delete restrict,
  notes text check (notes is null or length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references family_expenses.members (id) on delete restrict,
  deleted_at timestamptz
);
create index income_date_idx on family_expenses.income (received_date) where deleted_at is null;
create index income_source_idx on family_expenses.income (source_id) where deleted_at is null;
create index income_recorded_by_idx on family_expenses.income (recorded_by) where deleted_at is null;
create index income_deleted_idx on family_expenses.income (deleted_at) where deleted_at is not null;

create trigger income_touch_updated_at
before update on family_expenses.income
for each row execute function family_expenses.touch_updated_at();

-- Money the family already had when it started recording income.
alter table family_expenses.family_settings
  add column opening_balance_pesewas bigint not null default 0
  check (opening_balance_pesewas >= 0 and opening_balance_pesewas <= 1000000000);

alter table family_expenses.income_sources enable row level security;
alter table family_expenses.income enable row level security;

grant select, insert, update, delete on family_expenses.income_sources, family_expenses.income to fet_app;
create policy fet_app_all on family_expenses.income_sources for all to fet_app using (true) with check (true);
create policy fet_app_all on family_expenses.income for all to fet_app using (true) with check (true);

insert into family_expenses.income_sources (name, color, icon, sort_order) values
  ('Salary',              '#16a34a', 'briefcase',       1),
  ('Business Income',     '#2563eb', 'store',           2),
  ('Gifts',               '#db2777', 'gift',            3),
  ('Support from Family', '#ea580c', 'hand-heart',      4),
  ('Investments',         '#7c3aed', 'trending-up',     5),
  ('Other Income',        '#78716c', 'circle-ellipsis', 6)
on conflict do nothing;
