-- Control de Gastos · Meses independientes y carga única
-- Solo agrega: no borra datos, no cambia permisos y la versión anterior de la app sigue funcionando.
-- Se puede ejecutar más de una vez sin duplicar nada.

begin;

-- 1) Columnas nuevas ---------------------------------------------------------
-- mes: a qué mes corresponde (siempre día 1). La fecha real queda como dato informativo.
-- medio / medio_de / medio_a: cuenta usada (id de config_personal.medios de quien paga o recibe).
-- datos_previos: copia de cómo estaba el gasto antes de pasarlo de compartido a personal o al revés.
alter table public.gastos
  add column if not exists mes date,
  add column if not exists medio text,
  add column if not exists datos_previos jsonb;

alter table public.pagos_balance
  add column if not exists mes date,
  add column if not exists medio_de text,
  add column if not exists medio_a text;

alter table public.movimientos_personales
  add column if not exists mes date,
  add column if not exists cuenta_proporcion boolean,
  add column if not exists cotizacion numeric,
  add column if not exists datos_previos jsonb;

-- 2) Completar solo lo que falte ---------------------------------------------
-- Marca que la app mandó el mes en forma explícita. Sirve para respetar ese mes, y para que
-- la versión anterior (que no lo manda) lo actualice sola cuando se cambia la fecha.
create or replace function public.marcar_mes_explicito() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform set_config('app.mes_explicito', 'si', true);
  return new;
end $$;

create or replace function public.completar_mes() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if coalesce(current_setting('app.mes_explicito', true), '') <> 'si'
       and date_trunc('month', new.fecha) <> date_trunc('month', old.fecha) then
      new.mes := null;
    end if;
    perform set_config('app.mes_explicito', '', true);
  end if;
  new.mes := date_trunc('month', coalesce(new.mes, new.fecha))::date;
  return new;
end $$;

-- "Cuenta para la proporción" y cotización del momento para movimientos en dólares.
create or replace function public.completar_movimiento() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.tipo <> 'ingreso' then
    new.cuenta_proporcion := null;
  elsif new.cuenta_proporcion is null then
    new.cuenta_proporcion := coalesce(new.categoria in ('Sueldo', 'Extras', 'Comisiones'), false);
  end if;

  if new.moneda <> 'USD' or new.tipo not in ('ingreso', 'gasto') then
    new.cotizacion := null;
  elsif new.cotizacion is null then
    new.cotizacion := coalesce(
      (select c.cot_manual from public.config_personal c where c.usuario_id = new.usuario_id and c.cot_manual > 0),
      (select d.venta from public.cotizacion_dolar d where d.id = 1));
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['gastos', 'pagos_balance', 'movimientos_personales'] loop
    execute format('drop trigger if exists mes_1_marcar on public.%I', t);
    execute format('drop trigger if exists mes_2_completar on public.%I', t);
    execute format('create trigger mes_1_marcar before update of mes on public.%I for each row execute function public.marcar_mes_explicito()', t);
    execute format('create trigger mes_2_completar before insert or update on public.%I for each row execute function public.completar_mes()', t);
  end loop;
end $$;

drop trigger if exists mov_completar on public.movimientos_personales;
create trigger mov_completar before insert or update on public.movimientos_personales
  for each row execute function public.completar_movimiento();

-- 3) Datos que ya existen: el mes es el de su fecha --------------------------
-- Los ingresos de Sueldo, Extras y Comisiones quedan marcados para la proporción.
update public.gastos set mes = date_trunc('month', fecha)::date where mes is null;
update public.pagos_balance set mes = date_trunc('month', fecha)::date where mes is null;
update public.movimientos_personales set mes = date_trunc('month', fecha)::date where mes is null;

alter table public.gastos alter column mes set not null;
alter table public.pagos_balance alter column mes set not null;
alter table public.movimientos_personales alter column mes set not null;

create index if not exists gastos_mes_idx on public.gastos (mes);
create index if not exists pagos_balance_mes_idx on public.pagos_balance (mes);
create index if not exists movimientos_personales_usuario_mes_idx on public.movimientos_personales (usuario_id, mes);

-- 4) Categoría "Extras" para los dos -----------------------------------------
alter table public.config_personal alter column cat_ingreso
  set default '["Sueldo","Extras","Comisiones","Ventas","Rendimientos de inversión","Cobro de deudas","Otros ingresos"]'::jsonb;
update public.config_personal set cat_ingreso = jsonb_insert(cat_ingreso, '{1}', '"Extras"')
  where not cat_ingreso ? 'Extras';

-- 5) Pasar un gasto de compartido a personal o al revés ----------------------
-- Una sola operación: o se hace completa o no cambia nada. Conserva el mismo id.
-- Corren con los permisos de quien las llama (security invoker), así que valen las reglas actuales.
create or replace function public.pasar_a_personal(
  p_id uuid, p_fecha date, p_mes date, p_descripcion text, p_monto numeric, p_moneda text, p_categoria text, p_medio text
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare g public.gastos; n int;
begin
  select * into g from public.gastos where id = p_id for update;
  if not found then raise exception 'El gasto ya no existe.'; end if;
  if g.pagado_por is distinct from auth.uid() then
    raise exception 'Solo podés pasar a personal un gasto que pagaste vos.';
  end if;
  if p_monto is null or p_monto <= 0 then raise exception 'El monto tiene que ser mayor a 0.'; end if;
  insert into public.movimientos_personales
    (id, usuario_id, tipo, fecha, mes, descripcion, monto, moneda, categoria, medio, creado_el, datos_previos)
  values (g.id, auth.uid(), 'gasto', p_fecha, p_mes, p_descripcion, p_monto, p_moneda, p_categoria, p_medio, g.creado_el, to_jsonb(g));
  delete from public.gastos where id = p_id;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'No se pudo mover el gasto.'; end if;
  return g.id;
end $$;

create or replace function public.pasar_a_compartido(
  p_id uuid, p_fecha date, p_mes date, p_descripcion text, p_monto numeric, p_categoria_id uuid, p_medio text,
  p_division text default 'proporcional', p_corresponde_a uuid default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare m public.movimientos_personales; n int;
begin
  select * into m from public.movimientos_personales where id = p_id and usuario_id = auth.uid() and tipo = 'gasto' for update;
  if not found then raise exception 'Solo podés pasar a compartido un gasto personal tuyo.'; end if;
  insert into public.gastos
    (id, fecha, mes, descripcion, monto, categoria_id, pagado_por, medio, division, corresponde_a, cargado_por, creado_el, datos_previos)
  values (m.id, p_fecha, p_mes, p_descripcion, p_monto, p_categoria_id, auth.uid(), p_medio, p_division, p_corresponde_a, auth.uid(), m.creado_el, to_jsonb(m));
  delete from public.movimientos_personales where id = p_id;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'No se pudo mover el gasto.'; end if;
  return m.id;
end $$;

revoke all on function public.pasar_a_personal(uuid, date, date, text, numeric, text, text, text) from public, anon;
revoke all on function public.pasar_a_compartido(uuid, date, date, text, numeric, uuid, text, text, uuid) from public, anon;
grant execute on function public.pasar_a_personal(uuid, date, date, text, numeric, text, text, text) to authenticated;
grant execute on function public.pasar_a_compartido(uuid, date, date, text, numeric, uuid, text, text, uuid) to authenticated;

commit;

-- Que la API vea las columnas y funciones nuevas
notify pgrst, 'reload schema';
