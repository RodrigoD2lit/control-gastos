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
  const [perf, cats, ing, gas, pag, fon, apo, rec, per] = await Promise.all([
    sb.from('perfiles').select('*').order('creado_el'),
    sb.from('categorias').select('*').order('nombre'),
    sb.from('ingresos').select('*').order('mes', { ascending: false }),
    q('gastos', 'fecha'),
    q('pagos_balance', 'fecha'),
    q('fondos'),
    sb.from('aportes_fondos').select('*').order('fecha', { ascending: false }),
    sb.from('recordatorios').select('*').order('fecha'),
    q('movimientos_personales', 'fecha'),
  ]);
  const err = [perf, cats, ing, gas, pag, fon, apo, rec, per].find((r) => r.error);
  if (err) { console.error(err.error); toast('Error al cargar: ' + err.error.message); }
  S.perfiles = perf.data || []; S.cats = cats.data || []; S.ingresos = ing.data || [];
  S.gastos = gas.data || []; S.pagos = pag.data || []; S.fondos = fon.data || [];
  S.aportes = apo.data || []; S.recs = rec.data || []; S.personales = per.data || [];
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
  const tablas = ['gastos', 'ingresos', 'pagos_balance', 'aportes_fondos', 'recordatorios', 'movimientos_personales', 'fondos', 'categorias'];
  rtChannel = sb.channel('cambios');
  tablas.forEach((t) => rtChannel.on('postgres_changes', { event: '*', schema: 'public', table: t }, (payload) => {
    const quien = payload.new?.cargado_por || payload.new?.usuario_id || payload.new?.dueno_id || payload.new?.de_usuario;
    if (quien && S.other && quien === S.other.id && payload.eventType === 'INSERT') {
      const que = { gastos: 'un gasto', ingresos: 'sus ingresos', pagos_balance: 'un pago', aportes_fondos: 'un aporte', recordatorios: 'un recordatorio', movimientos_personales: 'un movimiento personal' }[t] || 'algo';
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
  const conMes = ['inicio', 'gastos', 'personal'].includes(S.tab);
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
  const act = { inicio: 'nuevo-gasto', gastos: 'nuevo-gasto', balance: 'nuevo-pago', ahorro: 'nuevo-aporte', personal: S.personalDe === S.me.id ? 'nuevo-personal' : null }[tab];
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

function viewPersonal() {
  const personas = [S.me, S.other].filter(Boolean);
  const quien = S.personalDe;
  const esMio = quien === S.me.id;
  const movs = S.personales.filter((m) => m.usuario_id === quien && m.fecha.slice(0, 7) === S.mes);
  const tot = (tipo, cur) => sum(movs.filter((m) => m.tipo === tipo && m.moneda === cur), (m) => m.monto);
  const bloque = (cur) => {
    const ing = tot('ingreso', cur), gas = tot('gasto', cur);
    if (!movs.some((m) => m.moneda === cur)) return '';
    return `<div class="grid2" style="margin-bottom:10px">
      <div class="stat"><div class="label">Ingresos ${cur}</div><div class="value num" style="color:var(--ok)">${money(ing, cur)}</div></div>
      <div class="stat"><div class="label">Gastos ${cur}</div><div class="value num" style="color:var(--bad)">${money(gas, cur)}</div></div>
      <div class="stat"><div class="label">Inversiones ${cur}</div><div class="value num">${money(tot('inversion', cur), cur)}</div></div>
      <div class="stat"><div class="label">Deudas ${cur}</div><div class="value num">${money(tot('deuda', cur), cur)}</div></div>
    </div>`;
  };
  const tipoIco = { ingreso: ['#059669', '+'], gasto: ['#dc2626', '−'], inversion: ['#4f46e5', '↗'], deuda: ['#b45309', '!'] };
  return `
    <div class="seg" style="margin-bottom:14px">${personas.map((p) => `<button class="${quien === p.id ? 'on' : ''}" data-personal="${p.id}">${esc(p.nombre)}</button>`).join('')}</div>
    ${!esMio ? `<div class="card small muted" style="padding:12px 16px">Estás viendo las finanzas de ${esc(nombre(quien))}. Solo lectura.</div>` : ''}
    <div class="card">${bloque('ARS') + bloque('USD') || '<div class="empty">Sin movimientos este mes.</div>'}</div>
    <div class="card">${movs.length ? `<div class="list">${movs.map((m) => `<div class="item" ${esMio ? `data-act="editar-personal" data-id="${m.id}"` : 'style="cursor:default"'}>
      <div class="ico" style="background:${tipoIco[m.tipo][0]}">${tipoIco[m.tipo][1]}</div>
      <div class="main"><div class="title">${esc(m.descripcion || m.categoria || m.tipo)}</div><div class="meta">${shortDate(m.fecha)} · ${esc(m.tipo)}${m.categoria ? ' · ' + esc(m.categoria) : ''}</div></div>
      <div class="amt num">${money(m.monto, m.moneda)}</div></div>`).join('')}</div>` : `<div class="empty">${esMio ? 'Tocá + para cargar un movimiento personal.' : 'No hay movimientos.'}</div>`}</div>`;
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
  m = m || { fecha: S.mes === ym(new Date()) ? isoDate(new Date()) : `${S.mes}-01`, tipo: 'gasto', categoria: '', descripcion: '', monto: '', moneda: 'ARS' };
  const body = field('Tipo', sel('tipo', [['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['inversion', 'Inversión'], ['deuda', 'Deuda']], m.tipo))
    + field('Descripción', inp('descripcion', m.descripcion || ''))
    + `<div class="grid2">${field('Monto', money_inp('monto', m.monto))}${field('Moneda', sel('moneda', [['ARS', 'Pesos'], ['USD', 'Dólares']], m.moneda))}</div>`
    + `<div class="grid2">${field('Categoría', inp('categoria', m.categoria || '', 'placeholder="Ej: Ropa"'))}${field('Fecha', inp('fecha', m.fecha, 'type="date"'))}</div>`;
  openSheet(nuevo ? 'Movimiento personal' : 'Editar movimiento', body, async (fd) => {
    if (num(fd.monto) <= 0) return 'El monto tiene que ser mayor a 0.';
    const row = { tipo: fd.tipo, descripcion: fd.descripcion || null, monto: num(fd.monto), moneda: fd.moneda, categoria: fd.categoria || null, fecha: fd.fecha };
    await run(nuevo ? sb.from('movimientos_personales').insert(row) : sb.from('movimientos_personales').update(row).eq('id', m.id), 'Guardado');
  }, nuevo ? {} : { onDelete: () => run(sb.from('movimientos_personales').delete().eq('id', m.id), 'Eliminado') });
}

function sheetAjustes() {
  const body = field('Mi nombre', inp('nombre', S.me.nombre))
    + `<div class="field"><label>Categorías</label><div class="list">${S.cats.map((c) => `<div class="item" data-cat="${c.id}" style="cursor:pointer"><span class="dot" style="background:${esc(c.color)};width:14px;height:14px"></span><div class="main"><div class="title" style="${c.activa ? '' : 'opacity:.5;text-decoration:line-through'}">${esc(c.nombre)}</div></div><span class="small muted">Editar</span></div>`).join('')}</div>
      <button class="btn ghost block" type="button" data-newcat style="margin-top:6px">+ Nueva categoría</button></div>
    <p class="small muted">Para instalarla en el iPhone: abrila en Safari → botón Compartir → “Agregar a pantalla de inicio”.</p>`;
  openSheet('Ajustes', body, async (fd) => {
    if (!fd.nombre.trim()) return 'Poné tu nombre.';
    await run(sb.from('perfiles').update({ nombre: fd.nombre.trim() }).eq('id', S.me.id), 'Guardado');
  }, {
    extraButtons: `<button class="btn ghost block" type="button" data-logout style="margin-top:8px">Cerrar sesión</button>`,
    onMount: (form) => {
      form.querySelector('[data-logout]').addEventListener('click', async () => { sheetRoot.innerHTML = ''; await sb.auth.signOut(); });
      form.querySelector('[data-newcat]').addEventListener('click', () => sheetCategoria());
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
  const t = e.target.closest('[data-tab],[data-act],[data-personal]');
  if (!t) return;
  if (t.dataset.tab) { S.tab = t.dataset.tab; render(); scrollTo(0, 0); return; }
  if (t.dataset.personal) { S.personalDe = t.dataset.personal; render(); return; }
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
  if (!had) setTimeout(async () => { if (!S.needPassword) { await loadAll(); subscribeRealtime(); } render(); }, 0);
});

(async () => {
  const { data } = await sb.auth.getSession();
  if (!data.session) { S.session = null; render(); }
})();

document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible' && S.session && S.loaded && !document.querySelector('.backdrop')) { await loadAll(); render(); }
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
