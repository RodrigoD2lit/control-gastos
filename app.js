import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

const SUPABASE_URL = 'https://mxuefrcdnpogurxgwwni.supabase.co';
const SUPABASE_KEY = 'sb_publishable_3VAf-UdLcUeSEOC2kDde8g_t2x8g-1d';

// Leer el tipo de link (invitación / recuperar contraseña) antes de que Supabase limpie la URL
const hashParams = new URLSearchParams(location.hash.slice(1));
const linkType = hashParams.get('type');
const linkError = hashParams.get('error_description');

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

// ---------- Estado ----------
const today = new Date();
const S = {
  session: null, me: null, other: null,
  perfiles: [], cats: [], ingresos: [], gastos: [], pagos: [], fondos: [], aportes: [], recs: [], personales: [],
  configs: [], deudas: [], invs: [], cot: null, pSub: 'resumen', pChart: 'gasto', pGasto: 'todos', gVer: 'todos', debtDir: 'me_deben',
  mes: ym(today), tab: 'inicio',
  filtros: { cat: '', quien: '', q: '' },
  personalDe: null,
  needPassword: linkType === 'invite' || linkType === 'recovery',
  loaded: false,
};

// ---------- Utilidades ----------
function ym(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
function isoDate(d) { return `${ym(d)}-${String(d.getDate()).padStart(2, '0')}`; }
const fmtARS = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const fmtUSD = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const money = (n, cur = 'ARS') => (cur === 'USD' ? fmtUSD : fmtARS).format(Number(n) || 0);
const pct = (x) => `${(x * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const monthName = (m) => { const [y, mo] = m.split('-').map(Number); const t = new Date(y, mo - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }).replace(' de ', ' '); return t.charAt(0).toUpperCase() + t.slice(1); };
const shortDate = (d) => { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }); };
const addMonths = (m, n) => { const [y, mo] = m.split('-').map(Number); return ym(new Date(y, mo - 1 + n, 1)); };
const nombre = (id) => S.perfiles.find((p) => p.id === id)?.nombre || '—';
const cat = (id) => S.cats.find((c) => c.id === id);
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? 0 : n; };
const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
const mesDe = (x) => String(x.mes || x.fecha).slice(0, 7);
const recordar = (k, v) => { try { localStorage.setItem('gastos.' + k, v); } catch (e) { /* sin almacenamiento */ } };
const recordado = (k) => { try { return localStorage.getItem('gastos.' + k); } catch (e) { return null; } };
const initials = (s) => (s || '?').trim().slice(0, 1).toUpperCase();

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 2600);
}

const ICONS = {
  inicio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  gastos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16l-3-2-3 2-2-2-2 2-3-2-3 2z"/><path d="M8 9h8M8 13h5"/></svg>',
  balance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/></svg>',
  ahorro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 8.5c1.2.6 2 1.8 2 3.5 0 1.5-.8 2.6-2 3.2V18h-3v-1.5H9V18H6v-2.7A6 6 0 0 1 3 10c0-3.3 3.1-6 7-6 2 0 3.8.7 5 1.8L18 5z"/><circle cx="15.5" cy="10" r=".5" fill="currentColor"/></svg>',
  personal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
};

// ---------- Cálculos ----------
// Los ingresos viven en movimientos_personales. La tabla vieja `ingresos` se usa solo antes de este mes.
const PRIMER_MES = '2027-01';
const CUENTAN = ['Sueldo', 'Extras', 'Comisiones'];
const esViejo = (mes) => mes < PRIMER_MES;
const movARS = (m) => (m.moneda === 'USD' ? num(m.monto) * (num(m.cotizacion) || dolar()) : num(m.monto));

// Ingresos de una persona en un mes: los que cuentan para la proporción y los que no
function ingresosDe(uid, mes) {
  if (esViejo(mes)) {
    const r = S.ingresos.find((i) => i.usuario_id === uid && i.mes.slice(0, 7) === mes);
    const items = r ? [['Sueldo', r.sueldo], ['Extras', r.extras]].filter(([, v]) => num(v) > 0).map(([c, v]) => ({ titulo: c, monto: num(v), cuenta: true })) : [];
    return { hay: !!r, total: sum(items, (x) => x.monto), items };
  }
  const items = S.personales.filter((m) => m.usuario_id === uid && m.tipo === 'ingreso' && mesDe(m) === mes)
    .map((m) => ({ id: m.id, titulo: `${m.categoria || 'Ingreso'} · ${medioNombre(uid, m.medio)}`, monto: movARS(m), usd: m.moneda === 'USD' ? num(m.monto) : 0, cuenta: !!m.cuenta_proporcion }))
    .sort((a, b) => b.cuenta - a.cuenta || b.monto - a.monto);
  const cuentan = items.filter((x) => x.cuenta);
  return { hay: cuentan.length > 0, total: sum(cuentan, (x) => x.monto), items };
}

function proporcion(mes) {
  if (!S.me || !S.other) return null;
  const a = ingresosDe(S.me.id, mes), b = ingresosDe(S.other.id, mes);
  if (!a.hay || !b.hay || a.total + b.total <= 0) return null;
  return { [S.me.id]: a.total / (a.total + b.total), [S.other.id]: b.total / (a.total + b.total) };
}

// Cuánto le corresponde pagar a cada uno de un gasto (null si falta la proporción del mes)
function partes(g) {
  if (g.division === 'de_uno') return { [g.corresponde_a]: num(g.monto) };
  const p = proporcion(mesDe(g));
  if (!p) return null;
  return { [S.me.id]: num(g.monto) * p[S.me.id], [S.other.id]: num(g.monto) * p[S.other.id] };
}

const gastosDelMes = (mes) => S.gastos.filter((g) => mesDe(g) === mes);
const pagosDelMes = (mes) => S.pagos.filter((p) => mesDe(p) === mes);

// Saldo de "yo" en UN mes: positivo = el otro me debe. Los meses nunca se suman entre sí.
function saldo(mes) {
  let neto = 0, pendientes = 0, montoPend = 0;
  for (const g of gastosDelMes(mes)) {
    const pt = partes(g);
    if (!pt) { pendientes++; montoPend += num(g.monto); continue; }
    if (g.pagado_por === S.me.id) neto += num(g.monto);
    neto -= pt[S.me.id] || 0;
  }
  for (const p of pagosDelMes(mes)) {
    if (p.de_usuario === S.me.id) neto += num(p.monto);
    if (p.a_usuario === S.me.id) neto -= num(p.monto);
  }
  return { neto: Math.round(neto * 100) / 100, pendientes, montoPend };
}

const ESTADOS = { falta: ['Falta cargar ingresos', ''], pendiente: ['Pendiente de saldar', 'warn'], saldado: ['Saldado', 'ok'] };
function estadoMes(mes) {
  if (!proporcion(mes)) return 'falta';
  return Math.abs(saldo(mes).neto) < 1 ? 'saldado' : 'pendiente';
}
const pillEstado = (mes) => { const [t, c] = ESTADOS[estadoMes(mes)]; return `<span class="pill ${c}">${t}</span>`; };
const conMovimiento = (mes) => gastosDelMes(mes).length > 0 || pagosDelMes(mes).length > 0;
const quienDebe = (neto) => (neto > 0 ? `${S.other.nombre} le debe a ${S.me.nombre}` : `${S.me.nombre} le debe a ${S.other.nombre}`);

// Si se toca un mes ya saldado, avisar que su balance va a cambiar. Devuelve false si la persona frena.
function confirmarSaldados(meses) {
  if (!S.other) return true;
  const m = [...new Set(meses)].filter((x) => conMovimiento(x) && estadoMes(x) === 'saldado');
  return !m.length || confirm(`${m.map(monthName).join(' y ')} ya está saldado. Si seguís, el balance de ese mes va a cambiar. ¿Continuar?`);
}
const FRENADO = 'No se guardó nada.';
const NO_GUARDO = 'No se pudo guardar. Revisá la conexión y probá de nuevo.';

// ---------- Datos ----------
async function loadAll() {
  const q = (t, order = 'creado_el') => sb.from(t).select('*').order(order, { ascending: false });
  const [perf, cats, ing, gas, pag, fon, apo, rec, per, cfg, deu, inv, cot] = await Promise.all([
    sb.from('perfiles').select('*').order('creado_el'),
    sb.from('categorias').select('*').order('nombre'),
    sb.from('ingresos').select('*').order('mes', { ascending: false }),
    q('gastos', 'fecha'),
    q('pagos_balance', 'fecha'),
    q('fondos'),
    sb.from('aportes_fondos').select('*').order('fecha', { ascending: false }),
    sb.from('recordatorios').select('*').order('fecha'),
    q('movimientos_personales', 'fecha'),
    sb.from('config_personal').select('*'),
    q('deudas_personales', 'fecha'),
    q('inversiones_personales'),
    sb.from('cotizacion_dolar').select('*').eq('id', 1).maybeSingle(),
  ]);
  const err = [perf, cats, ing, gas, pag, fon, apo, rec, per, cfg, deu, inv, cot].find((r) => r.error);
  if (err) { console.error(err.error); toast('Error al cargar: ' + err.error.message); }
  S.perfiles = perf.data || []; S.cats = cats.data || []; S.ingresos = ing.data || [];
  S.gastos = gas.data || []; S.pagos = pag.data || []; S.fondos = fon.data || [];
  S.aportes = apo.data || []; S.recs = rec.data || []; S.personales = per.data || [];
  S.configs = cfg.data || []; S.deudas = deu.data || []; S.invs = inv.data || [];
  if (cot.data && (!S.cot || String(cot.data.fecha) >= String(S.cot.fecha))) S.cot = cot.data;
  const uid = S.session.user.id;
  S.me = S.perfiles.find((p) => p.id === uid) || { id: uid, nombre: S.session.user.email.split('@')[0] };
  S.other = S.perfiles.find((p) => p.id !== uid) || null;
  if (!S.personalDe) S.personalDe = S.me.id;
  S.loaded = true;
}

async function run(promise, okMsg) {
  const { error } = await promise;
  if (error) { toast('Error: ' + error.message); return false; }
  if (okMsg) toast(okMsg);
  await loadAll(); render();
  return true;
}

let rtChannel = null, rtTimer = null;
function subscribeRealtime() {
  if (rtChannel) return;
  const tablas = ['gastos', 'ingresos', 'pagos_balance', 'aportes_fondos', 'recordatorios', 'movimientos_personales', 'fondos', 'categorias', 'config_personal', 'deudas_personales', 'inversiones_personales', 'cotizacion_dolar'];
  rtChannel = sb.channel('cambios');
  tablas.forEach((t) => rtChannel.on('postgres_changes', { event: '*', schema: 'public', table: t }, (payload) => {
    const quien = payload.new?.cargado_por || payload.new?.usuario_id || payload.new?.dueno_id || payload.new?.de_usuario;
    if (quien && S.other && quien === S.other.id && payload.eventType === 'INSERT') {
      const que = { gastos: 'un gasto', ingresos: 'sus ingresos', pagos_balance: 'un pago', aportes_fondos: 'un aporte', recordatorios: 'un recordatorio', movimientos_personales: 'un movimiento personal', deudas_personales: 'una deuda', inversiones_personales: 'una inversión' }[t] || 'algo';
      toast(`${S.other.nombre} cargó ${que}`);
    }
    clearTimeout(rtTimer);
    rtTimer = setTimeout(async () => { await loadAll(); if (!document.querySelector('.backdrop')) render(); }, 400);
  }));
  rtChannel.subscribe();
}

// ---------- Render principal ----------
const app = document.getElementById('app');

function render() {
  if (!S.session) return renderLogin();
  if (S.needPassword) return renderSetPassword();
  if (!S.loaded) return;
  const tabs = [['inicio', 'Inicio'], ['gastos', 'Gastos'], ['balance', 'Balance'], ['ahorro', 'Ahorro'], ['personal', 'Personal']];
  const view = { inicio: viewInicio, gastos: viewGastos, balance: viewBalance, ahorro: viewAhorro, personal: viewPersonal }[S.tab]();
  const conMes = ['inicio', 'gastos', 'balance'].includes(S.tab) || (S.tab === 'personal' && ['resumen', 'movs'].includes(S.pSub));
  app.innerHTML = `
    <div class="shell">
      <div class="topbar">
        <div><h1>${esc(tabs.find((t) => t[0] === S.tab)[1])}</h1><div class="sub">Hola, ${esc(S.me.nombre)}</div></div>
        <button class="icon-btn" data-act="ajustes" aria-label="Ajustes">${ICONS.gear}</button>
      </div>
      ${conMes ? `<div class="month-bar"><button data-act="mes-prev" aria-label="Mes anterior">‹</button><div class="mes"><strong>${esc(monthName(S.mes))}</strong>${S.other ? pillEstado(S.mes) : ''}</div><button data-act="mes-next" aria-label="Mes siguiente">›</button></div>` : ''}
      ${!S.other ? `<div class="card" style="background:var(--warn-soft)"><strong>Falta tu pareja.</strong><div class="small muted">Cuando acepte la invitación e inicie sesión, se activan la proporción y el balance.</div></div>` : ''}
      ${view}
    </div>
    ${fabFor(S.tab)}
    <nav class="nav"><div class="nav-inner">${tabs.map(([k, l]) => `<button class="${S.tab === k ? 'on' : ''}" data-tab="${k}">${ICONS[k]}<span>${l}</span></button>`).join('')}</div></nav>`;
}

function fabFor(tab) {
  const personalAct = { resumen: 'cargar', movs: 'cargar', deudas: 'nueva-deuda', invs: 'nueva-inv' }[S.pSub];
  const act = { inicio: 'cargar', gastos: 'cargar', balance: 'nuevo-pago', ahorro: 'nuevo-aporte', personal: S.personalDe === S.me.id ? personalAct : null }[tab];
  return act ? `<button class="fab" data-act="${act}" aria-label="Agregar">+</button>` : '';
}

// ---------- Vistas ----------
function viewInicio() {
  const p = proporcion(S.mes);
  const gMes = gastosDelMes(S.mes);
  const total = sum(gMes, (g) => g.monto);
  const pagoYo = sum(gMes.filter((g) => g.pagado_por === S.me.id), (g) => g.monto);
  const pagoOtro = total - pagoYo;
  let corrYo = 0, corrOtro = 0;
  gMes.forEach((g) => { const pt = partes(g); if (pt) { corrYo += pt[S.me.id] || 0; corrOtro += (S.other && pt[S.other.id]) || 0; } });
  const recs = S.recs.filter((r) => !r.hecho).slice(0, 5);

  return `
    ${heroSaldo()}
    ${avisosPendientes()}
    <div class="card">
      <h2>Ingresos del mes ${p ? '<span class="pill ok">Proporción lista</span>' : '<span class="pill warn">Pendiente</span>'}</h2>
      ${filaIngreso(S.me, p, true)}
      ${S.other ? filaIngreso(S.other, p, false) : ''}
      ${p ? `<div class="split"><i style="width:${p[S.me.id] * 100}%"></i><i style="width:${p[S.other.id] * 100}%"></i></div>
        <div class="row small muted"><span>${esc(S.me.nombre)} ${pct(p[S.me.id])}</span><span>${esc(S.other.nombre)} ${pct(p[S.other.id])}</span></div>`
        : `<p class="small muted" style="margin:8px 0 0">La proporción se calcula sola cuando los dos cargan sus ingresos de este mes.</p>`}
      <button class="btn ghost block" style="margin-top:12px" data-act="cargar-ingreso">${esViejo(S.mes) ? 'Editar mis ingresos' : '+ Agregar un ingreso mío'}</button>
    </div>
    <div class="card">
      <h2>Gastos compartidos <button class="link" data-tab="gastos">Ver todos</button></h2>
      <div class="grid2">
        <div class="stat"><div class="label">Total del mes</div><div class="value num">${money(total)}</div></div>
        <div class="stat"><div class="label">Cantidad</div><div class="value num">${gMes.length}</div></div>
        <div class="stat"><div class="label">Pagó ${esc(S.me.nombre)}</div><div class="value num">${money(pagoYo)}</div><div class="small muted">Le corresponde ${money(corrYo)}</div></div>
        <div class="stat"><div class="label">Pagó ${esc(S.other?.nombre || 'pareja')}</div><div class="value num">${money(pagoOtro)}</div><div class="small muted">Le corresponde ${money(corrOtro)}</div></div>
      </div>
      <div style="margin-top:14px">${donut(gMes)}</div>
    </div>
    <div class="card">
      <h2>Recordatorios <button class="link" data-act="nuevo-rec">+ Nuevo</button></h2>
      ${recs.length ? `<div class="list">${recs.map(itemRec).join('')}</div>` : '<div class="empty">No hay recordatorios pendientes.</div>'}
    </div>`;
}

function heroSaldo() {
  if (!S.other) return '';
  const s = saldo(S.mes);
  const zero = Math.abs(s.neto) < 1;
  const falta = !proporcion(S.mes);
  const who = !zero ? esc(quienDebe(s.neto)) : falta ? 'Falta cargar ingresos' : 'Están a mano';
  return `<div class="hero ${zero && !falta ? 'zero' : ''}">
    <div class="label">Balance de ${esc(monthName(S.mes).toLowerCase())}</div>
    <div class="big num">${money(Math.abs(s.neto))}</div>
    <div class="who">${who}</div>
    ${s.pendientes ? `<div class="small" style="opacity:.9;margin-top:4px">+ ${s.pendientes} gasto(s) por ${money(s.montoPend)} esperando la proporción del mes</div>` : ''}
    ${!zero ? `<button class="btn" data-act="nuevo-pago">Registrar pago</button>` : ''}
  </div>`;
}

// Meses anteriores al que estoy mirando que quedaron sin cerrar. Se avisan aparte, nunca se suman.
function avisosPendientes() {
  if (!S.other) return '';
  return mesesConDatos().filter((m) => m < S.mes && conMovimiento(m) && estadoMes(m) !== 'saldado').slice(0, 3).map((m) => {
    const falta = estadoMes(m) === 'falta', n = saldo(m).neto;
    return `<div class="aviso"><div><strong>${esc(monthName(m))} quedó sin saldar</strong><div class="small muted num">${falta ? 'Falta cargar ingresos' : `${esc(quienDebe(n))} ${money(Math.abs(n))}`}</div></div>
      <button class="btn" data-irmes="${m}">Ir al mes</button></div>`;
  }).join('');
}
function mesesConDatos() {
  return [...new Set([...S.gastos, ...S.pagos].map(mesDe).concat(S.ingresos.map((i) => i.mes.slice(0, 7)).filter(esViejo),
    S.personales.filter((m) => m.tipo === 'ingreso' && m.cuenta_proporcion).map(mesDe).filter((m) => !esViejo(m))))].sort().reverse();
}

function filaIngreso(persona, p, mio) {
  const ing = ingresosDe(persona.id, S.mes);
  return `<div class="item" ${mio ? 'data-act="cargar-ingreso"' : 'style="cursor:default"'}>
    <div class="ico" style="background:${mio ? '#6366f1' : '#ec4899'}">${esc(initials(persona.nombre))}</div>
    <div class="main"><div class="title">${esc(persona.nombre)}</div>
      <div class="meta">${ing.hay ? (p ? `${pct(p[persona.id])} de los gastos` : 'Ingresos cargados') : mio ? 'Tocá para cargar tus ingresos' : 'Todavía no cargó'}</div></div>
    <div class="amt num">${ing.hay ? money(ing.total) : '—'}</div>
  </div>
  ${ing.items.map((x) => `<div class="renglon num" ${mio && x.id ? `data-act="editar-personal" data-id="${x.id}"` : ''}><span>${esc(x.titulo)}${x.cuenta ? '' : ' (no cuenta)'}</span><span>${x.usd ? money(x.usd, 'USD') + ' = ' : ''}${money(x.monto)}</span></div>`).join('')}`;
}

function donut(gastos) {
  const by = {};
  gastos.forEach((g) => { by[g.categoria_id || 'x'] = (by[g.categoria_id || 'x'] || 0) + num(g.monto); });
  const rows = Object.entries(by).map(([id, v]) => ({ id, v, c: cat(id) || { nombre: 'Sin categoría', color: '#cbd5e1' } })).sort((a, b) => b.v - a.v);
  const total = sum(rows, (r) => r.v);
  if (!total) return '<div class="empty">Sin gastos este mes.</div>';
  const R = 15.9155, C = 2 * Math.PI * R; let off = 0;
  const arcs = rows.map((r) => { const len = (r.v / total) * C; const s = `<circle r="${R}" cx="21" cy="21" fill="none" stroke="${esc(r.c.color)}" stroke-width="6" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}"/>`; off += len; return s; }).join('');
  return `<div class="donut-wrap">
    <svg viewBox="0 0 42 42" style="transform:rotate(-90deg)"><circle r="${R}" cx="21" cy="21" fill="none" stroke="#eef0f4" stroke-width="6"/>${arcs}</svg>
    <div class="legend">${rows.slice(0, 7).map((r) => `<div class="row"><span><i class="dot" style="background:${esc(r.c.color)}"></i>${esc(r.c.nombre)}</span><span class="num muted">${Math.round((r.v / total) * 100)}%</span></div>`).join('')}</div>
  </div>`;
}

// Gastos del mes: los compartidos y los personales míos, en un mismo formato
function gastosUnificados(uid, mes) {
  return {
    compartidos: gastosDelMes(mes).map((g) => ({ clase: 'compartido', g, fecha: g.fecha, creado: g.creado_el, monto: num(g.monto), texto: g.descripcion, cat: cat(g.categoria_id)?.nombre || 'Sin categoría', quien: g.pagado_por })),
    personales: S.personales.filter((m) => m.usuario_id === uid && m.tipo === 'gasto' && mesDe(m) === mes)
      .map((m) => ({ clase: 'personal', m, fecha: m.fecha, creado: m.creado_el, monto: movARS(m), texto: m.descripcion || m.categoria || '', cat: m.categoria || 'Sin categoría', quien: m.usuario_id })),
  };
}
const porFecha = (a, b) => b.fecha.localeCompare(a.fecha) || String(b.creado).localeCompare(String(a.creado));
const colorCat = (nombre, uid) => S.cats.find((c) => c.nombre === nombre)?.color || colorDe(nombre, cfgDe(uid).cat_gasto);
function filasCategoria(items, uid) {
  const by = {};
  items.forEach((x) => { by[x.cat] = (by[x.cat] || 0) + x.monto; });
  return Object.entries(by).map(([n, v]) => ({ nombre: n, v, color: colorCat(n, uid) })).sort((a, b) => b.v - a.v);
}

function viewGastos() {
  const f = S.filtros, uid = S.me.id;
  const base = gastosUnificados(uid, S.mes);
  const pasa = (x) => (!f.cat || x.cat === f.cat) && (!f.quien || x.quien === f.quien) && (!f.q || `${x.texto} ${x.cat}`.toLowerCase().includes(f.q.toLowerCase()));
  const comp = base.compartidos.filter(pasa), pers = base.personales.filter(pasa);
  const grupos = { todos: [...comp, ...pers], compartidos: comp, personales: pers };
  const gs = grupos[S.gVer].sort(porFecha);
  const personas = [S.me, S.other].filter(Boolean);
  const cats = [...new Set([...S.cats.map((c) => c.nombre), ...cfgDe(uid).cat_gasto])].sort((a, b) => a.localeCompare(b));
  return `
    <div class="seg totales" style="margin-bottom:14px">${[['todos', 'Todos'], ['compartidos', 'Compartidos'], ['personales', 'Personales']].map(([k, l]) => `<button class="${S.gVer === k ? 'on' : ''}" data-gver="${k}">${l}<span class="num">${money(sum(grupos[k], (x) => x.monto))}</span></button>`).join('')}</div>
    <div class="card">
      <div class="filters">
        <input class="input full" type="search" placeholder="Buscar…" value="${esc(f.q)}" data-filter="q">
        <select class="input" data-filter="cat"><option value="">Todas las categorías</option>${cats.map((c) => `<option value="${esc(c)}" ${f.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <select class="input" data-filter="quien"><option value="">Pagó cualquiera</option>${personas.map((p) => `<option value="${p.id}" ${f.quien === p.id ? 'selected' : ''}>Pagó ${esc(p.nombre)}</option>`).join('')}</select>
      </div>
      <div class="row small muted"><span>${gs.length} gasto(s)${S.gVer === 'personales' ? ' · solo los tuyos' : ''}</span><strong class="num" style="color:var(--ink)">${money(sum(gs, (x) => x.monto))}</strong></div>
    </div>
    <div class="card">${gs.length ? donutRows(filasCategoria(gs, uid)) : '<div class="empty">Sin gastos este mes.</div>'}</div>
    <div class="card">${gs.length ? `<div class="list">${gs.map((x) => (x.g ? itemGasto(x.g) : itemPersonal(x.m, true, true))).join('')}</div>` : '<div class="empty">No hay gastos con estos filtros.<br>Tocá + para cargar uno.</div>'}</div>`;
}

function itemGasto(g, { editable = true, etiqueta = false } = {}) {
  const c = cat(g.categoria_id) || { nombre: 'Sin categoría', color: '#94a3b8' };
  const div = g.division === 'de_uno' ? `100% ${esc(nombre(g.corresponde_a))}` : 'Proporcional';
  return `<div class="item" ${editable ? `data-act="editar-gasto" data-id="${g.id}"` : 'style="cursor:default"'}>
    <div class="ico" style="background:${esc(c.color)}">${esc(initials(c.nombre))}</div>
    <div class="main"><div class="title">${esc(g.descripcion)}</div><div class="meta">${etiqueta ? '<span class="pill brand">Compartido</span> ' : ''}${shortDate(g.fecha)} · ${esc(c.nombre)}${etiqueta ? '' : ' · ' + div}</div></div>
    <div class="amt num" ${etiqueta ? 'style="color:var(--bad)"' : ''}>${etiqueta ? '−' : ''}${money(g.monto)}<div class="meta">${etiqueta ? (g.medio ? esc(medioNombre(g.pagado_por, g.medio)) : 'sin cuenta') : `pagó ${esc(nombre(g.pagado_por))}`}</div></div>
  </div>`;
}

function viewBalance() {
  if (!S.other) return '<div class="card empty">El balance aparece cuando tu pareja inicie sesión.</div>';
  const s = saldo(S.mes), pagos = pagosDelMes(S.mes), p = proporcion(S.mes);
  const meses = [...new Set([S.mes, ...mesesConDatos()])].sort().reverse().slice(0, 12);
  // Detalle desde el lado de quien debe
  const d = s.neto > 0 ? S.other : S.me, o = d === S.me ? S.other : S.me;
  const gs = gastosDelMes(S.mes).filter(partes);
  const toca = sum(gs, (g) => partes(g)[d.id] || 0), pago = sum(gs.filter((g) => g.pagado_por === d.id), (g) => g.monto);
  const dio = sum(pagos.filter((x) => x.de_usuario === d.id), (x) => x.monto), recibio = sum(pagos.filter((x) => x.a_usuario === d.id), (x) => x.monto);
  const fila = (t, n, signo = '') => `<div class="row" style="padding:5px 0"><span>${t}</span><strong class="num">${signo}${money(n)}</strong></div>`;
  return `
    ${heroSaldo()}
    ${avisosPendientes()}
    ${gs.length || pagos.length ? `<div class="card"><h2>Cómo se llega a ese número</h2>
      ${fila(`Le toca a ${esc(d.nombre)}${p ? ` (${pct(p[d.id])})` : ''}`, toca)}
      ${fila(`${esc(d.nombre)} ya pagó en gastos`, pago, pago ? '− ' : '')}
      ${dio ? fila(`${esc(d.nombre)} le pagó a ${esc(o.nombre)}`, dio, '− ') : ''}
      ${recibio ? fila(`${esc(o.nombre)} le pagó a ${esc(d.nombre)}`, recibio, '+ ') : ''}
      <div class="row" style="border-top:1px solid var(--line);margin-top:5px;padding-top:9px"><strong>${Math.abs(s.neto) < 1 ? 'Están a mano' : 'Falta'}</strong><strong class="num">${money(Math.abs(s.neto))}</strong></div></div>` : ''}
    <div class="card"><h2>Pagos que saldan ${esc(monthName(S.mes).toLowerCase())} <button class="link" data-act="nuevo-pago">+ Registrar</button></h2>
      ${pagos.length ? `<div class="list">${pagos.map((x) => itemPago(x)).join('')}</div>` : '<div class="empty">Sin pagos para este mes.</div>'}
    </div>
    <div class="card"><h2>Todos los meses</h2>
      <div class="list">${meses.map((m) => { const pm = proporcion(m), n = saldo(m).neto; return `<div class="item" data-irmes="${m}">
        <div class="main"><div class="title">${esc(monthName(m))}</div><div class="meta">${pm ? `${esc(S.me.nombre)} ${pct(pm[S.me.id])} · ${esc(S.other.nombre)} ${pct(pm[S.other.id])}` : 'Sin proporción todavía'}</div></div>
        <div class="amt num">${Math.abs(n) >= 1 ? money(Math.abs(n)) : ''}<div>${pillEstado(m)}</div></div></div>`; }).join('')}</div>
      <p class="small muted" style="margin:8px 0 0">Tocá un mes para verlo. Los meses nunca se suman entre sí.</p>
    </div>`;
}

function itemPago(p, { editable = true, uid = null } = {}) {
  const cuentas = p.medio_de || p.medio_a ? `${p.medio_de ? esc(medioNombre(p.de_usuario, p.medio_de)) : '—'} → ${p.medio_a ? esc(medioNombre(p.a_usuario, p.medio_a)) : '—'}` : esc(p.metodo);
  const signo = !uid ? '' : p.a_usuario === uid ? '+' : '−';
  return `<div class="item" ${editable ? `data-act="editar-pago" data-id="${p.id}"` : 'style="cursor:default"'}>
    <div class="ico" style="background:#059669">$</div>
    <div class="main"><div class="title">${esc(nombre(p.de_usuario))} → ${esc(nombre(p.a_usuario))}</div><div class="meta">${uid ? '<span class="pill ok">Entre nosotros</span> ' : ''}${shortDate(p.fecha)} · ${cuentas}${p.nota ? ' · ' + esc(p.nota) : ''}</div></div>
    <div class="amt num">${signo}${money(p.monto)}</div></div>`;
}

function viewAhorro() {
  return S.fondos.map((f) => {
    const aps = S.aportes.filter((a) => a.fondo_id === f.id);
    const total = sum(aps, (a) => a.monto);
    const porPersona = [S.me, S.other].filter(Boolean).map((p) => `${esc(p.nombre)} ${money(sum(aps.filter((a) => a.usuario_id === p.id), (a) => a.monto))}`).join(' · ');
    const prog = f.objetivo ? Math.min(1, Math.max(0, total / num(f.objetivo))) : null;
    return `<div class="card">
      <h2>${esc(f.nombre)} <button class="link" data-act="editar-fondo" data-id="${f.id}">Editar</button></h2>
      <div class="row"><div><div class="value num" style="font-size:24px;font-weight:800">${money(total)}</div><div class="small muted">${porPersona}</div></div>
        ${f.objetivo ? `<span class="pill brand">${Math.round(prog * 100)}% de ${money(f.objetivo)}</span>` : ''}</div>
      ${prog !== null ? `<div class="bar"><i style="width:${prog * 100}%"></i></div>` : ''}
      ${f.fecha_objetivo ? `<div class="small muted">Objetivo para el ${shortDate(f.fecha_objetivo)}</div>` : ''}
      <div class="grid2" style="margin-top:12px"><button class="btn ghost" data-act="nuevo-aporte" data-id="${f.id}">+ Aportar</button><button class="btn ghost" data-act="nuevo-retiro" data-id="${f.id}">− Retirar</button></div>
      ${aps.length ? `<div class="list" style="margin-top:8px">${aps.slice(0, 4).map((a) => `<div class="item" data-act="borrar-aporte" data-id="${a.id}"><div class="main"><div class="title">${esc(nombre(a.usuario_id))}</div><div class="meta">${shortDate(a.fecha)}</div></div><div class="amt num" style="color:${a.monto < 0 ? 'var(--bad)' : 'var(--ok)'}">${a.monto < 0 ? '−' : '+'}${money(Math.abs(a.monto))}</div></div>`).join('')}</div>` : ''}
    </div>`;
  }).join('') + `<button class="btn ghost block" data-act="nuevo-fondo">+ Nuevo fondo</button>`;
}

// ---------- Finanzas personales ----------
const PALETTE = ['#4f46e5', '#f97316', '#0ea5e9', '#ec4899', '#8b5cf6', '#14b8a6', '#eab308', '#22c55e', '#ef4444', '#64748b'];
const DEF_CFG = {
  medios: [
    { id: 'efectivo', nombre: 'Efectivo', ini_ars: 0, ini_usd: 0 },
    { id: 'mp', nombre: 'Mercado Pago', ini_ars: 0, ini_usd: 0 },
    { id: 'banco', nombre: 'Banco', ini_ars: 0, ini_usd: 0 },
  ],
  cat_gasto: ['Supermercado', 'Comida afuera', 'Servicios', 'Alquiler / Expensas', 'Transporte / Combustible', 'Salud', 'Educación', 'Ropa', 'Entretenimiento', 'Suscripciones', 'Impuestos', 'Regalos', 'Pago de deudas', 'Otros gastos'],
  cat_ingreso: ['Sueldo', 'Extras', 'Comisiones', 'Ventas', 'Rendimientos de inversión', 'Cobro de deudas', 'Otros ingresos'],
  tipos_inv: ['Plazo fijo', 'FCI', 'Acciones / CEDEARs', 'Bonos / ONs', 'Cripto', 'Dólares', 'Otro'],
  cot_manual: null,
};
const cfgDe = (uid) => { const c = S.configs.find((x) => x.usuario_id === uid); return { ...DEF_CFG, ...(c || {}), guardada: !!c }; };
const dolar = () => { const m = num(cfgDe(S.me.id).cot_manual); return m > 0 ? m : num(S.cot?.venta); };
const toARS = (n, cur) => (cur === 'USD' ? num(n) * dolar() : num(n));
const colorDe = (name, list) => PALETTE[Math.max(0, list.indexOf(name)) % PALETTE.length];
const medioNombre = (uid, id) => cfgDe(uid).medios.find((m) => m.id === id)?.nombre || (id ? 'Medio borrado' : 'Sin medio');
const pendiente = (d) => Math.max(0, num(d.monto) - num(d.pagado));
const fmtCant = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

// antesDe = solo movimientos de meses anteriores a ese (para saber qué venía de antes)
function saldosDe(uid, antesDe = null) {
  const va = (x) => !antesDe || mesDe(x) < antesDe;
  const out = {};
  cfgDe(uid).medios.forEach((m) => (out[m.id] = { ARS: num(m.ini_ars), USD: num(m.ini_usd) }));
  const add = (medio, cur, n) => { if (!medio) return; if (!out[medio]) out[medio] = { ARS: 0, USD: 0 }; out[medio][cur] += n; };
  S.personales.filter((m) => m.usuario_id === uid && va(m)).forEach((m) => {
    if (m.tipo === 'ingreso') add(m.medio, m.moneda, num(m.monto));
    else if (m.tipo === 'gasto') add(m.medio, m.moneda, -num(m.monto));
    else if (m.tipo === 'transferencia') { add(m.medio, m.moneda, -num(m.monto)); add(m.medio_dest, m.moneda_dest || m.moneda, m.monto_dest != null ? num(m.monto_dest) : num(m.monto)); }
  });
  // Compartidos que pagó y pagos entre nosotros. Los registros sin cuenta no mueven saldos.
  S.gastos.filter((g) => g.pagado_por === uid && va(g)).forEach((g) => add(g.medio, 'ARS', -num(g.monto)));
  S.pagos.filter(va).forEach((p) => { if (p.de_usuario === uid) add(p.medio_de, 'ARS', -num(p.monto)); if (p.a_usuario === uid) add(p.medio_a, 'ARS', num(p.monto)); });
  return out;
}
const totalSaldos = (sal) => sum(Object.values(sal), (x) => x.ARS + toARS(x.USD, 'USD'));

async function actualizarDolar() {
  try {
    const r = await fetch('https://dolarapi.com/v1/dolares/oficial', { cache: 'no-store' });
    if (!r.ok) return;
    const j = await r.json();
    if (!(num(j.venta) > 0)) return;
    if (S.cot && num(S.cot.venta) === num(j.venta) && String(S.cot.fecha || '').slice(0, 16) === String(j.fechaActualizacion || '').slice(0, 16)) return;
    const row = { id: 1, compra: num(j.compra) || null, venta: num(j.venta), fecha: j.fechaActualizacion || new Date().toISOString(), actualizado_el: new Date().toISOString() };
    S.cot = row;
    await sb.from('cotizacion_dolar').upsert(row);
    if (!document.querySelector('.backdrop')) render();
  } catch (e) { /* sin conexión: queda la última cotización guardada */ }
}

function donutRows(rows) {
  const total = sum(rows, (r) => r.v);
  if (!total) return '';
  const R = 15.9155, C = 2 * Math.PI * R; let off = 0;
  const arcs = rows.map((r) => { const len = (r.v / total) * C; const s = `<circle r="${R}" cx="21" cy="21" fill="none" stroke="${esc(r.color)}" stroke-width="6" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}"/>`; off += len; return s; }).join('');
  return `<div class="donut-wrap ancho">
    <svg viewBox="0 0 42 42" style="transform:rotate(-90deg)"><circle r="${R}" cx="21" cy="21" fill="none" stroke="#eef0f4" stroke-width="6"/>${arcs}</svg>
    <div class="legend">${rows.map((r) => `<div class="row"><span><i class="dot" style="background:${esc(r.color)}"></i>${esc(r.nombre)}</span><span class="num"><strong>${money(r.v)}</strong> <span class="muted">${Math.round((r.v / total) * 100)}%</span></span></div>`).join('')}</div>
  </div>`;
}

function viewPersonal() {
  const personas = [S.me, S.other].filter(Boolean);
  const quien = S.personalDe;
  const esMio = quien === S.me.id;
  const sub = S.pSub;
  const subs = [['resumen', 'Resumen'], ['movs', 'Movimientos'], ['deudas', 'Deudas'], ['invs', 'Inversiones']];
  const cot = dolar();
  const cotInfo = num(cfgDe(S.me.id).cot_manual) > 0 ? 'manual' : (S.cot?.fecha ? new Date(S.cot.fecha).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  const body = { resumen: personalResumen, movs: personalMovs, deudas: personalDeudas, invs: personalInvs }[sub](quien, esMio);
  return `
    ${personas.length > 1 ? `<div class="seg" style="margin-bottom:10px">${personas.map((p) => `<button class="${quien === p.id ? 'on' : ''}" data-personal="${p.id}">${esc(p.nombre)}</button>`).join('')}</div>` : ''}
    <div class="seg" style="margin-bottom:14px">${subs.map(([k, l]) => `<button class="${sub === k ? 'on' : ''}" data-psub="${k}">${l}</button>`).join('')}</div>
    ${!esMio ? `<div class="card small muted" style="padding:12px 16px">Estás viendo las finanzas de ${esc(nombre(quien))}. Solo lectura.</div>` : ''}
    <div class="row small muted" style="margin:-4px 2px 12px"><span>Dólar BNA venta <strong class="num" style="color:var(--ink)">${cot ? money(cot) : '—'}</strong>${cotInfo ? ' · ' + esc(cotInfo) : ''}</span>${esMio ? '<button class="link small" data-act="config-personal" style="border:0;background:none;color:var(--brand);font-weight:600;cursor:pointer">Ajustes</button>' : ''}</div>
    ${body}`;
}

function personalResumen(uid, esMio) {
  const cfg = cfgDe(uid);
  const movs = S.personales.filter((m) => m.usuario_id === uid && mesDe(m) === S.mes);
  const viejo = esViejo(S.mes);
  const u = gastosUnificados(uid, S.mes);
  const compPagados = u.compartidos.filter((x) => x.quien === uid);
  const ing = sum(movs.filter((m) => m.tipo === 'ingreso'), movARS);
  const gPers = sum(u.personales, (x) => x.monto), gComp = sum(compPagados, (x) => x.monto);
  const entre = sum(pagosDelMes(S.mes), (p) => (p.a_usuario === uid ? num(p.monto) : p.de_usuario === uid ? -num(p.monto) : 0));
  const queda = ing - gPers - gComp + entre;
  const conParte = u.compartidos.map((x) => partes(x.g));
  const parte = conParte.includes(null) ? null : sum(conParte, (x) => x[uid] || 0);
  const prop = proporcion(S.mes);
  // Cuenta completa: lo que venía de antes + lo que queda de este mes = lo que hay en las cuentas
  const venia = totalSaldos(saldosDe(uid, S.mes)), cierre = totalSaldos(saldosDe(uid, addMonths(S.mes, 1)));
  const sinCuenta = sum(movs.filter((m) => !m.medio), (m) => (m.tipo === 'ingreso' ? movARS(m) : m.tipo === 'gasto' ? -movARS(m) : 0))
    - sum(compPagados.filter((x) => !x.g.medio), (x) => x.monto)
    + sum(pagosDelMes(S.mes), (p) => (p.a_usuario === uid && !p.medio_a ? num(p.monto) : p.de_usuario === uid && !p.medio_de ? -num(p.monto) : 0));
  const cambioDolar = cierre - venia - queda + sinCuenta;
  const tipo = S.pChart;
  let rows;
  if (tipo === 'gasto') rows = filasCategoria(S.pGasto === 'personales' ? u.personales : S.pGasto === 'compartidos' ? compPagados : [...u.personales, ...compPagados], uid);
  else {
    const by = {};
    movs.filter((m) => m.tipo === 'ingreso').forEach((m) => { const k = m.categoria || 'Sin categoría'; by[k] = (by[k] || 0) + movARS(m); });
    rows = Object.entries(by).map(([n, v]) => ({ nombre: n, v, color: colorDe(n, cfg.cat_ingreso) })).sort((x, y) => y.v - x.v);
  }
  const fila = (t, v, est = '') => `<div class="row" style="padding:6px 0"><span>${t}</span><strong class="num" style="white-space:nowrap;${est}">${v}</strong></div>`;
  const conSigno = (n, mas = '') => `${n < 0 ? '− ' : n > 0 ? mas : ''}${money(Math.abs(n))}`;
  const sal = saldosDe(uid);
  let liqARS = 0, liqUSD = 0; Object.values(sal).forEach((s) => { liqARS += s.ARS; liqUSD += s.USD; });
  const invs = S.invs.filter((i) => i.usuario_id === uid);
  const invTot = sum(invs, (i) => toARS(i.actual ?? i.monto, i.moneda));
  const deudas = S.deudas.filter((d) => d.usuario_id === uid);
  const meDeben = sum(deudas.filter((d) => d.direccion === 'me_deben'), (d) => toARS(pendiente(d), d.moneda));
  const debo = sum(deudas.filter((d) => d.direccion === 'debo'), (d) => toARS(pendiente(d), d.moneda));
  const patri = liqARS + toARS(liqUSD, 'USD') + invTot + meDeben - debo;
  const vacio = !cfg.guardada && !S.personales.some((m) => m.usuario_id === uid);
  return `
    ${vacio && esMio ? `<div class="card" style="background:var(--brand-soft)"><strong>Empezá poniendo cuánta plata tenés</strong><div class="small muted" style="margin-top:4px">Más abajo, en “Dónde está la plata hoy”, tocá Ajustar en cada cuenta y escribí cuánto tenés. Desde ahí, cada movimiento suma o resta solo.</div></div>` : ''}
    <div class="card"><h2>${esc(monthName(S.mes))}</h2>
      ${viejo && !ing ? '' : fila('Ingresos', money(ing), 'color:var(--ok)')}
      ${fila('Gastos personales', money(gPers))}
      ${fila('Compartidos que pagué', money(gComp))}
      <div class="row" style="padding:10px 0;border-top:1px solid var(--line);margin-top:4px"><strong>Total gastado</strong><strong class="num" style="font-size:20px;color:var(--bad)">${money(gPers + gComp)}</strong></div>
      ${fila('Pagos entre nosotros', conSigno(entre, '+ '))}
      ${viejo ? `<p class="small muted" style="margin:6px 0 0">Los ingresos de ${esc(monthName(S.mes).toLowerCase())} se cargaron con la versión anterior, sin cuenta. Por eso “Me queda del mes” se calcula desde enero 2027.</p>`
        : `<div class="row queda"><strong>Me queda del mes</strong><strong class="num" style="font-size:22px;${queda < 0 ? 'color:var(--bad)' : ''}">${conSigno(queda)}</strong></div>`}
      ${u.compartidos.length ? `<p class="small muted num" style="margin:10px 0 0">Mi parte real de los compartidos${prop ? ` (${pct(prop[uid])})` : ''}: ${parte === null ? 'falta la proporción' : money(parte)}</p>` : ''}
    </div>
    ${viejo ? '' : `<div class="card"><h2>Toda mi plata</h2>
      ${fila('Venía de antes', conSigno(venia))}
      ${fila(`${queda < 0 ? 'Me faltó' : 'Me quedó'} en ${esc(monthName(S.mes).toLowerCase())}`, conSigno(queda, '+ '))}
      ${Math.abs(sinCuenta) >= 1 ? fila('Cargado sin indicar cuenta', conSigno(-sinCuenta, '+ ')) : ''}
      ${Math.abs(cambioDolar) >= 1 ? fila('Cambio del dólar', conSigno(cambioDolar, '+ ')) : ''}
      <div class="row queda"><strong>Tengo en total</strong><strong class="num" style="font-size:22px;${cierre < 0 ? 'color:var(--bad)' : ''}">${conSigno(cierre)}</strong></div>
      <p class="small muted" style="margin:10px 0 0">Lo que sobra pasa solo al mes siguiente. No cambia la proporción.</p></div>`}
    <div class="card"><h2>Dónde está la plata hoy </h2>
      ${esMio ? '<p class="small muted" style="margin:-4px 0 4px">¿No coincide con lo que tenés de verdad? Tocá Ajustar.</p>' : ''}
      <div class="list">${cfg.medios.map((m, i) => { const s = sal[m.id] || { ARS: 0, USD: 0 }; return `<div class="item" style="cursor:default">
        <div class="ico" style="background:${PALETTE[i % PALETTE.length]}">${esc(initials(m.nombre))}</div>
        <div class="main"><div class="title">${esc(m.nombre)}</div></div>
        <div class="amt num" style="color:${s.ARS < 0 ? 'var(--bad)' : 'inherit'}">${money(s.ARS)}${s.USD ? `<div class="meta" style="color:${s.USD < 0 ? 'var(--bad)' : 'inherit'}">${money(s.USD, 'USD')}</div>` : ''}</div>${esMio ? `<button class="btn-ajustar" data-act="ajustar-saldo" data-id="${esc(m.id)}">Ajustar</button>` : ''}</div>`; }).join('')}</div>
    </div>
    <div class="card">
      <h2>Por categoría <span class="seg" style="flex:none;padding:3px"><button class="${tipo === 'gasto' ? 'on' : ''}" data-pchart="gasto" style="padding:5px 10px">Gastos</button><button class="${tipo === 'ingreso' ? 'on' : ''}" data-pchart="ingreso" style="padding:5px 10px">Ingresos</button></span></h2>
      ${tipo === 'gasto' ? `<div class="seg" style="margin-bottom:12px">${[['todos', 'Todos'], ['personales', 'Personales'], ['compartidos', 'Compartidos']].map(([k, l]) => `<button class="${S.pGasto === k ? 'on' : ''}" data-pgasto="${k}">${l}</button>`).join('')}</div>` : ''}
      ${rows.length ? donutRows(rows) : `<div class="empty">Sin ${tipo === 'gasto' ? 'gastos' : 'ingresos'} este mes.</div>`}
    </div>
    <div class="card"><h2>Patrimonio</h2>
      <div class="value num" style="font-size:26px;font-weight:800">${patri < 0 ? '−' : ''}${money(Math.abs(patri))}</div>
      <div class="small muted" style="margin-bottom:10px">≈ ${money(dolar() ? patri / dolar() : 0, 'USD')} · dólares a ${money(dolar())}</div>
      <div class="list small">
        <div class="item" style="cursor:default;padding:8px 0"><div class="main">Efectivo y cuentas</div><div class="amt num">${money(liqARS + toARS(liqUSD, 'USD'))}</div></div>
        <div class="item" style="cursor:pointer;padding:8px 0" data-psub="invs"><div class="main">Inversiones</div><div class="amt num">${money(invTot)}</div></div>
        <div class="item" style="cursor:pointer;padding:8px 0" data-psub="deudas"><div class="main">Me deben</div><div class="amt num" style="color:var(--ok)">+${money(meDeben)}</div></div>
        <div class="item" style="cursor:pointer;padding:8px 0" data-psub="deudas"><div class="main">Debo</div><div class="amt num" style="color:var(--bad)">−${money(debo)}</div></div>
      </div>
    </div>`;
}

function itemPersonal(m, esMio, etiqueta = false) {
  const cfg = cfgDe(m.usuario_id);
  const t = m.tipo;
  const cats = t === 'ingreso' ? cfg.cat_ingreso : cfg.cat_gasto;
  const color = t === 'transferencia' ? '#64748b' : t === 'gasto' ? colorCat(m.categoria, m.usuario_id) : t === 'ingreso' ? colorDe(m.categoria, cats) : t === 'inversion' ? '#4f46e5' : '#b45309';
  const letra = t === 'transferencia' ? '⇄' : initials(m.categoria || m.tipo);
  const titulo = t === 'transferencia' ? `${medioNombre(m.usuario_id, m.medio)} → ${medioNombre(m.usuario_id, m.medio_dest)}` : (m.descripcion || m.categoria || t);
  const meta = t === 'transferencia'
    ? `${shortDate(m.fecha)}${m.descripcion ? ' · ' + esc(m.descripcion) : ''}${m.moneda_dest && m.moneda_dest !== m.moneda ? ' · recibiste ' + money(m.monto_dest, m.moneda_dest) : ''}`
    : `${shortDate(m.fecha)}${m.categoria ? ' · ' + esc(m.categoria) : ''}${m.medio ? ' · ' + esc(medioNombre(m.usuario_id, m.medio)) : ''}`;
  const signo = t === 'ingreso' ? '+' : t === 'gasto' ? '−' : '';
  const col = t === 'ingreso' ? 'var(--ok)' : t === 'gasto' ? 'var(--bad)' : 'inherit';
  return `<div class="item" ${esMio ? `data-act="editar-personal" data-id="${m.id}"` : 'style="cursor:default"'}>
    <div class="ico" style="background:${color}">${esc(letra)}</div>
    <div class="main"><div class="title">${esc(titulo)}</div><div class="meta">${etiqueta ? '<span class="pill">Personal</span> ' : ''}${meta}</div></div>
    <div class="amt num" style="color:${etiqueta ? 'inherit' : col}">${etiqueta ? '' : signo}${money(m.monto, m.moneda)}</div></div>`;
}

function personalMovs(uid, esMio) {
  const movs = [
    ...S.personales.filter((m) => m.usuario_id === uid && mesDe(m) === S.mes).map((m) => ({ fecha: m.fecha, creado: m.creado_el, html: () => itemPersonal(m, esMio) })),
    ...gastosDelMes(S.mes).filter((g) => g.pagado_por === uid).map((g) => ({ fecha: g.fecha, creado: g.creado_el, html: () => itemGasto(g, { editable: esMio, etiqueta: true }) })),
    ...pagosDelMes(S.mes).map((p) => ({ fecha: p.fecha, creado: p.creado_el, html: () => itemPago(p, { editable: esMio, uid }) })),
  ].sort(porFecha);
  return `<div class="card">${movs.length ? `<div class="list">${movs.map((m) => m.html()).join('')}</div>` : `<div class="empty">${esMio ? 'Sin movimientos este mes.<br>Tocá + para cargar un gasto, ingreso o transferencia.' : 'No hay movimientos este mes.'}</div>`}</div>`;
}

function personalDeudas(uid, esMio) {
  const dir = S.debtDir;
  const hoy = isoDate(new Date());
  const list = S.deudas.filter((d) => d.usuario_id === uid && d.direccion === dir)
    .sort((a, b) => (pendiente(b) > 0) - (pendiente(a) > 0) || String(a.vence || '9').localeCompare(String(b.vence || '9')));
  const totARS = sum(list.filter((d) => d.moneda === 'ARS'), pendiente);
  const totUSD = sum(list.filter((d) => d.moneda === 'USD'), pendiente);
  const col = dir === 'me_deben' ? 'var(--ok)' : 'var(--bad)';
  return `
    <div class="seg" style="margin-bottom:14px"><button class="${dir === 'me_deben' ? 'on' : ''}" data-ddir="me_deben">Me deben</button><button class="${dir === 'debo' ? 'on' : ''}" data-ddir="debo">Debo</button></div>
    <div class="grid2" style="margin-bottom:14px">
      <div class="stat" style="background:var(--card);box-shadow:var(--shadow)"><div class="label">Pendiente en pesos</div><div class="value num" style="color:${col}">${money(totARS)}</div></div>
      <div class="stat" style="background:var(--card);box-shadow:var(--shadow)"><div class="label">Pendiente en dólares</div><div class="value num" style="color:${col}">${money(totUSD, 'USD')}</div></div>
    </div>
    <div class="card">${list.length ? `<div class="list">${list.map((d) => {
      const p = pendiente(d), done = p <= 0, late = !done && d.vence && d.vence < hoy;
      const prog = num(d.monto) ? Math.min(1, num(d.pagado) / num(d.monto)) : 0;
      return `<div class="item" style="display:block;cursor:${esMio ? 'pointer' : 'default'}" ${esMio ? `data-act="editar-deuda" data-id="${d.id}"` : ''}>
        <div class="row"><div class="main" style="min-width:0"><div class="title">${esc(d.persona)}</div><div class="meta">${d.concepto ? esc(d.concepto) + ' · ' : ''}desde ${shortDate(d.fecha)}${d.vence ? ' · vence ' + shortDate(d.vence) : ''}</div></div>
          <div class="amt num">${money(p, d.moneda)}<div><span class="pill ${done ? 'ok' : late ? 'warn' : ''}">${done ? 'Saldada' : late ? 'Vencida' : 'Pendiente'}</span></div></div></div>
        <div class="bar"><i style="width:${prog * 100}%"></i></div>
        <div class="row small muted"><span class="num">${dir === 'me_deben' ? 'Cobrado' : 'Pagado'} ${money(d.pagado, d.moneda)} de ${money(d.monto, d.moneda)}</span>
          ${esMio && !done ? `<button class="btn ghost" style="padding:6px 10px;font-size:13px" data-act="pago-deuda" data-id="${d.id}">${dir === 'me_deben' ? 'Registrar cobro' : 'Registrar pago'}</button>` : ''}</div>
      </div>`; }).join('')}</div>` : `<div class="empty">${dir === 'me_deben' ? 'Nadie te debe plata.' : 'No hay deudas cargadas.'}${esMio ? '<br>Tocá + para agregar una.' : ''}</div>`}</div>`;
}

function personalInvs(uid, esMio) {
  const invs = S.invs.filter((i) => i.usuario_id === uid);
  const act = (i) => num(i.actual ?? i.monto);
  const ars = invs.filter((i) => i.moneda === 'ARS'), usd = invs.filter((i) => i.moneda === 'USD');
  const aA = sum(ars, act), mA = sum(ars, (i) => i.monto), aU = sum(usd, act), mU = sum(usd, (i) => i.monto);
  const tot = aA + toARS(aU, 'USD');
  const gain = (a, m) => (m ? `<span style="color:${a - m >= 0 ? 'var(--ok)' : 'var(--bad)'}">${a - m >= 0 ? '+' : ''}${((a - m) / m * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })}%</span>` : '');
  const cfg = cfgDe(uid);
  const byTipo = {}; invs.forEach((i) => { const k = i.tipo || 'Otro'; byTipo[k] = (byTipo[k] || 0) + toARS(act(i), i.moneda); });
  const tipoRows = Object.entries(byTipo).map(([nombre, v]) => ({ nombre, v, color: colorDe(nombre, cfg.tipos_inv) })).sort((a, b) => b.v - a.v);
  return `
    <div class="grid2" style="margin-bottom:14px">
      <div class="stat" style="background:var(--card);box-shadow:var(--shadow)"><div class="label">En pesos</div><div class="value num">${money(aA)}</div><div class="small muted">${gain(aA, mA)}</div></div>
      <div class="stat" style="background:var(--card);box-shadow:var(--shadow)"><div class="label">En dólares</div><div class="value num">${money(aU, 'USD')}</div><div class="small muted">${gain(aU, mU)}</div></div>
    </div>
    <div class="card"><div class="row"><span class="muted small">Total invertido en pesos</span><strong class="num" style="font-size:20px">${money(tot)}</strong></div>
      <div class="small muted">≈ ${money(dolar() ? tot / dolar() : 0, 'USD')}</div></div>
    ${tipoRows.length ? `<div class="card"><h2>Por tipo</h2>${donutRows(tipoRows)}</div>` : ''}
    <div class="card"><h2>Mis inversiones</h2>${invs.length ? `<div class="list">${[...invs].sort((a, b) => toARS(act(b), b.moneda) - toARS(act(a), a.moneda)).map((i) => `<div class="item" ${esMio ? `data-act="editar-inv" data-id="${i.id}"` : 'style="cursor:default"'}>
      <div class="ico" style="background:${colorDe(i.tipo, cfg.tipos_inv)}">${esc(initials(i.ticker || i.nombre))}</div>
      <div class="main"><div class="title">${esc(i.nombre)}</div><div class="meta">${i.cantidad ? fmtCant.format(i.cantidad) + (i.tipo === 'FCI' ? ' cuotapartes' : ' u.') + ' · ' : ''}${esc(i.tipo || '')}${i.lugar ? ' · ' + esc(i.lugar) : ''} · al ${shortDate(i.actualizado || i.fecha)}</div></div>
      <div class="amt num">${money(act(i), i.moneda)}<div class="meta">${gain(act(i), num(i.monto))}</div></div></div>`).join('')}</div>` : `<div class="empty">Sin inversiones cargadas.${esMio ? '<br>Tocá + para agregar una.' : ''}</div>`}</div>`;
}

function itemRec(r) {
  const vencido = r.fecha < isoDate(new Date());
  return `<div class="item" data-act="editar-rec" data-id="${r.id}">
    <div class="ico" style="background:${vencido ? '#dc2626' : '#f59e0b'}">${r.privado ? '🔒' : '⏰'}</div>
    <div class="main"><div class="title">${esc(r.titulo)}</div><div class="meta">${shortDate(r.fecha)}${r.mensual ? ' · todos los meses' : ''}${r.privado ? ' · privado' : ''}${vencido ? ' · vencido' : ''}</div></div>
    <div class="amt num">${r.monto ? money(r.monto) : ''}</div>
  </div>`;
}

// ---------- Sheets (formularios) ----------
const sheetRoot = document.getElementById('sheet-root');
function openSheet(title, body, onSubmit, extra = {}) {
  sheetRoot.innerHTML = `<div class="backdrop"><form class="sheet" novalidate><div class="grab"></div><h3>${esc(title)}</h3>${body}
    <div class="err" hidden></div>
    <button class="btn block" type="submit">${esc(extra.submitLabel || 'Guardar')}</button>
    ${extra.onDelete ? `<button class="btn danger block" type="button" data-del style="margin-top:8px">${esc(extra.deleteLabel || 'Eliminar')}</button>` : ''}
    ${extra.extraButtons || ''}
    <button class="btn ghost block" type="button" data-close style="margin-top:8px">Cancelar</button></form></div>`;
  const bd = sheetRoot.querySelector('.backdrop'), form = bd.querySelector('form'), err = bd.querySelector('.err');
  const close = () => { sheetRoot.innerHTML = ''; render(); };
  bd.addEventListener('click', (e) => { if (e.target === bd || e.target.closest('[data-close]')) close(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(form));
    form.querySelectorAll('input[type=checkbox]').forEach((c) => (fd[c.name] = c.checked));
    const btn = form.querySelector('[type=submit]'); btn.disabled = true; err.hidden = true;
    try {
      const msg = await onSubmit(fd, form);
      if (msg) { err.textContent = msg; err.hidden = false; btn.disabled = false; return; }
      sheetRoot.innerHTML = '';
    } catch (ex) { err.textContent = ex.message; err.hidden = false; btn.disabled = false; }
  });
  if (extra.onDelete) form.querySelector('[data-del]').addEventListener('click', async () => {
    if (!confirm('¿Seguro que querés eliminarlo?')) return;
    if (extra.mesesAfectados && !confirmarSaldados(extra.mesesAfectados)) return;
    sheetRoot.innerHTML = ''; await extra.onDelete();
  });
  if (extra.onMount) extra.onMount(form);
  const first = form.querySelector('input:not([type=hidden]):not([type=checkbox]),select');
  if (first && matchMedia('(min-width:700px)').matches) first.focus();
}

const field = (label, html) => `<div class="field"><label>${esc(label)}</label>${html}</div>`;
const inp = (name, value = '', attrs = '') => `<input class="input" name="${name}" value="${esc(value)}" ${attrs}>`;
const money_inp = (name, value = '') => inp(name, value, 'type="number" inputmode="decimal" step="0.01" min="0" placeholder="0"');
const sel = (name, opts, value) => `<select class="input" name="${name}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;


// Solo para meses anteriores a enero 2027, que usan la tabla vieja
function sheetIngresoViejo() {
  const ing = S.ingresos.find((i) => i.mes.slice(0, 7) === S.mes && i.usuario_id === S.me.id);
  const body = `<p class="small muted" style="margin-top:-6px">Ingresos de ${esc(monthName(S.mes))}. ${S.other ? esc(S.other.nombre) + ' los va a ver, pero no puede modificarlos.' : ''}</p>`
    + field('Sueldo', money_inp('sueldo', ing?.sueldo ?? '')) + field('Extras', money_inp('extras', ing?.extras ?? ''));
  openSheet('Mis ingresos', body, async (fd) => {
    if (!confirmarSaldados([S.mes])) return FRENADO;
    const row = { usuario_id: S.me.id, mes: `${S.mes}-01`, sueldo: num(fd.sueldo), extras: num(fd.extras) };
    if (!await run(sb.from('ingresos').upsert(row, { onConflict: 'usuario_id,mes' }), 'Ingresos guardados')) return NO_GUARDO;
  });
}

// ---- Piezas comunes: mes y cuentas ----
function selMes(name, value) {
  const desde = [value, addMonths(S.mes, -6), addMonths(ym(new Date()), -6)].sort()[0];
  const hasta = [value, addMonths(S.mes, 2), addMonths(ym(new Date()), 2)].sort()[2];
  const ops = []; for (let m = desde; m <= hasta; m = addMonths(m, 1)) ops.push([m, monthName(m)]);
  return sel(name, ops, value);
}
// El mes sigue a la fecha hasta que la persona lo elige a mano
function enlazarMes(form, nFecha, nMes) {
  const f = form.querySelector(`[name=${nFecha}]`), m = form.querySelector(`[name=${nMes}]`);
  let aMano = m.value !== f.value.slice(0, 7);
  m.addEventListener('change', () => { aMano = true; });
  f.addEventListener('change', () => {
    const v = f.value.slice(0, 7); if (aMano || !v) return;
    if (![...m.options].some((o) => o.value === v)) m.add(new Option(monthName(v), v));
    m.value = v;
  });
}
const SIN_CUENTA = ['', 'Sin indicar (no mueve saldos)'];
const opcCuentas = (uid, val) => { const l = cfgDe(uid).medios.map((x) => [x.id, x.nombre]); if (val && !l.some(([id]) => id === val)) l.push([val, medioNombre(uid, val)]); return [...l, SIN_CUENTA]; };
const ponerOpciones = (el, ops, val) => { el.innerHTML = ops.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); el.value = ops.some(([v]) => v === val) ? val : ops[0][0]; };
const cuentaInicial = () => { const u = recordado('cuenta'), l = cfgDe(S.me.id).medios; return l.some((x) => x.id === u) ? u : l[0]?.id || ''; };
const fechaInicial = () => (S.mes >= ym(new Date()) ? isoDate(new Date()) : `${S.mes}-01`);
const MONEDAS = [['ARS', 'Pesos'], ['USD', 'Dólares']];

// ---- Cargar: un solo formulario para gastos, ingresos y transferencias ----
// g = gasto compartido existente; m = movimiento personal existente
function sheetCargar({ g = null, m = null, tipo = 'gasto' } = {}) {
  const cfg = cfgDe(S.me.id), nuevo = !g && !m, orig = g || m;
  const personas = [S.me, S.other].filter(Boolean);
  const st = { tipo: m ? (['ingreso', 'transferencia'].includes(m.tipo) ? m.tipo : 'gasto') : g ? 'gasto' : tipo,
    ambito: g ? 'compartido' : m ? 'personal' : recordado('ambito') === 'personal' ? 'personal' : 'compartido' };
  const puedePersonal = !g || g.pagado_por === S.me.id;
  const fecha = orig?.fecha || fechaInicial(), mes = orig ? mesDe(orig) : S.mes;
  const mg = m && st.tipo === 'gasto' ? m : null, mi = m && st.tipo === 'ingreso' ? m : null, mt = m && st.tipo === 'transferencia' ? m : null;
  const catsComp = S.cats.filter((c) => c.activa || c.id === g?.categoria_id).map((c) => [c.id, c.nombre]);
  const catsPers = [...new Set([...cfg.cat_gasto, ...(mg?.categoria ? [mg.categoria] : [])])].map((c) => [c, c]);
  const ELEGIR = ['', 'Elegí una categoría'];
  const pagador = g?.pagado_por || S.me.id;
  const fechaMes = (pre, l) => `<div class="grid2">${field(l, inp(pre + '_fecha', fecha, 'type="date" required'))}${field('Cuenta para el mes', selMes(pre + '_mes', mes))}</div>`;

  const bloqueGasto = `<div data-tipo="gasto">
    <div class="big2"><button type="button" data-ambito="compartido">Compartido<span>Se divide entre los dos</span></button>
      <button type="button" data-ambito="personal" ${puedePersonal ? '' : 'disabled'}>Personal<span>${puedePersonal ? 'Solo mío' : `Lo pagó ${esc(nombre(g.pagado_por))}`}</span></button></div>
    <div class="monto-mon">${field('Monto', money_inp('g_monto', g?.monto ?? mg?.monto ?? ''))}<div data-ver="personal">${field('Moneda', sel('g_moneda', MONEDAS, mg?.moneda || 'ARS'))}</div></div>
    <p class="small aviso-usd" data-usd hidden></p>
    ${field('Descripción', inp('g_desc', g?.descripcion ?? mg?.descripcion ?? '', 'placeholder="Ej: Supermercado Vea"'))}
    <div data-ver="compartido">${field('Categoría', sel('g_catc', [...(g?.categoria_id ? [] : [ELEGIR]), ...catsComp], g?.categoria_id || ''))}</div>
    <div data-ver="personal">${field('Categoría', sel('g_catp', [...(mg?.categoria ? [] : [ELEGIR]), ...catsPers], mg?.categoria || ''))}</div>
    ${fechaMes('g', 'Fecha')}
    <div data-ver="compartido"><div class="grid2">${field('¿Quién pagó?', sel('g_quien', personas.map((p) => [p.id, p.nombre]), pagador))}
      ${field('¿Cómo se divide?', sel('g_div', [['proporcional', 'Proporcional'], ...personas.map((p) => [`uno:${p.id}`, `100% de ${p.nombre}`])], g?.division === 'de_uno' ? `uno:${g.corresponde_a}` : 'proporcional'))}</div></div>
    <div class="field"><label data-lcuenta>¿Con qué cuenta se pagó?</label><select class="input" name="g_medio"></select></div></div>`;

  const bloqueIngreso = `<div data-tipo="ingreso">${fechaMes('i', 'Fecha de cobro')}
    <p class="small muted" data-iviejo hidden>La proporción de ese mes usa los ingresos cargados con la versión anterior. Este ingreso se va a ver solo en Personal.</p>
    <div data-renglones></div>
    ${mi ? '' : '<button class="btn ghost block" type="button" data-masrenglon style="margin-bottom:12px;color:var(--brand)">+ Agregar otro renglón</button>'}
    <div class="row" style="margin-bottom:14px"><span class="muted">Total</span><strong class="num" style="font-size:20px" data-itotal></strong></div></div>`;
  const renglon = (x = {}) => {
    const cats = [...new Set([...cfg.cat_ingreso, ...(x.categoria ? [x.categoria] : [])])];
    return `<div class="caja" data-renglon><div class="grid2">${field('Concepto', sel('', cats.map((c) => [c, c]), x.categoria || cats[0]).replace('name=""', 'data-r="cat"'))}
      ${field('Entró en', sel('', opcCuentas(S.me.id, x.medio), x.id ? x.medio || '' : cuentaInicial()).replace('name=""', 'data-r="medio"'))}</div>
      <div class="grid2">${field('Monto', money_inp('', x.monto ?? '').replace('name=""', 'data-r="monto"'))}${field('Moneda', sel('', MONEDAS, x.moneda || 'ARS').replace('name=""', 'data-r="moneda"'))}</div>
      <div data-r="detbox">${field('Detalle (opcional)', inp('', x.descripcion || '').replace('name=""', 'data-r="det"'))}</div>
      <div class="row"><label class="check" style="margin:0"><input type="checkbox" data-r="prop"> Cuenta para la proporción</label>${mi ? '' : '<button class="link-rojo" type="button" data-quitar>Quitar</button>'}</div></div>`;
  };

  const bloqueTransf = `<div data-tipo="transferencia">
    <div class="monto-mon">${field('Monto', money_inp('t_monto', mt?.monto ?? ''))}${field('Moneda', sel('t_moneda', MONEDAS, mt?.moneda || 'ARS'))}</div>
    <div class="grid2">${field('Desde', sel('t_medio', cfg.medios.map((x) => [x.id, x.nombre]), mt?.medio || cfg.medios[0]?.id))}${field('Hacia', sel('t_dest', cfg.medios.map((x) => [x.id, x.nombre]), mt?.medio_dest || cfg.medios[1]?.id || cfg.medios[0]?.id))}</div>
    <div class="grid2">${field('Recibo en', sel('t_moneda_dest', MONEDAS, mt?.moneda_dest || mt?.moneda || 'ARS'))}${field('Monto recibido', inp('t_monto_dest', mt?.monto_dest ?? '', 'type="number" inputmode="decimal" step="0.01" min="0" placeholder="Igual al enviado"'))}</div>
    <p class="small muted" style="margin:-4px 0 12px">Para comprar dólares: enviás pesos y recibís dólares.</p>
    ${fechaMes('t', 'Fecha')}${field('Detalle (opcional)', inp('t_desc', mt?.descripcion || ''))}</div>`;

  const body = (g ? '' : `<div class="seg" style="margin-bottom:14px">${[['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['transferencia', 'Transferencia']].map(([k, l]) => `<button type="button" data-settipo="${k}">${l}</button>`).join('')}</div>
    <p class="small muted" data-tipo="transferencia" style="margin:-6px 0 12px">Entre mis cuentas. No es gasto ni ingreso.</p>`) + bloqueGasto + bloqueIngreso + bloqueTransf;

  // Qué cambia en el balance de cada mes, para avisar si ya estaba saldado
  const afecta = { gasto: (x) => [num(x.monto), mesDe(x), x.pagado_por, x.division, x.corresponde_a || ''].join('|'), ingreso: (x) => [num(x.monto), x.moneda, mesDe(x), !!x.cuenta_proporcion].join('|') };
  const mesesG = g ? [mesDe(g)] : [];
  const mesesI = mi?.cuenta_proporcion && !esViejo(mesDe(mi)) ? [mesDe(mi)] : [];
  const listo = async (promesa, msg, mesFinal) => (await run(promesa, mesFinal !== S.mes ? `${msg} en ${monthName(mesFinal).toLowerCase()}` : msg)) ? undefined : NO_GUARDO;

  const guardarGasto = async (fd) => {
    const monto = num(fd.g_monto), desc = fd.g_desc.trim(), comp = st.ambito === 'compartido';
    if (monto <= 0) return 'El monto tiene que ser mayor a 0.';
    if (comp && !desc) return 'Poné una descripción.';
    if (comp ? !fd.g_catc : !fd.g_catp) return 'Elegí una categoría.';
    if (!fd.g_fecha) return 'Poné la fecha.';
    const comun = { fecha: fd.g_fecha, mes: `${fd.g_mes}-01`, descripcion: desc || null, monto, medio: fd.g_medio || null };
    if (comp) {
      const uno = fd.g_div.startsWith('uno:');
      const row = { ...comun, categoria_id: fd.g_catc, pagado_por: fd.g_quien, division: uno ? 'de_uno' : 'proporcional', corresponde_a: uno ? fd.g_div.slice(4) : null };
      if (m && row.pagado_por !== S.me.id) return 'Para pasarlo a compartido, quien pagó tenés que ser vos.';
      if (!(g && afecta.gasto(g) === afecta.gasto(row)) && !confirmarSaldados([...mesesG, fd.g_mes])) return FRENADO;
      if (nuevo) { recordar('ambito', 'compartido'); if (row.pagado_por === S.me.id && row.medio) recordar('cuenta', row.medio); }
      if (m) return listo(sb.rpc('pasar_a_compartido', { p_id: m.id, p_fecha: row.fecha, p_mes: row.mes, p_descripcion: row.descripcion, p_monto: monto, p_categoria_id: row.categoria_id, p_medio: row.medio, p_division: row.division, p_corresponde_a: row.corresponde_a }), 'Pasó a compartido', fd.g_mes);
      return listo(g ? sb.from('gastos').update(row).eq('id', g.id) : sb.from('gastos').insert(row), g ? 'Gasto actualizado' : 'Gasto compartido cargado', fd.g_mes);
    }
    if (g) {
      if (!confirmarSaldados(mesesG)) return FRENADO;
      return listo(sb.rpc('pasar_a_personal', { p_id: g.id, p_fecha: comun.fecha, p_mes: comun.mes, p_descripcion: comun.descripcion, p_monto: monto, p_moneda: fd.g_moneda, p_categoria: fd.g_catp, p_medio: comun.medio }), 'Pasó a personal', fd.g_mes);
    }
    if (!confirmarSaldados(mesesI)) return FRENADO;
    const row = { ...comun, tipo: 'gasto', moneda: fd.g_moneda, categoria: fd.g_catp, medio_dest: null, moneda_dest: null, monto_dest: null };
    if (nuevo) { recordar('ambito', 'personal'); if (row.medio) recordar('cuenta', row.medio); }
    return listo(m ? sb.from('movimientos_personales').update(row).eq('id', m.id) : sb.from('movimientos_personales').insert(row), m ? 'Gasto actualizado' : 'Gasto personal cargado', fd.g_mes);
  };

  const leerRenglones = (form) => [...form.querySelectorAll('[data-renglon]')].map((el) => { const r = (k) => el.querySelector(`[data-r=${k}]`); return { categoria: r('cat').value, medio: r('medio').value || null, monto: num(r('monto').value), moneda: r('moneda').value, descripcion: r('det').value.trim() || null, cuenta_proporcion: r('prop').checked }; });
  const guardarIngreso = async (fd, form) => {
    if (!fd.i_fecha) return 'Poné la fecha de cobro.';
    const rs = leerRenglones(form);
    if (rs.some((r) => r.monto <= 0)) return rs.length > 1 ? 'Cada renglón necesita un monto. Si sobra uno, tocá Quitar.' : 'El monto tiene que ser mayor a 0.';
    const rows = rs.map((r) => ({ ...r, tipo: 'ingreso', fecha: fd.i_fecha, mes: `${fd.i_mes}-01`, medio_dest: null, moneda_dest: null, monto_dest: null }));
    const igual = mi && afecta.ingreso(mi) === afecta.ingreso(rows[0]);
    const tocaMes = rows.some((r) => r.cuenta_proporcion) && !esViejo(fd.i_mes) ? [fd.i_mes] : [];
    if (!igual && !confirmarSaldados([...mesesI, ...tocaMes])) return FRENADO;
    return listo(m ? sb.from('movimientos_personales').update(rows[0]).eq('id', m.id) : sb.from('movimientos_personales').insert(rows), m ? 'Ingreso actualizado' : rows.length > 1 ? `${rows.length} ingresos cargados` : 'Ingreso cargado', fd.i_mes);
  };

  const guardarTransf = async (fd) => {
    const monto = num(fd.t_monto);
    if (monto <= 0) return 'El monto tiene que ser mayor a 0.';
    if (!fd.t_fecha) return 'Poné la fecha.';
    if (fd.t_medio === fd.t_dest && fd.t_moneda === fd.t_moneda_dest) return 'Elegí otra cuenta o moneda de destino.';
    if (fd.t_moneda !== fd.t_moneda_dest && !(num(fd.t_monto_dest) > 0)) return 'Poné cuánto recibiste.';
    if (!confirmarSaldados(mesesI)) return FRENADO;
    const row = { tipo: 'transferencia', fecha: fd.t_fecha, mes: `${fd.t_mes}-01`, monto, moneda: fd.t_moneda, medio: fd.t_medio, medio_dest: fd.t_dest, moneda_dest: fd.t_moneda_dest,
      monto_dest: fd.t_monto_dest ? num(fd.t_monto_dest) : monto, categoria: null, descripcion: fd.t_desc.trim() || null };
    return listo(m ? sb.from('movimientos_personales').update(row).eq('id', m.id) : sb.from('movimientos_personales').insert(row), 'Transferencia guardada', fd.t_mes);
  };

  const titulo = nuevo ? 'Cargar' : g ? 'Editar gasto' : { gasto: 'Editar gasto', ingreso: 'Editar ingreso', transferencia: 'Editar transferencia' }[st.tipo];
  openSheet(titulo, body, (fd, form) => ({ gasto: guardarGasto, ingreso: guardarIngreso, transferencia: guardarTransf })[st.tipo](fd, form), {
    ...(nuevo ? {} : { mesesAfectados: g ? mesesG : mesesI, onDelete: () => run(sb.from(g ? 'gastos' : 'movimientos_personales').delete().eq('id', orig.id), 'Eliminado') }),
    onMount: (form) => {
      const $ = (n) => form.querySelector(`[name=${n}]`), usd = form.querySelector('[data-usd]');
      const cuentas = (val) => {
        const quien = st.ambito === 'compartido' ? $('g_quien').value : S.me.id;
        ponerOpciones($('g_medio'), opcCuentas(quien, val), val ?? (quien === S.me.id ? cuentaInicial() : ''));
        form.querySelector('[data-lcuenta]').textContent = `¿Con qué cuenta se pagó?${quien === S.me.id ? '' : ` (cuentas de ${nombre(quien)})`}`;
      };
      const ver = () => {
        form.querySelectorAll('[data-tipo]').forEach((el) => (el.hidden = el.dataset.tipo !== st.tipo));
        form.querySelectorAll('[data-settipo]').forEach((el) => el.classList.toggle('on', el.dataset.settipo === st.tipo));
        form.querySelectorAll('[data-ver]').forEach((el) => (el.hidden = el.dataset.ver !== st.ambito));
        form.querySelectorAll('[data-ambito]').forEach((el) => { el.classList.toggle('on', el.dataset.ambito === st.ambito); el.setAttribute('aria-pressed', el.dataset.ambito === st.ambito); });
        form.querySelector('.monto-mon').classList.toggle('solo', st.ambito === 'compartido');
      };
      form.querySelectorAll('[data-settipo]').forEach((b) => b.addEventListener('click', () => { st.tipo = b.dataset.settipo; ver(); }));
      let enUsd = null;
      form.querySelectorAll('[data-ambito]').forEach((b) => b.addEventListener('click', () => {
        if (st.ambito === b.dataset.ambito) return;
        const antes = $('g_medio').value; st.ambito = b.dataset.ambito;
        // misma categoría del otro lado si existe con el mismo nombre
        const [de, a] = st.ambito === 'compartido' ? [$('g_catp'), $('g_catc')] : [$('g_catc'), $('g_catp')];
        const nom = de.value ? de.selectedOptions[0].textContent : '';
        const op = [...a.options].find((o) => o.value && o.textContent === nom);
        if (op) a.value = op.value;
        else if (nom) { if (!a.querySelector('option[value=""]')) a.insertBefore(new Option(ELEGIR[1], ''), a.firstChild); a.value = ''; }
        // los compartidos van siempre en pesos
        if (st.ambito === 'compartido') {
          if ($('g_moneda').value === 'USD' && num($('g_monto').value) > 0) {
            const cot = num(mg?.cotizacion) || dolar(); enUsd = $('g_monto').value;
            $('g_monto').value = Math.round(num(enUsd) * cot * 100) / 100;
            usd.textContent = `Eran ${money(enUsd, 'USD')}. Los compartidos van en pesos: lo pasé a ${money(cot)} por dólar. Revisá el monto.`; usd.hidden = false;
          }
          $('g_quien').value = S.me.id;
        } else if (enUsd !== null) { $('g_monto').value = enUsd; enUsd = null; usd.hidden = true; }
        cuentas(antes); ver();
      }));
      $('g_quien').addEventListener('change', () => cuentas());
      cuentas(orig && st.tipo === 'gasto' ? orig.medio || '' : undefined);
      // ingresos
      const caja = form.querySelector('[data-renglones]');
      const total = () => {
        const rs = leerRenglones(form), viejo = esViejo($('i_mes').value);
        form.querySelector('[data-itotal]').textContent = money(sum(rs, (r) => (r.moneda === 'USD' ? r.monto * (num(mi?.cotizacion) || dolar()) : r.monto)));
        form.querySelector('[data-iviejo]').hidden = !viejo;
        caja.querySelectorAll('[data-r=prop]').forEach((c) => (c.closest('label').style.visibility = viejo ? 'hidden' : ''));
        caja.querySelectorAll('[data-quitar]').forEach((q) => (q.hidden = rs.length < 2));
      };
      const agregar = (x) => {
        caja.insertAdjacentHTML('beforeend', renglon(x));
        const el = caja.lastElementChild, c = el.querySelector('[data-r=cat]'), p = el.querySelector('[data-r=prop]'), det = el.querySelector('[data-r=detbox]');
        const porCat = () => { p.checked = CUENTAN.includes(c.value); det.hidden = CUENTAN.includes(c.value) && !x?.descripcion; };
        porCat(); if (x) p.checked = !!x.cuenta_proporcion;
        c.addEventListener('change', porCat);
        el.querySelector('[data-quitar]')?.addEventListener('click', () => { el.remove(); total(); });
        total();
      };
      caja.addEventListener('input', total); $('i_mes').addEventListener('change', total); $('i_fecha').addEventListener('change', () => setTimeout(total));
      agregar(mi || undefined);
      form.querySelector('[data-masrenglon]')?.addEventListener('click', () => agregar());
      ['g', 'i', 't'].forEach((x) => enlazarMes(form, x + '_fecha', x + '_mes'));
      ver();
    },
  });
}

function sheetPago(p) {
  if (!S.other) return toast('Falta que tu pareja inicie sesión.');
  const nuevo = !p, personas = [S.me, S.other];
  const deuda = (mes) => { const n = saldo(mes).neto; return { de: n > 0 ? S.other.id : S.me.id, monto: Math.abs(n) >= 1 ? Math.abs(n) : '' }; };
  const d = deuda(S.mes);
  p = p || { fecha: isoDate(new Date()), mes: `${S.mes}-01`, de_usuario: d.de, monto: d.monto, metodo: 'transferencia', nota: '' };
  const parte = (n, monto) => `${field('Monto', money_inp('monto' + n, monto))}<div class="grid2"><div class="field"><label data-lde></label><select class="input" name="de${n}"></select></div><div class="field"><label data-la></label><select class="input" name="a${n}"></select></div></div>`;
  const metodos = [['transferencia', 'Transferencia'], ['efectivo', 'Efectivo'], ...(nuevo || p.metodo === 'ambos' ? [['ambos', nuevo ? 'Parte en efectivo y parte por transferencia' : 'Ambos']] : [])];
  const body = field('¿Qué mes salda?', selMes('mes', mesDe(p)))
    + '<p class="small muted" data-falta style="margin:-4px 0 12px"></p>'
    + field('¿Quién paga?', sel('de_usuario', personas.map((x) => [x.id, `${x.nombre} le paga a ${personas.find((y) => y.id !== x.id).nombre}`]), p.de_usuario))
    + field('Método', sel('metodo', metodos, p.metodo))
    + `<div data-p1><div class="small" data-t1 style="font-weight:650;margin-bottom:8px">En efectivo</div>${parte(1, p.monto)}</div>`
    + `<div data-p2><div class="small" style="font-weight:650;margin-bottom:8px">Por transferencia</div>${parte(2, '')}</div>`
    + `<div class="grid2">${field('Fecha del pago', inp('fecha', p.fecha, 'type="date"'))}${field('Nota (opcional)', inp('nota', p.nota || ''))}</div>`;
  openSheet(nuevo ? 'Registrar pago' : 'Editar pago', body, async (fd) => {
    if (!fd.fecha) return 'Poné la fecha.';
    const a_usuario = personas.find((x) => x.id !== fd.de_usuario).id;
    const fila = (n, metodo) => ({ de_usuario: fd.de_usuario, a_usuario, monto: num(fd['monto' + n]), fecha: fd.fecha, mes: `${fd.mes}-01`, metodo, nota: fd.nota.trim() || null, medio_de: fd['de' + n] || null, medio_a: fd['a' + n] || null });
    const rows = nuevo && fd.metodo === 'ambos' ? [fila(1, 'efectivo'), fila(2, 'transferencia')] : [fila(1, fd.metodo)];
    if (rows.some((r) => r.monto <= 0)) return rows.length > 1 ? 'Poné el monto de las dos partes.' : 'El monto tiene que ser mayor a 0.';
    const igual = !nuevo && num(p.monto) === rows[0].monto && mesDe(p) === fd.mes && p.de_usuario === fd.de_usuario;
    if (!igual && !confirmarSaldados([...(nuevo ? [] : [mesDe(p)]), fd.mes])) return FRENADO;
    if (!await run(nuevo ? sb.from('pagos_balance').insert(rows) : sb.from('pagos_balance').update(rows[0]).eq('id', p.id), `Pago guardado en ${monthName(fd.mes).toLowerCase()}`)) return NO_GUARDO;
  }, {
    ...(nuevo ? {} : { mesesAfectados: [mesDe(p)], onDelete: () => run(sb.from('pagos_balance').delete().eq('id', p.id), 'Pago eliminado') }),
    onMount: (form) => {
      const $ = (n) => form.querySelector(`[name=${n}]`);
      let tocado = !nuevo;
      const sugerida = (uid, metodo) => { const l = cfgDe(uid).medios.map((x) => x.id); return metodo === 'efectivo' ? (l.includes('efectivo') ? 'efectivo' : '') : l.includes('banco') ? 'banco' : l.find((x) => x !== 'efectivo') || ''; };
      const cuentas = (inicio) => {
        const de = $('de_usuario').value, a = personas.find((x) => x.id !== de).id, ambos = nuevo && $('metodo').value === 'ambos';
        form.querySelector('[data-p2]').hidden = !ambos; form.querySelector('[data-t1]').hidden = !ambos;
        form.querySelectorAll('[data-lde]').forEach((l) => (l.textContent = `Sale de (${nombre(de)})`));
        form.querySelectorAll('[data-la]').forEach((l) => (l.textContent = `Entra en (${nombre(a)})`));
        [[1, ambos ? 'efectivo' : $('metodo').value], [2, 'transferencia']].forEach(([n, met]) => {
          const v = (uid, previo) => (inicio && !nuevo ? previo || '' : met === 'ambos' ? '' : sugerida(uid, met));
          ponerOpciones($('de' + n), opcCuentas(de, v(de, p.medio_de)), v(de, p.medio_de));
          ponerOpciones($('a' + n), opcCuentas(a, v(a, p.medio_a)), v(a, p.medio_a));
        });
      };
      const porMes = () => {
        const x = deuda($('mes').value), n = saldo($('mes').value).neto;
        form.querySelector('[data-falta]').textContent = !proporcion($('mes').value) ? 'A ese mes le falta la proporción.' : x.monto ? `${quienDebe(n)} ${money(Math.abs(n))}` : 'Ese mes ya está saldado.';
        if (!tocado) { $('monto1').value = x.monto; $('de_usuario').value = x.de; cuentas(); }
      };
      $('mes').addEventListener('change', porMes);
      ['monto1', 'monto2'].forEach((n) => $(n).addEventListener('input', () => { tocado = true; }));
      $('de_usuario').addEventListener('change', () => { tocado = true; cuentas(); });
      $('metodo').addEventListener('change', () => cuentas());
      cuentas(true); porMes();
    },
  });
}

function sheetFondo(f) {
  const nuevo = !f; f = f || { nombre: '', objetivo: '', fecha_objetivo: '' };
  const body = field('Nombre', inp('nombre', f.nombre, 'placeholder="Ej: Vacaciones"'))
    + `<div class="grid2">${field('Objetivo (opcional)', money_inp('objetivo', f.objetivo ?? ''))}${field('Para cuándo', inp('fecha_objetivo', f.fecha_objetivo || '', 'type="date"'))}</div>`;
  openSheet(nuevo ? 'Nuevo fondo' : 'Editar fondo', body, async (fd) => {
    if (!fd.nombre.trim()) return 'Poné un nombre.';
    const row = { nombre: fd.nombre.trim(), objetivo: fd.objetivo ? num(fd.objetivo) : null, fecha_objetivo: fd.fecha_objetivo || null };
    await run(nuevo ? sb.from('fondos').insert(row) : sb.from('fondos').update(row).eq('id', f.id), 'Fondo guardado');
  }, nuevo ? {} : { onDelete: () => run(sb.from('fondos').delete().eq('id', f.id), 'Fondo eliminado'), deleteLabel: 'Eliminar fondo y sus aportes' });
}

function sheetAporte(fondoId, retiro = false) {
  if (!S.fondos.length) return sheetFondo();
  const body = field('Fondo', sel('fondo_id', S.fondos.map((f) => [f.id, f.nombre]), fondoId || S.fondos[0].id))
    + `<div class="grid2">${field(retiro ? 'Monto a retirar' : 'Monto a aportar', money_inp('monto'))}${field('Fecha', inp('fecha', isoDate(new Date()), 'type="date"'))}</div>`;
  openSheet(retiro ? 'Retirar del fondo' : 'Aportar al fondo', body, async (fd) => {
    if (num(fd.monto) <= 0) return 'El monto tiene que ser mayor a 0.';
    await run(sb.from('aportes_fondos').insert({ fondo_id: fd.fondo_id, monto: retiro ? -num(fd.monto) : num(fd.monto), fecha: fd.fecha }), retiro ? 'Retiro registrado' : 'Aporte registrado');
  });
}

function sheetRec(r) {
  const nuevo = !r; r = r || { titulo: '', fecha: isoDate(new Date()), monto: '', privado: false, mensual: false };
  const esMio = nuevo || r.dueno_id === S.me.id;
  const body = field('Qué hay que pagar', inp('titulo', r.titulo, 'placeholder="Ej: Vence la luz"'))
    + `<div class="grid2">${field('Fecha', inp('fecha', r.fecha, 'type="date"'))}${field('Monto (opcional)', money_inp('monto', r.monto ?? ''))}</div>`
    + `<label class="check"><input type="checkbox" name="mensual" ${r.mensual ? 'checked' : ''}> Se repite todos los meses</label>`
    + (esMio ? `<label class="check"><input type="checkbox" name="privado" ${r.privado ? 'checked' : ''}> Privado (solo lo veo yo)</label>` : '');
  const extraButtons = nuevo ? '' : `<button class="btn ghost block" type="button" data-hecho style="margin-top:8px;color:var(--ok)">✓ Marcar como hecho</button>`;
  openSheet(nuevo ? 'Nuevo recordatorio' : 'Recordatorio', body, async (fd) => {
    if (!fd.titulo.trim()) return 'Escribí qué hay que pagar.';
    const row = { titulo: fd.titulo.trim(), fecha: fd.fecha, monto: fd.monto ? num(fd.monto) : null, mensual: !!fd.mensual, ...(esMio ? { privado: !!fd.privado } : {}) };
    await run(nuevo ? sb.from('recordatorios').insert(row) : sb.from('recordatorios').update(row).eq('id', r.id), 'Recordatorio guardado');
  }, {
    extraButtons,
    ...(nuevo || !esMio ? {} : { onDelete: () => run(sb.from('recordatorios').delete().eq('id', r.id), 'Recordatorio eliminado') }),
    onMount: (form) => form.querySelector('[data-hecho]')?.addEventListener('click', async () => {
      sheetRoot.innerHTML = '';
      if (r.mensual) {
        const [y, m, d] = r.fecha.split('-').map(Number);
        const next = new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()));
        await run(sb.from('recordatorios').update({ fecha: isoDate(next) }).eq('id', r.id), 'Hecho. Pasa al mes que viene');
      } else await run(sb.from('recordatorios').update({ hecho: true }).eq('id', r.id), 'Marcado como hecho');
    }),
  });
}

function sheetDeuda(d) {
  const nuevo = !d;
  d = d || { direccion: S.debtDir, persona: '', concepto: '', monto: '', moneda: 'ARS', fecha: isoDate(new Date()), vence: '' };
  const body = field('Tipo', sel('direccion', [['me_deben', 'Me deben'], ['debo', 'Debo']], d.direccion))
    + field('Persona o entidad', inp('persona', d.persona, 'required placeholder="Ej: Juan, tarjeta Visa"'))
    + `<div class="grid2">${field('Monto total', money_inp('monto', d.monto))}${field('Moneda', sel('moneda', [['ARS', 'Pesos'], ['USD', 'Dólares']], d.moneda))}</div>`
    + field('Concepto (opcional)', inp('concepto', d.concepto || '', 'placeholder="Ej: préstamo, cuotas"'))
    + `<div class="grid2">${field('Fecha', inp('fecha', d.fecha, 'type="date"'))}${field('Vence (opcional)', inp('vence', d.vence || '', 'type="date"'))}</div>`
    + (nuevo ? '' : `<p class="small muted">${d.direccion === 'me_deben' ? 'Cobrado' : 'Pagado'} hasta ahora: ${money(d.pagado, d.moneda)}${(d.pagos || []).length ? ` en ${(d.pagos || []).length} pago(s)` : ''}.</p>`);
  openSheet(nuevo ? 'Nueva deuda' : 'Editar deuda', body, async (fd) => {
    if (!fd.persona.trim()) return 'Poné quién es.';
    if (num(fd.monto) <= 0) return 'El monto tiene que ser mayor a 0.';
    const row = { direccion: fd.direccion, persona: fd.persona.trim(), concepto: fd.concepto?.trim() || null, monto: num(fd.monto), moneda: fd.moneda, fecha: fd.fecha || isoDate(new Date()), vence: fd.vence || null };
    S.debtDir = fd.direccion;
    await run(nuevo ? sb.from('deudas_personales').insert(row) : sb.from('deudas_personales').update(row).eq('id', d.id), 'Deuda guardada');
  }, nuevo ? {} : { onDelete: () => run(sb.from('deudas_personales').delete().eq('id', d.id), 'Deuda eliminada') });
}

function sheetPagoDeuda(d) {
  const cfg = cfgDe(S.me.id);
  const cobro = d.direccion === 'me_deben';
  const p = pendiente(d);
  const body = `<p class="small muted" style="margin-top:-6px">${esc(d.persona)} · pendiente <strong class="num">${money(p, d.moneda)}</strong></p>`
    + field(`Monto (${d.moneda === 'USD' ? 'dólares' : 'pesos'})`, money_inp('monto', p))
    + `<div class="grid2">${field(cobro ? 'Entró en' : 'Pagué con', sel('medio', [['', 'No registrar en una cuenta'], ...cfg.medios.map((m) => [m.id, m.nombre])], cfg.medios[0]?.id))}${field('Fecha', inp('fecha', isoDate(new Date()), 'type="date"'))}</div>`
    + `<p class="small muted">Si elegís una cuenta, también se carga como ${cobro ? 'ingreso (Cobro de deudas)' : 'gasto (Pago de deudas)'} y se actualiza ese saldo.</p>`;
  openSheet(cobro ? 'Registrar cobro' : 'Registrar pago', body, async (fd) => {
    const monto = num(fd.monto);
    if (monto <= 0) return 'El monto tiene que ser mayor a 0.';
    const pagos = [...(d.pagos || []), { fecha: fd.fecha, monto, medio: fd.medio || null }];
    const { error } = await sb.from('deudas_personales').update({ pagado: num(d.pagado) + monto, pagos }).eq('id', d.id);
    if (error) return 'Error: ' + error.message;
    if (fd.medio) {
      await run(sb.from('movimientos_personales').insert({ tipo: cobro ? 'ingreso' : 'gasto', monto, moneda: d.moneda, medio: fd.medio, fecha: fd.fecha,
        categoria: cobro ? 'Cobro de deudas' : 'Pago de deudas', descripcion: d.persona }), cobro ? 'Cobro registrado' : 'Pago registrado');
    } else { toast(cobro ? 'Cobro registrado' : 'Pago registrado'); await loadAll(); render(); }
  });
}

function sheetInversion(i) {
  const nuevo = !i;
  const cfg = cfgDe(S.me.id);
  i = i || { nombre: '', ticker: '', tipo: cfg.tipos_inv[0], lugar: '', moneda: 'ARS', cantidad: '', monto: '', actual: '', fecha: isoDate(new Date()) };
  const tipos = [...cfg.tipos_inv]; if (i.tipo && !tipos.includes(i.tipo)) tipos.push(i.tipo);
  const body = field('Nombre', inp('nombre', i.nombre, 'required placeholder="Ej: CEDEAR Microsoft, Plazo fijo 30 días"'))
    + `<div class="grid2">${field('Tipo', sel('tipo', tipos.map((t) => [t, t]), i.tipo))}${field('Dónde (opcional)', inp('lugar', i.lugar || '', 'placeholder="Ej: Cocos"'))}</div>`
    + `<div class="grid2">${field('Ticker (opcional)', inp('ticker', i.ticker || '', 'placeholder="Ej: MSFT"'))}${field('Cantidad (opcional)', inp('cantidad', i.cantidad ?? '', 'type="number" inputmode="decimal" step="any" min="0"'))}</div>`
    + `<div class="grid2">${field('Monto invertido', money_inp('monto', i.monto))}${field('Moneda', sel('moneda', [['ARS', 'Pesos'], ['USD', 'Dólares']], i.moneda))}</div>`
    + `<div class="grid2">${field('Valor actual', inp('actual', i.actual ?? '', 'type="number" inputmode="decimal" step="0.01" min="0" placeholder="Igual al invertido"'))}${field('Fecha', inp('fecha', i.fecha, 'type="date"'))}</div>`;
  openSheet(nuevo ? 'Nueva inversión' : 'Editar inversión', body, async (fd) => {
    if (!fd.nombre.trim()) return 'Poné un nombre.';
    if (num(fd.monto) <= 0) return 'El monto invertido tiene que ser mayor a 0.';
    const actual = fd.actual === '' ? null : num(fd.actual);
    const row = { nombre: fd.nombre.trim(), tipo: fd.tipo, lugar: fd.lugar?.trim() || null, ticker: fd.ticker?.trim().toUpperCase() || null,
      cantidad: fd.cantidad === '' ? null : num(fd.cantidad), monto: num(fd.monto), moneda: fd.moneda, actual, fecha: fd.fecha || isoDate(new Date()) };
    if (nuevo || actual !== (i.actual == null ? null : num(i.actual))) row.actualizado = isoDate(new Date());
    await run(nuevo ? sb.from('inversiones_personales').insert(row) : sb.from('inversiones_personales').update(row).eq('id', i.id), 'Inversión guardada');
  }, nuevo ? {} : { onDelete: () => run(sb.from('inversiones_personales').delete().eq('id', i.id), 'Inversión eliminada') });
}

// Poner una cuenta en el saldo real. La diferencia se anota sola, según lo que la persona elija.
function sheetAjustarSaldo(id) {
  const cfg = cfgDe(S.me.id), cta = cfg.medios.find((m) => m.id === id);
  if (!cta) return;
  const sal = saldosDe(S.me.id)[id] || { ARS: 0, USD: 0 };
  const usada = (cur) => num(cur === 'USD' ? cta.ini_usd : cta.ini_ars) !== 0;
  let que = null;
  const body = `${field('Moneda', sel('moneda', MONEDAS, 'ARS'))}
    <div class="row caja" style="padding:12px 14px"><span class="muted">La app dice que tenés</span><strong class="num" data-dice></strong></div>
    ${field('¿Cuánto tenés de verdad?', inp('real', '', 'type="number" inputmode="decimal" step="0.01" placeholder="0"'))}
    <div data-dif hidden><p data-texto style="margin:0 0 10px;font-weight:600"></p>
      <div class="big2"><button type="button" data-que="mov"></button><button type="button" data-que="base"></button></div>
      <div data-mes>${field('Anotarlo en el mes', selMes('mes', ym(new Date())))}</div></div>`;
  const dif = (form) => { const v = form.querySelector('[name=real]').value; return v === '' ? null : Math.round((num(v) - sal[form.querySelector('[name=moneda]').value]) * 100) / 100; };
  openSheet(`Ajustar ${cta.nombre}`, body, async (fd, form) => {
    const d = dif(form);
    if (d === null) return 'Escribí cuánto tenés. Si no tenés nada, poné 0.';
    if (!d) return 'Ya coincide: no hay nada que ajustar.';
    if (que === 'base') {
      const k = fd.moneda === 'USD' ? 'ini_usd' : 'ini_ars';
      const medios = cfg.medios.map((m) => (m.id === id ? { ...m, [k]: Math.round((num(m[k]) + d) * 100) / 100 } : m));
      return await run(sb.from('config_personal').upsert({ usuario_id: S.me.id, medios, actualizado_el: new Date().toISOString() }), 'Saldo corregido') ? undefined : NO_GUARDO;
    }
    const gasto = d < 0;
    return await run(sb.from('movimientos_personales').insert({ tipo: gasto ? 'gasto' : 'ingreso', monto: Math.abs(d), moneda: fd.moneda, medio: id, fecha: isoDate(new Date()), mes: `${fd.mes}-01`,
      categoria: gasto ? 'Gastos sin anotar' : 'Otros ingresos', descripcion: gasto ? 'Gastos sin anotar' : 'Ingreso sin anotar', ...(gasto ? {} : { cuenta_proporcion: false }) }), 'Saldo ajustado') ? undefined : NO_GUARDO;
  }, { submitLabel: 'Ajustar saldo', onMount: (form) => {
    const $ = (x) => form.querySelector(x); let signo = '';
    const ver = () => {
      const cur = $('[name=moneda]').value, d = dif(form);
      $('[data-dice]').textContent = `${sal[cur] < 0 ? '−' : ''}${money(Math.abs(sal[cur]), cur)}`;
      $('[data-dif]').hidden = !d; if (!d) return;
      const menos = d < 0;
      if (cur + menos !== signo) { signo = cur + menos; que = menos || usada(cur) ? 'mov' : 'base'; }
      $('[data-texto]').textContent = `Tenés ${money(Math.abs(d), cur)} ${menos ? 'menos' : 'más'} que lo que dice la app. ¿Por qué?`;
      $('[data-que=mov]').innerHTML = menos ? 'Gasté y no lo anoté<span>Suma a tus gastos del mes</span>' : 'Cobré y no lo anoté<span>Suma a tus ingresos, no a la proporción</span>';
      $('[data-que=base]').innerHTML = menos ? 'El saldo estaba mal<span>Solo lo corrige, no es gasto</span>' : 'Ya la tenía de antes<span>No es un ingreso</span>';
      form.querySelectorAll('[data-que]').forEach((b) => { b.classList.toggle('on', b.dataset.que === que); b.setAttribute('aria-pressed', b.dataset.que === que); });
      $('[data-mes]').hidden = que !== 'mov';
    };
    form.querySelectorAll('[data-que]').forEach((b) => b.addEventListener('click', () => { que = b.dataset.que; ver(); }));
    $('[name=real]').addEventListener('input', ver); $('[name=moneda]').addEventListener('change', ver); ver();
  } });
}

function sheetConfigPersonal() {
  const cfg = cfgDe(S.me.id);
  const filas = [...cfg.medios, { id: '', nombre: '', ini_ars: '', ini_usd: '' }];
  const sal = saldosDe(S.me.id);
  const body = `<p class="small muted" style="margin-top:-6px">Para borrar una cuenta, dejá su nombre vacío. Para poner cuánta plata hay en cada una, usá “Ajustar” en Personal.</p>
    <div class="list" style="margin-bottom:12px">${filas.map((m, i) => `<div style="border-top:1px solid var(--line);padding:10px 0">
      <input type="hidden" name="m_id_${i}" value="${esc(m.id)}">
      ${field(m.id ? 'Cuenta' : 'Agregar cuenta (otro banco, billetera…)', inp(`m_nombre_${i}`, m.nombre, m.id ? '' : 'placeholder="Ej: Ualá"'))}
      ${m.id ? `<div class="small muted num">Saldo hoy: ${money(sal[m.id]?.ARS || 0)}${sal[m.id]?.USD ? ' + ' + money(sal[m.id].USD, 'USD') : ''}</div>` : ''}
    </div>`).join('')}</div>`
    + field('Categorías de gastos (una por línea)', `<textarea class="input" name="cat_gasto" rows="6">${esc(cfg.cat_gasto.join('\n'))}</textarea>`)
    + field('Categorías de ingresos (una por línea)', `<textarea class="input" name="cat_ingreso" rows="4">${esc(cfg.cat_ingreso.join('\n'))}</textarea>`)
    + field('Tipos de inversión (uno por línea)', `<textarea class="input" name="tipos_inv" rows="4">${esc(cfg.tipos_inv.join('\n'))}</textarea>`)
    + field('Cotización del dólar manual (opcional)', inp('cot_manual', cfg.cot_manual ?? '', `type="number" inputmode="decimal" step="0.01" placeholder="Vacío = dólar BNA automático (${money(num(S.cot?.venta))})"`));
  openSheet('Mis finanzas: ajustes', body, async (fd) => {
    const usados = new Set(S.personales.filter((x) => x.usuario_id === S.me.id).flatMap((x) => [x.medio, x.medio_dest])
      .concat(S.gastos.filter((g) => g.pagado_por === S.me.id).map((g) => g.medio), S.pagos.map((p) => (p.de_usuario === S.me.id ? p.medio_de : p.medio_a))).filter(Boolean));
    const medios = [];
    for (let i = 0; i < filas.length; i++) {
      const nombreM = (fd[`m_nombre_${i}`] || '').trim(), id = fd[`m_id_${i}`];
      if (!nombreM) { if (id && usados.has(id)) return `"${filas[i].nombre}" tiene movimientos cargados: no se puede borrar.`; continue; }
      medios.push({ id: id || nombreM.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 6),
        nombre: nombreM, ini_ars: num(filas[i].ini_ars), ini_usd: num(filas[i].ini_usd) });
    }
    if (!medios.length) return 'Tiene que quedar al menos una cuenta.';
    const lines = (t) => [...new Set(String(t || '').split('\n').map((x) => x.trim()).filter(Boolean))];
    const row = { usuario_id: S.me.id, medios, cat_gasto: lines(fd.cat_gasto), cat_ingreso: lines(fd.cat_ingreso), tipos_inv: lines(fd.tipos_inv),
      cot_manual: fd.cot_manual === '' ? null : num(fd.cot_manual) || null, actualizado_el: new Date().toISOString() };
    if (!row.cat_gasto.length || !row.cat_ingreso.length || !row.tipos_inv.length) return 'Cada lista necesita al menos una categoría.';
    await run(sb.from('config_personal').upsert(row), 'Ajustes guardados');
  });
}

function sheetAjustes() {
  const body = field('Mi nombre', inp('nombre', S.me.nombre))
    + `<div class="field"><label>Categorías</label><div class="list">${S.cats.map((c) => `<div class="item" data-cat="${c.id}" style="cursor:pointer"><span class="dot" style="background:${esc(c.color)};width:14px;height:14px"></span><div class="main"><div class="title" style="${c.activa ? '' : 'opacity:.5;text-decoration:line-through'}">${esc(c.nombre)}</div></div><span class="small muted">Editar</span></div>`).join('')}</div>
      <button class="btn ghost block" type="button" data-newcat style="margin-top:6px">+ Nueva categoría</button></div>
    <div class="field"><label>Mis finanzas personales</label><button class="btn ghost block" type="button" data-cfgpersonal>Cuentas y categorías</button></div>
    <p class="small muted">Para instalarla en el iPhone: abrila en Safari → botón Compartir → “Agregar a pantalla de inicio”.</p>`;
  openSheet('Ajustes', body, async (fd) => {
    if (!fd.nombre.trim()) return 'Poné tu nombre.';
    await run(sb.from('perfiles').update({ nombre: fd.nombre.trim() }).eq('id', S.me.id), 'Guardado');
  }, {
    extraButtons: `<button class="btn ghost block" type="button" data-logout style="margin-top:8px">Cerrar sesión</button>`,
    onMount: (form) => {
      form.querySelector('[data-logout]').addEventListener('click', async () => { sheetRoot.innerHTML = ''; await sb.auth.signOut(); });
      form.querySelector('[data-newcat]').addEventListener('click', () => sheetCategoria());
      form.querySelector('[data-cfgpersonal]').addEventListener('click', () => sheetConfigPersonal());
      form.querySelectorAll('[data-cat]').forEach((el) => el.addEventListener('click', () => sheetCategoria(cat(el.dataset.cat))));
    },
  });
}

function sheetCategoria(c) {
  const nuevo = !c; c = c || { nombre: '', color: '#6366f1', activa: true };
  const body = field('Nombre', inp('nombre', c.nombre)) + field('Color', inp('color', c.color, 'type="color" style="height:46px;padding:4px"'))
    + `<label class="check"><input type="checkbox" name="activa" ${c.activa ? 'checked' : ''}> Activa (aparece al cargar gastos)</label>`;
  openSheet(nuevo ? 'Nueva categoría' : 'Editar categoría', body, async (fd) => {
    if (!fd.nombre.trim()) return 'Poné un nombre.';
    const row = { nombre: fd.nombre.trim(), color: fd.color, activa: !!fd.activa };
    await run(nuevo ? sb.from('categorias').insert(row) : sb.from('categorias').update(row).eq('id', c.id), 'Categoría guardada');
  });
}

// ---------- Eventos ----------
app.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab],[data-act],[data-personal],[data-psub],[data-pchart],[data-ddir],[data-irmes],[data-gver],[data-pgasto]');
  if (!t) return;
  if (t.dataset.tab) { S.tab = t.dataset.tab; render(); scrollTo(0, 0); return; }
  if (t.dataset.personal) { S.personalDe = t.dataset.personal; render(); return; }
  if (t.dataset.psub) { S.pSub = t.dataset.psub; render(); scrollTo(0, 0); return; }
  if (t.dataset.pchart) { S.pChart = t.dataset.pchart; render(); return; }
  if (t.dataset.irmes) { S.mes = t.dataset.irmes; render(); scrollTo(0, 0); return; }
  if (t.dataset.gver) { S.gVer = t.dataset.gver; render(); return; }
  if (t.dataset.pgasto) { S.pGasto = t.dataset.pgasto; render(); return; }
  if (t.dataset.ddir) { S.debtDir = t.dataset.ddir; render(); return; }
  const id = t.dataset.id;
  ({
    'mes-prev': () => { S.mes = addMonths(S.mes, -1); render(); },
    'mes-next': () => { S.mes = addMonths(S.mes, 1); render(); },
    'ajustes': sheetAjustes,
    'cargar': () => sheetCargar(),
    'cargar-ingreso': () => (esViejo(S.mes) ? sheetIngresoViejo() : sheetCargar({ tipo: 'ingreso' })),
    'editar-gasto': () => sheetCargar({ g: S.gastos.find((g) => g.id === id) }),
    'nuevo-pago': () => sheetPago(),
    'editar-pago': () => sheetPago(S.pagos.find((p) => p.id === id)),
    'nuevo-fondo': () => sheetFondo(),
    'editar-fondo': () => sheetFondo(S.fondos.find((f) => f.id === id)),
    'nuevo-aporte': () => sheetAporte(id),
    'nuevo-retiro': () => sheetAporte(id, true),
    'borrar-aporte': async () => { const a = S.aportes.find((x) => x.id === id); if (a && confirm(`¿Eliminar este movimiento de ${money(Math.abs(a.monto))}?`)) await run(sb.from('aportes_fondos').delete().eq('id', id), 'Eliminado'); },
    'nuevo-rec': () => sheetRec(),
    'editar-rec': () => sheetRec(S.recs.find((r) => r.id === id)),
    'editar-personal': () => sheetCargar({ m: S.personales.find((m) => m.id === id) }),
    'config-personal': sheetConfigPersonal,
    'ajustar-saldo': () => sheetAjustarSaldo(id),
    'nueva-deuda': () => sheetDeuda(),
    'editar-deuda': () => sheetDeuda(S.deudas.find((d) => d.id === id)),
    'pago-deuda': () => sheetPagoDeuda(S.deudas.find((d) => d.id === id)),
    'nueva-inv': () => sheetInversion(),
    'editar-inv': () => sheetInversion(S.invs.find((i) => i.id === id)),
  })[t.dataset.act]?.();
});
app.addEventListener('input', (e) => {
  const k = e.target.dataset.filter; if (!k) return;
  S.filtros[k] = e.target.value;
  if (k === 'q') { clearTimeout(app._q); app._q = setTimeout(() => { const pos = e.target.selectionStart; render(); const el = app.querySelector('[data-filter=q]'); el.focus(); el.setSelectionRange(pos, pos); }, 250); }
  else render();
});

// ---------- Login / contraseña ----------
function renderLogin(msg = linkError ? 'El link venció o ya se usó. Pedí una invitación nueva o recuperá tu contraseña.' : '') {
  app.innerHTML = `<div class="auth"><form class="box card" id="login" novalidate>
    <div class="logo-dot"></div><h1>Control de Gastos</h1><p class="muted" style="margin:0 0 18px">Ingresá con tu email y contraseña.</p>
    ${field('Email', inp('email', '', 'type="email" autocomplete="email" required'))}
    ${field('Contraseña', inp('password', '', 'type="password" autocomplete="current-password" required'))}
    <div class="err" ${msg ? '' : 'hidden'}>${esc(msg)}</div>
    <button class="btn block" type="submit">Entrar</button>
    <button class="btn ghost block" type="button" id="forgot" style="margin-top:8px">Olvidé mi contraseña</button>
  </form></div>`;
  const form = document.getElementById('login'), err = form.querySelector('.err');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(form));
    const { error } = await sb.auth.signInWithPassword({ email: fd.email.trim(), password: fd.password });
    if (error) { err.textContent = error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos.' : error.message; err.hidden = false; }
  });
  document.getElementById('forgot').addEventListener('click', async () => {
    const email = form.email.value.trim();
    if (!email) { err.textContent = 'Escribí tu email arriba y tocá de nuevo.'; err.hidden = false; return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    err.hidden = false; err.style.color = error ? '' : 'var(--ok)';
    err.textContent = error ? error.message : 'Te mandamos un mail para crear una contraseña nueva.';
  });
}

function renderSetPassword() {
  const invite = linkType === 'invite';
  app.innerHTML = `<div class="auth"><form class="box card" id="setpw" novalidate>
    <div class="logo-dot"></div><h1>${invite ? '¡Bienvenido/a!' : 'Nueva contraseña'}</h1>
    <p class="muted" style="margin:0 0 18px">${invite ? 'Elegí tu nombre y una contraseña para entrar.' : 'Elegí una contraseña nueva.'}</p>
    ${invite ? field('Tu nombre', inp('nombre', '', 'required placeholder="Ej: Rodri"')) : ''}
    ${field('Contraseña (mínimo 6 caracteres)', inp('password', '', 'type="password" autocomplete="new-password" required'))}
    ${field('Repetila', inp('password2', '', 'type="password" autocomplete="new-password" required'))}
    <div class="err" hidden></div>
    <button class="btn block" type="submit">Guardar y entrar</button>
  </form></div>`;
  const form = document.getElementById('setpw'), err = form.querySelector('.err');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(form));
    const fail = (m) => { err.textContent = m; err.hidden = false; };
    if (invite && !fd.nombre.trim()) return fail('Poné tu nombre.');
    if (fd.password.length < 6) return fail('La contraseña tiene que tener al menos 6 caracteres.');
    if (fd.password !== fd.password2) return fail('Las contraseñas no coinciden.');
    const { error } = await sb.auth.updateUser({ password: fd.password });
    if (error) return fail(error.message);
    if (invite) await sb.from('perfiles').update({ nombre: fd.nombre.trim() }).eq('id', S.session.user.id);
    S.needPassword = false;
    await loadAll(); subscribeRealtime(); render();
  });
}

// ---------- Arranque ----------
sb.auth.onAuthStateChange((event, session) => {
  const had = !!S.session;
  S.session = session;
  if (event === 'PASSWORD_RECOVERY') S.needPassword = true;
  if (!session) { S.loaded = false; S.me = S.other = null; if (rtChannel) { sb.removeChannel(rtChannel); rtChannel = null; } render(); return; }
  if (!had) setTimeout(async () => { if (!S.needPassword) { await loadAll(); subscribeRealtime(); } render(); if (S.loaded) actualizarDolar(); }, 0);
});

(async () => {
  const { data } = await sb.auth.getSession();
  if (!data.session) { S.session = null; render(); }
})();

document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible' && S.session && S.loaded && !document.querySelector('.backdrop')) { await loadAll(); render(); actualizarDolar(); }
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
