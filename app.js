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
  configs: [], deudas: [], invs: [], cot: null, pSub: 'resumen', pChart: 'gasto', debtDir: 'me_deben',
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
function proporcion(mes) {
  const rows = S.ingresos.filter((i) => i.mes.slice(0, 7) === mes);
  if (!S.me || !S.other) return null;
  const a = rows.find((r) => r.usuario_id === S.me.id);
  const b = rows.find((r) => r.usuario_id === S.other.id);
  if (!a || !b) return null;
  const ta = num(a.sueldo) + num(a.extras), tb = num(b.sueldo) + num(b.extras);
  if (ta + tb <= 0) return null;
  return { [S.me.id]: ta / (ta + tb), [S.other.id]: tb / (ta + tb) };
}

// Cuánto le corresponde pagar a cada uno de un gasto (null si falta la proporción del mes)
function partes(g) {
  if (g.division === 'de_uno') return { [g.corresponde_a]: num(g.monto) };
  const p = proporcion(g.fecha.slice(0, 7));
  if (!p) return null;
  return { [S.me.id]: num(g.monto) * p[S.me.id], [S.other.id]: num(g.monto) * p[S.other.id] };
}

// Saldo de "yo": positivo = el otro me debe. Opcionalmente sólo hasta/en un mes.
function saldo({ soloMes } = {}) {
  let neto = 0, pendientes = 0, montoPend = 0;
  for (const g of S.gastos) {
    if (soloMes && g.fecha.slice(0, 7) !== soloMes) continue;
    const pt = partes(g);
    if (!pt) { pendientes++; montoPend += num(g.monto); continue; }
    if (g.pagado_por === S.me.id) neto += num(g.monto);
    neto -= pt[S.me.id] || 0;
  }
  for (const p of S.pagos) {
    if (soloMes && p.fecha.slice(0, 7) !== soloMes) continue;
    if (p.de_usuario === S.me.id) neto += num(p.monto);
    if (p.a_usuario === S.me.id) neto -= num(p.monto);
  }
  return { neto: Math.round(neto * 100) / 100, pendientes, montoPend };
}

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
  const conMes = ['inicio', 'gastos'].includes(S.tab) || (S.tab === 'personal' && ['resumen', 'movs'].includes(S.pSub));
  app.innerHTML = `
    <div class="shell">
      <div class="topbar">
        <div><h1>${esc(tabs.find((t) => t[0] === S.tab)[1])}</h1><div class="sub">Hola, ${esc(S.me.nombre)}</div></div>
        <button class="icon-btn" data-act="ajustes" aria-label="Ajustes">${ICONS.gear}</button>
      </div>
      ${conMes ? `<div class="month-bar"><button data-act="mes-prev" aria-label="Mes anterior">‹</button><strong>${esc(monthName(S.mes))}</strong><button data-act="mes-next" aria-label="Mes siguiente">›</button></div>` : ''}
      ${!S.other ? `<div class="card" style="background:var(--warn-soft)"><strong>Falta tu pareja.</strong><div class="small muted">Cuando acepte la invitación e inicie sesión, se activan la proporción y el balance.</div></div>` : ''}
      ${view}
    </div>
    ${fabFor(S.tab)}
    <nav class="nav"><div class="nav-inner">${tabs.map(([k, l]) => `<button class="${S.tab === k ? 'on' : ''}" data-tab="${k}">${ICONS[k]}<span>${l}</span></button>`).join('')}</div></nav>`;
}

function fabFor(tab) {
  const personalAct = { resumen: 'nuevo-personal', movs: 'nuevo-personal', deudas: 'nueva-deuda', invs: 'nueva-inv' }[S.pSub];
  const act = { inicio: 'nuevo-gasto', gastos: 'nuevo-gasto', balance: 'nuevo-pago', ahorro: 'nuevo-aporte', personal: S.personalDe === S.me.id ? personalAct : null }[tab];
  return act ? `<button class="fab" data-act="${act}" aria-label="Agregar">+</button>` : '';
}

// ---------- Vistas ----------
function viewInicio() {
  const p = proporcion(S.mes);
  const gMes = S.gastos.filter((g) => g.fecha.slice(0, 7) === S.mes);
  const total = sum(gMes, (g) => g.monto);
  const pagoYo = sum(gMes.filter((g) => g.pagado_por === S.me.id), (g) => g.monto);
  const pagoOtro = total - pagoYo;
  let corrYo = 0, corrOtro = 0;
  gMes.forEach((g) => { const pt = partes(g); if (pt) { corrYo += pt[S.me.id] || 0; corrOtro += (S.other && pt[S.other.id]) || 0; } });
  const s = saldo();
  const ingMe = S.ingresos.find((i) => i.mes.slice(0, 7) === S.mes && i.usuario_id === S.me.id);
  const ingOt = S.other && S.ingresos.find((i) => i.mes.slice(0, 7) === S.mes && i.usuario_id === S.other.id);
  const recs = S.recs.filter((r) => !r.hecho).slice(0, 5);

  return `
    ${heroSaldo(s)}
    <div class="card">
      <h2>Ingresos del mes ${p ? '<span class="pill ok">Proporción lista</span>' : '<span class="pill warn">Pendiente</span>'}</h2>
      ${filaIngreso(S.me, ingMe, p, true)}
      ${S.other ? filaIngreso(S.other, ingOt, p, false) : ''}
      ${p ? `<div class="split"><i style="width:${p[S.me.id] * 100}%"></i><i style="width:${p[S.other.id] * 100}%"></i></div>
        <div class="row small muted"><span>${esc(S.me.nombre)} ${pct(p[S.me.id])}</span><span>${esc(S.other.nombre)} ${pct(p[S.other.id])}</span></div>`
        : `<p class="small muted" style="margin:8px 0 0">La proporción se calcula sola cuando los dos cargan sus ingresos de este mes.</p>`}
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

function heroSaldo(s) {
  if (!S.other) return '';
  const n = s.neto;
  const zero = Math.abs(n) < 1;
  const who = zero ? 'Están a mano' : n > 0 ? `${esc(S.other.nombre)} le debe a ${esc(S.me.nombre)}` : `${esc(S.me.nombre)} le debe a ${esc(S.other.nombre)}`;
  return `<div class="hero ${zero ? 'zero' : ''}">
    <div class="label">Balance acumulado</div>
    <div class="big num">${money(Math.abs(n))}</div>
    <div class="who">${who}</div>
    ${s.pendientes ? `<div class="small" style="opacity:.85;margin-top:4px">+ ${s.pendientes} gasto(s) por ${money(s.montoPend)} esperando la proporción del mes</div>` : ''}
    ${!zero ? `<button class="btn" data-act="nuevo-pago">Registrar pago</button>` : ''}
  </div>`;
}

function filaIngreso(persona, ing, p, editable) {
  const total = ing ? num(ing.sueldo) + num(ing.extras) : null;
  return `<div class="item" ${editable ? 'data-act="editar-ingreso"' : ''} style="${editable ? '' : 'cursor:default'}">
    <div class="ico" style="background:${editable ? '#6366f1' : '#ec4899'}">${esc(initials(persona.nombre))}</div>
    <div class="main"><div class="title">${esc(persona.nombre)}</div>
      <div class="meta">${ing ? `Sueldo ${money(ing.sueldo)} · Extras ${money(ing.extras)}` : editable ? 'Tocá para cargar tus ingresos' : 'Todavía no cargó'}</div></div>
    <div class="amt num">${total !== null ? money(total) : '—'}${p ? `<div class="meta">${pct(p[persona.id])}</div>` : ''}</div>
  </div>`;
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

function viewGastos() {
  const f = S.filtros;
  let gs = S.gastos.filter((g) => g.fecha.slice(0, 7) === S.mes);
  if (f.cat) gs = gs.filter((g) => g.categoria_id === f.cat);
  if (f.quien) gs = gs.filter((g) => g.pagado_por === f.quien);
  if (f.q) gs = gs.filter((g) => g.descripcion.toLowerCase().includes(f.q.toLowerCase()));
  const personas = [S.me, S.other].filter(Boolean);
  return `
    <div class="card">
      <div class="filters">
        <input class="input full" type="search" placeholder="Buscar…" value="${esc(f.q)}" data-filter="q">
        <select class="input" data-filter="cat"><option value="">Todas las categorías</option>${S.cats.map((c) => `<option value="${c.id}" ${f.cat === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select>
        <select class="input" data-filter="quien"><option value="">Pagó cualquiera</option>${personas.map((p) => `<option value="${p.id}" ${f.quien === p.id ? 'selected' : ''}>Pagó ${esc(p.nombre)}</option>`).join('')}</select>
      </div>
      <div class="row small muted"><span>${gs.length} gasto(s)</span><strong class="num" style="color:var(--ink)">${money(sum(gs, (g) => g.monto))}</strong></div>
    </div>
    <div class="card">${donut(gs)}</div>
    <div class="card">${gs.length ? `<div class="list">${gs.map(itemGasto).join('')}</div>` : '<div class="empty">No hay gastos con estos filtros.<br>Tocá + para cargar uno.</div>'}</div>`;
}

function itemGasto(g) {
  const c = cat(g.categoria_id) || { nombre: 'Sin categoría', color: '#94a3b8' };
  const div = g.division === 'de_uno' ? `100% ${esc(nombre(g.corresponde_a))}` : 'Proporcional';
  return `<div class="item" data-act="editar-gasto" data-id="${g.id}">
    <div class="ico" style="background:${esc(c.color)}">${esc(initials(c.nombre))}</div>
    <div class="main"><div class="title">${esc(g.descripcion)}</div><div class="meta">${shortDate(g.fecha)} · ${esc(c.nombre)} · ${div}</div></div>
    <div class="amt num">${money(g.monto)}<div class="meta">pagó ${esc(nombre(g.pagado_por))}</div></div>
  </div>`;
}

function viewBalance() {
  if (!S.other) return '<div class="card empty">El balance aparece cuando tu pareja inicie sesión.</div>';
  const s = saldo();
  // resumen por mes (últimos 6 con movimiento)
  const meses = [...new Set([...S.gastos.map((g) => g.fecha.slice(0, 7)), ...S.pagos.map((p) => p.fecha.slice(0, 7))])].sort().reverse().slice(0, 6);
  return `
    ${heroSaldo(s)}
    <div class="card"><h2>Por mes</h2>
      ${meses.length ? `<div class="list">${meses.map((m) => { const sm = saldo({ soloMes: m }); const p = proporcion(m); return `<div class="item" style="cursor:default">
        <div class="main"><div class="title">${esc(monthName(m))}</div><div class="meta">${p ? `${esc(S.me.nombre)} ${pct(p[S.me.id])} · ${esc(S.other.nombre)} ${pct(p[S.other.id])}` : 'Proporción pendiente'}${sm.pendientes ? ` · ${sm.pendientes} pendiente(s)` : ''}</div></div>
        <div class="amt num" style="color:${sm.neto >= 0 ? 'var(--ok)' : 'var(--bad)'}">${sm.neto >= 0 ? '+' : '−'}${money(Math.abs(sm.neto))}</div></div>`; }).join('')}</div>
        <p class="small muted" style="margin:8px 0 0">Verde: a favor de ${esc(S.me.nombre)}. Rojo: a favor de ${esc(S.other.nombre)}.</p>` : '<div class="empty">Sin movimientos todavía.</div>'}
    </div>
    <div class="card"><h2>Pagos registrados <button class="link" data-act="nuevo-pago">+ Registrar</button></h2>
      ${S.pagos.length ? `<div class="list">${S.pagos.map((p) => `<div class="item" data-act="editar-pago" data-id="${p.id}">
        <div class="ico" style="background:#059669">$</div>
        <div class="main"><div class="title">${esc(nombre(p.de_usuario))} → ${esc(nombre(p.a_usuario))}</div><div class="meta">${shortDate(p.fecha)} · ${esc(p.metodo)}${p.nota ? ' · ' + esc(p.nota) : ''}</div></div>
        <div class="amt num">${money(p.monto)}</div></div>`).join('')}</div>` : '<div class="empty">Todavía no registraron pagos.</div>'}
    </div>`;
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
  cat_ingreso: ['Sueldo', 'Comisiones', 'Ventas', 'Rendimientos de inversión', 'Cobro de deudas', 'Otros ingresos'],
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

function saldosDe(uid) {
  const out = {};
  cfgDe(uid).medios.forEach((m) => (out[m.id] = { ARS: num(m.ini_ars), USD: num(m.ini_usd) }));
  const add = (medio, cur, n) => { if (!medio) return; if (!out[medio]) out[medio] = { ARS: 0, USD: 0 }; out[medio][cur] += n; };
  S.personales.filter((m) => m.usuario_id === uid).forEach((m) => {
    if (m.tipo === 'ingreso') add(m.medio, m.moneda, num(m.monto));
    else if (m.tipo === 'gasto') add(m.medio, m.moneda, -num(m.monto));
    else if (m.tipo === 'transferencia') { add(m.medio, m.moneda, -num(m.monto)); add(m.medio_dest, m.moneda_dest || m.moneda, m.monto_dest != null ? num(m.monto_dest) : num(m.monto)); }
  });
  return out;
}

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
  return `<div class="donut-wrap">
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
  const movs = S.personales.filter((m) => m.usuario_id === uid && m.fecha.slice(0, 7) === S.mes);
  const ing = sum(movs.filter((m) => m.tipo === 'ingreso'), (m) => toARS(m.monto, m.moneda));
  const gas = sum(movs.filter((m) => m.tipo === 'gasto'), (m) => toARS(m.monto, m.moneda));
  const bal = ing - gas;
  const tipo = S.pChart;
  const lista = tipo === 'gasto' ? cfg.cat_gasto : cfg.cat_ingreso;
  const by = {};
  movs.filter((m) => m.tipo === tipo).forEach((m) => { const k = m.categoria || 'Sin categoría'; by[k] = (by[k] || 0) + toARS(m.monto, m.moneda); });
  const rows = Object.entries(by).map(([nombre, v]) => ({ nombre, v, color: colorDe(nombre, lista) })).sort((a, b) => b.v - a.v);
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
    ${vacio && esMio ? `<div class="card" style="background:var(--brand-soft)"><strong>Empezá cargando tus saldos</strong><div class="small muted" style="margin:4px 0 10px">Poné cuánto tenés hoy en efectivo, Mercado Pago y banco. Desde ahí cada movimiento suma o resta solo.</div><button class="btn" data-act="config-personal">Cargar saldos</button></div>` : ''}
    <div class="grid2" style="margin-bottom:14px">
      <div class="stat" style="background:var(--card);box-shadow:var(--shadow)"><div class="label">Ingresos del mes</div><div class="value num" style="color:var(--ok)">${money(ing)}</div></div>
      <div class="stat" style="background:var(--card);box-shadow:var(--shadow)"><div class="label">Gastos del mes</div><div class="value num" style="color:var(--bad)">${money(gas)}</div></div>
    </div>
    <div class="card"><div class="row"><span class="muted small">Balance del mes</span><strong class="num" style="font-size:20px;color:${bal >= 0 ? 'var(--ok)' : 'var(--bad)'}">${bal < 0 ? '−' : ''}${money(Math.abs(bal))}</strong></div>
      ${ing ? `<div class="small muted" style="margin-top:2px">${bal >= 0 ? 'Ahorraste' : 'Gastaste de más'} el ${pct(Math.abs(bal) / ing)} de lo que entró</div>` : ''}</div>
    <div class="card">
      <h2>Por categoría <span class="seg" style="flex:none;padding:3px"><button class="${tipo === 'gasto' ? 'on' : ''}" data-pchart="gasto" style="padding:5px 10px">Gastos</button><button class="${tipo === 'ingreso' ? 'on' : ''}" data-pchart="ingreso" style="padding:5px 10px">Ingresos</button></span></h2>
      ${rows.length ? donutRows(rows) : `<div class="empty">Sin ${tipo === 'gasto' ? 'gastos' : 'ingresos'} este mes.</div>`}
    </div>
    <div class="card"><h2>Dónde está la plata ${esMio ? '<button class="link" data-act="config-personal">Saldos iniciales</button>' : ''}</h2>
      <div class="list">${cfg.medios.map((m, i) => { const s = sal[m.id] || { ARS: 0, USD: 0 }; return `<div class="item" style="cursor:default">
        <div class="ico" style="background:${PALETTE[i % PALETTE.length]}">${esc(initials(m.nombre))}</div>
        <div class="main"><div class="title">${esc(m.nombre)}</div></div>
        <div class="amt num" style="color:${s.ARS < 0 ? 'var(--bad)' : 'inherit'}">${money(s.ARS)}${s.USD ? `<div class="meta" style="color:${s.USD < 0 ? 'var(--bad)' : 'inherit'}">${money(s.USD, 'USD')}</div>` : ''}</div></div>`; }).join('')}</div>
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

function itemPersonal(m, esMio) {
  const cfg = cfgDe(m.usuario_id);
  const t = m.tipo;
  const cats = t === 'ingreso' ? cfg.cat_ingreso : cfg.cat_gasto;
  const color = t === 'transferencia' ? '#64748b' : t === 'ingreso' || t === 'gasto' ? colorDe(m.categoria, cats) : t === 'inversion' ? '#4f46e5' : '#b45309';
  const letra = t === 'transferencia' ? '⇄' : initials(m.categoria || m.tipo);
  const titulo = t === 'transferencia' ? `${medioNombre(m.usuario_id, m.medio)} → ${medioNombre(m.usuario_id, m.medio_dest)}` : (m.descripcion || m.categoria || t);
  const meta = t === 'transferencia'
    ? `${shortDate(m.fecha)}${m.descripcion ? ' · ' + esc(m.descripcion) : ''}${m.moneda_dest && m.moneda_dest !== m.moneda ? ' · recibiste ' + money(m.monto_dest, m.moneda_dest) : ''}`
    : `${shortDate(m.fecha)}${m.categoria ? ' · ' + esc(m.categoria) : ''}${m.medio ? ' · ' + esc(medioNombre(m.usuario_id, m.medio)) : ''}`;
  const signo = t === 'ingreso' ? '+' : t === 'gasto' ? '−' : '';
  const col = t === 'ingreso' ? 'var(--ok)' : t === 'gasto' ? 'var(--bad)' : 'inherit';
  return `<div class="item" ${esMio ? `data-act="editar-personal" data-id="${m.id}"` : 'style="cursor:default"'}>
    <div class="ico" style="background:${color}">${esc(letra)}</div>
    <div class="main"><div class="title">${esc(titulo)}</div><div class="meta">${meta}</div></div>
    <div class="amt num" style="color:${col}">${signo}${money(m.monto, m.moneda)}</div></div>`;
}

function personalMovs(uid, esMio) {
  const movs = S.personales.filter((m) => m.usuario_id === uid && m.fecha.slice(0, 7) === S.mes)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.creado_el).localeCompare(String(a.creado_el)));
  return `<div class="card">${movs.length ? `<div class="list">${movs.map((m) => itemPersonal(m, esMio)).join('')}</div>` : `<div class="empty">${esMio ? 'Sin movimientos este mes.<br>Tocá + para cargar un gasto, ingreso o transferencia.' : 'No hay movimientos este mes.'}</div>`}</div>`;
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

function sheetGasto(g) {
  const nuevo = !g;
  g = g || { fecha: S.mes === ym(new Date()) ? isoDate(new Date()) : `${S.mes}-01`, descripcion: '', monto: '', categoria_id: S.cats.find((c) => c.activa)?.id, pagado_por: S.me.id, division: 'proporcional', corresponde_a: null };
  const personas = [S.me, S.other].filter(Boolean);
  const divVal = g.division === 'de_uno' ? `uno:${g.corresponde_a}` : 'proporcional';
  const body = field('Descripción', inp('descripcion', g.descripcion, 'required placeholder="Ej: Supermercado Vea"'))
    + `<div class="grid2">${field('Monto', money_inp('monto', g.monto))}${field('Fecha', inp('fecha', g.fecha, 'type="date" required'))}</div>`
    + field('Categoría', sel('categoria_id', S.cats.filter((c) => c.activa || c.id === g.categoria_id).map((c) => [c.id, c.nombre]), g.categoria_id))
    + field('¿Quién pagó?', sel('pagado_por', personas.map((p) => [p.id, p.nombre]), g.pagado_por))
    + field('¿Cómo se divide?', sel('division', [['proporcional', 'Proporcional a ingresos'], ...personas.map((p) => [`uno:${p.id}`, `100% de ${p.nombre}`])], divVal));
  openSheet(nuevo ? 'Nuevo gasto' : 'Editar gasto', body, async (fd) => {
    if (!fd.descripcion.trim()) return 'Poné una descripción.';
    if (num(fd.monto) <= 0) return 'El monto tiene que ser mayor a 0.';
    const row = { descripcion: fd.descripcion.trim(), monto: num(fd.monto), fecha: fd.fecha, categoria_id: fd.categoria_id || null, pagado_por: fd.pagado_por,
      division: fd.division === 'proporcional' ? 'proporcional' : 'de_uno', corresponde_a: fd.division.startsWith('uno:') ? fd.division.slice(4) : null };
    await run(nuevo ? sb.from('gastos').insert(row) : sb.from('gastos').update(row).eq('id', g.id), nuevo ? 'Gasto cargado' : 'Gasto actualizado');
  }, nuevo ? {} : { onDelete: () => run(sb.from('gastos').delete().eq('id', g.id), 'Gasto eliminado') });
}

function sheetIngreso() {
  const ing = S.ingresos.find((i) => i.mes.slice(0, 7) === S.mes && i.usuario_id === S.me.id);
  const body = `<p class="small muted" style="margin-top:-6px">Ingresos de ${esc(monthName(S.mes))}. ${S.other ? esc(S.other.nombre) + ' los va a ver, pero no puede modificarlos.' : ''}</p>`
    + field('Sueldo', money_inp('sueldo', ing?.sueldo ?? '')) + field('Extras', money_inp('extras', ing?.extras ?? ''));
  openSheet('Mis ingresos', body, async (fd) => {
    const row = { usuario_id: S.me.id, mes: `${S.mes}-01`, sueldo: num(fd.sueldo), extras: num(fd.extras) };
    await run(sb.from('ingresos').upsert(row, { onConflict: 'usuario_id,mes' }), 'Ingresos guardados');
  });
}

function sheetPago(p) {
  if (!S.other) return toast('Falta que tu pareja inicie sesión.');
  const nuevo = !p;
  const s = saldo();
  p = p || { fecha: isoDate(new Date()), de_usuario: s.neto > 0 ? S.other.id : S.me.id, monto: Math.abs(s.neto) || '', metodo: 'transferencia', nota: '' };
  const personas = [S.me, S.other];
  const body = field('¿Quién paga?', sel('de_usuario', personas.map((x) => [x.id, `${x.nombre} le paga a ${personas.find((y) => y.id !== x.id).nombre}`]), p.de_usuario))
    + `<div class="grid2">${field('Monto', money_inp('monto', p.monto))}${field('Fecha', inp('fecha', p.fecha, 'type="date"'))}</div>`
    + field('Método', sel('metodo', [['transferencia', 'Transferencia'], ['efectivo', 'Efectivo'], ['ambos', 'Ambos']], p.metodo))
    + field('Nota (opcional)', inp('nota', p.nota || ''));
  openSheet(nuevo ? 'Registrar pago' : 'Editar pago', body, async (fd) => {
    if (num(fd.monto) <= 0) return 'El monto tiene que ser mayor a 0.';
    const row = { de_usuario: fd.de_usuario, a_usuario: personas.find((x) => x.id !== fd.de_usuario).id, monto: num(fd.monto), fecha: fd.fecha, metodo: fd.metodo, nota: fd.nota || null };
    await run(nuevo ? sb.from('pagos_balance').insert(row) : sb.from('pagos_balance').update(row).eq('id', p.id), 'Pago registrado');
  }, nuevo ? {} : { onDelete: () => run(sb.from('pagos_balance').delete().eq('id', p.id), 'Pago eliminado') });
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

function sheetPersonal(m) {
  const nuevo = !m;
  const cfg = cfgDe(S.me.id);
  const hoy = S.mes === ym(new Date()) ? isoDate(new Date()) : `${S.mes}-01`;
  m = m || { fecha: hoy, tipo: 'gasto', categoria: '', descripcion: '', monto: '', moneda: 'ARS', medio: cfg.medios[0]?.id };
  const tipo = ['gasto', 'ingreso', 'transferencia'].includes(m.tipo) ? m.tipo : 'gasto';
  const medios = cfg.medios.map((x) => [x.id, x.nombre]);
  const catOpts = (lista, val) => { const l = [...lista]; if (val && !l.includes(val)) l.push(val); return l.map((c) => [c, c]); };
  const show = (tipos) => `data-show="${tipos}"`;
  const body = field('Tipo', sel('tipo', [['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['transferencia', 'Transferencia entre mis cuentas']], tipo))
    + `<div class="grid2">${field('Monto', money_inp('monto', m.monto))}${field('Moneda', sel('moneda', [['ARS', 'Pesos'], ['USD', 'Dólares']], m.moneda))}</div>`
    + `<div ${show('gasto')}>${field('Categoría', sel('cat_gasto', catOpts(cfg.cat_gasto, tipo === 'gasto' ? m.categoria : ''), tipo === 'gasto' ? m.categoria : cfg.cat_gasto[0]))}</div>`
    + `<div ${show('ingreso')}>${field('Categoría', sel('cat_ingreso', catOpts(cfg.cat_ingreso, tipo === 'ingreso' ? m.categoria : ''), tipo === 'ingreso' ? m.categoria : cfg.cat_ingreso[0]))}</div>`
    + `<div class="field"><label data-medio-label>Pagué con</label>${sel('medio', medios, m.medio)}</div>`
    + `<div ${show('transferencia')}>`
    + field('Hacia', sel('medio_dest', medios, m.medio_dest || cfg.medios[1]?.id))
    + `<div class="grid2">${field('Recibo en', sel('moneda_dest', [['ARS', 'Pesos'], ['USD', 'Dólares']], m.moneda_dest || m.moneda))}${field('Monto recibido', inp('monto_dest', m.monto_dest ?? '', 'type="number" inputmode="decimal" step="0.01" min="0" placeholder="Igual al enviado"'))}</div>`
    + '<p class="small muted" style="margin:-4px 0 12px">Para comprar dólares: enviás pesos y recibís dólares.</p></div>'
    + `<div class="grid2">${field('Fecha', inp('fecha', m.fecha, 'type="date" required'))}${field('Detalle (opcional)', inp('descripcion', m.descripcion || '', 'placeholder="Ej: compra semanal"'))}</div>`;
  openSheet(nuevo ? 'Nuevo movimiento' : 'Editar movimiento', body, async (fd) => {
    if (num(fd.monto) <= 0) return 'El monto tiene que ser mayor a 0.';
    if (!fd.fecha) return 'Poné la fecha.';
    const row = { tipo: fd.tipo, monto: num(fd.monto), moneda: fd.moneda, fecha: fd.fecha, descripcion: fd.descripcion?.trim() || null, medio: fd.medio || null,
      categoria: null, medio_dest: null, moneda_dest: null, monto_dest: null };
    if (fd.tipo === 'transferencia') {
      row.medio_dest = fd.medio_dest; row.moneda_dest = fd.moneda_dest;
      row.monto_dest = fd.monto_dest ? num(fd.monto_dest) : row.monto;
      if (row.medio === row.medio_dest && row.moneda === row.moneda_dest) return 'Elegí otra cuenta o moneda de destino.';
    } else row.categoria = fd.tipo === 'gasto' ? fd.cat_gasto : fd.cat_ingreso;
    await run(nuevo ? sb.from('movimientos_personales').insert(row) : sb.from('movimientos_personales').update(row).eq('id', m.id), nuevo ? 'Guardado' : 'Actualizado');
  }, {
    ...(nuevo ? {} : { onDelete: () => run(sb.from('movimientos_personales').delete().eq('id', m.id), 'Eliminado') }),
    onMount: (form) => {
      const upd = () => {
        const t = form.querySelector('[name=tipo]').value;
        form.querySelectorAll('[data-show]').forEach((el) => (el.hidden = !el.dataset.show.split(' ').includes(t)));
        form.querySelector('[data-medio-label]').textContent = t === 'gasto' ? 'Pagué con' : t === 'ingreso' ? 'Entró en' : 'Desde';
      };
      form.querySelector('[name=tipo]').addEventListener('change', upd); upd();
    },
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

function sheetConfigPersonal() {
  const cfg = cfgDe(S.me.id);
  const filas = [...cfg.medios, { id: '', nombre: '', ini_ars: '', ini_usd: '' }];
  const sal = saldosDe(S.me.id);
  const body = `<p class="small muted" style="margin-top:-6px">Lo que tenías en cada cuenta el día que empezaste a usar la app. Para borrar una cuenta, dejá su nombre vacío.</p>
    <div class="list" style="margin-bottom:12px">${filas.map((m, i) => `<div style="border-top:1px solid var(--line);padding:10px 0">
      <input type="hidden" name="m_id_${i}" value="${esc(m.id)}">
      ${field(m.id ? 'Cuenta' : 'Agregar cuenta (otro banco, billetera…)', inp(`m_nombre_${i}`, m.nombre, m.id ? '' : 'placeholder="Ej: Ualá"'))}
      <div class="grid2">${field('Saldo inicial $', inp(`m_ars_${i}`, m.ini_ars || '', 'type="number" inputmode="decimal" step="0.01" placeholder="0"'))}${field('Saldo inicial US$', inp(`m_usd_${i}`, m.ini_usd || '', 'type="number" inputmode="decimal" step="0.01" placeholder="0"'))}</div>
      ${m.id ? `<div class="small muted num">Saldo hoy: ${money(sal[m.id]?.ARS || 0)}${sal[m.id]?.USD ? ' + ' + money(sal[m.id].USD, 'USD') : ''}</div>` : ''}
    </div>`).join('')}</div>`
    + field('Categorías de gastos (una por línea)', `<textarea class="input" name="cat_gasto" rows="6">${esc(cfg.cat_gasto.join('\n'))}</textarea>`)
    + field('Categorías de ingresos (una por línea)', `<textarea class="input" name="cat_ingreso" rows="4">${esc(cfg.cat_ingreso.join('\n'))}</textarea>`)
    + field('Tipos de inversión (uno por línea)', `<textarea class="input" name="tipos_inv" rows="4">${esc(cfg.tipos_inv.join('\n'))}</textarea>`)
    + field('Cotización del dólar manual (opcional)', inp('cot_manual', cfg.cot_manual ?? '', `type="number" inputmode="decimal" step="0.01" placeholder="Vacío = dólar BNA automático (${money(num(S.cot?.venta))})"`));
  openSheet('Mis finanzas: ajustes', body, async (fd) => {
    const usados = new Set(S.personales.filter((x) => x.usuario_id === S.me.id).flatMap((x) => [x.medio, x.medio_dest]).filter(Boolean));
    const medios = [];
    for (let i = 0; i < filas.length; i++) {
      const nombreM = (fd[`m_nombre_${i}`] || '').trim(), id = fd[`m_id_${i}`];
      if (!nombreM) { if (id && usados.has(id)) return `"${filas[i].nombre}" tiene movimientos cargados: no se puede borrar.`; continue; }
      medios.push({ id: id || nombreM.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 6),
        nombre: nombreM, ini_ars: num(fd[`m_ars_${i}`]), ini_usd: num(fd[`m_usd_${i}`]) });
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
    <div class="field"><label>Mis finanzas personales</label><button class="btn ghost block" type="button" data-cfgpersonal>Cuentas, saldos iniciales y categorías</button></div>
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
  const t = e.target.closest('[data-tab],[data-act],[data-personal],[data-psub],[data-pchart],[data-ddir]');
  if (!t) return;
  if (t.dataset.tab) { S.tab = t.dataset.tab; render(); scrollTo(0, 0); return; }
  if (t.dataset.personal) { S.personalDe = t.dataset.personal; render(); return; }
  if (t.dataset.psub) { S.pSub = t.dataset.psub; render(); scrollTo(0, 0); return; }
  if (t.dataset.pchart) { S.pChart = t.dataset.pchart; render(); return; }
  if (t.dataset.ddir) { S.debtDir = t.dataset.ddir; render(); return; }
  const id = t.dataset.id;
  ({
    'mes-prev': () => { S.mes = addMonths(S.mes, -1); render(); },
    'mes-next': () => { S.mes = addMonths(S.mes, 1); render(); },
    'ajustes': sheetAjustes,
    'nuevo-gasto': () => sheetGasto(),
    'editar-gasto': () => sheetGasto(S.gastos.find((g) => g.id === id)),
    'editar-ingreso': sheetIngreso,
    'nuevo-pago': () => sheetPago(),
    'editar-pago': () => sheetPago(S.pagos.find((p) => p.id === id)),
    'nuevo-fondo': () => sheetFondo(),
    'editar-fondo': () => sheetFondo(S.fondos.find((f) => f.id === id)),
    'nuevo-aporte': () => sheetAporte(id),
    'nuevo-retiro': () => sheetAporte(id, true),
    'borrar-aporte': async () => { const a = S.aportes.find((x) => x.id === id); if (a && confirm(`¿Eliminar este movimiento de ${money(Math.abs(a.monto))}?`)) await run(sb.from('aportes_fondos').delete().eq('id', id), 'Eliminado'); },
    'nuevo-rec': () => sheetRec(),
    'editar-rec': () => sheetRec(S.recs.find((r) => r.id === id)),
    'nuevo-personal': () => sheetPersonal(),
    'editar-personal': () => sheetPersonal(S.personales.find((m) => m.id === id)),
    'config-personal': sheetConfigPersonal,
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
