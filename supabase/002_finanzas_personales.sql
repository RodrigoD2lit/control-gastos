-- Control de Gastos · Sección personal ampliada
-- Agrega medios (efectivo, Mercado Pago, banco), transferencias, deudas, inversiones
-- y cotización del dólar. Solo agrega: no borra ni cambia datos existentes.
-- Regla de permisos (igual que el resto de la sección personal):
-- los dos pueden VER todo; cada uno solo puede CARGAR, EDITAR o BORRAR lo suyo.

-- 1) Configuración personal: medios con saldo inicial, categorías y tipos de inversión
create table if not exists public.config_personal (
  usuario_id uuid primary key default auth.uid() references public.perfiles(id) on delete cascade,
  medios jsonb not null default '[{"id":"efectivo","nombre":"Efectivo","ini_ars":0,"ini_usd":0},{"id":"mp","nombre":"Mercado Pago","ini_ars":0,"ini_usd":0},{"id":"banco","nombre":"Banco","ini_ars":0,"ini_usd":0}]'::jsonb,
  cat_gasto jsonb not null default '["Supermercado","Comida afuera","Servicios","Alquiler / Expensas","Transporte / Combustible","Salud","Educación","Ropa","Entretenimiento","Suscripciones","Impuestos","Regalos","Pago de deudas","Otros gastos"]'::jsonb,
  cat_ingreso jsonb not null default '["Sueldo","Comisiones","Ventas","Rendimientos de inversión","Cobro de deudas","Otros ingresos"]'::jsonb,
  tipos_inv jsonb not null default '["Plazo fijo","FCI","Acciones / CEDEARs","Bonos / ONs","Cripto","Dólares","Otro"]'::jsonb,
  cot_manual numeric,
  actualizado_el timestamptz not null default now()
);

-- 2) Movimientos personales: medio de pago y transferencias entre medios
alter table public.movimientos_personales
  add column if not exists medio text,
  add column if not exists medio_dest text,
  add column if not exists moneda_dest text,
  add column if not exists monto_dest numeric;

do $$
declare c record;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.movimientos_personales'::regclass
             and contype = 'c' and pg_get_constraintdef(oid) like '%tipo%'
  loop
    execute format('alter table public.movimientos_personales drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.movimientos_personales
  add constraint movimientos_personales_tipo_check
  check (tipo in ('ingreso','gasto','transferencia','deuda','inversion'));

-- 3) Deudas: lo que me deben y lo que debo
create table if not exists public.deudas_personales (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  direccion text not null check (direccion in ('me_deben','debo')),
  persona text not null,
  concepto text,
  monto numeric not null check (monto > 0),
  moneda text not null default 'ARS' check (moneda in ('ARS','USD')),
  fecha date not null default current_date,
  vence date,
  pagado numeric not null default 0,
  pagos jsonb not null default '[]'::jsonb,
  creado_el timestamptz not null default now()
);

-- 4) Inversiones (cartera de Cocos y otras)
create table if not exists public.inversiones_personales (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  nombre text not null,
  ticker text,
  tipo text,
  lugar text,
  moneda text not null default 'ARS' check (moneda in ('ARS','USD')),
  cantidad numeric,
  monto numeric not null,
  actual numeric,
  fecha date not null default current_date,
  actualizado date,
  creado_el timestamptz not null default now()
);

-- 5) Cotización del dólar oficial (Banco Nación, venta), compartida
create table if not exists public.cotizacion_dolar (
  id int primary key default 1 check (id = 1),
  compra numeric,
  venta numeric not null,
  fecha timestamptz,
  actualizado_el timestamptz not null default now()
);

-- Permisos
alter table public.config_personal enable row level security;
alter table public.deudas_personales enable row level security;
alter table public.inversiones_personales enable row level security;
alter table public.cotizacion_dolar enable row level security;

do $$
declare t text;
begin
  foreach t in array array['deudas_personales','inversiones_personales'] loop
    execute format('drop policy if exists "ver" on public.%I', t);
    execute format('drop policy if exists "cargar propio" on public.%I', t);
    execute format('drop policy if exists "editar propio" on public.%I', t);
    execute format('drop policy if exists "borrar propio" on public.%I', t);
    execute format('create policy "ver" on public.%I for select to authenticated using (true)', t);
    execute format('create policy "cargar propio" on public.%I for insert to authenticated with check (usuario_id = auth.uid())', t);
    execute format('create policy "editar propio" on public.%I for update to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid())', t);
    execute format('create policy "borrar propio" on public.%I for delete to authenticated using (usuario_id = auth.uid())', t);
  end loop;
end $$;

drop policy if exists "ver" on public.config_personal;
drop policy if exists "cargar propio" on public.config_personal;
drop policy if exists "editar propio" on public.config_personal;
create policy "ver" on public.config_personal for select to authenticated using (true);
create policy "cargar propio" on public.config_personal for insert to authenticated with check (usuario_id = auth.uid());
create policy "editar propio" on public.config_personal for update to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

drop policy if exists "ver" on public.cotizacion_dolar;
drop policy if exists "actualizar" on public.cotizacion_dolar;
drop policy if exists "crear" on public.cotizacion_dolar;
create policy "ver" on public.cotizacion_dolar for select to authenticated using (true);
create policy "crear" on public.cotizacion_dolar for insert to authenticated with check (id = 1);
create policy "actualizar" on public.cotizacion_dolar for update to authenticated using (id = 1) with check (id = 1);

insert into public.cotizacion_dolar (id, compra, venta, fecha) values (1, 1495, 1545, '2026-10-01T15:00:00Z')
on conflict (id) do nothing;

-- Tiempo real: que los cambios se vean al instante en el otro teléfono
do $$
declare t text;
begin
  foreach t in array array['config_personal','deudas_personales','inversiones_personales','cotizacion_dolar'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

select 'ok' as resultado;
