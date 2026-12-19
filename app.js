import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.120.0';
import { SUPABASE_URL, SUPABASE_KEY } from './supabase.config.js';
window.__ponentVivo = true; // R24-B: boot.js no pinta el 'sin conexión' si el módulo arrancó (el SW lo registra boot.js)

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
/* R30-A: misma clave que el default de supabase-js 2.120.0 (`sb-${hostname.split('.')[0]}-auth-token`; createClient no recibe storageKey) */
const SKEY = 'sb-' + new URL(SUPABASE_URL).hostname.split('.')[0] + '-auth-token';
const sesionGuardada = () => { try { return !!JSON.parse(localStorage.getItem(SKEY))?.refresh_token; } catch { return false; } };
const $app = document.getElementById('app'), $modal = document.getElementById('modal');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* R11-B: el día es el de Palma (Europe/Madrid), no el del dispositivo. Si Intl no tiene la zona, cae al cálculo local de antes */
let FMT_PALMA; try { FMT_PALMA = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (e) { FMT_PALMA = null; }
const hoyEn = ms => { try { if (FMT_PALMA) return FMT_PALMA.format(ms); } catch (e) {} return new Date(ms - new Date(ms).getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const hoy = () => hoyEn(Date.now());
let FMT_HORA; try { FMT_HORA = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); } catch (e) { FMT_HORA = null; }
const horaPalma = ms => { try { if (FMT_HORA) return FMT_HORA.format(ms); } catch (e) {} const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }; // R15-II
const mins = hm => +hm.slice(0, 2) * 60 + +hm.slice(3, 5);
const urlSegura = u => /^https?:\/\//i.test(u || '') ? u : ''; // R11-E: solo links http(s) (nada de javascript:/data:)
const masDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const diaSem = iso => new Date(iso.slice(0, 10) + 'T12:00:00').getDay();
const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_C = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const fechaLarga = iso => { const d = new Date(iso.slice(0, 10) + 'T12:00:00'); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()].toLowerCase()}`; };
const hace = iso => { const m = Math.round((Date.now() - new Date(iso)) / 6e4); return m < 1 ? 'recién' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `${fechaLarga(hoyEn(Date.parse(iso)))}, ${horaPalma(Date.parse(iso))}`; };
/* R7: acción opcional (botón con data-act, lo agarra la delegación de clicks) y duración.
   R8: un solo host accesible (#toasts), apilados, máx. 3 visibles (sale el más viejo sin acción), los que tienen acción duran 14 s
   y el timer se pausa con el dedo/foco encima. a.fin se llama una vez al irse (vence, se cierra o lo desplaza otro). cls: clase extra */
function toast(t, a, ms, cls) {
  let h = document.getElementById('toasts');
  if (!h) { h = document.createElement('div'); h.id = 'toasts'; h.setAttribute('role', 'status'); h.setAttribute('aria-live', 'polite'); document.body.append(h); }
  const e = document.createElement('div'); e.className = 'toast' + (cls ? ' ' + cls : ''); e.textContent = t;
  if (a?.act) { const b = document.createElement('button'); b.dataset.act = a.act; b.textContent = a.txt; e.classList.add('act'); e.append(b); }
  let resta = ms ?? (a?.act ? 14000 : 2400), desde = 0, tm = 0, ido = false;
  const quitar = () => { if (ido) return; ido = true; clearTimeout(tm); e.remove(); a?.fin?.(); };
  const correr = () => { clearTimeout(tm); desde = Date.now(); tm = setTimeout(quitar, resta); };
  const pausar = () => { if (!tm) return; clearTimeout(tm); tm = 0; resta = Math.max(1500, resta - (Date.now() - desde)); };
  e.addEventListener('pointerenter', pausar); e.addEventListener('focusin', pausar);
  e.addEventListener('pointerleave', correr); e.addEventListener('focusout', ev => { if (!e.contains(ev.relatedTarget)) correr(); });
  e._quitar = quitar;
  h.append(e); correr();
  const vis = [...h.children];
  if (vis.length > 3) (vis.find(x => !x.classList.contains('act')) || vis[0])._quitar();
  return e;
}

/* Días válidos: lunes, martes y jueves se entrena; sábado es partido */
const ENTRENO = [1, 2, 4], PARTIDO = 6;
const INICIO = '2026-12-14'; // arranque oficial: nada anterior cuenta ni se muestra
const desdeInicio = f => f < INICIO ? INICIO : f;
const VACACIONES = [['2026-12-21', '2027-01-03']]; // calendario del club: sin entrenamientos ni partidos
const BLOQUE = { ini: '2026-12-14', fin: '2026-12-19' }; // R12-II: primer bloque de la temporada (card 'Tu bloque' del 19/12 al 03/01)
const enVacaciones = f => VACACIONES.some(([a, b]) => f >= a && f <= b);
const fechaValida = f => f >= INICIO && !enVacaciones(f) && [...ENTRENO, PARTIDO].includes(diaSem(f));
const fechasValidas = () => { const r = []; for (let i = -21; i <= 31; i++) { const f = masDias(hoy(), i); if (fechaValida(f)) r.push(f); } return r; };
/* R33-1: vacaciones por rango en ¿Venís? Fechas de entreno/partido entre a y b (en cualquier orden), de hoy a VAC_MAX días */
const VAC_MAX = 365;
const diasRango = (a, b) => { if (b < a) [a, b] = [b, a]; const r = [], h = hoy(), fin = masDias(h, VAC_MAX); for (let f = a < h ? h : a; f <= (b < fin ? b : fin); f = masDias(f, 1)) if (fechaValida(f)) r.push(f); return r; };
const fechaInicial = () => fechasValidas().filter(f => f <= hoy()).pop() || fechasValidas()[0];
const POS = ['', 'Pilar izq.', 'Hooker', 'Pilar der.', '2ª línea', '2ª línea', 'Ala', 'Ala', 'Octavo', 'Medio scrum', 'Apertura', 'Wing', 'Centro', 'Centro', 'Wing', 'Fullback'];
const posicion = n => n <= 15 ? POS[n] : 'Suplente';
/* Pedido 8: forwards/backs sin preguntar: el número que más usó en las convocatorias (1-8 forward, 9-15 back) */
/* r46: puesto que elige cada jugador (profiles.puesto y puesto2, v3-23). [singular, plural, línea, chips del partido] */
const PUESTOS = { pilar: ['Pilar', 'Pilares', 'Forwards'], hooker: ['Hooker', 'Hookers', 'Forwards'], segunda: ['2ª línea', '2ª línea', 'Forwards'], tercera: ['3ª línea', '3ª línea', 'Forwards'],
  medio: ['Medio scrum', 'Medio scrum', 'Backs'], apertura: ['Apertura', 'Aperturas', 'Backs'], centro: ['Centro', 'Centros', 'Backs'], wing: ['Wing', 'Wings', 'Backs'], fullback: ['Fullback', 'Fullbacks', 'Backs'] };
const PUESTO_N = ['', 'pilar', 'hooker', 'pilar', 'segunda', 'segunda', 'tercera', 'tercera', 'tercera', 'medio', 'apertura', 'wing', 'centro', 'centro', 'wing', 'fullback']; // por número de camiseta
const puestoTxt = p => p.puesto ? PUESTOS[p.puesto][0] + (p.puesto2 ? ' / ' + PUESTOS[p.puesto2][0] : '') : '';
const puestoSel = (p, k) => `<select class="f pst" data-pst="${p.id}" data-k="${k}" aria-label="${k === 'puesto' ? 'Puesto' : 'Otro puesto'} de ${esc(p.nombre)}"><option value="">${k === 'puesto' ? 'Elegí…' : 'Ninguno'}</option>${Object.entries(PUESTOS).filter(([x]) => k === 'puesto' || x !== p.puesto).map(([x, [t]]) => `<option value="${x}"${p[k] === x ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
const puestoFilas = (p, t = 'Puesto') => `<div class="pf-f"><span class="sp">${t}</span>${puestoSel(p, 'puesto')}</div>${p.puesto ? `<div class="pf-f"><span class="sp">También juega de<small>Opcional</small></span>${puestoSel(p, 'puesto2')}</div>` : ''}`;
const lineaDe = id => { const q = (S.d.perfiles || []).find(p => p.id === id)?.puesto; if (q) return PUESTOS[q][2]; const c = {}; (S.d.convocados || []).forEach(x => { if (x.jugador_id === id && x.numero >= 1 && x.numero <= 15) { const k = x.numero <= 8 ? 'Forwards' : 'Backs'; c[k] = (c[k] || 0) + 1; } });
  return c.Forwards || c.Backs ? ((c.Forwards || 0) >= (c.Backs || 0) ? 'Forwards' : 'Backs') : null; };
const pasaFiltro = p => S.filtro === 'Todos' || p.equipo === S.filtro || lineaDe(p.id) === S.filtro;
const FILTROS = ['Todos', 'DHB', 'Regional', 'Forwards', 'Backs'];
const LINEAS = [[1, 2, 3], [4, 5], [6, 8, 7], [9], [10], [12, 13], [11, 15, 14]]; // formación de adelante hacia atrás (PDF y 'Tu XV')

const S = { user: null, me: null, tab: 'inicio', resp: null, borrador: {}, filtro: 'Todos', fecha: fechaInicial(), diaVisto: hoy(), div: 'DHB', editTorneo: false, d: {}, likesPend: new Set(), likesLocal: new Map(), likesWant: new Map(), dispoWant: new Map(), dispoPend: new Set(), dispoLocal: new Map(), venisAbierto: {}, entPend: new Map(), asisPend: new Map(), ocupado: new Set(), cargaN: 0, cargadoAt: 0, asisWant: new Map(), asisConf: new Map(), asisVuelo: new Set(), rmHist: {}, lote: null, convCola: null, convPend: new Set(), cvWant: new Map(), cvConf: new Map(), cvVuelo: new Set(), mvpAb: undefined, mvpSel: {}, fzEj: 'banca', evo: {}, evoAll: null };
/* r54: se guarda el año en que empezó (profiles.rugby_desde, v3-28) para que los años no queden viejos */
const aniosRugby = p => p.rugby_desde ? Math.max(0, +hoy().slice(0, 4) - p.rugby_desde) : null;
const aniosTxt = n => n === 0 ? 'Primer año' : n + (n === 1 ? ' año' : ' años');
const aniosSel = p => { const y = +hoy().slice(0, 4), a = aniosRugby(p), m = Math.max(40, a || 0); return `<select class="f pst" data-desde="${p.id}" aria-label="Años jugando al rugby de ${esc(p.nombre)}"><option value="">Elegí…</option>${Array.from({ length: m + 1 }, (_, n) => `<option value="${y - n}"${n === a ? ' selected' : ''}>${aniosTxt(n)}</option>`).join('')}</select>`; };
const aniosFila = p => `<div class="pf-f"><span class="sp">Años jugando al rugby</span>${aniosSel(p)}</div>`;
/* r54: motivo de "Avisó" (asistencia_motivos). Faltó = sin aviso, no lleva motivo */
const MOTIVOS = { trabajo: 'Trabajo', estudio: 'Estudio', personal: 'Personal', otro: 'Otro' };
const motivoDe = (eid, j) => ((S.d.motivos || []).find(m => m.entrenamiento_id === eid && m.jugador_id === j) || {}).motivo;
const PERFIL = 'id,nombre,equipo,rol,estado,solicitado,lesionado,created_at,foto_at,altura,rm_banca,rm_sentadilla,rm_muerto,capitania,peso_publico,puesto,puesto2,rugby_desde,provisorio';

/* ===== Datos ===== */
/* Si cualquier consulta falla, NO se pisa lo último que cargó: devuelve false y el llamador avisa */
/* R15-I: trae TODAS las filas (PostgREST corta en Max rows = 1000): count=exact en la 1ª página y sigue por rango ordenado por la PK.
   Avanza con lo que vino (sirve aunque Max rows baje de 1000). El error de cualquier página vuelve como {error} */
async function todas(mk, orden) {
  const P = 1000;
  const ord = q => orden.reduce((a, c) => a.order(c), q);
  const q0 = await ord(mk({ count: 'exact' })).range(0, P - 1);
  if (q0.error) return q0;
  const out = q0.data || []; const total = q0.count ?? out.length;
  for (let i = out.length; i < total; ) {
    const r = await ord(mk()).range(i, i + P - 1);
    if (r.error) return r;
    if (!r.data || !r.data.length) break;
    out.push(...r.data); i += r.data.length;
  }
  return { data: out, error: null };
}
async function cargar() {
  S.cargaVuelo = (S.cargaVuelo || 0) + 1; // R35-B: visibilitychange no apila otra carga mientras haya una en vuelo
  try {
  const t0 = Date.now(), n = ++S.cargaN; // solo la carga más nueva pisa S.d (una lenta vieja se descarta)
  try {
    const desde = desdeInicio(masDias(hoy(), -60));
    const Q = { // R9-A: por nombre (agregar una consulta ya no corre las demás)
      perfiles: sb.from('profiles').select(PERFIL).order('nombre'),
      entrenos: sb.from('entrenamientos').select('*').gte('fecha', desde).order('fecha'),
      asist: todas(o => sb.from('asistencias').select('entrenamiento_id,jugador_id,estado,entrenamientos!inner(fecha)', o).gte('entrenamientos.fecha', desde), ['entrenamiento_id', 'jugador_id']), // R17-A: solo la ventana de entrenos (mismo desde); el count=exact respeta el !inner
      tarjetas: sb.from('tarjetas').select('*').order('fecha', { ascending: false }),
      regla: sb.from('reglas').select('*').order('version', { ascending: false }).limit(1),
      acept: todas(o => sb.from('aceptaciones').select('jugador_id,version,aceptado_at', o), ['jugador_id', 'version']),
      recursos: sb.from('recursos').select('*').order('created_at', { ascending: false }),
      vistos: todas(o => sb.from('vistos').select('recurso_id,jugador_id,visto_at,test_ok', o), ['recurso_id', 'jugador_id']),
      torneo: sb.from('torneo').select('*').eq('id', 1).maybeSingle(),
      manuales: sb.from('manuales').select('*'),
      macept: todas(o => sb.from('manual_acept').select('jugador_id,rol,version,aceptado_at', o), ['jugador_id', 'rol', 'version']),
      partidos: sb.from('partidos').select('*').gte('fecha', desde).order('fecha'),
      convocados: todas(o => sb.from('convocados').select('partido_id,jugador_id,numero,estado,puntos,minutos', o), ['partido_id', 'jugador_id']),
      posts: sb.from('posts').select('*, post_likes(jugador_id)').order('created_at', { ascending: false }).limit(300), // R13-I: likes embebidos (1 request menos)
      codigos: sb.from('codigos').select('*').order('orden'),
      rquiz: sb.from('reglas_preguntas').select('id, q, opciones').eq('activa', true),
    };
    /* Opcionales: si fallan no rompen la carga */
    const OPC = {
      dispo: todas(o => sb.from('disponibilidad').select('fecha,jugador_id,estado,nota', o).gte('fecha', masDias(hoy(), -29)), ['fecha', 'jugador_id']), // r56: 4 semanas (puntaje: ¿Venís? sin responder) · r51: paginado, con vacaciones a un año puede pasar las 1000 filas
      fb: sb.rpc('mi_feedback', { p: S.user.id }),
      tnota: sb.rpc('tests_nota'), // r56: aciertos del primer intento de cada test (v3-30)
      motivos: todas(o => sb.from('asistencia_motivos').select('entrenamiento_id,jugador_id,motivo', o), ['entrenamiento_id', 'jugador_id']), // r54 (RLS: staff y capitán todos; el jugador, los suyos)
      push: sb.rpc('push_activos'), // r48: quién tiene avisos (la base devuelve vacío si no sos staff)
      vueltas: sb.rpc('vueltas_publicas'), // v3-24: solo la fecha, de quienes lo habilitaron
      pesos: sb.rpc('pesos_visibles'), // v3-7: el peso viaja aparte (el propio, o todos si sos staff)
      plan: sb.from('plan_sesion').select('fecha,bloques,nota,updated_at').gte('fecha', masDias(hoy(), -7)), // R28-II
      gym: sb.from('gym_sesiones').select(GYM_COLS).gte('fecha', GYM.ini).order('fecha'), // r65 (RLS: el jugador, las suyas; el staff, todas)
      gymPts: sb.rpc('gym_puntos'), // r65: puntos sin kilos
      kudos: todas(o => sb.from('kudos').select('entrenamiento_id,de,para,motivo,entrenamientos!inner(fecha)', o).gte('entrenamientos.fecha', desde), ['entrenamiento_id', 'de', 'para']), // R29-II (sin v3-11: 404 manejado)
      fijados: sb.from('posts').select('*, post_likes(jugador_id)').eq('fijado', true).limit(20), // R32-D: fijados viejos fuera de los 300
      partes: sb.from('partes_medicos').select('id,jugador_id,zona,desde,vuelta_est,alta,nota,creado_por,created_at,publica').or('alta.is.null,alta.gte.' + desde), // R14-II: partes abiertos (RLS: el jugador ve solo el suyo) · R34-II: + los cerrados dentro de la ventana de entrenos (historial); toda lectura filtra !x.alta
    };
    const ks = Object.keys(Q), ko = Object.keys(OPC);
    const rs = await Promise.all([...Object.values(Q), ...Object.values(OPC)]);
    const R = Object.fromEntries([...ks, ...ko].map((k, i) => [k, rs[i]]));
    ko.forEach(k => { if (R[k].error) console.warn(k, R[k].error); });
    const err = ks.map(k => R[k].error).find(Boolean);
    if (err) throw err;
    const tz = R.torneo.data, arr = x => Array.isArray(x) ? x : []; // R18-A: torneo normalizado una vez (vTorneo y compañía no se tocan)
    // R19-II: los números del torneo vienen de una API externa (sync-isquad) y van a innerHTML: se fuerzan a número sobre una copia, solo las claves que existen
    const num = v => Number.isFinite(+v) ? +v : 0, numN = v => v == null || v === '' || !Number.isFinite(+v) ? null : +v;
    const nTabla = f => { const f2 = { ...f }; for (const k of ['pos', 'pj', 'g', 'e', 'p', 'dif', 'pts']) if (k in f) f2[k] = num(f[k]); if ('ponent' in f) f2.ponent = !!f.ponent; return f2; };
    const nFx = m => { const m2 = { ...m }; if ('j' in m) m2.j = num(m.j); for (const k of ['gl', 'gv']) if (k in m) m2[k] = numN(m[k]); return m2; };
    const nGol = g => { const g2 = { ...g }; for (const k of ['puntos', 'tries', 'pj']) if (k in g) g2[k] = num(g[k]); return g2; };
    const d = { perfiles: R.perfiles.data || [], entrenos: R.entrenos.data || [], asist: (R.asist.data || []).map(({ entrenamiento_id, jugador_id, estado }) => ({ entrenamiento_id, jugador_id, estado })), tarjetas: R.tarjetas.data || [], regla: (R.regla.data || [])[0], acept: R.acept.data || [], recursos: R.recursos.data || [],
      vistos: R.vistos.data || [], torneo: tz ? { ...tz, tabla: arr(tz.tabla).filter(f => f && typeof f.equipo === 'string').map(nTabla), fixture: arr(tz.fixture).filter(m => m && typeof m.fecha === 'string' && m.local != null).map(nFx), fixture_regional: arr(tz.fixture_regional).filter(m => m && typeof m.fecha === 'string').map(nFx), goleadores: arr(tz.goleadores).filter(g => g && typeof g.nombre === 'string').map(nGol) } : null, manuales: R.manuales.data || [], macept: R.macept.data || [], partidos: R.partidos.data || [], convocados: R.convocados.data || [], posts: R.posts.data || [], likes: [], codigos: R.codigos.data || [], rquiz: R.rquiz.data || [], dispo: R.dispo.error ? [] : R.dispo.data || [], dispoOk: !R.dispo.error, tnota: R.tnota.error ? null : R.tnota.data || [], dispoErr: !!R.dispo.error, partes: R.partes.error ? [] : R.partes.data || [], partesErr: !!R.partes.error, vueltas: R.vueltas.error ? [] : R.vueltas.data || [], push: R.push.error ? [] : R.push.data || [], plan: R.plan.error ? [] : R.plan.data || [], gym: R.gym.error ? [] : R.gym.data || [], gymPts: R.gymPts.error ? [] : R.gymPts.data || [], gymOk: !R.gym.error && !R.gymPts.error, kudos: R.kudos.error ? [] : (R.kudos.data || []).map(x => ({ eid: x.entrenamiento_id, de: x.de, para: x.para, motivo: x.motivo, fecha: (x.entrenamientos?.fecha || '').slice(0, 10) })), kudosOk: !R.kudos.error, emails: {}, videos: {}, fotos: {} };
    { const baja = new Set(d.perfiles.filter(p => p.estado !== 'aprobado').map(p => p.id)); // r45: cuentas rechazadas o repetidas no aparecen ni suman
      if (baja.size) { d.asist = d.asist.filter(a => !baja.has(a.jugador_id)); d.kudos = d.kudos.filter(k => !baja.has(k.para)); } }
    { const ids = new Set(d.posts.map(p => p.id)); if (!R.fijados?.error) d.posts.push(...(R.fijados?.data || []).filter(p => !ids.has(p.id))); } // R32-D (el feed ordena por fijado y fecha, no por posición)
    d.likes = d.posts.flatMap(p => (p.post_likes || []).map(l => ({ post_id: p.id, jugador_id: l.jugador_id }))); d.posts.forEach(p => delete p.post_likes);
    if (!R.pesos.error) { const pm = new Map((R.pesos.data || []).map(x => [x.id, x.peso])); d.perfiles.forEach(p => { p.peso = pm.get(p.id) ?? null; }); }
    const me = d.perfiles.find(p => p.id === S.user.id) || (S.me?.id === S.user.id ? S.me : null); // nunca hereda el perfil de otra cuenta
    if (me) { me.email = S.user.email; const fb = (R.fb.error ? [] : R.fb.data || [])[0] || {}; me.feedback = fb.feedback ?? null; me.feedback_at = fb.feedback_at ?? null; }
    d.motivos = R.motivos.data || [];
    await firmar(d);
    if (me && me.estado === 'aprobado' && me.rol === 'admin') { const { data, error } = await sb.rpc('emails_admin'); if (error) console.warn('emails_admin', error); (data || []).forEach(x => d.emails[x.id] = x.email); }
    /* Likes tocados mientras corría esta carga: manda lo local (la consulta pudo leer la base antes del cambio) */
    S.likesLocal.forEach((v, id) => { if (v.t < t0) return S.likesLocal.delete(id);
      d.likes = d.likes.filter(l => !(l.post_id === id && l.jugador_id === v.yo)); if (v.mio) d.likes.push({ post_id: id, jugador_id: v.yo }); });
    /* Disponibilidad tocada durante esta carga o todavía en vuelo: manda lo local */
    S.dispoLocal.forEach((v, f) => { if (v.t < t0 && !S.dispoPend.has(f)) return S.dispoLocal.delete(f);
      d.dispo = d.dispo.filter(x => !(x.fecha === f && x.jugador_id === v.yo)); if (v.row) d.dispo.push(v.row); });
    if (n !== S.cargaN) return true; // llegó otra carga más nueva (o se cerró la sesión): esta se descarta
    S.d = d; S.me = me; S.cargado = true; S.cargadoAt = Date.now(); S.offline = null;
    /* R35-A: copia para abrir sin red. Sin emails, URLs firmadas, partes médicos ni la devolución propia (datos de salud y privados fuera del disco) */
    try { localStorage.setItem(SNAP + S.user.id, JSON.stringify({ t: Date.now(), d: { ...d, emails: {}, fotos: {}, videos: {}, partes: [], vueltas: [], perfiles: d.perfiles.map(p => p.id === S.user.id ? { ...p, email: undefined, feedback: null, feedback_at: null } : (esStaff() || p.peso_publico ? p : { ...p, peso: null })) } })); } catch {}
    return true;
  } catch (e) { console.warn('cargar', e); return false; }
  } finally { S.cargaVuelo--; }
}
const SNAP = 'ponent_snap_v1:';
/* R35-A: sin red al abrir, la última carga buena de esta cuenta (hasta 7 días) en vez de 'No pudimos conectar' */
function snapOffline() {
  try {
    const s = JSON.parse(localStorage.getItem(SNAP + S.user.id));
    if (!s?.d || !(Date.now() - s.t < 7 * 864e5)) return false;
    const me = s.d.perfiles?.find(p => p.id === S.user.id);
    if (!me) return false;
    S.d = s.d; S.me = { ...me, email: S.user.email }; S.cargado = true; S.cargadoAt = 0; S.offline = s.t;
    return true;
  } catch { return false; }
}
/* URLs firmadas de fotos y videos: se guardan 7 días en localStorage y solo se firman las nuevas o por vencer.
   Mismo token = el navegador no re-descarga la foto en cada refresco (ahorra egress). */
const URLS = 'ponent_urls_v1', SEMANA = 604800;
async function firmar(d) {
  let cache = {}; try { cache = JSON.parse(localStorage.getItem(URLS)) || {}; } catch {}
  const ahora = Date.now(), nuevo = {};
  const pedir = async (bucket, items) => { // items: [clave, path, guardar(url)]
    const faltan = [];
    for (const it of items) { const c = cache[it[0]]; if (c && c.e - ahora > 3600e3) { nuevo[it[0]] = c; it[2](c.u); } else faltan.push(it); }
    if (!faltan.length) return;
    let r; try { r = await sb.storage.from(bucket).createSignedUrls(faltan.map(x => x[1]), SEMANA); } catch (e) { r = { error: e }; }
    if (r.error) { console.warn('firmar', bucket, r.error); faltan.forEach(it => { const c = cache[it[0]]; if (c && c.e > ahora) { nuevo[it[0]] = c; it[2](c.u); } }); return; }
    (r.data || []).forEach((x, i) => { if (x.signedUrl) { nuevo[faltan[i][0]] = { u: x.signedUrl, e: ahora + SEMANA * 1000 }; faltan[i][2](x.signedUrl); } });
  };
  await Promise.all([
    pedir('fotos', d.perfiles.filter(p => p.foto_at).map(p => [`f:${p.id}:${p.foto_at}`, p.id + '.webp', u => d.fotos[p.id] = u])),
    pedir('videos', d.recursos.filter(r => r.video).map(r => [`v:${r.video}`, r.video, u => d.videos[r.id] = u])),
  ]);
  try { localStorage.setItem(URLS, JSON.stringify(nuevo)); } catch {}
}
const aprobado = () => S.me && S.me.estado === 'aprobado';
const esStaff = () => aprobado() && ['entrenador', 'admin'].includes(S.me.rol);
const esAdmin = () => aprobado() && S.me.rol === 'admin';
const esCap = () => aprobado() && ['capitan', 'subcapitan'].includes(S.me.capitania); // v3-20: capitán y subcapitán pasan lista, arman el plan, cargan puntos clave y fijan posts
const lidera = () => esStaff() || esCap();
const jugadores = () => S.d.perfiles.filter(p => p.estado === 'aprobado' && p.rol !== 'entrenador'); // el admin también juega
const av = (id, cls = 'av') => S.d.fotos && S.d.fotos[id] ? `<img class="${cls}" src="${S.d.fotos[id]}" alt="" loading="lazy" decoding="async">` : `<div class="${cls}">${esc(iniciales(nombre(id)))}</div>`; // R30-III: iniciales() se declara más abajo; av solo corre en render (sin TDZ)
// [campo, nombre, unidad, mínimo, máximo] (los rangos coinciden con los de la base)
const FISICO = [['altura', 'Altura', 'cm', 120, 230], ['peso', 'Peso', 'kg', 40, 200], ['rm_banca', 'RM banco plano', 'kg', 0, 400], ['rm_sentadilla', 'RM sentadilla', 'kg', 0, 500], ['rm_muerto', 'RM peso muerto', 'kg', 0, 500]];
const tieneDato = v => v !== null && v !== undefined && v !== '';
const nombre = id => (S.d.perfiles.find(p => p.id === id) || {}).nombre || '—';
const rolesManual = p => { const r = p.rol === 'admin' ? ['jugador', 'entrenador', 'admin'] : [p.rol]; if (p.capitania) r.splice(1, 0, 'capitan'); return r; };
const TIT_MANUAL = { jugador: 'Manual del jugador', capitan: 'Manual del capitán', entrenador: 'Manual del entrenador', admin: 'Manual del admin' };

/* Lo que falta leer y aceptar: reglas + el manual de cada rol, en su versión vigente */
function pendientes() {
  const p = S.me, r = [];
  if (S.d.regla && !S.d.acept.some(a => a.jugador_id === p.id && a.version === S.d.regla.version)) r.push({ tipo: 'reglas', titulo: 'Reglas del plantel', version: S.d.regla.version, contenido: S.d.regla.contenido });
  for (const rol of rolesManual(p)) {
    const m = S.d.manuales.find(x => x.rol === rol);
    if (m && !S.d.macept.some(a => a.jugador_id === p.id && a.rol === rol && a.version === m.version)) r.push({ tipo: 'manual', rol, titulo: TIT_MANUAL[rol], version: m.version, contenido: m.contenido });
  }
  return r;
}

/* ===== Puntaje (r56): asistencia 45 · jueves 15 · puntualidad y ¿Venís? 10 (−3 tarde, −1 sin responder) · tarjetas 10 · tests del material 20
   · −50 por partido convocado y no ido (últimas 4 semanas) · −5 por test obligatorio vencido sin hacer ===== */
const MAT_GRACIA = 7; // días para hacer un test obligatorio desde que se publica (o desde el alta, si llegó después)
function matPunt(p) { // nota del PRIMER intento; los vencidos sin hacer cuentan 0 y además restan 5
  const alta = p.created_at ? hoyEn(Date.parse(p.created_at)) : '', h = hastaR(), tn = S.d.tnota;
  let suma = 0, n = 0, venc = 0;
  for (const r of (S.d.recursos || []).filter(r => r.obligatorio && (r.preguntas || []).length)) {
    const nt = tn && tn.find(x => x.recurso_id === r.id && x.jugador_id === p.id), v = S.d.vistos.find(x => x.recurso_id === r.id && x.jugador_id === p.id);
    if (nt && nt.total) { suma += nt.bien / nt.total; n++; }
    else if (v?.test_ok) { suma += 1; n++; } // aprobado antes de que se guardaran los intentos
    else if (!tn && v) n++; // sin la nota (falló la consulta): intentado y no aprobado cuenta 0
    else { const pub = r.created_at ? hoyEn(Date.parse(r.created_at)) : h; if (h > masDias(pub > alta ? pub : alta, MAT_GRACIA)) { n++; venc++; } }
  }
  return { mat: n ? Math.round(20 * suma / n) : 20, matPct: n ? Math.round(100 * suma / n) : null, venc };
}
function puntaje(p) {
  if (p.lesionado) return { lesionado: true };
  const h = hastaR(); // = hoy(); solo dbgRacha lo mueve
  const desde = desdeInicio(masDias(h, -28));
  const ses = S.d.entrenos.filter(e => e.fecha >= desde && e.fecha <= h);
  const est = e => (S.d.asist.find(a => a.entrenamiento_id === e.id && a.jugador_id === p.id) || {}).estado || 'falto';
  const val = { presente: 1, tarde: 1, diferenciado: 1, aviso: .5, falto: 0 };
  const asisRatio = ses.length ? ses.reduce((s, e) => s + val[est(e)], 0) / ses.length : 1;
  const asis = Math.round(45 * asisRatio);
  const jueves = ses.filter(e => diaSem(e.fecha) === 4).pop();
  const jue = !jueves || PRES(est(jueves)) ? 15 : 0;
  const tardes = ses.filter(e => est(e) === 'tarde').length;
  const sinResp = S.d.dispoOk ? ses.filter(e => e.fecha < h && (!p.created_at || e.fecha >= hoyEn(Date.parse(p.created_at))) && !S.d.dispo.some(x => x.fecha === e.fecha && x.jugador_id === p.id)).length : 0; // ¿Venís? sin responder (hoy todavía no cuenta)
  const punt = Math.max(0, 10 - 3 * tardes - sinResp);
  const tj = S.d.tarjetas.filter(t => t.jugador_id === p.id && t.fecha >= desde);
  const tar = Math.max(0, 10 - 5 * tj.filter(t => t.tipo === 'amarilla').length - 10 * tj.filter(t => t.tipo === 'roja').length);
  const partidos = S.d.partidos.filter(x => x.fecha >= desde && x.fecha <= h).map(x => x.id);
  const faltasPartido = S.d.convocados.filter(c => c.jugador_id === p.id && c.estado === 'falto' && partidos.includes(c.partido_id)).length;
  const m = matPunt(p);
  const total = Math.max(0, asis + jue + punt + tar + m.mat - 50 * faltasPartido - 5 * m.venc);
  return { total, asis, jue, punt, tar, faltasPartido, sinResp, ...m, pct: ses.length ? Math.round(asisRatio * 100) : null, ses: ses.length, tardes, tj: tj.length, juevesFecha: jueves && jueves.fecha };
}
const color = n => `hsl(${Math.round(n * 1.2)} 70% 42%)`;
const mensaje = n => n >= 75 ? 'Estás para jugar en DHB.' : n >= 50 ? 'Estás en el límite: decide el entrenador.' : 'Hoy no llegás para DHB. Mirá qué te falta.';

function aplicado(p) {
  const ob = S.d.recursos.filter(r => r.obligatorio);
  if (!ob.length) return false;
  return ob.every(r => { const v = S.d.vistos.find(x => x.recurso_id === r.id && x.jugador_id === p.id); return v && (!(r.preguntas || []).length || v.test_ok); });
}

/* ===== Íconos de la barra ===== */
const I = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  gym: I('<path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"/>'),
  torneo: I('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
  inicio: I('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  entreno: I('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M8 14l2.5 2.5L16 12"/>'),
  equipo: I('<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5a5.5 5.5 0 0 1 5 5.5"/>'),
  posts: I('<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12z"/>'),
  material: I('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>'),
  cal: I('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>').replace('stroke-width="2"', 'stroke-width="1.8"'), // R32-III: 'Agendalo' (el emoji 📅 en Android dibuja 'July 17')
  instalar: I('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>'), // R30-III: botones de instalar (ICON.material queda para la nav y Material)
  admin: I('<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
};

/* ===== Render ===== */
const sinDatos = s => !s.lesionado && !s.ses; // sin entrenos en la ventana: no hay mérito que mostrar
const vacio = (ic, t) => `<div class="vacio">${ic}<p>${t}</p></div>`; // R30-III: estados vacíos con ícono
const ring = n => `<div class="ring" style="background:conic-gradient(${color(n)} ${n * 3.6}deg,#e4e9e6 0)"><b style="color:${color(n)}">${n}</b></div>`;
const LES_CONV = 'Lesionado: no suma para el puntaje de convocatoria'; // R39-II: textos del lesionado, una sola fuente
const LES_ASIS = 'Venir lesionado al entreno suma igual para asistencia y Jugador del mes';
function bloquePuntaje(p, sinSello) {
  const s = puntaje(p);
  if (s.lesionado) return `<div class="score"><div class="ring" style="background:#e4e9e6"><b style="color:var(--sub);font-size:18px">LES.</b></div><div><div class="msg">Lesionado</div><div class="muted">${LES_CONV}</div><div class="muted">${LES_ASIS}</div></div></div>`;
  if (sinDatos(s)) return `<div class="score"><div class="ring" style="background:#e4e9e6"><b style="color:var(--sub)">—</b></div><div><div class="msg" style="color:var(--sub)">Sin entrenos cargados todavía</div>
    ${aplicado(p) ? '<span class="pill sello">★ Jugador Aplicado</span>' : ''}</div></div>
    ${desglose(s)}`;
  return `<div class="score">${ring(s.total)}<div><div class="msg" style="color:${color(s.total)}">${mensaje(s.total)}</div>
    <div class="muted">Últimas 4 semanas · ${s.ses} ${s.ses === 1 ? 'entreno' : 'entrenos'}</div>${!sinSello && aplicado(p) ? '<span class="pill sello">★ Jugador Aplicado</span>' : ''}</div></div>
    ${desglose(s)}`;
}
const desglose = s => { const v = (x, de) => x + '/' + de, fp = s.faltasPartido ? `<span>Convocado y no fue · ${s.faltasPartido} partido(s)</span><b style="color:var(--red)">−${50 * s.faltasPartido}</b>` : '';
  if (sinDatos(s)) return `<p class="muted" style="margin:10px 0 0">Sin entrenos cargados en las últimas 4 semanas</p>${fp ? `<div class="break">${fp}</div>` : ''}`; // R16-II: sin filas de guiones ni ceros
  return `<div class="break">
      <span>Asistencia ${s.pct == null ? '—' : s.pct + '%'}</span><b>${v(s.asis, 45)}</b>
      <span>Jueves${s.juevesFecha ? ' (' + fechaLarga(s.juevesFecha).replace('jueves ', '') + ')' : ''}</span><b>${s.juevesFecha ? v(s.jue, 15) : '—'}</b>
      <span>Puntualidad · ${s.tardes} tarde${s.sinResp ? ` · ${s.sinResp} ¿Venís? sin responder` : ''}</span><b>${v(s.punt, 10)}</b>
      <span>Tarjetas · ${s.tj} en las últimas 4 semanas</span><b>${s.tar + '/10'}</b>
      <span>Tests del material${s.matPct == null ? '' : ` · ${s.matPct}% de aciertos`}</span><b>${s.matPct == null ? '—' : v(s.mat, 20)}</b>
      ${s.venc ? `<span>Tests sin hacer · ${s.venc}</span><b style="color:var(--red)">−${5 * s.venc}</b>` : ''}
      ${s.faltasPartido ? `<span>Convocado y no fue · ${s.faltasPartido} partido(s)</span><b style="color:var(--red)">−${50 * s.faltasPartido}</b>` : ''}
    </div>`; };

/* R14-II: parte médico abierto de un jugador (null si no hay o si la consulta falló) */
const parteDe = id => (S.d.partes || []).find(x => x.jugador_id === id && !x.alta) || null;
/* ===== R2: carta de jugador (hero de Inicio) ===== */
const juegaP = p => p.rol !== 'entrenador' && p.juega !== false;
/* R22-III: texto del próximo entreno del hero (rama 'previa'); también lo usa la card de pretemporada de Equipo. '' si no hay próximo */
function textoProx() {
  const h = hoy(), f = proxEntreno(h, true); if (!f) return '';
  const n = diasEntre(h, f), fd = fechaCorta(f);
  return modoVuelta(h, f) ? `Vuelve el ${fd}` : `${f === INICIO || h < INICIO ? 'Primer entreno' : n ? 'Próximo entreno' : 'Hoy hay entreno'}: ${fd}`;
}
/* v3-17: capitán y subcapitán (los marca el admin en Accesos) */
const CAPIT = { capitan: ['C', 'Capitán'], subcapitan: ['SC', 'Subcapitán'] };
const capTag = p => CAPIT[p?.capitania] ? ` <span class="pill capt" title="${CAPIT[p.capitania][1]}">${CAPIT[p.capitania][0]}</span>` : '';
function hero(p) {
  const juega = juegaP(p), s = juega ? puntaje(p) : null;
  const sub = juega ? [p.equipo, CAPIT[p.capitania]?.[1] || 'Jugador'].filter(Boolean).join(' · ') : 'Staff';
  const gris = 'rgba(255,255,255,.16)';
  let der = '', abajo = '';
  if (s && s.lesionado) {
    const pt = parteDe(p.id), h = hoy(), v = pt?.vuelta_est, n = v ? diasEntre(h, v) : null; // R14-II: la nota NUNCA va en el hero
    const les = `<div class="hero-r"><div class="ring" style="background:${gris}"><b style="font-size:20px;color:rgba(255,255,255,.7)">LES.</b></div></div>`;
    let cd = 'Lesionado'; der = les; // R39-II: con vuelta estimada, anillo con cuenta regresiva (mismo markup que vacaciones)
    if (n > 0) { const d0 = pt.desde || h, dur = diasEntre(d0, v), tr = diasEntre(d0, h), prog = Math.min(360, Math.max(12, (tr + 1) / (dur + 1) * 360));
      der = `<div class="hero-r"><div class="ring hero-cdr" style="background:conic-gradient(var(--lime) ${prog}deg,${gris} 0)"><b>${n}<small>${n === 1 ? 'día' : 'días'}</small><small class="pv">para volver</small></b></div></div>`;
      cd = `Vuelta estimada ${fechaCorta(v)}`; }
    else if (n === 0) { der = `<div class="hero-r"><div class="ring hero-cdr" style="background:conic-gradient(var(--lime) 360deg,${gris} 0)"><b>HOY</b></div></div>`; cd = 'Vuelta estimada hoy · contale al staff cómo estás'; }
    else if (n != null) cd = `Vuelta estimada vencida (${fechaCorta(v)}) · contale al staff cómo estás`;
    abajo = `<p class="hero-msg">${LES_ASIS}</p><p class="hero-cd">${cd}</p>`;
  } else if (s) {
    const sin = sinDatos(s);
    if (sin) { // R12-III: 'previa' = cuenta regresiva al próximo entreno (saltea vacaciones), sin la fila de guiones
      const h = hoy(), f = proxEntreno(h, true), n = f ? diasEntre(h, f) : null, vac = enVacaciones(h);
      const vv = VACACIONES.find(([a, b]) => h >= a && h <= b);
      const prog = n == null ? 0 : vv ? (diasEntre(vv[0], h) + 1) / (diasEntre(vv[0], vv[1]) + 1) * 360 : Math.max((7 - Math.min(n, 7)) / 7 * 360, 12); // R13-II: en vacaciones el anillo se llena hacia la vuelta; si no, piso de 12deg
      der = `<div class="hero-r"><div class="ring hero-cdr" style="background:conic-gradient(var(--lime) ${prog}deg,${gris} 0)"><b>${n == null ? '' : n ? `${n}<small>${n === 1 ? 'día' : 'días'}</small>${vac ? '<small class="pv">para volver</small>' : ''}` : 'HOY'}</b></div></div>`;
      abajo = f ? `<p class="hero-cd">${textoProx()}</p>` : '';
    } else {
      der = `<div class="hero-r"><div class="ring" style="background:conic-gradient(${color(s.total)} ${s.total * 3.6}deg,${gris} 0)"><b>${s.total}</b></div></div>`;
      const st = [['Asistencia', s.pct == null ? '—' : s.pct + '%'], ['Jueves', s.juevesFecha ? s.jue + '/15' : '—'], ['Tests', s.matPct == null ? '—' : s.mat + '/20'], ['Puntualidad', s.punt + '/10']]; // r16-fix1: mismo criterio que desglose()
      const per = `Últimas 4 semanas · ${s.ses} ${s.ses === 1 ? 'entreno' : 'entrenos'}`;
      abajo = `<p class="hero-msg">${mensaje(s.total)}</p>` + (S.verPerfil ? `<div class="hero-det hero-des"><p>${per}</p>${desglose(s)}</div>` // r42: con el perfil abierto, el desglose reemplaza a los 4 cuadros
        : `<div class="hero-st">${st.map(([t, v]) => `<div><b>${v}</b><span>${t}</span></div>`).join('')}</div>
      <details class="hero-det"><summary>Ver cómo se calcula</summary><p class="hero-msg">${per}</p>${desglose(s)}</details>`);
    }
  }
  const m = !(s && s.lesionado) && partidoHoy(); // R15-II: día de partido (por fecha de hoy, no por proxPartido: sigue aunque ya haya resultado)
  if (m) {
    const i = infoProx(m), vs = `vs ${esc(i.rival)}`, lv = i.loc ? 'Local' : 'Visitante';
    const k = i.hora ? mins(i.hora) - mins(horaPalma(Date.now())) : null;
    const ring = (bg, c) => `<div class="hero-r"><div class="ring hero-cdr" style="background:${bg}">${c}</div></div>`;
    if (k == null) { der = ring('var(--lime)', '<b>HOY</b>'); abajo = `<p class="hero-cd">Día de partido ${vs}</p>`; }
    else if (m.gl != null || k <= -100) {
      const res = m.gl != null ? `Terminó · Ponent ${i.loc ? m.gl : m.gv}–${i.loc ? m.gv : m.gl}` : 'Terminó · mirá el resultado';
      der = ring(gris, '<b class="fin">FINAL</b>');
      abajo = `<p class="hero-cd" data-act="irTorneo" role="button" tabindex="0">${res} ›</p>`;
    } else if (k <= 0) { der = ring('var(--lime)', '<b class="live"><i class="pulso" aria-hidden="true"></i>EN JUEGO</b>'); abajo = `<p class="hero-cd">En juego · ${vs} · ${lv}</p>`; }
    else {
      der = ring(`conic-gradient(var(--lime) ${Math.max(12, (1440 - k) / 1440 * 360)}deg,${gris} 0)`, k >= 60 ? `<b>${Math.floor(k / 60)} <small>H</small></b>` : `<b>${k} <small>MIN</small></b>`);
      abajo = `<p class="hero-cd">Día de partido · ${i.hora} ${vs} · ${lv}</p>`;
    }
  }
  const cinta = juega && aplicado(p) ? '<span class="hero-cinta">★ Jugador Aplicado</span>' : '';
  const vp = `<button class="hero-vp" data-act="verPerfil" aria-expanded="${!!S.verPerfil}" aria-controls="perfil">${S.verPerfil ? 'Cerrar perfil' : 'Ver perfil'}<i aria-hidden="true">›</i></button>`; // pedido 13
  return `<section class="hero">${cinta}<div class="hero-top">${av(p.id, 'av hero')}<div class="sp"><h2 class="hero-nm">${esc(p.nombre)}</h2><div class="hero-sub">${esc(sub)}</div></div>${der}</div>${abajo}${vp}</section>`;
}

/* ===== R2: racha de entrenos e insignias (todo calculado en el cliente, sin base) ===== */
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const esDiaEntreno = f => f >= INICIO && !enVacaciones(f) && ENTRENO.includes(diaSem(f));
const hastaR = () => S.dbgHasta || hoy(); // "hoy" para la racha (dbgRacha lo simula)
const PRES = s => s === 'presente' || s === 'tarde' || s === 'diferenciado'; // diferenciado: lesionado que vino y entrenó aparte, cuenta como presente
const estDe = (eid, pid) => (S.d.asist.find(a => a.entrenamiento_id === eid && a.jugador_id === pid) || {}).estado;
/* Sesiones que cuentan: lun/mar/jue cargados, desde INICIO, fuera de vacaciones. Una por fecha, de la más nueva a la más vieja */
function sesionesValidas(hasta = hoy()) {
  const m = new Map();
  S.d.entrenos.forEach(e => { const f = e.fecha.slice(0, 10); if (f <= hasta && esDiaEntreno(f) && !m.has(f)) m.set(f, { id: e.id, fecha: f }); });
  return [...m.values()].sort((a, b) => b.fecha.localeCompare(a.fecha));
}
/* Presente/tarde suma, avisó congela, faltó o sin marcar corta. La sesión de hoy sin marca todavía no corta */
function racha(p, hasta = hoy()) {
  const ses = sesionesValidas(hasta), est = e => estDe(e.id, p.id), hoySinMarca = e => e.fecha === hasta && !est(e);
  let actual = 0, mejor = 0, run = 0;
  for (const e of ses) { const s = est(e); if (hoySinMarca(e) || s === 'aviso') continue; if (PRES(s)) actual++; else break; }
  for (const e of [...ses].reverse()) { const s = est(e); if (hoySinMarca(e) || s === 'aviso') continue; if (PRES(s)) mejor = Math.max(mejor, ++run); else run = 0; }
  const semanas = {};
  ses.forEach(e => { const k = masDias(e.fecha, -((diaSem(e.fecha) + 6) % 7)); (semanas[k] = semanas[k] || []).push(e); });
  const semanaPerfecta = Object.values(semanas).some(w => ENTRENO.every(d => w.some(e => diaSem(e.fecha) === d && PRES(est(e)))));
  return { actual, mejor, semanaPerfecta, ses, est };
}
/* Semana en curso (lun→dom) hasta h: un punto por día válido. Reusa sesionesValidas y el criterio de racha():
   presente/tarde = pres, avisó = aviso, faltó o pasada sin marca = falta, futura u hoy sin marca = pend.
   Un día válido pasado que el staff no cargó no cuenta (igual que en la racha) */
function semanaActual(p, h = hastaR()) {
  const lunes = masDias(h, -((diaSem(h) + 6) % 7)), ses = new Map(sesionesValidas(h).map(e => [e.fecha, e])), r = [];
  for (let i = 0; i < 7; i++) {
    const f = masDias(lunes, i); if (!esDiaEntreno(f)) continue;
    const e = ses.get(f), s = e && estDe(e.id, p.id);
    if (f > h || (f === h && !s)) r.push({ fecha: f, estado: 'pend' });
    else if (e) r.push({ fecha: f, estado: PRES(s) ? 'pres' : s === 'aviso' ? 'aviso' : 'falta' });
  }
  return r;
}
/* R22-II: semana del partido f para la convocatoria. dias = días de entreno de esa semana anteriores al partido y desde el alta
   del jugador (mismo corte que pctAsist: p.created_at en día de Palma, f >= alta). w = semanaActual hasta el partido (o hasta hoy si es antes) */
const semPartido = (p, f) => {
  const lun = masDias(f, -((diaSem(f) + 6) % 7)), h = hastaR(), alta = p.created_at ? hoyEn(Date.parse(p.created_at)) : '';
  if (h < lun) return { sin: true };
  const dias = [0, 1, 2, 3, 4, 5, 6].map(i => masDias(lun, i)).filter(d => esDiaEntreno(d) && d < f && d >= alta);
  return { dias, w: semanaActual(p, f < h ? f : h), h };
};
/* 'Entrenó X de M' por jugador en la convocatoria del staff. Lesionado o que no juega: '' (queda el tag de lesión de siempre) */
const entrenoX = (p, f) => { // R23-III: cálculo compartido por entrenoConv y entrenoNiv (x = null si no hay días que contar)
  if (!p || p.lesionado || !juegaP(p)) return null;
  const s = semPartido(p, f); if (s.sin || !s.dias.length) return { s, x: null };
  const est = d => (s.w.find(x => x.fecha === d) || {}).estado;
  return { s, est, x: s.dias.filter(d => est(d) === 'pres').length };
};
function entrenoConv(p, f) {
  const e = entrenoX(p, f); if (!e) return '';
  const { s, est, x } = e; if (s.sin) return 'Semana sin arrancar';
  if (!s.dias.length) return 'Sin entrenos esta semana';
  const pend = s.dias.filter(d => d > s.h || est(d) === 'pend').map(d => DIAS_C[diaSem(d)].toLowerCase());
  return `Entrenó ${x} de ${s.dias.length}${pend.length > 1 ? ` · faltan ${listaY(pend)}` : pend.length ? ` · ${pend[0]} pendiente` : ''}`;
}
/* R23-III: nivel del chip 'Entrenó X de M': ok = todos, med = le faltó uno, baj = el resto; '' sin chip */
const entrenoNiv = (p, f) => { const e = entrenoX(p, f); if (!e || e.x == null) return ''; const m = e.s.dias.length; return e.x === m ? 'ok' : e.x >= m - 1 ? 'med' : 'baj'; };
const listaY = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : a.join('');
/* R11-1: Código del día. Misma pregunta para todos en el día de Palma, 4 opciones del mismo bloque, un intento por día.
   R12-I: registro por cuenta en localStorage cod:<uid>:<fecha> = {r:'ok'|'mal', sel, q:id correcto, ops:[ids en el orden mostrado]}
   (la pregunta queda congelada al responder), racha en cod:<uid>:racha, poda a 40 días. Desde CORTE el correcto sale de una
   bolsa barajada por ciclo (cada código una vez por ciclo, sin repetir en el borde). Cero requests, cero escrituras en DB */
const hashStr = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; };
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const COD_CORTE = '2026-12-13'; // antes: hash viejo exacto (la pregunta del 12/12 no cambia para quien ya respondió)
const diasEntre = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
function ordenCiclo(ids, c) { const o = [...ids], r = mulberry32(hashStr('ciclo' + c)); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
function bolsa(ids, c) { const o = ordenCiclo(ids, c); if (c > 0 && o.length > 2 && o[0] === ordenCiclo(ids, c - 1)[o.length - 1]) [o[0], o[1]] = [o[1], o[0]]; return o; }
function codDelDia(h = hoy()) {
  const L = S.d.codigos || []; if (L.length < 4) return null;
  let ok;
  if (h < COD_CORTE) ok = L[hashStr(h) % L.length];
  else { const ids = L.map(c => c.id).sort((x, y) => x < y ? -1 : x > y ? 1 : 0), n = ids.length, idx = diasEntre(COD_CORTE, h), id = bolsa(ids, Math.floor(idx / n))[idx % n]; ok = L.find(c => c.id === id); }
  const bl = [...new Set(L.map(c => c.bloque))], bi = bl.indexOf(ok.bloque);
  const de = b => L.filter(c => c.bloque === b && c !== ok);
  let cand = de(ok.bloque); const dis = [];
  for (const extra of [bl[bi + 1], bl[bi - 1], ...bl]) { if (cand.length >= 3) break; if (extra != null && extra !== ok.bloque) cand = [...new Set([...cand, ...de(extra)])]; }
  for (let i = 0; i < 3 && cand.length; i++) dis.push(cand.splice(hashStr(h + '|' + i) % cand.length, 1)[0]);
  const ops = [ok, ...dis];
  for (let i = ops.length - 1; i > 0; i--) { const j = hashStr(h + '|o' + i) % (i + 1); [ops[i], ops[j]] = [ops[j], ops[i]]; }
  return { ok, ops };
}
const ck = h => `cod:${S.me.id}:${h}`;
const codLeer = h => { try { return JSON.parse(localStorage.getItem(ck(h))); } catch { return null; } };
const LEGACY_COD = k => /^cod(Dia|Sel):/.test(k) || k === 'codRacha';
function codMigrar() { // una vez por dispositivo y cuenta: codDia:/codSel: (sin uid) → cod:<uid>:<fecha> sin q/ops
  const flag = `codMig:${S.me.id}`;
  try { if (localStorage.getItem(flag)) return;
    Object.keys(localStorage).forEach(k => { const m = /^codDia:(\d{4}-\d{2}-\d{2})$/.exec(k); if (!m) return;
      if (!localStorage.getItem(ck(m[1]))) localStorage.setItem(ck(m[1]), JSON.stringify({ r: localStorage.getItem(k), sel: localStorage.getItem('codSel:' + m[1]) })); });
    Object.keys(localStorage).filter(LEGACY_COD).forEach(k => localStorage.removeItem(k));
    localStorage.setItem(flag, '1'); } catch {}
}
function codPodar(h) { const pre = `cod:${S.me.id}:`, lim = masDias(h, -40);
  try { Object.keys(localStorage).forEach(k => { if (!k.startsWith(pre)) return; const f = k.slice(pre.length); if (/^\d{4}-\d{2}-\d{2}$/.test(f) && f < lim) localStorage.removeItem(k); }); } catch {} }
function codRacha() {
  let f = hoy(); if (!codLeer(f)) f = masDias(f, -1);
  let n = 0; while (codLeer(f)?.r === 'ok') { n++; f = masDias(f, -1); }
  try { localStorage.setItem(`cod:${S.me.id}:racha`, n); } catch {} return n;
}
/* La pregunta de hoy: la congelada si ya respondió (q + ops), si no la del día. falta=true si un código guardado ya no existe */
function codHoy(h) {
  const rec = codLeer(h), L = S.d.codigos || [];
  if (rec && rec.q != null && Array.isArray(rec.ops)) { const by = id => L.find(c => c.id === id), ok = by(rec.q), ops = rec.ops.map(by);
    return ok && ops.every(Boolean) ? { rec, q: { ok, ops } } : { rec, q: null, falta: true }; }
  return { rec, q: codDelDia(h) };
}
function vCodigoDia() {
  const h = hoy(); codMigrar(); codPodar(h);
  const { rec, q, falta } = codHoy(h), res = rec?.r, n = res ? codRacha() : 0;
  const pie = res ? `<p class="cod-fin"><b>${res === 'ok' ? '¡Bien! ✓' : 'Esta vez no'}</b> · Volvé mañana · cambia a las 00:00 de Palma</p>
    <p class="muted" style="margin:4px 0 0">Racha en este dispositivo: ${n} 🔥${n >= 7 ? ' <span class="pill sello">🧠 7 días</span>' : ''}</p>` : '';
  if (falta) return `<div class="card coddia"><h2>Código del día</h2><p class="cod-q">Respondiste hoy ${res === 'ok' ? '✓' : '✗'}</p>${pie}</div>`;
  if (!q) return '';
  const pop = S.codPop === h; S.codPop = undefined; // el festejo va una sola vez, justo al acertar
  const tapar = t => q.ok.nombre.trim() ? t.replace(new RegExp(q.ok.nombre.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '…') : t; // que el detalle no regale la respuesta
  const ops = q.ops.map((c, i) => `<button class="cod-op${res ? (c === q.ok ? ' cod-ok' + (pop ? ' cod-pop' : '') : c.nombre === rec.sel ? ' cod-mal' : '') : ''}" ${res ? 'disabled' : `data-act="responderCod" data-i="${i}"`}>${esc(c.nombre)}</button>`).join('');
  return `<div class="card coddia"><h2>Código del día</h2><p class="muted" style="margin:2px 0 8px">${esc(q.ok.bloque)} · ¿Qué código es?</p><p class="cod-q cod-det">${esc(tapar(q.ok.detalle))}</p><button class="cod-mas" data-act="codMas" hidden aria-label="Ver el detalle completo"></button>
    <div class="cod-ops">${ops}</div>${pie}</div>`;
}
/* R11-2: ranking de Fuerza (RM de banca/sentadilla/muerto de profiles). Desde 13/12 se muestran los kg de todos (pedido del admin).
   Ranking denso: empatados comparten puesto y el siguiente es el puesto +1 (1º, 1º, 2º, 2º, 3º) */
const FZ = { banca: ['rm_banca', 'Banca'], sentadilla: ['rm_sentadilla', 'Sentadilla'], muerto: ['rm_muerto', 'Muerto'] };
const kgTxt = n => String(Math.round(n * 10) / 10).replace('.', ',');
function vFuerza(enLb = false) { // R32-II: enLb = cuerpo dentro del Leaderboard (sin card ni h2; mismo id para deep links)
  const ej = FZ[S.fzEj] ? S.fzEj : 'banca', [k, nom] = FZ[ej];
  const con = jugadores().filter(p => +p[k] > 0).map(p => ({ id: p.id, v: +p[k] })).sort((a, b) => b.v - a.v);
  const vals = [...new Set(con.map(x => x.v))]; con.forEach(x => { x.pos = 1 + vals.indexOf(x.v); });
  const yo = con.find(x => x.id === S.me.id);
  const lista = con.map(x => ({ id: x.id, n: nombre(x.id), pos: x.pos, yo: x.id === S.me.id, pts: kgTxt(x.v) + ' kg' }));
  const chips = `<div class="chips fz-chips" role="group" aria-label="Ejercicio">${Object.entries(FZ).map(([e, [, t]]) => `<button class="${e === ej ? 'on' : ''}" data-act="fzEj" data-ej="${e}" aria-pressed="${e === ej}">${t}</button>`).join('')}</div>`;
  const cta = `<button class="btn fz-cta" data-act="fzRm" data-ej="${ej}">${yo ? 'Actualizar RM' : 'Cargá tu RM'}</button>`;
  let mia;
  if (yo && con.length < 2) mia = `Tu RM: ${kgTxt(yo.v)} kg · invitá a otro a cargar el suyo`;
  else if (yo) { const arriba = con.filter(x => x.v > yo.v).pop();
    mia = `Estás ${yo.pos}º${arriba ? ` · te faltan ${kgTxt(Math.ceil((arriba.v - yo.v) / 2.5) * 2.5)} kg para el ${arriba.pos}º` : ''} <span class="muted">· tu RM: ${kgTxt(yo.v)} kg</span>`; }
  else mia = 'Cargá tu RM para entrar al ranking';
  const fila = x => `<div class="li${x.yo ? ' anot-yo' : ''}"><div class="dot" style="background:var(--grn);width:32px;height:32px;font-size:15px">${x.pos}</div><span class="sp nm">${esc(x.n)}</span><b class="fz-kg">${x.pts}</b></div>`;
  const cuerpo = con.length <= 1 ? `<p class="muted" style="margin:0 0 10px">${con.length ? 'Por ahora sos el único con RM de ' + nom.toLowerCase() + '. Hacen falta más para armar el podio.' : 'Nadie cargó su RM de ' + nom.toLowerCase() + ' todavía. Sé el primero.'}</p>${cta}`
    : vPodio(lista, fila, 'Podio de fuerza · ' + nom, 'jugador') + (con.length === 2 || !yo ? cta : '');
  return `<div class="${enLb ? 'fuerza lb-in' : 'card fuerza'}" id="fuerza">${enLb ? '' : '<h2>Fuerza</h2>'}${chips}${cuerpo}<p class="fz-mia">${mia}</p></div>`;
}
/* R12-II: 'Tu bloque' (19/12 → 03/01, por fecha de Palma). Todo con datos ya cargados: cero requests, nunca llama a mvpRes() */
const bloqueVisible = () => { const h = hoy(); return h >= '2026-12-19' && h <= '2027-01-03'; };
function bloqueLineas(p) {
  const ses = sesionesValidas(BLOQUE.fin).filter(e => e.fecha >= BLOQUE.ini && S.d.asist.some(a => a.entrenamiento_id === e.id));
  const pres = ses.filter(e => PRES(estDe(e.id, p.id))).length, r = racha(p), ins = insignias(p), mat = contarVistos();
  const mvp = S.d.partidos.some(x => x.mvp_id === p.id);
  return { ses: ses.length, pres, r, ins, mvp, mat, cod: codRacha(), vuelta: proxEntreno(masDias(VACACIONES[0][1], 1), true),
    entrenos: ses.length ? `Entrenos: ${pres} de ${ses.length}` : 'El staff no cargó listas en este bloque' };
}
/* R31-III: 'Vacaciones activas' (21/12 → 03/01): 6 sesiones en casa con check-in en este celular. Sin DB ni requests */
const VAC_ACT = { ini: VACACIONES[0][0], fin: VACACIONES[0][1], meta: 6, teaser: '2026-12-19' };
const vacK = () => 'vac:' + S.me.id + ':2026';
function vacDias() {
  try { const a = JSON.parse(localStorage.getItem(vacK()) || '[]'); return Array.isArray(a) ? [...new Set(a.filter(f => typeof f === 'string' && f >= VAC_ACT.ini && f <= VAC_ACT.fin))].sort() : []; } catch { return []; }
}
function vacGuardar(a) { try { localStorage.setItem(vacK(), JSON.stringify(a)); return true; } catch { toast('No se pudo guardar en este celular'); return false; } }
const vacTexto = n => `🏉 Ponent en vacaciones: llevo ${n}/${VAC_ACT.meta} sesiones. Volvemos el ${fechaCorta(fVuelta())} 💚⚫`;
function vVacAct(p) {
  const h = hoy(); if (!juegaP(p) || h < VAC_ACT.teaser || h > VAC_ACT.fin) return '';
  if (h < VAC_ACT.ini) return `<div class="card vacact"><h2>Vacaciones activas</h2><p class="va-t">Arranca el ${fechaCorta(VAC_ACT.ini)}: 6 sesiones de 30' en casa antes de la vuelta</p></div>`;
  const d = vacDias(), n = d.length, ya = d.includes(h);
  const pts = Array.from({ length: VAC_ACT.meta }, (_, i) => `<i class="va-pt${i < n ? ' on' : ''}"></i>`).join('');
  return `<div class="card vacact"><div class="row"><h2 class="sp" style="margin:0">Vacaciones activas</h2><b class="va-n">${n}<span>/${VAC_ACT.meta}</span></b></div>
    <div class="va-pts" role="img" aria-label="${n} de ${VAC_ACT.meta} sesiones">${pts}</div>
    <p class="va-t">Rutina: Fuerza + carrera suave · la que te pasó el staff</p>${n >= VAC_ACT.meta ? '<p class="va-ok">Llegás a la vuelta en forma 🔥</p>' : ''}
    ${ya ? '<p class="va-hoy">✓ Hoy hecho · <a href="#" data-act="vacDeshacer">deshacer</a></p>' : '<button class="btn lime va-btn" data-act="vacHice">Hice mi sesión hoy</button>'}
    <button class="btn ghost va-btn" data-act="vacCompartir">Compartir al grupo</button><p class="va-ley">Se guarda en este celular</p></div>`;
}
/* r65: Gimnasio de fiestas (propuesta de Pedro, v3-33). Plan desde gym-programa.json, cargas en gym_sesiones,
   puntos calculados en la base (gym_puntos). Kilos y molestias: solo el jugador y el staff (RLS) */
const GYM = { ver: '2026-12-19', ini: '2026-12-19', fin: '2027-01-09', hasta: '2027-01-16' };
const GYM_COLS = 'id,jugador_id,fecha,tipo,sesion,rpe,molestias,ejercicios,anulada,created_at';
const GYM_PTS = { gimnasio: 10, acondicionamiento: 8, activacion: 4 };
const GYM_TIPO = { gimnasio: 'Gimnasio', acondicionamiento: 'Acondicionamiento', activacion: 'Activación' };
const gymSem = f => f < '2026-12-19' ? 'pre' : f <= '2026-12-27' ? 'S1' : f <= '2027-01-01' ? 'S2' : f <= '2027-01-03' ? 'D' : f <= '2027-01-09' ? 'S3' : 'post';
const gymVisible = () => { const h = hoy(); return aprobado() && h >= GYM.ver && h <= GYM.hasta && (juegaP(S.me) || esStaff()); };
const gymGrupoDe = id => lineaDe(id) === 'Backs' ? 'backs' : lineaDe(id) === 'Forwards' ? 'delanteros' : null;
const gymMias = () => (S.d.gym || []).filter(x => x.jugador_id === S.me.id);
const gymDeSem = (rows, sem) => rows.filter(x => !x.anulada && gymSem(x.fecha) === sem);
const gymSesTxt = x => x.tipo === 'gimnasio' ? (x.sesion === 'P' ? 'Gimnasio breve' : 'Gimnasio ' + x.sesion) : GYM_TIPO[x.tipo];
function gymProgCargar() {
  if (S.gymProgVuelo) return; S.gymProgVuelo = true; S.gymProgErr = false;
  fetch('gym-programa.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(j => { S.gymProg = j; }).catch(e => { console.warn('gym-programa', e); S.gymProgErr = true; })
    .finally(() => { S.gymProgVuelo = false; if (S.tab === 'gym') renderQuieto(); });
}
async function gymRecargar() {
  const [a, b] = await Promise.all([sb.from('gym_sesiones').select(GYM_COLS).gte('fecha', GYM.ini).order('fecha'), sb.rpc('gym_puntos')]);
  if (!a.error) S.d.gym = a.data || []; if (!b.error) S.d.gymPts = b.data || [];
  return !a.error && !b.error;
}
/* Estado de la semana: qué falta para la semana completa (+10) */
function gymSemana(rows, sem) {
  const r = gymDeSem(rows, sem), abc = new Set(r.filter(x => x.tipo === 'gimnasio' && 'ABC'.includes(x.sesion)).map(x => x.sesion));
  const gn = r.filter(x => x.tipo === 'gimnasio').length, ac = r.filter(x => x.tipo === 'acondicionamiento').length, act = r.filter(x => x.tipo === 'activacion').length;
  if (sem === 'S3') return { r, items: [['Gimnasio breve', gn >= 1], ['Activación', act >= 1]], completa: gn >= 1 && act >= 1, minimo: gn >= 1 };
  return { r, items: [['A', abc.has('A')], ['B', abc.has('B')], ['C', abc.has('C')], ['Acond.', ac >= 1]], completa: abc.size >= 3 && ac >= 1, minimo: gn >= 2 && ac >= 1 };
}
function gymRanking() {
  return (S.d.gymPts || []).map(x => ({ ...x, nombre: nombre(x.jugador_id) })).filter(x => x.nombre !== '—')
    .sort((a, b) => b.puntos - a.puntos || b.sesiones - a.sesiones || a.nombre.localeCompare(b.nombre));
}
const gymPuntosMios = () => (S.d.gymPts || []).find(x => x.jugador_id === S.me.id)?.puntos || 0;
const gymSemNombre = sem => ({ pre: 'Arranca el lunes 21', S1: 'Semana 1 · carga moderada', S2: 'Semana 2 · carga principal', D: 'Descarga (2 y 3 de enero)', S3: 'Semana 3 · vuelta al club', post: 'Bloque terminado' }[sem]);
function gymChips(st) { return `<div class="gy-chips">${st.items.map(([t, ok]) => `<span class="gy-chip${ok ? ' on' : ''}">${ok ? '✓ ' : ''}${esc(t)}</span>`).join('')}</div>`; }
/* Inicio: card corta (reemplaza 'Vacaciones activas') */
function vGymMini(p) {
  if (!gymVisible() || !juegaP(p)) return '';
  const h = hoy(), sem = gymSem(h), abre = h >= GYM.ini && h <= GYM.fin;
  const st = ['S1', 'S2', 'S3'].includes(sem) ? gymSemana(gymMias(), sem) : null, pts = gymPuntosMios();
  return `<div class="card gymmini"><div class="row"><h2 class="sp" style="margin:0">Gimnasio de fiestas</h2>${abre || sem === 'post' ? `<b class="gy-pts">${pts}<span> pts</span></b>` : ''}</div>
    <p class="gy-sub">${esc(gymSemNombre(sem))}${sem === 'pre' ? ': mirá tu plan A, B y C' : ''}</p>${st ? gymChips(st) : ''}
    <div class="gy-btns"><button class="btn ghost sm" data-tab="gym">Ver mi plan</button>${abre ? '<button class="btn lime sm" data-act="gymCargar">Cargar sesión</button>' : ''}</div></div>`;
}
function vGymPlan(P, g, sem) {
  const grp = P.grupos[g], w = sem === 'S2' ? 'semana2' : 'semana1';
  const dosis = d => d ? `${d.series}×${esc(d.repeticiones)}${d.unidad === 'segundos' ? ' s' : d.unidad === 'metros' ? ' m' : ''}` : '';
  const seg = `<div class="seg gy-seg">${[['delanteros', 'Forwards'], ['backs', 'Backs']].map(([k, t]) => `<button data-act="gymGrupo" data-g="${k}" class="${g === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  let cuerpo;
  if (sem === 'D') cuerpo = `<p class="gy-nota">${esc(P.semanas.find(s => s.id === 'descarga')?.nota || '')}</p>`;
  else if (sem === 'S3') cuerpo = `<ul class="gy-dias">${P.puestaAPunto.dias.map(d => `<li><b>${esc(d.dia)}</b> ${esc(d.que)}</li>`).join('')}</ul><p class="gy-nota">${esc(P.puestaAPunto.regla)}</p>`;
  else {
    const hechas = new Set(gymDeSem(gymMias(), sem).filter(x => x.tipo === 'gimnasio').map(x => x.sesion)), prox = ['A', 'B', 'C'].find(s => !hechas.has(s));
    cuerpo = ['A', 'B', 'C'].map(s => { const ses = grp.sesiones[s];
      return `<details class="gy-ses"${s === prox ? ' open' : ''}><summary><b>${esc(ses.nombre)}</b>${hechas.has(s) ? '<span class="gy-ok">✓ hecha</span>' : ''}</summary>
        ${ses.ejercicios.map(e => `<div class="gy-ej"><div class="row"><b class="sp">${esc(e.nombre)}</b><span class="gy-dos">${dosis(e[w])}</span></div>
          <p>RPE ${esc(e.rpe)} · ${esc(e.nota)}${e.alternativa ? `<br><span class="muted">Alternativa: ${esc(e.alternativa)}</span>` : ''}</p></div>`).join('')}</details>`; }).join('');
    const ac = P.acondicionamientoSinClub;
    cuerpo += `<details class="gy-ses"><summary><b>Acondicionamiento (2 por semana)</b></summary><p class="gy-nota">${esc(ac.cuando)} ${esc(ac.calentamiento)}</p>
      ${(ac[g] || []).map(a => `<div class="gy-ej"><b>${esc(a.nombre)}</b><p>${esc(a[w] || '')}<br><span class="muted">${esc(a.como || '')}</span></p></div>`).join('')}
      ${ac.alternativaSinCorrer ? `<p class="muted gy-nota">${esc(ac.alternativaSinCorrer)}</p>` : ''}</details>`;
  }
  const semObj = P.semanas.find(s => s.id === (sem === 'D' ? 'descarga' : sem));
  return `<div class="card gy-plan"><h2>Tu plan</h2><p class="gy-sub">${esc(semObj?.nombre || '')}${semObj?.rpePrincipales ? ` · RPE ${esc(semObj.rpePrincipales)}` : ''}</p>${seg}
    ${grp?.enfasis ? `<p class="muted gy-nota">${esc(grp.enfasis)}</p>` : ''}${semObj?.nota && sem !== 'D' ? `<p class="gy-nota">${esc(semObj.nota)}</p>` : ''}${cuerpo}
    <details class="gy-ses"><summary><b>Cómo elegir el peso</b></summary><ul class="gy-dias">${P.principios.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details></div>`;
}
function vGymRanking() {
  const rk = gymRanking(); if (!rk.length) return '';
  const prom = k => { const xs = rk.filter(x => x.grupo === k && !x.fuera_duelo); return xs.length ? Math.round(xs.reduce((s, x) => s + x.puntos, 0) / xs.length * 10) / 10 : 0; };
  const f = prom('Forwards'), b = prom('Backs'), tot = f + b || 1;
  let pos = 0, prev = null;
  const filas = rk.map((x, i) => { if (x.puntos !== prev) { pos = i + 1; prev = x.puntos; }
    return `<li class="${x.jugador_id === S.me.id ? 'yo' : ''}"><span class="gy-pos">${pos}</span><span class="sp">${esc(x.nombre)}${x.fuera_duelo ? ' <span class="gy-tag">plan aparte</span>' : ''}</span><span class="gy-g">${x.grupo === 'Forwards' ? 'FW' : x.grupo === 'Backs' ? 'BK' : ''}</span><b>${x.puntos}</b></li>`; }).join('');
  return `<div class="card gy-rank"><h2>Ranking</h2><div class="gy-duelo"><div class="row"><b>Forwards ${f}</b><span class="sp"></span><b>${b} Backs</b></div>
    <div class="gy-bar"><i style="width:${Math.round(f / tot * 100)}%"></i></div><p class="muted">Promedio por jugador de cada grupo. Lesionados y de vacaciones no cuentan para el promedio.</p></div>
    <ol class="gy-lista">${filas}</ol><p class="muted gy-nota">Gimnasio 10 · acondicionamiento 8 · activación 4 · semana completa +10 · mejora de tu marca +5 (una vez por ejercicio). Se compite por constancia, no por kilos: los kilos solo los ven vos y el staff.</p></div>`;
}
function vGymMias() {
  const m = gymMias().slice().sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id); if (!m.length) return '';
  const lim = Date.now() - 48 * 36e5;
  return `<div class="card gy-mias"><h2>Mis cargas</h2><ul class="gy-cargas">${m.map(x => `<li${x.anulada ? ' class="anul"' : ''}><div class="sp"><b>${esc(gymSesTxt(x))}</b> <span class="muted">${esc(fechaCorta(x.fecha))}${x.rpe ? ' · RPE ' + x.rpe : ''}</span>
    ${(x.ejercicios || []).filter(e => e.kg != null).length ? `<br><span class="muted">${(x.ejercicios || []).filter(e => e.kg != null).map(e => esc(gymEjNombre(e.id)) + ' ' + e.kg + ' kg').join(' · ')}</span>` : ''}${x.molestias ? `<br><span class="gy-mol">Molestia: ${esc(x.molestias)}</span>` : ''}</div>
    ${x.anulada ? '<span class="gy-tag">anulada por el staff</span>' : `<b class="gy-p">+${GYM_PTS[x.tipo]}</b>${new Date(x.created_at).getTime() > lim ? `<button class="btn ghost sm" data-act="gymBorrar" data-id="${x.id}">Borrar</button>` : ''}`}</li>`).join('')}</ul></div>`;
}
function gymEjNombre(id) { const P = S.gymProg; if (!P) return id; for (const g of Object.values(P.grupos)) for (const s of Object.values(g.sesiones)) { const e = s.ejercicios.find(x => x.id === id); if (e) return e.nombre.replace(/\s*\(.*\)$/, ''); } return id; }
function vGymStaff(sem) {
  const rk = gymRanking(), todas = S.d.gym || [];
  const semV = ['S1', 'S2', 'S3'].includes(sem) ? sem : sem === 'D' ? 'S2' : 'S1';
  const filas = rk.map(x => ({ ...x, st: gymSemana(todas.filter(r => r.jugador_id === x.jugador_id), semV) }))
    .sort((a, b) => a.st.minimo - b.st.minimo || a.st.r.length - b.st.r.length || a.nombre.localeCompare(b.nombre));
  const flojos = filas.filter(x => !x.st.minimo && !x.fuera_duelo).length;
  const mol = todas.filter(r => r.molestias && r.fecha >= masDias(hoy(), -7)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const ult = todas.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 25);
  return `<div class="card gy-staff"><h2>Control del staff</h2><p class="gy-sub">${esc(gymSemNombre(semV))} · ${flojos ? `${flojos} sin el mínimo (${semV === 'S3' ? '1 gimnasio' : '2 gimnasios + 1 acondicionamiento'})` : 'todos con el mínimo'}</p>
    <ul class="gy-ctl">${filas.map(x => `<li><span class="sp">${esc(x.nombre)}${x.fuera_duelo ? ' <span class="gy-tag">plan aparte</span>' : ''}</span>${gymChips(x.st)}<span class="gy-est ${x.st.completa ? 'ok' : x.st.minimo ? 'mid' : 'no'}">${x.st.completa ? 'Completa' : x.st.minimo ? 'Mínimo' : 'Flojo'}</span></li>`).join('')}</ul>
    ${mol.length ? `<h3>Molestias (última semana)</h3><ul class="gy-cargas">${mol.map(r => `<li><div class="sp"><b>${esc(nombre(r.jugador_id))}</b> <span class="muted">${esc(fechaCorta(r.fecha))} · ${esc(gymSesTxt(r))}</span><br><span class="gy-mol">${esc(r.molestias)}</span></div></li>`).join('')}</ul>` : ''}
    ${ult.length ? `<details class="gy-ses"><summary><b>Últimas cargas</b></summary><ul class="gy-cargas">${ult.map(r => `<li${r.anulada ? ' class="anul"' : ''}><div class="sp"><b>${esc(nombre(r.jugador_id))}</b> <span class="muted">${esc(gymSesTxt(r))} · ${esc(fechaCorta(r.fecha))}${r.rpe ? ' · RPE ' + r.rpe : ''}</span>${(r.ejercicios || []).filter(e => e.kg != null).length ? `<br><span class="muted">${(r.ejercicios || []).filter(e => e.kg != null).map(e => esc(gymEjNombre(e.id)) + ' ' + e.kg + ' kg').join(' · ')}</span>` : ''}</div><button class="btn ghost sm" data-act="gymAnular" data-id="${r.id}" data-v="${r.anulada ? 0 : 1}">${r.anulada ? 'Rehabilitar' : 'Anular'}</button></li>`).join('')}</ul></details>` : ''}</div>`;
}
function vGym() {
  if (!S.gymProg) { if (!S.gymProgErr) gymProgCargar();
    return `<div class="card"><p class="muted">${S.gymProgErr ? 'No se pudo cargar el plan.' : 'Cargando el plan…'}</p>${S.gymProgErr ? '<button class="btn ghost sm" data-act="gymProgReintentar">Reintentar</button>' : ''}</div>`; }
  const h = hoy(), sem = gymSem(h), juega = juegaP(S.me), abre = h >= GYM.ini && h <= GYM.fin;
  const g = S.gymGrupo || gymGrupoDe(S.me.id) || 'delanteros', semP = sem === 'pre' ? 'S1' : sem === 'post' ? 'S3' : sem;
  const st = juega && ['S1', 'S2', 'S3'].includes(sem) ? gymSemana(gymMias(), sem) : null;
  const yo = juega ? `<div class="card gy-yo"><div class="row"><h2 class="sp" style="margin:0">${esc(gymSemNombre(sem))}</h2><b class="gy-pts">${gymPuntosMios()}<span> pts</span></b></div>
    ${st ? `<p class="gy-sub">Semana completa (+10): ${sem === 'S3' ? 'gimnasio breve + activación' : 'A, B y C + 1 acondicionamiento'}</p>${gymChips(st)}` : sem === 'pre' ? '<p class="gy-sub">Del 21/12 al 1/1 sin club: gimnasio A → B → C en días flexibles + 2 acondicionamientos por semana.</p>' : sem === 'D' ? '<p class="gy-sub">Descarga: nada fuerte, nada de recuperar lo que no se hizo.</p>' : ''}
    ${!gymGrupoDe(S.me.id) ? '<p class="gy-nota">Cargá tu puesto en tu perfil para ver directo tu plan de Forwards o Backs.</p>' : ''}
    ${abre ? '<button class="btn lime gy-cta" data-act="gymCargar">Cargar sesión</button><p class="muted gy-nota">Podés cargar hoy, ayer o anteayer. Lesionado: cargá como activación el trabajo que te indique el staff.</p>' : sem === 'pre' ? '<p class="muted gy-nota">La carga abre el lunes 21.</p>' : ''}</div>` : '';
  return `${yo}${vGymPlan(S.gymProg, g, semP)}${S.d.gymOk === false ? '<div class="card"><p class="muted">No se pudieron cargar los puntos.</p></div>' : vGymRanking()}${juega ? vGymMias() : ''}${esStaff() ? vGymStaff(sem) : ''}`;
}
/* Formulario de carga (menos de un minuto): fecha, tipo, kilos opcionales, RPE y molestias */
function gymForm() {
  const F = S.gymF, P = S.gymProg, sem = gymSem(F.f), g = gymGrupoDe(S.me.id) || S.gymGrupo || 'delanteros';
  const fechas = [0, 1, 2].map(n => masDias(hoy(), -n)).filter(f => f >= GYM.ini && f <= GYM.fin);
  const ops = sem === 'S3' ? [['gimnasio:P', 'Gimnasio breve'], ['activacion:', 'Activación'], ['acondicionamiento:', 'Acondicionamiento']]
    : sem === 'D' ? [['activacion:', 'Activación']] : [['gimnasio:A', 'Gimnasio A'], ['gimnasio:B', 'Gimnasio B'], ['gimnasio:C', 'Gimnasio C'], ['acondicionamiento:', 'Acondicionamiento'], ['activacion:', 'Activación']];
  if (!ops.some(o => o[0] === F.t)) F.t = ops[0][0];
  const [tipo, ses] = F.t.split(':'), ya = gymMias().some(x => x.fecha === F.f && x.tipo === tipo);
  const ult = id => { const r = gymMias().filter(x => !x.anulada).sort((a, b) => b.fecha.localeCompare(a.fecha)).flatMap(x => (x.ejercicios || []).filter(e => e.id === id && e.kg != null)); return r[0]?.kg; };
  const ejs = tipo === 'gimnasio' && 'ABC'.includes(ses) ? P.grupos[g].sesiones[ses].ejercicios.filter(e => e.equipo !== 'peso corporal') : [];
  const chip = (act, k, v, txt, on) => `<button type="button" class="${on ? 'on' : ''}" data-act="${act}" data-k="${k}" data-v="${v}">${txt}</button>`;
  return `<div class="gy-form"><p class="gy-lab">Día</p><div class="chips">${fechas.map((f, i) => chip('gymF', 'f', f, ['Hoy', 'Ayer', 'Anteayer'][i], F.f === f)).join('')}</div>
    <p class="gy-lab">Qué hiciste</p><div class="chips gy-wrap">${ops.map(([v, t]) => chip('gymF', 't', v, t, F.t === v)).join('')}</div>
    ${ya ? `<p class="gy-nota warn">Ya cargaste ${tipo === 'gimnasio' ? 'un gimnasio' : 'un' + (tipo === 'activacion' ? 'a activación' : ' acondicionamiento')} ese día: suma una sola vez por día.</p>` : ''}
    ${ejs.length ? `<p class="gy-lab">Kilos que usaste <span class="muted">(opcional, para tu marca)</span></p>${ejs.map(e => { const u = ult(e.id); return `<label class="gy-kg"><span class="sp">${esc(e.nombre.replace(/\s*\(.*\)$/, ''))}</span><input type="number" inputmode="decimal" min="0" max="400" step="0.5" data-gx="${esc(e.id)}" placeholder="${u != null ? u : '—'}"><span class="muted">kg</span></label>`; }).join('')}` : ''}
    <p class="gy-lab">¿Qué tan dura fue? (RPE)</p><div class="chips">${[5, 6, 7, 8, 9, 10].map(n => chip('gymF', 'rpe', n, n, F.rpe === n)).join('')}</div>
    <p class="gy-lab">Molestias <span class="muted">(opcional, solo la ve el staff)</span></p><textarea id="gyMol" rows="2" maxlength="300" placeholder="Ej.: me tiró el hombro en el press">${esc(F.mol || '')}</textarea>
    <button class="btn lime gy-cta" data-act="gymGuardar"${ya ? ' disabled' : ''}>Guardar · +${GYM_PTS[tipo]} pts</button></div>`;
}
function gymFormLeer() { const F = S.gymF; if (!F) return; F.mol = document.getElementById('gyMol')?.value || '';
  F.kg = Object.fromEntries([...$modal.querySelectorAll('[data-gx]')].filter(i => i.value !== '').map(i => [i.dataset.gx, i.value])); }
function gymFormPintar() { const F = S.gymF; modal('Cargar sesión', gymForm());
  Object.entries(F.kg || {}).forEach(([k, v]) => { const i = $modal.querySelector(`[data-gx="${CSS.escape(k)}"]`); if (i) i.value = v; }); }
const gymAcciones = {
  gymGrupo(t) { S.gymGrupo = t.dataset.g; renderQuieto(); },
  gymProgReintentar() { S.gymProgErr = false; gymProgCargar(); renderQuieto(); },
  gymCargar() {
    const h = hoy(); if (h < GYM.ini || h > GYM.fin) return toast(h < GYM.ini ? 'La carga abre el sábado 19' : 'El bloque terminó el 9/1');
    if (!S.gymProg) { gymProgCargar(); return toast('Cargando el plan: probá en un segundo'); }
    const hechas = new Set(gymDeSem(gymMias(), gymSem(h)).filter(x => x.tipo === 'gimnasio').map(x => x.sesion));
    S.gymF = { f: h, t: 'gimnasio:' + (['A', 'B', 'C'].find(s => !hechas.has(s)) || 'A'), rpe: null, mol: '', kg: {} };
    gymFormPintar();
  },
  gymF(t) { gymFormLeer(); const F = S.gymF, { k, v } = t.dataset; if (k === 'rpe') F.rpe = F.rpe === +v ? null : +v; else F[k] = v;
    if (k === 't') F.kg = {}; gymFormPintar(); },
  async gymGuardar() {
    gymFormLeer(); const F = S.gymF, [tipo, ses] = F.t.split(':');
    const kg = Object.entries(F.kg || {}).map(([id, v]) => [id, Math.round(parseFloat(String(v).replace(',', '.')) * 2) / 2]);
    if (kg.some(([, v]) => !Number.isFinite(v) || v < 0 || v > 400)) return toast('Revisá los kilos: entre 0 y 400');
    const ejercicios = tipo === 'gimnasio' && 'ABC'.includes(ses) ? S.gymProg.grupos[gymGrupoDe(S.me.id) || S.gymGrupo || 'delanteros'].sesiones[ses].ejercicios.map(e => ({ id: e.id, kg: (kg.find(x => x[0] === e.id) || [])[1] ?? null })) : [];
    const antes = gymPuntosMios();
    const res = await sb.from('gym_sesiones').insert({ jugador_id: S.me.id, fecha: F.f, tipo, sesion: ses || null, rpe: F.rpe, molestias: F.mol.trim() || null, ejercicios });
    if (res.error) return toast(res.error.code === '23505' ? 'Ya cargaste eso ese día: suma una vez por día' : msgErr(res.error));
    S.gymF = null; cerrar(); await gymRecargar(); const d = gymPuntosMios() - antes;
    toast(d > 0 ? `Cargado · +${d} pts` : 'Cargado'); renderQuieto();
  },
  async gymBorrar(t) { if (!confirm('¿Borrar esta carga? Se restan sus puntos.')) return;
    const res = await sb.from('gym_sesiones').delete().eq('id', +t.dataset.id); if (!(await ok(res))) return;
    await gymRecargar(); toast('Carga borrada'); renderQuieto(); },
  async gymAnular(t) { const v = t.dataset.v === '1'; if (v && !confirm('¿Anular esta carga? Deja de sumar puntos.')) return;
    if (!(await ok(await sb.rpc('gym_anular', { p_id: +t.dataset.id, p_anular: v }), v ? 'Carga anulada' : 'Carga rehabilitada'))) return;
    await gymRecargar(); renderQuieto(); },
};
function vBloque(p) {
  if (!juegaP(p) || !bloqueVisible()) return '';
  const b = bloqueLineas(p);
  /* R13-III: tiles adaptativos (solo valores > 0, máximo 2): nunca 'Racha actual 0' */
  const cand = [['act', b.r.actual, b.r.actual, 'Racha actual'], ['mej', b.r.mejor, b.r.mejor, 'Mejor racha'], ['ent', b.pres, `${b.pres}/${b.ses}`, 'Entrenos'],
    ['mat', b.mat.x, `${b.mat.x}/${b.mat.y}`, 'Material vistos'], ['cod', b.cod, b.cod, 'Código del día (racha)']].filter(c => c[1] > 0).slice(0, 2);
  const usa = k => cand.some(c => c[0] === k), arranca = `<p class="bl-arr">Tu racha arranca el ${fechaCorta(b.vuelta)}</p>`, conArr = !cand.length || !b.ses;
  return `<div class="card bloque"><h2>Tu bloque</h2><p class="bl-sub">14 al 19 de diciembre</p>
    ${b.ses > 0 && b.pres === 0 ? '' : `<p class="bl-ent">${b.entrenos}</p>`}
    ${cand.length ? `<div class="bl-g">${cand.map(c => `<div><b>${c[2]}</b><span>${c[3]}</span></div>`).join('')}</div>` : ''}${conArr ? arranca : ''}
    ${b.mvp ? '<p class="bl-l">🏅 Fuiste MVP</p>' : ''}
    ${b.mat.x > 0 && !usa('mat') ? `<p class="bl-l">Material: vistos ${b.mat.x}/${b.mat.y}</p>` : ''}${b.cod > 0 && !usa('cod') ? `<p class="bl-l">Código del día: racha ${b.cod} <span>(en este dispositivo)</span></p>` : ''}
    ${filaIns(b.ins)}
    <button class="btn lime bl-btn" data-act="compartirBloque">Compartir</button>${conArr ? '' : `<p class="bl-vuelta">Volvemos el ${fechaCorta(b.vuelta)}</p>`}</div>`;
}
function bloqueTexto(p) {
  const b = bloqueLineas(p), url = ESPEJO;
  const ent = b.pres > 0 ? [b.entrenos] : [], rac = b.r.mejor > 0 ? [b.r.actual > 0 ? `Racha: ${b.r.actual} · mejor racha: ${b.r.mejor}` : `Mejor racha: ${b.r.mejor}`] : [],
    mat = b.mat.x > 0 ? [`Material: vistos ${b.mat.x}/${b.mat.y}`] : [], cod = b.cod > 0 ? [`Código del día: racha ${b.cod} (en este dispositivo)`] : []; // R13-III: ninguna línea en 0
  if (!ent.length && !rac.length && !mat.length && !cod.length) return `Cerré el primer bloque de Ponent RC. Volvemos el ${fechaCorta(b.vuelta)} 💚⚫\n${url}`;
  return ['Mi bloque en Ponent RC 🏉', ...ent, ...rac, ...(b.ins.length ? ['Insignias: ' + b.ins.map(i => i.ico + ' ' + i.nombre).join(', ')] : []),
    ...(b.mvp ? ['🏅 MVP'] : []), ...mat, ...cod, url].join('\n');
}
function vSemana(p) {
  if (!juegaP(p)) return '';
  const w = semanaActual(p); if (!w.length) return '';
  const n = w.filter(x => x.estado === 'pres').length, pend = w.filter(x => x.estado === 'pend'), m = w.length;
  const dias = listaY(pend.map(x => DIAS_C[diaSem(x.fecha)])), fp = !n && !pend.length ? proxEntreno(hastaR()) : null; // R18-1: sin ceros
  const txt = n === m ? 'Semana perfecta 🔥' : !n ? (pend.length === m ? `Semana perfecta en juego: ${dias}` : pend.length ? `Todavía te quedan: ${dias}` : fp ? `Próximo entreno: ${fechaCorta(fp)}` : '')
    : n + pend.length === m ? `${n} de ${m} · te ${pend.length === 1 ? 'falta' : 'faltan'} ${listaY(pend.map(x => DIAS_C[diaSem(x.fecha)]))} para la Semana perfecta` : `${n} de ${m} esta semana`;
  const NOM = { pres: 'fuiste', aviso: 'avisaste', falta: 'faltaste', pend: 'pendiente' };
  const ICO = { pres: '✓', falta: '✕', aviso: 'A', pend: '' };
  return `<div class="card semana${n === m ? ' perf' : ''}"><div class="row"><h2 class="sp" style="margin:0">Esta semana</h2>${n ? `<b class="wkn">${n}<span>/${m}</span></b>` : ''}</div>
    <div class="wk">${w.map(x => `<div><span class="wkpt ${x.estado}${x.estado === 'pend' && x.fecha === hastaR() ? ' hoy' : ''}" title="${DIAS[diaSem(x.fecha)]} ${+x.fecha.slice(8, 10)}: ${NOM[x.estado]}">${ICO[x.estado]}</span><small>${DIAS_C[diaSem(x.fecha)]}</small></div>`).join('')}</div>
    ${txt ? `<p class="wkt">${txt}</p>` : ''}</div>`;
}
const INSIG = { primer: ['Primer entreno', '🏉'], semana: ['Semana perfecta', '📅'], r5: ['Racha 5', '🔥'], r10: ['Racha 10', '⚡'], r20: ['Racha 20', '🏆'],
  mvp: ['MVP', '🏅'], puntual: ['Puntual', '⏱️'], jueves: ['Jueves de hierro', '🛡️'], debut: ['Debut', '🎽'], anotador: ['Anotador', '🎯'], limpio: ['Juego limpio', '🤝'], vuelta: ['Vuelta con todo', '🔁'], presles: ['Presente lesionado', '🩹'], reconocido: ['Reconocido', '🙌'] };
/* R40-II: cómo se gana cada una (sale de las reglas de insignias() y racha(): 'aviso' congela la racha, no la corta) */
const INSIG_COMO = { primer: 'Vení a un entreno', semana: 'Vení a todos los entrenos de una semana (lun, mar y jue)', r5: '5 entrenos seguidos (Avisó no corta la racha)',
  r10: '10 entrenos seguidos (Avisó no corta la racha)', r20: '20 entrenos seguidos (Avisó no corta la racha)', puntual: '6 entrenos en 28 días sin llegar tarde',
  jueves: 'Todos los jueves de los últimos 28 días (mínimo 3)', limpio: '6 entrenos en 28 días sin tarjetas', debut: 'Vení a un partido convocado', anotador: 'Anotá en un partido',
  mvp: 'El capitán te elige MVP de un partido', vuelta: () => `Vení el ${fechaCorta(fVuelta())}`, presles: LES_ASIS, reconocido: '5 kudos de tus compañeros' };
/* Solo las ganadas. Cada regla se evalúa si el dato existe */
function insignias(p, hasta = hoy()) {
  const r = racha(p, hasta), ids = [], desde = masDias(hasta, -28);
  const ult = r.ses.filter(e => e.fecha >= desde), fue = ult.filter(e => PRES(r.est(e)));
  if (r.ses.some(e => PRES(r.est(e)))) ids.push('primer');
  if (r.semanaPerfecta) ids.push('semana');
  const fv = fVuelta(), ev = r.ses.find(e => e.fecha === fv); if (ev && PRES(r.est(ev))) ids.push('vuelta'); // R20-II: vino al primer entreno después de las vacaciones ('aviso' no cuenta)
  if (r.ses.some(e => PRES(r.est(e)) && lesEn(p.id, e.fecha))) ids.push('presles'); // R39-II: vino lesionado
  [5, 10, 20].forEach(n => { if (r.mejor >= n) ids.push('r' + n); });
  if (fue.length >= 6 && !ult.some(e => r.est(e) === 'tarde')) ids.push('puntual');
  const jue = ult.filter(e => diaSem(e.fecha) === 4);
  if (jue.length >= 3 && jue.every(e => PRES(r.est(e)))) ids.push('jueves');
  const fp = new Map(S.d.partidos.map(x => [x.id, x.fecha])); // sin fecha = partido viejo (fuera de lo cargado): cuenta
  const conv = S.d.convocados.filter(c => c.jugador_id === p.id && (fp.get(c.partido_id) || '') <= hasta);
  if (conv.some(c => c.estado === 'vino')) ids.push('debut');
  if (S.d.convocados.some(c => 'puntos' in c) && conv.some(c => c.puntos > 0)) ids.push('anotador');
  if (fue.length >= 6 && !S.d.tarjetas.some(t => t.jugador_id === p.id && t.fecha >= desde && t.fecha <= hasta)) ids.push('limpio');
  if (S.d.partidos.some(x => x.mvp_id === p.id)) ids.push('mvp');
  if (S.d.kudosOk && S.d.kudos.filter(k => k.para === p.id && k.fecha <= hasta).length >= 5) ids.push('reconocido'); // R29-II
  return ids.map(id => ({ id, nombre: INSIG[id][0], ico: INSIG[id][1] }));
}
/* Próxima fecha válida de entreno: hoy si todavía no está cargada, si no la siguiente */
function proxEntreno(h, aunCargado) {
  for (let i = 0; i < 120; i++) { const f = masDias(h, i); if (!esDiaEntreno(f)) continue; if (i === 0 && !aunCargado && S.d.entrenos.some(e => e.fecha.slice(0, 10) === f)) continue; return f; }
}
/* R13-II: único formato corto de fecha: 'lun 14' si es este mes y dentro de 6 días; si no (o si es el entreno de la vuelta de vacaciones), 'lun 04/01' */
const fVuelta = () => proxEntreno(masDias(VACACIONES[0][1], 1), true); // R20-II: '2027-01-04'
const esVuelta = f => VACACIONES.some(([, b]) => proxEntreno(masDias(b, 1), true) === f);
const fechaCorta = f => { const h = hoy(), d = DIAS_C[diaSem(f)].toLowerCase(); return f.slice(5, 7) !== h.slice(5, 7) || diasEntre(h, f) > 6 || esVuelta(f) ? `${d} ${f.slice(8, 10)}/${f.slice(5, 7)}` : `${d} ${+f.slice(8, 10)}`; };
/* R13-II: 'modo vuelta' = en vacaciones, o ya no hay entreno antes de que empiecen (f = proxEntreno(h, true)) */
const modoVuelta = (h, f) => enVacaciones(h) || VACACIONES.some(([a]) => a > h && a <= f);
const FUEGO = '<svg class="fuego" viewBox="0 0 24 24" width="42" height="42" aria-hidden="true"><path d="M12 2c1 4 5.5 6 5.5 11.5a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4.3 2.6-5.8.3 2.1 1.2 3.2 2.6 3.8C11 8.5 10.9 5.2 12 2z" style="fill:var(--lime);stroke:var(--grn)" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const filaIns = (ins, pop) => ins.length ? `<div class="ins">${ins.map(i => `<span class="${i.id === pop ? 'pop' : ''}" title="${esc(i.id === 'presles' ? i.nombre + ' · ' + LES_ASIS : i.nombre)}">${i.ico} ${esc(i.nombre)}</span>`).join('')}</div>` : '';
/* R40-II: álbum con todas las insignias (las que existen con los datos de hoy), cómo se gana cada una y la próxima a tu alcance */
function vAlbum(p, ins, h, faltan) { // faltan: solo las que no tenés (en el perfil, las ganadas ya están arriba)
  const gan = new Set(ins.map(i => i.id)), ids = idsInsig().filter(id => !faltan || !gan.has(id));
  if (!ids.length) return '';
  const sinConv = !S.d.convocados.length;
  const como = id => sinConv && (id === 'debut' || id === 'anotador') ? 'Llega con tu primera convocatoria' : (c => typeof c === 'function' ? c() : c)(INSIG_COMO[id]);
  const w = semanaActual(p, h), pend = w.filter(x => x.estado === 'pend');
  let prox = '';
  if (!gan.has('semana') && pend.length && !w.some(x => x.estado === 'falta' || x.estado === 'aviso')) {
    const ult = pend[pend.length - 1].fecha, sig = [1, 2, 3, 4, 5, 6, 7].map(i => masDias(ult, i)).find(f => ENTRENO.includes(diaSem(f)));
    prox = `Semana perfecta: te quedan ${listaY(pend.map(x => fechaCorta(x.fecha)))}${sig && enVacaciones(sig) ? ' · última antes de vacaciones' : ''}`;
  } else if (enVacaciones(h)) prox = `Vuelta con todo: ${fechaCorta(fVuelta())}`;
  else { const n = [5, 10, 20].find(n => !gan.has('r' + n)); if (n) prox = `Racha ${n}: te faltan ${n - racha(p, h).actual}`; }
  return `<details class="alb"${S.albAbierto ? ' open' : ''}><summary><span>${faltan ? `Cómo ganar ${ids.length === 1 ? 'la que falta' : `las otras ${ids.length}`}` : `Insignias · ${ins.length} de ${ids.length}`}</span></summary>
    ${prox ? `<p class="alb-prox">Próxima: ${prox}</p>` : ''}<div class="alb-g">${ids.map(id => `<div class="alb-i${gan.has(id) ? ' ok' : ''}"><span class="alb-ico" aria-hidden="true">${INSIG[id][1]}</span><span class="alb-t"><b>${esc(INSIG[id][0])}${gan.has(id) ? ' ✓' : ''}</b><small>${esc(como(id))}</small></span></div>`).join('')}</div></details>`;
}
/* Celebra insignias nuevas (una vez). La primera vez solo guarda, sin festejar */
const RACHA = 'ponent_racha_v1';
function celebrar(ins) {
  const uid = S.me.id, ids = ins.map(i => i.id);
  let prev = null; try { prev = S.dbgHasta ? S.dbgCeleb : JSON.parse(localStorage.getItem(RACHA)); } catch {}
  if (S.dbgHasta && !prev) { try { prev = JSON.parse(localStorage.getItem(RACHA)); } catch {} } // el debug parte de lo real
  const base = prev && prev.uid === uid ? (prev.ins || []) : null; // pegajosa: una insignia festejada no se vuelve a festejar
  const nuevo = { uid, ins: [...new Set([...(base || []), ...ids])] };
  if (S.dbgHasta) S.dbgCeleb = nuevo; // debug: solo en memoria, no ensucia las insignias reales del dispositivo
  else try { localStorage.setItem(RACHA, JSON.stringify(nuevo)); } catch {}
  if (!base) return null;
  const nuevas = ins.filter(i => !base.includes(i.id));
  if (!nuevas.length) return null;
  setTimeout(() => toast(`Nueva insignia: ${nuevas[0].nombre}${nuevas.length > 1 ? ` +${nuevas.length - 1} más` : ''}`), 0);
  return nuevas[0].id;
}
/* r56: aviso único (por cuenta y dispositivo) de la nueva cuenta del puntaje, la primera vez que entran después del cambio */
const PUNT2 = 'ponent_punt2:';
function avisoPuntaje() {
  const p = S.me; if (!p || p.estado !== 'aprobado' || !$modal.hidden || pendientes().length || !perfilCompleto(p)) return;
  if ((p.created_at || '') >= '2027-01-01') return; // quien llega después ya lo lee en el manual
  try { if (localStorage.getItem(PUNT2 + p.id)) return; localStorage.setItem(PUNT2 + p.id, '1'); } catch { return; }
  const s = juegaP(p) ? puntaje(p) : null, tu = s && !s.lesionado && s.ses ? s : null;
  const filas = [['Asistencia', 45, '60'], ['Último jueves', 15, '20'], ['Puntualidad y responder el ¿Venís?', 10, '10'], ['Tarjetas', 10, '10'], ['Tests del material', 20, 'nuevo']];
  modal('Cambió el puntaje', `<div class="card"><p style="margin-top:0">Desde hoy el puntaje para DHB también mide cómo te preparás, no solo si venís.</p>
    <div class="pnt-t">${filas.map(([t, n, a]) => `<span>${t}</span><b>${n}</b><small>${a === 'nuevo' ? 'nuevo' : +a === n ? 'igual' : 'antes ' + a}</small>`).join('')}</div>
    <p><b>Tests:</b> cuenta lo que sacás en el primer intento de cada test obligatorio. Tenés ${MAT_GRACIA} días desde que se publica; si no lo hacés, vale 0 y además te resta 5.</p>
    <p><b>¿Venís?:</b> cada entreno sin responder te resta 1 de puntualidad.</p>
    ${tu ? `<p class="pnt-yo">Tu puntaje hoy: <b style="color:${color(tu.total)}">${tu.total}</b>${tu.venc ? ` · tenés ${tu.venc} ${tu.venc === 1 ? 'test' : 'tests'} sin hacer` : ''}</p>` : ''}
    <div class="row" style="gap:8px;flex-wrap:wrap">${tu && tu.venc ? '<button class="btn" data-act="irMaterial">Ir a Material</button>' : ''}<button class="btn ghost" data-act="cerrar">Entendido</button></div></div>`);
}
/* r66: aviso único de cómo funciona Gym (por cuenta y dispositivo), mientras dura el bloque */
const GYM1 = 'ponent_gym1:';
function avisoGym() {
  const p = S.me; if (!p || !gymVisible() || hoy() > GYM.fin || !$modal.hidden || pendientes().length || !perfilCompleto(p)) return;
  try { if (localStorage.getItem(GYM1 + p.id)) return; localStorage.setItem(GYM1 + p.id, '1'); } catch { return; }
  const juega = juegaP(p), staff = esStaff() && !juega;
  modal('Gimnasio de fiestas', `<div class="card gy-aviso"><p style="margin-top:0">Del <b>19/12 al 9/1</b> hay plan de gimnasio para llegar en forma a la vuelta. Está todo en la pestaña nueva <b>Gym</b>.</p>
    <ul class="gy-dias">
      <li><b>Tu plan:</b> sesiones A, B y C de ${juega && gymGrupoDe(p.id) ? (gymGrupoDe(p.id) === 'backs' ? 'Backs' : 'Forwards') : 'Forwards y Backs'}, con series, RPE y alternativas, más 2 acondicionamientos por semana.</li>
      <li><b>Días flexibles:</b> entrená el día que puedas, también sábado y domingo, siempre en orden A → B → C. El 2 y 3 de enero son de descarga; del 4 al 9 volvemos al club.</li>
      <li><b>Cargá cada sesión</b> en menos de un minuto: hoy, ayer o anteayer. Los kilos son opcionales y sirven para tu marca.</li>
      <li><b>Puntos:</b> gimnasio 10, acondicionamiento 8, activación 4, semana completa +10 y +5 por mejorar tu marca. Forwards contra Backs por promedio.</li>
      <li><b>Privado:</b> tus kilos y molestias solo los ve el staff; el resto ve tus puntos.</li>
    </ul>${staff ? '<p>Como staff, abajo de todo tenés el control semanal, las molestias y el botón para anular cargas dudosas.</p>' : ''}
    ${hoy() < GYM.ini ? '<p class="muted">La carga abre el lunes 21. Mientras tanto ya podés mirar tu plan.</p>' : ''}
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn lime" data-act="irGym">Ver mi plan</button><button class="btn ghost" data-act="cerrar">Entendido</button></div></div>`);
}
function vRacha(p) {
  if (!juegaP(p)) return '';
  const h = hastaR();
  if (h < INICIO) celebrar([]); // deja guardada la base (sin insignias) para festejar la primera que llegue
  if (h < INICIO) return `<div class="card streak"><div class="sk">${FUEGO}<div><h2 style="margin:0">Racha de entrenos</h2><p class="muted" style="margin:2px 0 0">Tu racha arranca el ${DIAS[diaSem(INICIO)]} ${+INICIO.slice(8, 10)}</p></div></div>
    ${(ins => ins.length ? filaIns(ins) : '<p class="muted" style="margin:10px 0 0">Tu primera insignia llega con tu primer entreno</p>')(insignias(p, h))}</div>`;
  const r = racha(p, h), ins = insignias(p, h), pop = celebrar(ins);
  const vac = VACACIONES.find(([a, b]) => h >= a && h <= b);
  let linea;
  if (vac) { const f = proxEntreno(masDias(vac[1], 1), true); linea = `Racha en pausa hasta el ${fechaCorta(f)}`; }
  else { const f = proxEntreno(h, true); linea = f ? `${f === h ? 'Hoy' : 'Próximo'}: ${fechaCorta(f)}` : ''; } // R21-I: mismo criterio que vVenis, el Desafío y el hero
  const f0 = vac ? proxEntreno(masDias(vac[1], 1), true) : proxEntreno(h, true); // R16-II: sin racha → nunca '0 días seguidos'
  if (!r.actual && f0) {
    const txt = r.mejor ? `Mejor racha: ${r.mejor} · arrancá otra ${f0 === h ? 'hoy' : 'el ' + fechaCorta(f0)}` : f0 === h ? `Arranca hoy: ${fechaCorta(f0)}` : `Arranca con tu próximo entreno: ${fechaCorta(f0)}`;
    return `<div class="card streak"><div class="sk">${FUEGO}<div><h2 style="margin:0">Racha de entrenos</h2><p class="muted" style="margin:2px 0 0">${txt}</p></div></div>
    ${ins.length ? filaIns(ins, pop) : ''}${vAlbum(p, ins, h)}</div>`;
  }
  return `<div class="card streak"><div class="sk">${FUEGO}<b class="sknum">${r.actual}</b><div class="sp"><div class="skt">${r.actual === 1 ? 'día seguido' : 'días seguidos'}</div><div class="muted">Mejor racha de la temporada: ${r.mejor}</div></div></div>
    <p class="muted" style="margin:8px 0 0">${linea}</p>
    ${ins.length ? filaIns(ins, pop) : ''}${vAlbum(p, ins, h)}</div>`;
}

function render() {
  const p = S.me;
  if (!S.user) return renderLogin();
  if (!p) return S.cargado ? renderGate('Sin perfil', 'No encontramos tu perfil en el plantel. Salí y volvé a entrar; si sigue, hablá con el admin.') : ($app.innerHTML = `<div class="splash">Cargando…</div>`);
  if (p.estado === 'rechazado') return renderGate('Sin acceso', 'No tenés acceso a la app. Si es un error, hablá con el admin.');
  if (p.estado !== 'aprobado') return renderSolicitud();
  const pend = pendientes();
  if (pend.length) return renderAceptar(pend);
  if (!perfilCompleto(p)) return renderPerfilInicial();
  const tabs = [['inicio', 'Inicio'], ['posts', 'Posts'], ...(lidera() ? [['entreno', 'Entreno']] : []), ['equipo', 'Equipo'], ['material', 'Material'], ...(gymVisible() ? [['gym', 'Gym']] : []), ...(esAdmin() ? [['admin', 'Accesos']] : [])];
  if (!tabs.some(t => t[0] === S.tab)) S.tab = 'inicio';
  const idx = tabs.findIndex(t => t[0] === S.tab), idxPrev = tabs.findIndex(t => t[0] === S.prevTab), cambio = S.tab !== S.prevTab;
  S.prevTab = S.tab;
  S.vistaRota = false; // R18-A: una vista que tira no deja la app en 'Cargando…'
  const seguro = (k, fn) => { try { return fn(); } catch (e) { console.error('vista', k, e); S.vistaRota = true;
    return '<div class="card"><h2>No pudimos mostrar esta parte</h2><p class="muted">El resto de la app sigue andando.</p><button class="btn ghost sm" data-act="reVista">Reintentar</button></div>'; } };
  const vistas = { inicio: () => seguro('inicio', vInicio) + '<h2 class="sec" id="torneo">DHB · Grupo B</h2>' + seguro('torneo', () => vTorneo(true)), entreno: () => seguro(S.tab, vEntreno), equipo: () => seguro(S.tab, vEquipo), posts: () => seguro(S.tab, vPosts), material: () => seguro(S.tab, vMaterial), torneo: () => seguro(S.tab, vTorneo), gym: () => seguro(S.tab, vGym), admin: () => seguro(S.tab, vAdmin) };
  const [tit, sub] = { inicio: [p.nombre, 'Mi ficha y el torneo'], entreno: ['Entreno', esStaff() ? 'Asistencia y convocatorias' : 'Asistencia y plan'], equipo: ['Equipo', 'Puntaje de convocatoria a DHB'], posts: ['Posts', 'Lo que pasa en el plantel'], material: ['Material', 'Reglas, manual, jugadas y recursos'], torneo: ['DHB · Grupo B', 'Tabla, fixture y anotadores'], gym: ['Gimnasio', 'Mini pretemporada · 19/12 al 9/1'], admin: ['Accesos', 'Solicitudes, roles, reglas y manuales'] }[S.tab];
  const newsX = cambio ? 0 : document.getElementById('news')?.scrollLeft || 0;
  const vids = cambio ? [] : [...$app.querySelectorAll('video')].map(v => ({ src: v.getAttribute('src'), t: v.currentTime, play: !v.paused, mute: v.muted, ctl: v.controls }));
  marcarConvVista(); // R10-II (antes de contar: el badge ya sale sin la convocatoria vista)
  const pn = pendientesYo(), popN = pn && pn !== S.badge; if (pn !== S.badge) { S.badge = pn; try { pn ? navigator.setAppBadge?.(pn)?.catch?.(() => {}) : navigator.clearAppBadge?.()?.catch?.(() => {}); } catch {} }
  if (S.tab === 'posts') try { const v = fijIds(); S.d.posts.forEach(x => { if (x.fijado && !x.parent_id) v.add(x.id); }); localStorage.setItem(fijIdsKey(), JSON.stringify([...v])); } catch {} // R29-A: por id
  const top = S.tab === 'inicio' ? `<header class="top hi"><div class="sp"><h1>${esc(saludo() + ', ' + p.nombre.split(' ')[0])}</h1><span>${fechaHeader(hoy())}</span></div><button class="hiav ${pn ? 'debe' : 'aldia'}" data-act="${juegaP(p) || pn ? 'irPend' : 'arriba'}" aria-label="${pn ? `Tenés ${pn} ${pn === 1 ? 'pendiente' : 'pendientes'}` : 'Estás al día'}">${av(p.id)}${pn ? `<i class="hcnt${popN ? ' pop' : ''}" aria-hidden="true">${pn}</i>` : ''}</button></header>`
    : `<header class="top"><h1>${esc(tit)}</h1><span>${esc(sub)}</span></header>`;
  const campos = cambio ? null : snapCampos(); // R10-A (cambio = el DOM actual es de otra pestaña): lo que estabas escribiendo sobrevive al re-render
  const cuerpo = vistas[S.tab](); // R18-A: el HTML se arma antes de tocar el DOM
  if (S.vistaRota && !cambio && escribiendoAlgo()) { console.error('vista rota con foco: se deja el DOM actual'); return; } // el borrador queda; la card sale en el próximo render
  $app.innerHTML = `${top}<main class="main${cambio ? ' enter' : ''}">${cuerpo}</main>
    <nav class="tabs" style="--n:${tabs.length}"><i class="tabind" style="transform:translateX(${(idxPrev < 0 ? idx : idxPrev) * 100}%)"></i>${tabs.map(([k, t]) => `<button data-tab="${k}" class="${S.tab === k ? 'on' : ''}"${S.tab === k ? ' aria-current="page"' : ''}>${ICON[k]}<span>${t}</span>${k === 'inicio' && pn && S.tab !== 'inicio' ? `<i class="tdot n" aria-label="Tenés ${pn} ${pn === 1 ? 'pendiente' : 'pendientes'}">${pn}</i>` : ''}</button>`).join('')}</nav>`;
  restaurarCampos(campos);
  if (S.cargado && $modal.hidden) setTimeout(() => { avisoPuntaje(); avisoGym(); }, 400); // r66: si salió el del puntaje, el de Gym sale en la próxima apertura
  if (cambio) $app.querySelector('.roster')?.classList.add('in'); // R23-III: el roster se anima solo al entrar a Equipo, no al filtrar
  /* Re-render en la misma pestaña (like, visto…): el carrusel y los videos siguen donde estaban */
  if (newsX) { const b = document.getElementById('news'); if (b) b.scrollLeft = newsX; }
  vids.forEach(o => { const v = [...$app.querySelectorAll('video')].find(x => x.getAttribute('src') === o.src); if (!v) return;
    v.muted = o.mute; if (o.ctl) { v.controls = true; if (o.t || o.play) v.closest('.vbox')?.classList.add('on'); } if (o.t) v.currentTime = o.t; if (o.play) v.play().catch(() => {}); });
  marcarOvf(); compactar();
  if (S.instPop && S.tab === 'inicio') { S.instPop = false; if (!instalada()) instalarModal(); } // R25-III
  if (idxPrev >= 0 && idxPrev !== idx) { const i = $app.querySelector('.tabind'); i.offsetWidth; requestAnimationFrame(() => { i.style.transform = `translateX(${idx * 100}%)`; }); }
}

/* R10-B: post o respuesta con 1 request (insert + select). Si falla, el texto queda y el botón se libera (guard) */
async function postNuevo(i, extra) {
  const t = i?.value.trim(); if (!t) return;
  let r; try { r = await sb.from('posts').insert({ autor: S.me.id, texto: t, ...extra }).select().single(); } catch (e) { r = { error: e }; }
  if (r.error || !r.data) { console.warn('post', r.error); return toast('No se pudo publicar. Tu texto sigue ahí'); }
  S.d.posts.unshift(r.data);
  if (i.isConnected) i.value = ''; // antes del render: el snapshot de R10-A ya lo toma vacío
  if (extra.parent_id) S.resp = null;
  renderQuieto();
}
/* R10-A: borradores. Antes del innerHTML se guardan los campos de texto con id de .main (salvo data-nokeep);
   después, si seguís en la misma pestaña, vuelven con su valor, el foco y el cursor. Entre pestañas no se arrastra nada */
const CAMPOS = '.main textarea[id]:not([data-nokeep]), .main input[id]:not([data-nokeep]):is([type=text],[type=search],:not([type]))';
function snapCampos() {
  const vals = {}; $app.querySelectorAll(CAMPOS).forEach(e => { vals[e.id] = e.value; });
  const a = document.activeElement, foco = a && a.id in vals ? a.id : null;
  return { tab: S.tab, vals, foco, ss: foco ? a.selectionStart : null, se: foco ? a.selectionEnd : null };
}
function restaurarCampos(c) {
  if (!c || c.tab !== S.tab) return;
  Object.entries(c.vals).forEach(([id, v]) => { const e = document.getElementById(id); if (e && e.matches(CAMPOS) && e.value !== v) e.value = v; });
  const f = c.foco && document.getElementById(c.foco);
  if (f && f.matches(CAMPOS)) { f.focus({ preventScroll: true }); try { if (c.ss != null) f.setSelectionRange(c.ss, c.se); } catch {} }
}
/* R6: header vivo de Inicio */
const saludo = () => { const h = new Date(Date.now()).getHours(); return h < 13 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches'; };
const fechaHeader = iso => { const d = new Date(iso + 'T12:00:00'); return `${DIAS_C[d.getDay()].toLowerCase()} ${d.getDate()} ${MESES[d.getMonth()].toLowerCase()}`; };
// Histéresis mayor que el cambio de altura del header (~33 px): si no, el scroll anchoring lo hace oscilar.
const compactar = () => { if (scrollY > 80) S.cmp = true; else if (scrollY < 8) S.cmp = false; document.querySelector('.top')?.classList.toggle('cmp', !!S.cmp); };
/* Cosas que me tocan a mí (0 queries): ¿Venís? sin responder si hay entreno en 3 días, videos obligatorios sin ver, fijado nuevo */
/* R8: la marca del fijado visto es por uid (celulares compartidos). Migra la clave vieja sin uid una sola vez */
const fijKey = () => 'ponent-fijado-visto:' + S.me.id;
function fijadoVisto() {
  try { const k = fijKey(), viejo = localStorage.getItem('ponent-fijado-visto');
    if (viejo != null) { if (localStorage.getItem(k) == null) localStorage.setItem(k, viejo); localStorage.removeItem('ponent-fijado-visto'); }
    return localStorage.getItem(k) || '';
  } catch { return ''; }
}
/* R29-A: ids de fijados ya vistos. Sin clave (primer arranque con r29a) la semilla son los fijados anteriores a la marca vieja de fecha: ningún pendiente falso el día del deploy.
   Desfijar y volver a fijar el mismo id no reaparece (ya se leyó). limpiarSesion no la borra (es por uid) */
const fijIdsKey = () => 'ponent-fijado-ids:' + S.me.id;
function fijIds() {
  let a = null; try { a = JSON.parse(localStorage.getItem(fijIdsKey())); } catch { a = null; }
  if (Array.isArray(a)) return new Set(a);
  const f = fijadoVisto(); return new Set(S.d.posts.filter(x => x.fijado && !x.parent_id && x.created_at <= f).map(x => x.id));
}
const fijNoVisto = () => { const v = fijIds(); return S.d.posts.some(x => x.fijado && !x.parent_id && !v.has(x.id)); };
/* R25-II: UNA sola fuente de pendientes (card de Inicio, número del header, punto de la nav, badge y 'Quién debe qué' del staff).
   yo = la vista propia: solo ahí cuentan la convocatoria sin ver (marca local del dispositivo) y el fijado sin leer */
const sinRm = p => ['rm_banca', 'rm_sentadilla', 'rm_muerto'].every(k => !tieneDato(p[k]) || +p[k] === 0);
function pendLista(p, yo = p.id === S.me.id) {
  const L = [], h = hastaR();
  if (juegaP(p)) { const f = proxEntreno(h, true);
    if (f && (new Date(f + 'T12:00:00') - new Date(h + 'T12:00:00')) / 864e5 <= 3 && !dispoDe(f, p.id)) L.push({ k: 'venis', txt: '¿Venís? ' + fechaCorta(f), act: 'venis', data: f }); }
  if (yo && convPend()) { const m = convMia(); L.push({ k: 'conv', txt: 'Mirá tu convocatoria', act: 'conv', data: m.pa.id }); } // R10-II
  if (juegaP(p)) { const pa = S.d.partidos.filter(x => x.fecha >= hoy()).sort((a, b) => a.fecha.localeCompare(b.fecha)).find(x => S.d.convocados.some(c => c.partido_id === x.id && c.jugador_id === p.id)); // = convMia(), el que muestra vConvocado/vConfConv
    if (pa && !dispoDe(pa.fecha, p.id)) L.push({ k: 'conf', txt: 'Confirmá que jugás el ' + fechaCorta(pa.fecha), act: 'conf', data: pa.fecha }); }
  S.d.recursos.forEach(r => { const k = pendRec(r, p.id); if (k) L.push({ k, txt: (k === 'ver' ? 'Ver: ' : 'Hacer el test: ') + r.titulo, act: 'rec', data: r.id }); });
  if (yo && S.tab !== 'posts' && fijNoVisto()) L.push({ k: 'fij', txt: 'Leé el post fijado', act: 'fij' });
  if (juegaP(p) && sinRm(p)) L.push({ k: 'rm', txt: 'Cargá al menos un RM', act: 'rm' });
  return L;
}
/* R35-II: recurso obligatorio pendiente para un jugador ('ver' | 'test' | ''). Lo comparten Pendientes y Material */
function pendRec(r, id = S.me.id) { if (!r.obligatorio) return ''; const v = S.d.vistos.find(x => x.recurso_id === r.id && x.jugador_id === id); return !v ? 'ver' : (r.preguntas || []).length && !v.test_ok ? 'test' : ''; }
const pendientesYo = () => S.me && S.d.recursos ? pendLista(S.me).length : 0;
function renderLogin() { // V26-1: portada 'día de partido' (sin pedir datos a Supabase)
  $app.innerHTML = `<div class="gate portada"><img class="port-esc" src="icon-192.png" width="88" height="88" alt="">
    <p class="kick">RUGBY CLUB PONENT · TEMPORADA 2026/27</p><h1 class="port-h">Tablero<br><span>del plantel</span></h1>
    <p>Tabla, puntaje de convocatoria, reglas, material y posts del equipo. Solo para jugadores y cuerpo técnico.</p>
    <div class="port-feat"><span>${ICON.torneo}Tabla DHB</span><span>${ICON.entreno}¿Venís?</span><span>${ICON.equipo}Convocatoria</span></div>
    <button class="btn gbtn" data-act="login">Entrar con Google</button>
    ${instalada() ? '' : `<button class="btn ghost port-inst" data-act="instalar">${ICON.instalar} Instalá la app</button>`}
    <p class="muted" style="color:var(--mut)"><a href="privacidad.html" style="color:var(--mut)">Política de privacidad</a></p></div>`;
}
function renderSinConexion() {
  $app.innerHTML = `<div class="gate"><p class="kick">RUGBY CLUB PONENT</p><h1>No pudimos conectar</h1><p>Revisá tu conexión y probá de nuevo.</p><button class="btn" data-act="reintentar">Reintentar</button></div>`;
}
/* Si a los 15 s sigue el "Cargando…", ofrecer reintentar en vez de dejarlo colgado */
const vigilar = () => setTimeout(() => { if (!S.cargado && $app.querySelector('.splash')) renderSinConexion(); }, 15000);
/* R32-A: 'No pudimos conectar' se recupera solo al volver la red (un intento por evento, sin timers ni loops) */
const reconectar = () => { if (S.offline && S.cargado && !S.arranque) return cargar().then(ok => ok && !enVueloAlgo() && $modal.hidden && !gateSucio() && renderQuieto()); // R35-A: abierta con la copia offline
  if (!S.cargado && !S.arranque && $app.querySelector('[data-act=reintentar]')) acciones.reintentar(); };
addEventListener('online', reconectar);
function renderGate(t, m) {
  $app.innerHTML = `<div class="gate"><p class="kick">RUGBY CLUB PONENT</p><h1>${esc(t)}</h1><p>${esc(m)}</p><button class="btn ghost" style="color:#fff" data-act="logout">Salir</button></div>`;
}
async function renderSolicitud() {
  const p = S.me;
  if (p.solicitado) return renderGate('Solicitud enviada', `Esperando que el admin apruebe tu acceso como ${p.nombre}. Volvé a entrar en un rato.`);
  const { data } = await sb.from('plantel').select('nombre').order('nombre');
  $app.innerHTML = `<div class="gate"><p class="kick">PEDIR ACCESO</p><h1>¿Quién sos?</h1>
    <p>Elegí tu nombre del plantel. El admin aprueba tu acceso.</p>
    <div><label>Nombre</label><select id="sNombre"><option value="">Elegí tu nombre…</option>${(data || []).map(x => `<option>${esc(x.nombre)}</option>`).join('')}<option value="__otro">No estoy en la lista</option></select></div>
    <div id="otroWrap" hidden><label>Nombre y apellido</label><input id="sOtro" autocomplete="name"></div>
    <div><label>Equipo</label><select id="sEquipo"><option>DHB</option><option>Regional</option></select></div>
    <button class="btn lime" data-act="solicitar">Pedir acceso</button>
    <button class="btn ghost" style="color:#fff" data-act="logout">Salir</button></div>`;
  document.getElementById('sNombre').onchange = e => document.getElementById('otroWrap').hidden = e.target.value !== '__otro';
}
const perfilCompleto = p => p.foto_at && FISICO.every(([k]) => tieneDato(p[k]));
/* Lo que el usuario va escribiendo se guarda en S.borrador para no perderlo cuando se redibuja (p. ej. al subir la foto) */
const camposFisico = p => `<div class="fisf">${FISICO.map(([k, t, u, mn, mx]) => `<label>${t} (${u})<input class="f" type="text" inputmode="decimal" autocomplete="off" id="f_${k}" placeholder="${k === 'altura' ? 'ej. 180' : k === 'peso' ? 'ej. 90' : 'ej. 100'}" value="${esc(S.borrador[k] ?? p[k] ?? '')}"></label>`).join('')}</div>`;
const leerBorrador = () => FISICO.forEach(([k]) => { const i = document.getElementById('f_' + k); if (i) S.borrador[k] = i.value; });
/* Valida y normaliza: acepta coma decimal y altura en metros (1,80 → 180) */
function validarFisico() {
  const v = {};
  for (const [k, t, u, mn, mx] of FISICO) {
    const raw = (document.getElementById('f_' + k).value || '').trim().replace(',', '.');
    if (raw === '') return { error: `Falta: ${t}` };
    let n = Number(raw);
    if (!isFinite(n)) return { error: `${t}: poné solo el número` };
    if (k === 'altura' && n > 0 && n < 3) n *= 100;
    n = Math.round(n);
    if (n < mn || n > mx) return { error: `${t}: tiene que estar entre ${mn} y ${mx} ${u}` };
    v[k] = n;
  }
  return { v };
}
function renderPerfilInicial() {
  const p = S.me;
  $app.innerHTML = `<div class="gate"><p class="kick">ÚLTIMO PASO</p><h1>Tu perfil</h1>
    <p>Para entrar, cargá tu foto y tus datos físicos. Todos los campos son obligatorios y los ve el plantel, menos el peso: ese lo ve solo el staff, salvo que vos lo habilites en tu perfil.</p>
    <div class="row" style="gap:14px">${av(p.id, 'av xl')}<label class="btn lime sm" style="margin:0">${S.d.fotos[p.id] ? 'Cambiar foto' : 'Subir foto'}<input type="file" accept="image/*" id="foto" hidden></label></div>
    ${camposFisico(p)}
    <button class="btn lime" data-act="guardarFisico">Guardar y entrar</button>
    <button class="btn ghost" style="color:#fff" data-act="logout">Salir</button></div>`;
}
/* Quiz de reglas: 5 preguntas al azar del banco, opciones mezcladas. Se aprueba con 4 de 5 (lo corrige la base) */
const mezclar = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function nuevoQuiz() { S.quiz = mezclar(S.d.rquiz).slice(0, 5).map(p => ({ ...p, orden: mezclar(p.opciones.map((_, i) => i)) })); }
function vQuizReglas() {
  if (!S.quiz) nuevoQuiz();
  return `<h2 style="font-size:24px;margin-top:14px">Quiz de reglas</h2><p>5 preguntas al azar. Necesitás 4 bien (80%) para aceptarlas. Si no llegás, releé y probá con otras preguntas.</p>
    ${S.quiz.map((p, i) => `<div class="q qz"><p>${i + 1}. ${esc(p.q)}</p>${p.orden.map(j => `<label><input type="radio" name="rq${i}" value="${j}"> ${esc(p.opciones[j])}</label>`).join('')}</div>`).join('')}`;
}
function renderAceptar(pend) {
  $app.innerHTML = `<div class="gate"><p class="kick">ANTES DE ENTRAR</p><h1>Leé y aceptá</h1>
    <p>Sin aceptar esto no podés usar la app. Queda registrado con tu nombre y la fecha.</p>
    ${pend.map(x => `<h2 style="font-size:24px;margin-top:8px">${esc(x.titulo)} <span style="font:500 13px Inter;color:var(--mut)">versión ${x.version}</span></h2><div class="rules">${esc(x.contenido)}</div>`).join('')}
    ${pend.some(x => x.tipo === 'reglas') && S.d.rquiz.length >= 5 ? vQuizReglas() : ''}
    <button class="btn lime" data-act="aceptar">${pend.some(x => x.tipo === 'reglas') && S.d.rquiz.length >= 5 ? 'Enviar quiz y aceptar' : 'Leí y acepto'}</button>
    <button class="btn ghost" style="color:#fff" data-act="logout">Salir</button></div>`;
}

/* ===== R3: ¿Venís? Disponibilidad del jugador para el próximo entreno ===== */
const DISPO = { si: 'Voy', tarde: 'Llego tarde', no: 'No puedo' };
/* r49: tramos de vacaciones de un jugador, de hoy en adelante. Se guarda una fila por entreno o partido; dos seguidos sin otro en el medio son el mismo tramo */
function tramosVac(pid) {
  const fs = S.d.dispo.filter(x => x.jugador_id === pid && x.nota === 'Vacaciones' && x.fecha >= hoy()).map(x => x.fecha).sort(), T = [];
  fs.forEach(f => { const t = T[T.length - 1]; let corta = !t; if (t) for (let d = masDias(t.b, 1); d < f; d = masDias(d, 1)) if (fechaValida(d)) { corta = true; break; }
    if (corta) T.push({ a: f, b: f, n: 1 }); else { t.b = f; t.n++; } });
  return T;
}
const tramoTxt = t => t.a === t.b ? fechaCorta(t.a) : `${fechaCorta(t.a)} al ${fechaCorta(t.b)}`;
const dispoDe = (f, pid) => S.d.dispo.find(x => x.fecha === f && x.jugador_id === pid);
/* R28-II: plan de la sesión (v3-9). Lo arma el staff en Entreno; el plantel lo ve de solo lectura en ¿Venís? */
const planDe = f => (S.d.plan || []).find(x => x.fecha === f);
const hayPlan = x => !!x && (((x.bloques || []).length > 0) || !!x.nota);
const planMin = x => (x.bloques || []).reduce((n, b) => n + (+b.min || 0), 0);
const planLista = (x, tot) => `${(x.bloques || []).map(b => `<div class="pl-fila"><b>${+b.min}'</b><span>${esc(b.t)}</span></div>`).join('')}${tot && (x.bloques || []).length ? `<p class="pl-tot">Total ${planMin(x)} min</p>` : ''}${x.nota ? `<p class="pl-nota">${esc(x.nota)}</p>` : ''}`;
const planTexto = x => { const m = planMin(x), bl = x.bloques || [];
  return `Plan ${fechaCorta(x.fecha)}${bl.length ? ` (${m}'): ${bl.map(b => `${b.min}' ${b.t}`).join(' · ')}` : ''}${x.nota ? '\n' + x.nota : ''}`; };
function vVenis(p) {
  const h = hastaR(), f = proxEntreno(h, true), vuelta = f && modoVuelta(h, f);
  if (!f || (!vuelta && (new Date(f + 'T12:00:00') - new Date(h + 'T12:00:00')) / 864e5 > 7)) return ''; // R13-II: en modo vuelta se confirma desde que termina el bloque
  const mia = dispoDe(f, p.id), abierto = !mia || S.venisAbierto[f];
  const rows = S.d.dispo.filter(x => x.fecha === f && x.estado !== 'no'), van = rows.filter(x => x.estado === 'si').length, tarde = rows.length - van;
  const social = rows.length ? `<div class="vsoc"><div class="avs">${rows.slice(0, 5).map(x => av(x.jugador_id, 'av sm')).join('')}</div><span class="muted">${[van ? `Van ${van}` : '', tarde ? `${tarde} ${tarde === 1 ? 'llega' : 'llegan'} tarde` : ''].filter(Boolean).join(' · ')}</span></div>`
    : `<p class="muted" style="margin:8px 0 0">${S.d.dispoErr ? 'No pudimos cargar quiénes confirmaron. Si ya respondiste, tu respuesta sigue guardada.' : mia ? 'Todavía nadie confirmó.' : 'Todavía no confirmó nadie. Sé el primero.'}</p>`;
  const nota = mia && mia.estado === 'no' && abierto ? `<input class="f" id="venisNota" data-f="${f}" maxlength="80" placeholder="Motivo (opcional, lo ve el plantel)" value="${esc((S.notaBorrF === f ? S.notaBorr : undefined) ?? mia.nota ?? '')}" style="margin:8px 0 0">` : '';
  const vac = mia?.nota === 'Vacaciones', tramos = tramosVac(p.id), tAct = vac ? tramos.find(t => f >= t.a && f <= t.b) : null;
  const vacProx = tramos.filter(t => t !== tAct).map(t => `<div class="vac-on vac-p"><span>🏖 Vacaciones: <b>${tramoTxt(t)}</b></span><button class="mini" data-act="vacCancelar" data-a="${t.a}" data-b="${t.b}">Cancelar</button></div>`).join('');
  const vacForm = vacProx + (S.vacAbierto ? `<div class="vac-f"><p class="vac-x">En esas fechas no te va a aparecer el ¿Venís? y el staff va a ver que estás de vacaciones.</p><div class="vac-d"><label>Desde<input type="date" class="f" id="vacDesde" min="${hoy()}" max="${masDias(hoy(), VAC_MAX)}"></label><label>Hasta<input type="date" class="f" id="vacHasta" min="${hoy()}" max="${masDias(hoy(), VAC_MAX)}"></label></div><div class="row"><button class="btn lime sm" data-act="vacGuardar">Guardar</button><a href="#" data-act="vacAbrir">Cancelar</a></div></div>`
    : `<p class="vac-l"><a href="#" data-act="vacAbrir">${tramos.length ? 'Sumar otras vacaciones' : 'Me voy de vacaciones'}</a>${p.lesionado || !abierto ? '' : ' · <a href="#" data-act="lesionMia">Me lesioné</a>'}</p>`);
  const cuerpo = vac ? `<div class="vac-on"><p style="margin:0"><b>🏖 De vacaciones hasta ${fechaCorta((tAct || { b: f }).b)}</b></p><button class="mini" data-act="vacCancelar" data-a="${(tAct || { a: f }).a}" data-b="${(tAct || { b: f }).b}">Cancelar vacaciones</button></div>`
    : abierto ? (S.vacAbierto ? '' : `<div class="vb">${Object.entries(DISPO).map(([k, t]) => `<button data-act="venis" data-f="${f}" data-e="${k}" class="${mia && mia.estado === k ? 'on ' + k : ''}" aria-pressed="${!!(mia && mia.estado === k)}">${t}</button>`).join('')}</div>${nota}`) // R34-III: con el formulario de vacaciones abierto queda solo el formulario
    : mia.estado === 'si' ? `<div class="vok"><i class="vk">✓</i><div><b class="vt">Vas el ${fechaCorta(f)}</b><p style="margin:0" class="muted">Respondiste: Voy · <a href="#" data-act="venisCambiar" data-f="${f}">cambiar</a></p></div></div>`
    : `<p style="margin:0">Respondiste: <b>${DISPO[mia.estado]}</b>${mia.nota ? ` (${esc(mia.nota)})` : ''} · <a href="#" data-act="venisCambiar" data-f="${f}">cambiar</a></p>`;
  const cls = !abierto && mia.estado !== 'no' ? ' ' + { si: 'ok', tarde: 'tarde' }[mia.estado] + (mia.estado === 'si' && S.venisPop === f ? ' pop' : '') : '';
  if (!abierto && S.venisPop === f) S.venisPop = undefined; // la animación corre una sola vez
  const pj = planDe(f), planJ = hayPlan(pj) ? `<details class="plan-j"${S.planJ ? ' open' : ''}><summary>Plan del ${fechaCorta(f)}${planMin(pj) ? ` · ${planMin(pj)} min` : ''}</summary>${planLista(pj)}</details>` : '';
  const tit = vuelta ? `<h2>¿Venís a la vuelta? ${fechaCorta(f).replace(/^./, c => c.toUpperCase())}</h2>${abierto ? '<p class="muted" style="margin:-4px 0 8px">Confirmá ahora y el staff arma el primer entreno con números reales</p>' : ''}`
    : `<h2>${f === h ? `¿Venís hoy? ${fechaCorta(f)}` : `¿Venís el ${fechaCorta(f)}?`}</h2>`;
  return `<div class="card venis${vac ? '' : cls}">${tit}${cuerpo}${vacForm}${social}${planJ}</div>`;
}
/* Mismo patrón que like(): la UI cambia al instante, un solo request en vuelo por fecha, la última intención gana */
async function responder(f, estado, nota) {
  const yo = S.me.id, cur = dispoDe(f, yo);
  const aplicar = row => { S.d.dispo = S.d.dispo.filter(x => !(x.fecha === f && x.jugador_id === yo)); if (row) S.d.dispo.push(row); S.dispoLocal.set(f, { row, yo, t: Date.now() }); };
  const row = { fecha: f, jugador_id: yo, estado, nota: estado === 'no' ? (nota !== undefined ? nota : cur && cur.estado === 'no' ? cur.nota : null) || null : null };
  const enVuelo = S.dispoPend.has(f);
  let conf = cur || null; // lo último confirmado (válido si no había nada en vuelo)
  S.dispoWant.set(f, row); S.dispoPend.add(f); aplicar(row);
  if (nota === undefined) { S.venisAbierto[f] = estado === 'no'; S.notaBorr = undefined; S.venisPop = estado === 'si' ? f : undefined; }
  navigator.vibrate?.(8); renderQuieto();
  if (enVuelo) return;
  let enviado = null;
  while (S.dispoWant.get(f) && S.dispoWant.get(f) !== enviado) {
    const v = S.dispoWant.get(f);
    let r; try { r = await sb.from('disponibilidad').upsert({ fecha: f, jugador_id: yo, estado: v.estado, nota: v.nota, updated_at: new Date().toISOString() }, { onConflict: 'fecha,jugador_id' }); } catch (e) { r = { error: e }; }
    if (r.error) { console.warn('disponibilidad', r.error); aplicar(conf); S.venisAbierto[f] = false; toast('No se pudo guardar tu respuesta'); S.dispoPend.delete(f); S.dispoWant.delete(f); renderQuieto(); recargaPendiente(); return; }
    conf = v; enviado = v;
  }
  S.dispoPend.delete(f); S.dispoWant.delete(f); // sin re-render: la UI ya está al día (y no le saca el foco al motivo)
  recargaPendiente();
}

/* --- MVP del partido (r53): lo elige el capitán o subcapitán desde el día del partido hasta 6 días después (partidos.mvp_id, v3-27). El admin puede si el capitán no está --- */
const mvpEnPlazo = x => x.fecha <= hoy() && hoy() <= masDias(x.fecha, 6);
const corto = id => { const w = nombre(id).split(' '); return w[0] + (w[1] ? ' ' + w[1][0] + '.' : ''); };
/* R29-II: kudos del entreno. Hasta KUDO_MAX por persona y entreno, a compañeros presentes, el día del entreno o el siguiente. Cero notificaciones */
const KUDO = { garra: ['🔥', 'Garra'], tackle: ['🛡️', 'Tackle'], equipo: ['🤝', 'Compañerismo'], tecnica: ['🎯', 'Técnica'], actitud: ['💪', 'Actitud'] }, KUDO_MAX = 3;
function kudoSes() {
  if (!S.d.kudosOk) return null;
  const h = hoy(), yo = S.me.id;
  for (const e of S.d.entrenos.filter(x => x.fecha.slice(0, 10) <= h && x.fecha.slice(0, 10) >= masDias(h, -1)).sort((a, b) => b.fecha.localeCompare(a.fecha))) {
    if (!esStaff() && !PRES(estDe(e.id, yo))) continue;
    const comp = S.d.asist.filter(a => a.entrenamiento_id === e.id && a.jugador_id !== yo && PRES(a.estado)).map(a => a.jugador_id).sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'));
    if (comp.length) return { e, comp };
  }
  return null;
}
/* r41g: kudos recibidos en el perfil (los cargados: últimos 60 días). detalle = lista con quién y cuándo (la propia ficha) */
function vKudosRec(p, detalle) {
  if (!S.d.kudosOk) return '';
  const ks = S.d.kudos.filter(k => k.para === p.id).sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (!ks.length) return pfSec('Kudos recibidos', '', `<p class="pf-n">${detalle ? 'Todavía no te dieron kudos.' : 'Todavía no recibió kudos.'}</p>`);
  const g = {}; ks.forEach(k => (g[k.motivo] = g[k.motivo] || []).push(k));
  const gs = Object.entries(g).sort((a, b) => b[1].length - a[1].length), nom = m => esc(KUDO[m]?.[1] || 'Kudo'), ico = m => KUDO[m]?.[0] || '🙌';
  const cuerpo = detalle ? gs.map(([m, l]) => `<div class="pf-f pf-k"><span class="pf-i" aria-hidden="true">${ico(m)}</span><div class="sp"><b>${nom(m)}${l.length > 1 ? ` ×${l.length}` : ''}</b><small>${l.map(k => `<span>${esc(nombre(k.de))} · ${fechaCorta(k.fecha)}</span>`).join('')}</small></div></div>`).join('')
    : `<div class="ins">${gs.map(([m, l]) => `<span>${ico(m)} ${nom(m)}${l.length > 1 ? ` ×${l.length}` : ''}</span>`).join('')}</div>`;
  return pfSec('Kudos recibidos', `${ks.length} en los últimos 2 meses`, cuerpo);
}
function vKudos() {
  const k = kudoSes(); if (!k) return '';
  const { e, comp } = k, yo = S.me.id, mios = S.d.kudos.filter(x => x.eid === e.id && x.de === yo), lleno = mios.length >= KUDO_MAX;
  const rec = [...new Set(S.d.kudos.filter(x => x.eid === e.id && x.para === yo).map(x => x.de))];
  return `<div class="card kudos"><h2>Kudos del entreno</h2><p class="muted" style="margin:0 0 10px">Reconocé a hasta ${KUDO_MAX} compañeros del ${fechaCorta(e.fecha.slice(0, 10))}</p>
    <div class="mvp-grid">${comp.map(j => { const m = mios.find(x => x.para === j); return m
      ? `<button class="mvp-c on" data-act="sacarKudo" data-id="${e.id}" data-j="${j}" data-k="kudo:${e.id}" aria-pressed="true" aria-label="Sacarle el kudo a ${esc(nombre(j))}">${av(j)}<span>${KUDO[m.motivo]?.[0] || '🙌'} ${esc(corto(j))}</span></button>`
      : `<button class="mvp-c" data-act="kudoAbrir" data-id="${e.id}" data-j="${j}" aria-pressed="false"${lleno ? ' disabled' : ''}>${av(j)}<span>${esc(corto(j))}</span></button>`; }).join('')}</div>
    <p class="kd-pie">${lleno ? `Diste tus ${KUDO_MAX} ✓` : `Te quedan ${KUDO_MAX - mios.length}`}</p>${rec.length ? `<p class="muted kd-rec">🙌 Te reconocieron: ${esc(listaY(rec.map(corto)))}</p>` : ''}</div>`;
}
/* Ranking denso (como vPodio) de lunes a hoy; en vacaciones, la última semana con kudos */
/* R32-II: Leaderboard en Inicio (pedidos 7, 11 y 12). Chips Asistencia · Fuerza · Kudos; el chip queda en ponent_lb_tab. Cero requests */
const LB_KEY = 'ponent_lb_tab';
function lbTab() {
  const ok = ['asis', 'mes', 'mvp', 'an', 'fz', ...(S.d.kudosOk ? ['kd'] : [])];
  if (S.lbTab === undefined) { try { S.lbTab = localStorage.getItem(LB_KEY); } catch { S.lbTab = null; } }
  return ok.includes(S.lbTab) ? S.lbTab : 'asis';
}
/* Ranking de asistencia del período 'temp' con los mismos pesos que pctAsist. Lesionado presente cuenta igual; sin presencias = 'En recuperación' */
function asisRank() {
  const per = infPeriodo('temp'), fs = jugadores().filter(juegaP).map(p => ({ p, r: pctAsist(p, per.desde, per.hasta) }));
  const rk = fs.filter(x => x.r.n >= 2 && (!x.p.lesionado || x.r.P + x.r.T > 0))
    .sort((a, b) => b.r.pct - a.r.pct || (b.r.P + b.r.T) - (a.r.P + a.r.T) || a.p.nombre.localeCompare(b.p.nombre, 'es'));
  const vals = [...new Set(rk.map(x => x.r.pct))]; rk.forEach(x => { x.pos = 1 + vals.indexOf(x.r.pct); }); // denso
  const rec = fs.filter(x => x.p.lesionado && x.r.P + x.r.T === 0 && x.r.n >= 1).sort((a, b) => a.p.nombre.localeCompare(b.p.nombre, 'es'));
  return { per, fs, rk, rec };
}
function vAsisRank() {
  const { fs, rk, rec } = asisRank();
  if (!fs.some(x => x.r.n >= 2)) return podioVacio('El ranking arranca con 2 entrenos cargados');
  const pesos = r => r.P + r.T + r.A / 2, ent = r => `${r.P + r.T}/${r.n} entrenos (${r.pct}%)`;
  const lista = rk.map(x => ({ id: x.p.id, n: nombre(x.p.id), pos: x.pos, yo: x.p.id === S.me.id, pts: x.r.pct + '%' }));
  const fila = x => `<div class="li${x.yo ? ' anot-yo' : ''}"><div class="dot" style="background:var(--grn);width:32px;height:32px;font-size:15px">${x.pos}</div><span class="sp nm">${esc(x.n)}</span><b class="fz-kg">${x.pts}</b></div>`;
  const yo = rk.find(x => x.p.id === S.me.id), yoF = fs.find(x => x.p.id === S.me.id);
  let mia = '';
  if (yo) { mia = `Estás ${yo.pos}º · ${ent(yo.r)}`;
    const arr = rk.filter(x => x.pos === yo.pos - 1), dif = arr.length ? pesos(arr[0].r) - pesos(yo.r) : 0;
    if (arr.length && arr.every(x => x.r.n === yo.r.n && pesos(x.r) === pesos(arr[0].r)) && Number.isInteger(dif) && dif > 0) mia += ` · al ${yo.pos - 1}º le sacan ${dif} ${dif === 1 ? 'entreno' : 'entrenos'}`; }
  else if (yoF && yoF.p.lesionado && yoF.r.P + yoF.r.T === 0) mia = 'En recuperación · ' + LES_ASIS;
  else if (yoF) mia = 'Vení a 2 entrenos para entrar al ranking';
  const tr = (x, pos) => { const r = x.r, pc = pos ? r.pct + '%' : '—';
    return `<tr><td><span class="nm">${pos ? pos + 'º ' : ''}${esc(x.p.nombre)}</span>${pos ? '' : '<span class="pill les">En recuperación</span>'}</td><td>${r.P}/${r.T}/${r.A}/${r.F}</td><td class="pc">${pc}${pos ? `<i class="pcb" style="width:${r.pct}%;background:${color(r.pct)}"></i>` : ''}</td></tr>`; };
  const tabla = `<details class="anot-mas lb-tabla"><summary>Ver tabla completa</summary><table class="inf"><thead><tr><th>Jugador</th><th>P/T/A/F</th><th>%</th></tr></thead><tbody>${rk.map(x => tr(x, x.pos)).join('')}${rec.map(x => tr(x, 0)).join('')}</tbody></table></details>`;
  return (rk.length ? vPodio(lista, fila, 'Ranking de asistencia', 'jugador', 5, true) : '<p class="muted" style="margin:0 0 4px">Todavía nadie entra al ranking</p>')
    + (mia ? `<p class="fz-mia">${mia}</p>` : '') + tabla;
}
/* R37-II: Jugador del mes v1 (pedido 12). Mes calendario de Palma, misma base que asisRank. Sobre 100: asistencia 70 (pct de pctAsist) ·
   puntualidad 15 (−5 por tarde) · juego limpio 15 (−8 amarilla, −15 roja). Lesionado presente suma; sin presencias = 'En recuperación'. No toca puntaje() */
function jdm(desde, hasta) {
  desde = desdeInicio(desde); // nada antes del arranque oficial (como asisRank con infPeriodo)
  const fs = jugadores().filter(juegaP).map(p => { const r = pctAsist(p, desde, hasta), tj = S.d.tarjetas.filter(t => t.jugador_id === p.id && t.fecha >= desde && t.fecha <= hasta);
    const am = tj.filter(t => t.tipo === 'amarilla').length, ro = tj.filter(t => t.tipo === 'roja').length;
    const asis = Math.round((r.pct || 0) * 0.7), punt = Math.max(0, 15 - 5 * r.T), limpio = Math.max(0, 15 - 8 * am - 15 * ro);
    return { p, r, am, ro, asis, punt, limpio, pts: asis + punt + limpio }; });
  const rk = fs.filter(x => x.r.n >= 2 && (!x.p.lesionado || x.r.P + x.r.T > 0))
    .sort((a, b) => b.pts - a.pts || (b.r.P + b.r.T) - (a.r.P + a.r.T) || a.p.nombre.localeCompare(b.p.nombre, 'es'));
  const vals = [...new Set(rk.map(x => x.pts))]; rk.forEach(x => { x.pos = 1 + vals.indexOf(x.pts); }); // denso
  const rec = fs.filter(x => x.p.lesionado && x.r.P + x.r.T === 0 && x.r.n >= 1).sort((a, b) => a.p.nombre.localeCompare(b.p.nombre, 'es'));
  return { fs, rk, rec };
}
function jdmMeses() {
  const h = hoy(), ini = h.slice(0, 7) + '-01', fin = masDias(masDias(ini, 31).slice(0, 7) + '-01', -1), antF = masDias(ini, -1), antI = antF.slice(0, 7) + '-01';
  return { act: { k: 'act', desde: ini, hasta: h, fin, m: +h.slice(5, 7) - 1 }, ant: { k: 'ant', desde: antI, hasta: antF, fin: antF, m: +antF.slice(5, 7) - 1 } };
}
function vJdm() {
  const M = jdmMeses(), jAnt = jdm(M.ant.desde, M.ant.hasta), hayAnt = jAnt.fs.some(x => x.r.n >= 1);
  const def = +hoy().slice(8, 10) <= 7 && jAnt.fs.some(x => x.r.n >= 2) ? 'ant' : 'act', k = hayAnt && (S.jdmMes === 'act' || S.jdmMes === 'ant') ? S.jdmMes : hayAnt ? def : 'act';
  const per = M[k], { fs, rk, rec } = k === 'ant' ? jAnt : jdm(per.desde, per.hasta), mes = MESES_L[per.m];
  const tog = hayAnt ? `<div class="chips lb-chips" role="group" aria-label="Mes">${[['act', 'Este mes'], ['ant', MESES_L[M.ant.m][0].toUpperCase() + MESES_L[M.ant.m].slice(1)]].map(([m, n]) => `<button class="${m === k ? 'on' : ''}" data-act="jdmMes" data-m="${m}" aria-pressed="${m === k}">${n}</button>`).join('')}</div>` : '';
  const n60 = 'Se calcula con los últimos 60 días cargados: los meses más viejos no se muestran', nota = `<p class="muted" style="margin:0 0 6px;font-size:13px">${n60}</p>`;
  if (!fs.some(x => x.r.n >= 2)) return tog + podioVacio('El jugador del mes arranca con 2 entrenos cargados en el mes') + nota; // R38-III: la nota va debajo
  const lista = rk.map(x => ({ id: x.p.id, n: nombre(x.p.id), pos: x.pos, yo: x.p.id === S.me.id, pts: String(x.pts) }));
  const fila = x => `<div class="li${x.yo ? ' anot-yo' : ''}"><div class="dot" style="background:var(--grn);width:32px;height:32px;font-size:15px">${x.pos}</div><span class="sp nm">${esc(x.n)}</span><b class="fz-kg">${x.pts}</b></div>`;
  const yo = rk.find(x => x.p.id === S.me.id), yoF = fs.find(x => x.p.id === S.me.id);
  let mia = '';
  if (yo) mia = `Estás ${yo.pos}º · asistencia ${yo.asis} + puntualidad ${yo.punt} + juego limpio ${yo.limpio} = ${yo.pts}`;
  else if (yoF && yoF.p.lesionado && yoF.r.P + yoF.r.T === 0) mia = 'En recuperación · ' + LES_ASIS;
  else if (yoF) mia = k === 'act' ? 'Vení a 2 entrenos este mes para entrar' : `En ${mes} no llegaste a 2 entrenos`;
  const cierre = k === 'act' ? `Cierra el ${DIAS_C[diaSem(per.fin)].toLowerCase()} ${per.fin.slice(8, 10)}/${per.fin.slice(5, 7)}` : `${mes[0].toUpperCase() + mes.slice(1)} · cerrado`;
  const tr = (x, pos) => `<tr><td><span class="nm">${pos ? pos + 'º ' : ''}${esc(x.p.nombre)}</span>${pos ? '' : '<span class="pill les">En recuperación</span>'}</td><td>${pos ? x.asis : '—'}</td><td>${pos ? x.punt : '—'}</td><td>${pos ? x.limpio : '—'}</td><td class="pc">${pos ? x.pts : '—'}</td></tr>`;
  const tabla = `<details class="anot-mas lb-tabla"><summary>Ver tabla completa</summary><table class="inf"><thead><tr><th style="width:44%">Jugador</th><th style="width:14%">Asis</th><th style="width:14%">Punt</th><th style="width:14%">Limpio</th><th style="width:14%">Total</th></tr></thead><tbody>${rk.map(x => tr(x, x.pos)).join('')}${rec.map(x => tr(x, 0)).join('')}</tbody></table></details>`;
  return tog + (rk.length ? vPodio(lista, fila, 'Jugador de ' + mes, 'jugador', 5, true) : '<p class="muted" style="margin:0 0 4px">Todavía nadie entra al ranking</p>')
    + (mia ? `<p class="fz-mia">${mia}</p>` : '') + `<p class="muted" style="margin:4px 0 0">${cierre}</p>`
    + '<p class="muted jdm-pie">Asistencia 70 · puntualidad 15 · juego limpio 15. Tests y videos no entran: son de hoy, no del mes. Distinto del puntaje de convocatoria: acá, si venís lesionado, sumás. ' + n60 + '</p>' + tabla; // R38-III (V38-4): el podio primero, una sola línea gris
}
/* Pedido 12: el podio de anotadores también vive en el Leaderboard (misma función que en Torneo) */
function vAnotRank(t = S.d.torneo || { goleadores: [] }) {
  const suma = {};
  S.d.convocados.forEach(c => { if (c.puntos) suma[c.jugador_id] = (suma[c.jugador_id] || 0) + c.puntos; });
  const isq = t.goleadores || [], miG = isq.length ? puntosDe(S.me) : null;
  const lista = isq.length ? isq.map(g => ({ n: g.nombre, pts: +g.puntos || 0, pj: g.pj, id: perfilPorNombre(g.nombre)?.id, yo: g === miG }))
    : Object.entries(suma).map(([id, pts]) => ({ n: nombre(id), pts, id, yo: id === S.me.id }));
  lista.sort((a, b) => b.pts - a.pts);
  lista.forEach(x => { x.pos = 1 + lista.filter(y => y.pts > x.pts).length; }); // empates comparten puesto
  const fila = x => `<div class="li${x.yo ? ' anot-yo' : ''}"><div class="dot" style="background:var(--grn);width:32px;height:32px;font-size:15px">${x.pos}</div><span class="sp nm">${esc(x.n)}${x.pj ? `<small class="muted"> · ${x.pj} PJ</small>` : ''}</span><b>${x.pts} pts</b></div>`;
  const anot = lista.length ? vPodio(lista, fila, 'Podio de anotadores', 'anotador', Infinity, true) + (isq.length ? `<p class="muted anot-src">Fuente: iSquad${t.goleadores_at ? ', actualizado el ' + fechaLarga(t.goleadores_at) : ''}.</p>` : '')
    : vacio(ICON.torneo, 'Todavía no hay puntos cargados. Los entrenadores los cargan en cada partido desde Entreno.');
  return anot;
}
/* Pedido 12: MVPs de la temporada en el Leaderboard (cuántas veces lo eligieron) */
function vMvpRank() {
  const n = new Map(); S.d.partidos.forEach(x => { if (x.mvp_id) n.set(x.mvp_id, (n.get(x.mvp_id) || 0) + 1); });
  const lista = [...n].map(([id, v]) => ({ id, n: nombre(id), pts: String(v), v, yo: id === S.me.id })).sort((a, b) => b.v - a.v || a.n.localeCompare(b.n));
  lista.forEach(x => { x.pos = 1 + lista.filter(y => y.v > x.v).length; });
  if (!lista.length) return '<p class="muted" style="margin:0">Todavía no hay MVP elegido. Lo elige el capitán en el tercer tiempo, entre los convocados.</p>';
  const fila = x => `<div class="li${x.yo ? ' anot-yo' : ''}"><div class="dot" style="background:var(--grn);width:32px;height:32px;font-size:15px">${x.pos}</div><span class="sp nm">${esc(x.n)}</span><b>${x.v} ${x.v === 1 ? 'MVP' : 'MVPs'}</b></div>`;
  return vPodio(lista, fila, 'MVPs de la temporada', 'jugador', 5, true);
}
function vLeaderboard() {
  const t = lbTab(), tabs = [['asis', 'Asistencia'], ['mes', 'Mes'], ['mvp', 'MVP'], ['an', 'Anotadores'], ['fz', 'Fuerza'], ...(S.d.kudosOk ? [['kd', 'Kudos']] : [])];
  const chips = `<div class="chips lb-chips" role="group" aria-label="Ranking">${tabs.map(([k, n]) => `<button class="${k === t ? 'on' : ''}" data-act="lbTab" data-t="${k}" aria-pressed="${k === t}">${n}</button>`).join('')}</div>`;
  return `<div class="card lb" id="leaderboard"><h2>Leaderboard</h2>${chips}${t === 'fz' ? vFuerza(true) : t === 'an' ? vAnotRank() + (esStaff() ? '<button class="btn ghost sm" data-act="anotadores">Actualizar anotadores</button>' : '') : t === 'mvp' ? vMvpRank() : t === 'kd' ? vKudosRank(true) : t === 'mes' ? vJdm() : vAsisRank()}</div>`;
}
function vKudosRank(enLb = false) { // R32-II: enLb = dentro del Leaderboard (misma función que en Equipo)
  if (!S.d.kudosOk) return '';
  const h = hoy(), lunes = f => masDias(f, -((diaSem(f) + 6) % 7)), tit = '<h2>Más reconocidos de la semana</h2>', kc = enLb ? 'const kd-rank lb-in' : 'card const kd-rank';
  let desde = lunes(h), hasta = h, sub = 'De lunes a hoy', ks = S.d.kudos.filter(x => x.fecha >= desde && x.fecha <= hasta);
  if (!ks.length) { const ult = S.d.kudos.map(x => x.fecha).filter(f => f && f <= h).sort().pop();
    if (!ult) return `<div class="${kc}">${tit}<p class="muted" style="margin:0">Todavía no hay kudos esta semana</p></div>`;
    desde = lunes(ult); hasta = masDias(desde, 6); sub = 'Semana del ' + fechaCorta(desde); ks = S.d.kudos.filter(x => x.fecha >= desde && x.fecha <= hasta); }
  const n = new Map(); ks.forEach(x => n.set(x.para, (n.get(x.para) || 0) + 1));
  const tabla = [...n].map(([id, c]) => ({ id, c })).sort((a, b) => b.c - a.c || nombre(a.id).localeCompare(nombre(b.id), 'es'));
  const cs = [...new Set(tabla.map(x => x.c))]; tabla.forEach(x => { x.pos = cs.indexOf(x.c) + 1; });
  const kd = c => c + (c === 1 ? ' kudo' : ' kudos'), yo = tabla.findIndex(x => x.id === S.me.id);
  const li = x => `<li${x.id === S.me.id ? ' class="yo"' : ''}><b>${x.pos}</b>${av(x.id, 'av sm')}<span class="sp">${esc(nombre(x.id))}</span><b>${kd(x.c)}</b></li>`;
  return `<div class="${kc}">${tit}<p class="muted" style="margin:0 0 6px">${sub}</p><ol>${tabla.slice(0, 5).map(li).join('')}</ol>${yo >= 5 ? `<p class="yop">Vos: ${kd(tabla[yo].c)}</p>` : ''}</div>`;
}
const vMvp = p => S.d.partidos.filter(mvpEnPlazo).map(x => vMvpCard(p, x)).join('');
function vMvpCard(p, pa) {
  const riv = esc(pa.rival || 'rival'), puede = esCap() || esAdmin(), ab = puede && (S.mvpAb === pa.id || (!pa.mvp_id && esCap()));
  if (!ab) {
    const cambiar = puede ? `<button class="mini" data-act="mvpAbrir" data-id="${pa.id}">${pa.mvp_id ? 'Cambiar' : 'Elegir yo'}</button>` : '';
    if (!pa.mvp_id) return puede ? `<div class="card"><div class="row"><span class="sp"><b>MVP vs ${riv}</b><br><span class="muted">Falta que lo elija el capitán</span></span>${cambiar}</div></div>` : '';
    return `<div class="card mvp-win"><div class="mvp-avs"><div class="mvp-g"><span class="mvp-cor" aria-hidden="true">👑</span>${av(pa.mvp_id, 'av mvpav')}<b>${esc(corto(pa.mvp_id))}</b></div></div>
    <p class="mvp-t">MVP vs ${riv}</p>${cambiar}</div>`;
  }
  const cand = S.d.convocados.filter(c => c.partido_id === pa.id && c.estado !== 'falto' && c.jugador_id !== p.id).map(c => c.jugador_id).sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'));
  if (!cand.length) return `<div class="card mvp"><h2>MVP vs ${riv}</h2><p class="muted" style="margin:0">Falta cargar la convocatoria de este partido para poder elegirlo</p></div>`;
  const sel = cand.includes(S.mvpSel[pa.id]) ? S.mvpSel[pa.id] : null;
  return `<div class="card mvp"><h2>Elegí al MVP vs ${riv}</h2><p class="muted" style="margin:0 0 10px">Entre los convocados. Lo ve todo el plantel y lo podés cambiar hasta el ${fechaCorta(masDias(pa.fecha, 6))}.</p>
      <div class="mvp-grid">${cand.map(j => `<button class="mvp-c${j === sel ? ' on' : ''}" data-act="mvpSel" data-id="${pa.id}" data-j="${j}" aria-pressed="${j === sel}">${av(j)}<span>${esc(corto(j))}</span></button>`).join('')}</div>
      <button class="btn lime mvp-btn" data-act="mvpElegir" data-id="${pa.id}" data-k="mvp:${pa.id}"${sel ? '' : ' disabled'}>${sel ? 'Elegir a ' + esc(corto(sel)) : 'Elegí un jugador'}</button></div>`;
}

/* --- R10-II: 'Estás convocado' (cero queries: sale de partidos + convocados ya cargados) --- */
function convMia() {
  if (!S.me || !S.d.partidos || !S.d.convocados) return null;
  for (const pa of S.d.partidos.filter(x => x.fecha >= hoy()).sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const c = S.d.convocados.find(c => c.partido_id === pa.id && c.jugador_id === S.me.id);
    if (c) return { pa, c };
  }
  return null;
}
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const convKey = m => `convVisto:${m.pa.id}:${m.c.numero ?? ''}`;
const convPend = () => { const m = convMia(); return m && lsGet(convKey(m)) == null ? 1 : 0; };
/* Se marca vista al mostrar Inicio con la app visible. Si el dorsal cambió desde lo último visto, el aviso queda toda la sesión */
function marcarConvVista() {
  const m = convMia(); if (!m || S.tab !== 'inicio' || document.visibilityState !== 'visible') return;
  const k = convKey(m); if (lsGet(k) != null) return;
  const ult = lsGet('convUlt:' + m.pa.id);
  if (ult != null && ult !== String(m.c.numero ?? '')) S.convCambio = k;
  lsSet(k, '1'); lsSet('convUlt:' + m.pa.id, String(m.c.numero ?? ''));
}
function convTexto(m) { const n = m.c.numero; return `Convocado${n ? ' con la ' + n : ''} vs ${m.pa.rival || 'rival a definir'} · Ponent RC`; }
function vConvocado() {
  const m = convMia(); if (!m) return '';
  const { pa, c } = m, n = c.numero, fx = fixtureDe(pa.fecha, pa.division), hora = pa.hora ? String(pa.hora).slice(0, 5) : fx.hora;
  const rol = !n ? 'Convocado' : n <= 15 ? 'Titular' : 'Suplente';
  const comp = S.d.convocados.filter(x => x.partido_id === pa.id && x.jugador_id !== S.me.id).sort((a, b) => (a.numero || 99) - (b.numero || 99));
  const fxm = pa.division === 'DHB' || !pa.division ? (S.d.torneo?.fixture || []).find(x => x.fecha.slice(0, 10) === pa.fecha) : null; // R19-III: 'Agendalo' solo si el partido está en el fixture DHB
  return `<div class="card conv">${fxm ? btnAgendar(fxm, fxm.local.includes('Ponent') ? fxm.visitante : fxm.local) : ''}<div class="conv-top"><div class="camis" aria-hidden="true"><b class="dorsal">${n || ''}</b></div>
    <div class="sp"><span class="conv-k">Estás convocado</span><div class="conv-rol">${rol}${n && n <= 15 ? '<span class="conv-pos">' + esc(posicion(n)) + '</span>' : ''}</div>
    <div class="conv-vs">vs ${esc(pa.rival || 'rival a definir')} · ${DIAS_C[diaSem(pa.fecha)]} ${+pa.fecha.slice(8, 10)}${hora ? ' · ' + esc(hora) : ''}</div></div></div>
    ${S.convCambio === convKey(m) && n ? `<p class="conv-cambio">Cambió tu dorsal: ahora la ${n}</p>` : ''}
    ${comp.length ? `<div class="conv-avs"><div class="avs">${comp.slice(0, 6).map(x => av(x.jugador_id, 'av sm')).join('')}</div>${comp.length > 6 ? `<span>+${comp.length - 6}</span>` : ''}<span class="sp">con ${comp.length} ${comp.length === 1 ? 'compañero' : 'compañeros'}</span></div>` : ''}
    ${vConfConv(pa)}
    <div class="conv-btns"><button class="btn lime sm" data-act="verConvocatoria" data-id="${pa.id}">Ver la convocatoria</button><button class="btn ghost sm" data-act="compartirConv" data-id="${pa.id}">Compartir</button></div></div>`;
}
/* --- R23-II: 'Confirmá que jugás'. Reusa disponibilidad con fecha = pa.fecha (una respuesta por fecha: si hay DHB y Regional el mismo día, vale para los dos) --- */
function confPartido(pa) {
  const ids = S.d.convocados.filter(c => c.partido_id === pa.id).map(c => c.jugador_id), est = j => dispoDe(pa.fecha, j)?.estado;
  return { ids, si: ids.filter(j => est(j) === 'si'), no: ids.filter(j => est(j) === 'no'), sinR: ids.filter(j => !est(j)) };
}
function vConfConv(pa) {
  const f = pa.fecha, mia = dispoDe(f, S.me.id), abierto = !mia || S.venisAbierto[f], { ids, si } = confPartido(pa);
  const nota = mia && mia.estado === 'no' && abierto ? `<input class="f" id="confNota" data-f="${f}" maxlength="80" placeholder="Motivo (opcional, lo ve el plantel)" value="${esc((S.notaBorrF === f ? S.notaBorr : undefined) ?? mia.nota ?? '')}" style="margin:8px 0 0">` : '';
  const b = (e, t) => { const on = mia?.estado === e || (!mia && e === 'si'); return `<button class="btn ${on ? 'lime' : 'ghost'} sm" data-act="confPart" data-f="${f}" data-e="${e}" aria-pressed="${mia?.estado === e}">${t}</button>`; };
  const cuerpo = abierto ? `<p class="cconf-q">Confirmá que jugás</p><div class="conv-btns cconf-b">${b('si', 'Juego ✓')}${b('no', 'No puedo')}</div>${nota}`
    : `<p class="cconf-r">${mia.estado === 'si' ? 'Confirmaste que jugás' : `Avisaste que no podés${mia.nota ? ' (' + esc(mia.nota) + ')' : ''}`} · <a href="#" data-act="confCambiar" data-f="${f}">cambiar</a></p>`;
  const social = S.d.dispoErr ? '<p class="cconf-s">No pudimos cargar quiénes confirmaron. Si ya respondiste, tu respuesta sigue guardada.</p>'
    : si.length ? `<div class="conv-avs"><div class="avs">${si.slice(0, 6).map(j => av(j, 'av sm')).join('')}</div>${si.length > 6 ? `<span>+${si.length - 6}</span>` : ''}<span class="sp">Confirmaron ${si.length} de ${ids.length} convocados</span></div>`
    : `<p class="cconf-s">${mia ? 'Todavía nadie confirmó.' : 'Todavía no confirmó nadie. Sé el primero.'}</p>`;
  return `<div class="cconf-box">${cuerpo}${social}</div>`;
}
/* --- R10-III: avisos accionables para el staff (cero queries; nunca inventa: sin fecha o rival no hay aviso) --- */
/* r45: entrenó diferenciado en los últimos 14 días y no hay lesión cargada para ese día. Devuelve la fecha más reciente o '' */
function difSinLesion(p) {
  if (p.lesionado || S.offline || S.d.partesErr) return ''; // sin los partes a mano no se pregunta nada
  const h = hoy(), fs = S.d.entrenos.filter(e => e.fecha >= masDias(h, -14) && e.fecha <= h && estDe(e.id, p.id) === 'diferenciado').map(e => e.fecha.slice(0, 10)).sort(), f = fs.pop();
  return f && !(S.d.partes || []).some(x => x.jugador_id === p.id && x.desde <= f && (!x.alta || x.alta >= f)) ? f : '';
}
const vPuestoMio = p => S.verPerfil || S.offline || (p.puesto && p.rugby_desde) ? '' : p.puesto ? `<div class="card"><h2>¿Hace cuánto jugás al rugby?</h2><p class="muted" style="margin:0 0 8px">Contá desde que empezaste, en cualquier club.</p>${aniosSel(p)}</div>` : `<div class="card"><h2>¿De qué jugás?</h2><p class="muted" style="margin:0 0 8px">Elegí tu puesto principal: sirve para armar el entreno y la convocatoria.</p>${puestoSel(p, 'puesto')}</div>`;
const difKey = f => `ponent_dif:${S.me.id}:${f}`;
function vDifMia(p) {
  const f = difSinLesion(p); if (!f || lsGet(difKey(f))) return '';
  return `<div class="card aviso"><p>🩹 Entrenaste diferenciado el ${fechaCorta(f)}. ¿Estás lesionado?</p><div class="row"><button class="btn sm aviso-b" data-act="lesionMia" data-d="${f}">Sí, cargar lesión</button><button class="btn ghost sm" data-act="difNo" data-f="${f}">No</button></div></div>`;
}
function vAvisosStaff() {
  if (!esStaff() || !S.d.partidos || !S.d.convocados) return '';
  const h = hoy(), av_ = [], dia = f => `${DIAS_C[diaSem(f)]} ${+f.slice(8, 10)}`;
  const btn = (t, f, div, x = '') => `<button class="btn sm aviso-b" data-act="irConvocatoria" data-f="${f}" data-dv="${esc(div)}"${x}>${t}</button>`;
  const m = proxPartido();
  if (m && m.fecha) { const f = m.fecha.slice(0, 10), i = infoProx(m);
    if (f <= masDias(h, 5) && i.rival && !S.d.partidos.some(x => x.fecha === f))
      av_.push(['', `⚠ ${dia(f)} vs ${esc(i.rival)}: todavía no armaste la convocatoria`, btn('Armar convocatoria', f, 'DHB')]); }
  S.d.partidos.filter(x => x.fecha >= masDias(h, -2) && x.fecha <= h).forEach(pa => {
    const n = S.d.convocados.filter(c => c.partido_id === pa.id && c.estado == null).length;
    if (n) av_.push(['', `Cargá Vino/No vino${pa.rival ? ' vs ' + esc(pa.rival) : ''}: ${n} sin marcar`, btn('Ir a la convocatoria', pa.fecha, pa.division)]); });
  S.d.partidos.filter(x => x.fecha >= h).forEach(pa => {
    const n = S.d.convocados.filter(c => c.partido_id === pa.id && S.d.perfiles.find(p => p.id === c.jugador_id)?.lesionado).length;
    if (n) av_.push([' rojo', `Convocaste a ${n} ${n === 1 ? 'lesionado' : 'lesionados'}${pa.rival ? ' vs ' + esc(pa.rival) : ''}`, btn('Ver la convocatoria', pa.fecha, pa.division)]); });
  S.d.partidos.filter(x => x.fecha >= h).forEach(pa => { // R23-II: confirmaciones de los convocados
    const { no, sinR } = confPartido(pa), d = dia(pa.fecha), b = btn('Ver la convocatoria', pa.fecha, pa.division);
    if (sinR.length && pa.fecha <= masDias(h, 2)) av_.push(['', `⚠ ${d}${pa.rival ? ' vs ' + esc(pa.rival) : ''}: ${sinR.length} ${sinR.length === 1 ? 'convocado' : 'convocados'} sin confirmar`, b]);
    no.slice(0, 3).forEach(j => { const nt = dispoDe(pa.fecha, j).nota; av_.push([' rojo', `${esc(nombre(j))} no puede el ${d.toLowerCase()}${nt ? ' (' + esc(nt) + ')' : ''}`, b]); });
    if (no.length > 3) av_.push([' rojo', `y ${no.length - 3} más no pueden el ${d.toLowerCase()}`, b]); });
  (S.d.partes || []).filter(x => !x.alta && x.creado_por === x.jugador_id && x.jugador_id !== S.user.id && (x.created_at || '').slice(0, 10) >= masDias(h, -3)).forEach(x => // v3-21: se marcó solo en los últimos 3 días
    av_.push(['', `🩹 ${esc(nombre(x.jugador_id))} se marcó lesionado: ${esc(x.zona)}`, `<button class="btn sm aviso-b" data-ficha="${x.jugador_id}">Ver ficha</button>`]));
  { const L = jugadores().filter(p => p.id !== S.user.id && difSinLesion(p)).map(p => esc(corto(p.id))); // r45
    if (L.length) av_.push(['', `🩹 ${L.length === 1 ? 'Entrenó' : 'Entrenaron'} diferenciado sin lesión cargada: ${listaY(L).replace(/\.$/, '')}. ${L.length === 1 ? 'Le aparece' : 'Les aparece'} el aviso para cargarla`, '']); }
  (S.d.partes || []).filter(x => !x.alta && x.vuelta_est).sort((a, b) => a.vuelta_est < b.vuelta_est ? -1 : 1).forEach(x => { // R14-II
    const nm = esc(nombre(x.jugador_id)), b = `<button class="btn sm aviso-b" data-ficha="${x.jugador_id}">Ver ficha</button>`;
    if (x.vuelta_est < h) av_.push(['', `Revisá el alta de ${nm} (vuelta estimada vencida)`, b]);
    else if (x.vuelta_est <= masDias(h, 7)) av_.push(['', `Vuelve ${nm} el ${fechaCorta(x.vuelta_est)}`, b]); });
  { const sg = segLesDe(), n = (S.d.partes || []).filter(x => !x.alta && x.jugador_id !== S.user.id && x.desde <= masDias(h, -7) && (!sg[x.id] || sg[x.id] <= masDias(h, -7))).length; // R36-1: aparte del forEach (ese pide vuelta_est)
    if (n) av_.push(['', `🩹 ${n} ${n === 1 ? 'lesionado' : 'lesionados'} sin seguimiento esta semana`, '<button class="btn sm aviso-b" data-act="irLesSeg">Ver lesionados</button>']); }
  return av_.map(([c, t, b]) => `<div class="card aviso${c}"><p>${t}</p>${b}</div>`).join('');
}

/* --- R25-III: 'Instalá la app' (Android con beforeinstallprompt de boot.js; iPhone con guía de Safari) --- */
/* r48: avisos al celular. La clave pública va acá; la privada solo en los secrets de Supabase (docs/push-setup.md) */
const VAPID_PUBLIC = 'BCNmyKg-P9WGzgSlbwaIwXqS8DW0Xq4UEq7z9T512icE1pPF8t2-1i6mRG2fBJx9XYtPAWcn4D-PrHrs9-0AYF8';
const pushPuede = () => !!VAPID_PUBLIC && 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator; // en iPhone solo con la app instalada
const b64u = x => { const p = '='.repeat((4 - x.length % 4) % 4), b = atob((x + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const pushSub = async () => (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) || null;
const pushGuardar = sub => { const j = sub.toJSON(); return sb.rpc('push_alta', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }); };
async function activarPush() {
  if (!pushPuede()) return toast(esIOS() ? 'En iPhone primero instalá la app en la pantalla de inicio' : 'Este navegador no permite avisos', null, 5000);
  if (await Notification.requestPermission() !== 'granted') { renderQuieto(); return toast('Sin permiso: activalo en los ajustes del celular', null, 5000); }
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUBLIC) });
  if (await ok(await pushGuardar(sub), 'Avisos activados')) { S.pushOn = true; renderQuieto(); }
}
/* Da de baja este celular: al apagarlos y al salir (el próximo que entre no recibe los avisos del anterior) */
async function apagarPush() {
  const sub = pushPuede() ? await pushSub() : null; if (!sub) return;
  try { await sb.rpc('push_baja', { p_endpoint: sub.endpoint }); } finally { await sub.unsubscribe(); }
}
/* Al abrir: ¿este celular ya los tiene? Si sí, lo vuelve a anotar por si el navegador cambió la dirección */
async function revisarPush() {
  if (!pushPuede() || S.me?.estado !== 'aprobado') return;
  try { const sub = Notification.permission === 'granted' ? await pushSub() : null; S.pushOn = !!sub; if (sub) { const r = await pushGuardar(sub); if (r.error) { console.warn('push', r.error); } } renderQuieto(); } catch (e) { console.warn('push', e); }
}
const vPushCard = () => !pushPuede() || S.pushOn !== false || Notification.permission === 'denied' || S.offline || S.verPerfil || lsGet('ponent_push_x') ? '' : `<div class="card inst-cta"><span aria-hidden="true">🔔</span><span class="sp">Recibí avisos en el celular</span><button class="btn lime sm" data-act="pushOn">Activar</button><button class="x inst-x" data-act="pushCerrar" aria-label="Cerrar">✕</button></div>`;
const instalada = () => { try { if (matchMedia('(display-mode: standalone)').matches) return true; } catch {} return navigator.standalone === true || lsGet('ponent_instalada') === '1'; };
const esIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const noSafariIOS = () => esIOS() && /CriOS|FxiOS|EdgiOS|Instagram|FBAN|FBAV|Line|WhatsApp/.test(navigator.userAgent);
const SVG_I = d => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const INST_PASOS = [['Tocá ⋯ y después Compartir', SVG_I('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>')],
  ['Agregar a pantalla de inicio', SVG_I('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>')], ['Agregar', SVG_I('<path d="M5 12.5l4.5 4.5L19 7.5"/>')]];
function instalarModal() {
  const ios = esIOS(), bip = window.__bip;
  const and = `<div class="inst-card${ios ? '' : ' on'}"><h3>Android</h3>${bip ? '<button class="btn lime" data-act="instAndroid">Instalar</button>' : '<p>Menú ⋮ → Instalar app (o Agregar a pantalla de inicio)</p>'}</div>`;
  const iph = `<div class="inst-card${ios ? ' on' : ''}"><h3>iPhone</h3>${INST_PASOS.map(([t, svg], i) => `<div class="inst-paso"><b>${i + 1}</b>${svg}<span>${t}</span></div>`).join('')}${ios && !noSafariIOS() ? '<button class="btn lime inst-guia" data-act="instGuia">Mostrame cómo</button>' : ''}</div>`;
  modal('Instalar la app', `<div class="inst">${noSafariIOS() ? '<div class="inst-band"><p>Estás dentro de otra app: tocá ⋯ → Abrir en Safari</p><button class="btn sm" data-act="instCopiar">Copiar link</button></div>' : ''}
    <div class="inst-hd"><img src="icon-192.png" width="64" height="64" alt=""><b>Ponent en tu pantalla de inicio</b></div>
    <div class="inst-grid">${ios ? iph + and : and + iph}</div>
    <p class="muted inst-pie">Recomendado: instalala desde ${ESPEJO} (funciona también los días de partido). Al abrirla desde el ícono vas a tener que entrar con Google una vez más.</p></div>`);
}
/* Pedido 15: guía sobre la pantalla en iPhone (Safari no deja instalar por código): flecha al botón ⋯/Compartir de abajo */
function guiaIOS() {
  document.querySelector('.ios-guia')?.remove();
  const g = document.createElement('div'); g.className = 'ios-guia'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-label', 'Cómo instalar en iPhone');
  g.innerHTML = `<div class="ig-box"><b>3 toques y queda en tu pantalla</b><ol><li>Tocá <span class="ig-k">⋯</span> abajo a la derecha (en iPhones viejos: el botón <span class="ig-k">Compartir</span> abajo al centro)</li><li>Tocá <b>Compartir</b> y bajá hasta <b>Agregar a pantalla de inicio</b></li><li>Tocá <b>Agregar</b></li></ol><button class="btn sm">Entendido</button></div><div class="ig-fl ig-der" aria-hidden="true">↓</div><div class="ig-fl ig-cen" aria-hidden="true">↓</div>`;
  g.addEventListener('click', () => g.remove());
  document.body.appendChild(g); g.querySelector('button').focus();
}
addEventListener('ponent-bip', () => { if (!$modal.hidden && $modal.querySelector('.inst')) instalarModal(); });
const vInstCard = () => instalada() || lsGet('ponent_inst_x') ? '' : `<div class="card inst-cta">${ICON.instalar}<span class="sp">Instalá la app (30 s)</span><button class="btn lime sm" data-act="instalar">Instalar</button><button class="x inst-x" data-act="instCerrar" aria-label="Cerrar">✕</button></div>`;
/* --- R25-II: card 'Pendientes' (misma lista que el número del header y el punto de la nav) --- */
const PEND_IR = { venis: 'Responder', conv: 'Ver', conf: 'Confirmar', rec: 'Ir', fij: 'Leer', rm: 'Cargar' };
function pendAplicables(p) { // ítems posibles hoy (hechos o no): la barra nunca divide por 0
  const h = hastaR(), f = proxEntreno(h, true), m = convMia();
  return (juegaP(p) && f && (new Date(f + 'T12:00:00') - new Date(h + 'T12:00:00')) / 864e5 <= 3 ? 1 : 0) + (m ? 1 : 0) + (juegaP(p) && m ? 1 : 0)
    + S.d.recursos.filter(r => r.obligatorio).length + (S.tab !== 'posts' && S.d.posts.some(x => x.fijado && !x.parent_id) ? 1 : 0) + (juegaP(p) ? 1 : 0);
}
function vPend(p, L, juega) {
  if (!L.length) return juega ? `<div class="card pend"><p class="pend-ok"><span class="pill sello">✓ Al día</span>${S.d.recursos.some(r => r.obligatorio) ? ' <span class="pill sello">★ Jugador Aplicado</span>' : ''}</p></div>` : '';
  const apl = Math.max(pendAplicables(p), L.length), pct = Math.round(100 * (apl - L.length) / apl);
  return `<div class="card pend"><h2>Pendientes</h2><div class="pend-bar"><div class="row"><b class="sp">Estás al día ${pct}%</b><span class="muted">${L.length} ${L.length === 1 ? 'pendiente' : 'pendientes'}</span></div>
    <div class="mat-bar" role="progressbar" aria-label="Estás al día" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div></div>
    ${L.map(x => `<div class="li pend-f"><span class="sp">${esc(x.txt)}</span><button class="btn ghost sm" data-act="pendIr" data-pk="${x.act}" data-pv="${esc(x.data ?? '')}">${PEND_IR[x.act]}</button></div>`).join('')}</div>`;
}
/* --- Inicio --- */
function vInicio() {
  const p = S.me, juega = juegaP(p);
  const L = pendLista(p), ab = S.verPerfil, cardP = ab && !L.length ? '' : vPend(p, L, juega), cel = ab ? '' : vInstCard() || vPushCard(), arriba = L.length || !juega ? cardP : ''; // R25-II: con pendientes la card va arriba de vConvocado; al día, en el lugar de 'Jugador Aplicado'
  return `${hero(p)}${vPerfil(p)}${juega ? `${arriba}${vConvocado()}${vVenis(p)}${cel}${vPuestoMio(p)}${vDifMia(p)}${vAvisosStaff()}${vMvp(p)}${vKudos()}${vMatchMini()}${ab ? '' : vRacha(p)}${vGymMini(p)}${vBloque(p)}${vDesafio(p)}${vCodigoDia()}${vLeaderboard()}${vSemana(p)}
    ${ab ? '' : `<div class="card"><h2>Para mejorar esta semana</h2>${p.feedback ? `<p style="margin:0;white-space:pre-wrap">${esc(p.feedback)}</p><p class="muted">Del entrenador${p.feedback_at ? ' · ' + fechaLarga(p.feedback_at) : ''}</p>` : '<p class="muted">Todavía no hay devolución del entrenador.</p>'}</div>`}
    ${L.length ? '' : cardP}`
    : arriba + cel + vConvocado() + vAvisosStaff() + vMvp(p) + vKudos() + vMatchMini() + '<div class="card"><h2>Cuerpo técnico</h2><p class="muted">Cargá la asistencia y las convocatorias desde Entreno, y las devoluciones desde la ficha de cada jugador en Equipo.</p></div>'}
`;
}
/* R18-III: 'Mi perfil' plegado. El estado abierto vive en S.perfAbierto (listener 'toggle' en captura), así un re-render no lo cierra */
/* Pedido 13 + r42: se abre desde 'Ver perfil' en la tarjeta verde, que ya muestra foto, nombre y puntaje */
const vPerfil = p => S.verPerfil ? `<div class="vperfil" id="perfil">${fichaComun(p, true)}</div>` : '';
function secCuenta(p) {
  return `<details class="pf-s pf-d pf-aj"${S.ajAbierto ? ' open' : ''}><summary><h3>Cuenta y ajustes</h3></summary><div class="pf-b">
      <div class="pf-f"><span class="sp">Foto de perfil</span><label class="btn ghost sm">${S.d.fotos[p.id] ? 'Cambiar foto' : 'Subir foto'}<input type="file" accept="image/*" id="foto" hidden></label></div>
      <label class="pf-f"><span class="sp">Que el plantel vea mi peso<small>Opcional. Si no lo tildás, solo lo ve el cuerpo técnico.</small></span><input type="checkbox" data-pesopub${p.peso_publico ? ' checked' : ''}></label>
      ${instalada() ? '' : '<div class="pf-f"><span class="sp">Instalar la app</span><button class="btn ghost sm" data-act="instalar">Ver cómo</button></div>'}
      ${pushPuede() ? `<div class="pf-f"><span class="sp">Avisos al celular${S.pushOn ? '<small>Activados en este celular</small>' : Notification.permission === 'denied' ? '<small>Bloqueados: permitilos en los ajustes del celular</small>' : ''}</span><button class="btn ghost sm" data-act="${S.pushOn ? 'pushOff' : 'pushOn'}">${S.pushOn ? 'Desactivar' : 'Activar'}</button></div>` : esIOS() && !instalada() ? '<div class="pf-f"><span class="sp">Avisos al celular<small>En iPhone, instalá primero la app</small></span></div>' : ''}
      <div class="pf-f"><span class="sp">Sesión<small>${esc(p.email)} · ${esc(p.rol)}</small></span><button class="btn ghost sm" data-act="logout">Salir</button></div></div></details>`;
}

/* --- Entreno (staff): solo lunes, martes, jueves y sábados --- */
function vEntreno() {
  const fs = fechasValidas().filter(f => esStaff() || diaSem(f) !== PARTIDO); // el capitán no arma convocatorias
  if (!esStaff() && !fs.includes(S.fecha)) { S.fecha = fs.filter(f => f <= hoy()).pop() || fs[0]; S.pFecha = undefined; }
  if (!S.fecha) return '<div class="card"><p class="muted" style="margin:0">No hay entrenos en estas fechas.</p></div>';
  const chips = fs.map(f => { const d = new Date(f + 'T12:00:00'), sab = d.getDay() === PARTIDO, fx = sab ? [fixtureDe(f, 'DHB').rival, fixtureDe(f, 'Regional').rival].filter(Boolean) : [];
    return `<button data-fecha="${f}" class="${S.fecha === f ? 'on' : ''} ${sab ? 'sab' : ''} ${!sab && f > hoy() ? 'fut' : ''}">${DIAS_C[d.getDay()]} ${d.getDate()}${sab ? (fx.length ? ' · vs ' + esc(fx.join(' / ')) : ' · Partido') : ''}${f === hoy() ? ' · Hoy' : ''}</button>`; }).join('');
  return `<div class="chips fade" id="chips">${chips}</div>${diaSem(S.fecha) === PARTIDO || S.pFecha === S.fecha ? vPartido() : vEntrenamiento()}${vInforme()}${vHistAsis()}`;
}
/* ===== R14-III: informe de asistencia (staff). Cero requests: sale de S.d.entrenos (60 días) y S.d.asist ===== */
/* Cuenta solo entrenos del período, ya pasados, desde el alta del jugador (fecha de Palma) y con lista cargada (un día sin lista no penaliza).
   Pesos de puntaje(): presente 1, tarde 1, aviso 0,5, faltó o sin fila 0 */
/* R17-1: desafío de enero del plantel. Sin DB ni requests: sale de S.d.entrenos (60 días; el 07/02 el 04/01 está a 34 días, entra) y S.d.asist */
const DESAFIO = { ini: '2027-01-04', fin: '2027-01-31', cierre: '2027-02-07', teaser: '2026-12-19', meta: 75, t: 'Vuelta con todo' };
/* % agrupado del plantel (no promedio de %): mismos pesos que pctAsist. El lesionado es el estado de HOY (no el histórico): queda afuera del numerador y del denominador */
function pctPlantel(desde, hasta) {
  const h = hoy(), hh = hasta < h ? hasta : h; let num = 0, n = 0;
  jugadores().filter(p => juegaP(p) && !p.lesionado).forEach(p => { const r = pctAsist(p, desde, hh); num += r.P + r.T + r.A / 2; n += r.n; });
  return { n, pct: n ? Math.round(100 * num / n) : null };
}
function vDesafio(p) {
  const D = DESAFIO, h = hoy();
  if (h < D.teaser || h > D.cierre) return '';
  const tit = `<h2>Desafío de enero · ${D.t}</h2>`, ancla = fechaCorta(D.ini);
  if (h < D.ini) return `<div class="card desafio">${tit}<p class="dsf-l">Meta del plantel: ${D.meta}% de asistencia en enero</p><p class="dsf-pie">${juegaP(p) ? (h === masDias(D.ini, -1) ? `Arranca mañana: ${ancla} · venir suma la insignia 🔁 Vuelta con todo` : `Arranca el ${ancla} · venir ese día suma la insignia 🔁 Vuelta con todo`) : (h === masDias(D.ini, -1) ? 'Arranca mañana: ' + ancla : 'Arranca el ' + ancla)}</p></div>`;
  const { n, pct } = pctPlantel(D.ini, D.fin);
  if (h > D.fin) return n ? `<div class="card desafio">${tit}<p class="dsf-l">${pct >= D.meta ? `Cumplimos: ${pct}%` : (pct ? `Quedamos en ${pct}% · vamos por más en febrero` : 'Enero no salió · vamos por más en febrero')}</p></div>` : '';
  if (!n) return `<div class="card desafio">${tit}<p class="dsf-pie">${h === D.ini ? 'Arranca hoy: ' + ancla + (juegaP(p) ? ' · hoy vale la insignia 🔁' : '') : 'Esperando la primera lista'}</p></div>`;
  const falta = D.meta - pct, yo = juegaP(p) ? pctAsist(p, D.ini, D.fin < h ? D.fin : h) : null;
  return `<div class="card desafio">${tit}${pct ? `<p class="dsf-n">${pct}%</p>` : ''}
    <div class="dsf-bar"><i style="width:${pct}%;background:${color(pct)}"></i><b class="dsf-meta"></b></div>
    <p class="dsf-l">${falta > 0 ? `Faltan ${falta} ${falta === 1 ? 'punto' : 'puntos'}` : 'Meta cumplida 🔥'}</p>${yo && yo.P + yo.T > 0 ? `<p class="dsf-pie">Tu aporte: ${yo.P + yo.T} de ${yo.n}</p>` : ''}</div>`;
}
function pctAsist(p, desde, hasta) {
  const h = hoy(), alta = p.created_at ? hoyEn(Date.parse(p.created_at)) : '';
  const ents = S.d.entrenos.filter(e => { const f = e.fecha.slice(0, 10); return f >= desde && f <= hasta && f <= h && f >= alta && S.d.asist.some(a => a.entrenamiento_id === e.id); });
  const r = { P: 0, T: 0, A: 0, F: 0, n: ents.length, pct: null, ult: null };
  ents.forEach(e => { const st = S.d.asist.find(a => a.entrenamiento_id === e.id && a.jugador_id === p.id)?.estado || 'falto';
    r[{ presente: 'P', diferenciado: 'P', tarde: 'T', aviso: 'A' }[st] || 'F']++; if (PRES(st) && (!r.ult || e.fecha.slice(0, 10) > r.ult)) r.ult = e.fecha.slice(0, 10); });
  if (r.n) r.pct = Math.round((r.P + r.T + r.A / 2) / r.n * 100);
  return r;
}
/* R34-II: ¿estaba lesionado ese día? Sale de los partes (abiertos y cerrados), no de profiles.lesionado */
const lesEn = (id, f) => (S.d.partes || []).some(x => x.jugador_id === id && (x.desde || '') <= f && (!x.alta || x.alta > f));
/* R34-II: historial por entreno (staff). Mismos entrenos y misma base que pctAsist: ya pasados, con lista, jugadores juegaP desde su alta.
   Presentes = PRES (lesionados en amarillo aunque hayan llegado tarde, tarde en naranja, el resto verde) · ausentes = aviso + faltó (o sin fila) */
function vHistAsis() {
  if (!esStaff()) return '';
  const h = hoy(), fv = new Set(fechasValidas()), js = jugadores().filter(juegaP);
  const ents = S.d.entrenos.filter(e => e.fecha.slice(0, 10) <= h && S.d.asist.some(a => a.entrenamiento_id === e.id)).sort((x, y) => y.fecha.slice(0, 10).localeCompare(x.fecha.slice(0, 10)));
  if (!ents.length) return '';
  const fila = e => { const f = e.fecha.slice(0, 10), d = new Date(f + 'T12:00:00'), c = { v: 0, l: 0, t: 0, av: 0, fa: 0 };
    js.forEach(p => { const alta = p.created_at ? hoyEn(Date.parse(p.created_at)) : ''; if (f < alta) return;
      const st = S.d.asist.find(a => a.entrenamiento_id === e.id && a.jugador_id === p.id)?.estado || 'falto';
      if (PRES(st)) c[lesEn(p.id, f) || st === 'diferenciado' ? 'l' : st === 'tarde' ? 't' : 'v']++; else c[st === 'aviso' ? 'av' : 'fa']++; });
    const pr = c.v + c.l + c.t, au = c.av + c.fa, det = [c.l && `${c.l} lesionado${c.l > 1 ? 's' : ''}`, c.t && `${c.t} tarde`].filter(Boolean).join(' · ');
    const txt = `${pr} presente${pr === 1 ? '' : 's'}${det ? ` (${det})` : ''} · ${au} ausente${au === 1 ? '' : 's'}${c.av ? ` (avisaron ${c.av})` : ''}`;
    const seg = [['v', c.v], ['l', c.l], ['t', c.t], ['a', au]].filter(x => x[1]).map(([k, n]) => `<span class="hist-s hist-${k}" style="flex-grow:${n}"></span>`).join('');
    const cuerpo = `<span class="hist-f">${DIAS_C[d.getDay()]} ${d.getDate()}</span><span class="hist-c"><span class="hist-bar" role="img" aria-label="${txt}">${seg}</span><span class="hist-x">${txt}</span></span>`;
    return fv.has(f) ? `<button class="hist-r" data-fecha="${f}">${cuerpo}</button>` : `<div class="hist-r">${cuerpo}</div>`; };
  const ley = [['v', 'Presente'], ['l', 'Lesionado presente / diferenciado'], ['t', 'Tarde'], ['a', 'Ausente']].map(([k, t]) => `<span><i class="hist-s hist-${k}"></i>${t}</span>`).join('');
  const vis = ents.slice(0, 6).map(fila).join(''), resto = ents.slice(6);
  return `<div class="card hist"><h2>Historial de entrenos</h2><div class="hist-ley">${ley}</div>${vis}${resto.length ? `<details class="hist-mas"><summary>Ver los ${resto.length} anteriores</summary>${resto.map(fila).join('')}</details>` : ''}</div>`;
}
/* R30-II: 'Mi temporada' en la ficha. Siempre el período 'temp' (no S.infPer). Asistencia solo para el propio jugador o el staff:
   a un jugador no staff, la ficha de un tercero muestra solo kudos y partidos. Cero requests (sale de lo ya cargado) */
function vTemporada(p) {
  if (!juegaP(p)) return '';
  const propia = p.id === S.me.id, verAsist = esStaff() || propia;
  const per = infPeriodo('temp'), tiles = [], lineas = [], rc = racha(p, hastaR()), g = puntosDe(p);
  const par = S.d.convocados.filter(c => c.jugador_id === p.id && c.estado === 'vino').length;
  if (verAsist) {
    const r = pctAsist(p, per.desde, per.hasta);
    if (!r.n) lineas.push(propia ? (hoy() < INICIO ? 'Tu temporada arranca el ' + fechaCorta(INICIO) : 'Todavía no hay listas cargadas') : 'Sin listas en el período');
    else {
      tiles.push([`${r.P + r.T}/${r.n}`, 'Entrenos', p.lesionado ? '' : `Asist. ${r.pct}%`], [r.ult ? fechaCorta(r.ult) : '—', 'Última vez']);
      if (!propia) lineas.push(`P ${r.P} · T ${r.T} · A ${r.A} · F ${r.F}`);
    }
  }
  if (rc.actual > 0 || rc.mejor > 0) tiles.push([rc.actual, 'Racha', `Mejor: ${rc.mejor}`]);
  const jug = S.d.convocados.filter(c => c.jugador_id === p.id && c.estado === 'vino' && c.minutos != null), min = jug.reduce((a, c) => a + c.minutos, 0);
  if (par > 0) tiles.push([par, par === 1 ? 'Partido' : 'Partidos', jug.length ? `${min} min` : '']);
  if (propia || lidera()) { // r54: por qué faltó, solo entre los que siguen marcados como Avisó
    const n = {}; (S.d.motivos || []).forEach(m => { if (m.jugador_id === p.id && S.d.asist.some(a => a.entrenamiento_id === m.entrenamiento_id && a.jugador_id === p.id && a.estado === 'aviso')) n[m.motivo] = (n[m.motivo] || 0) + 1; });
    const ks = Object.keys(n).sort((a, b) => n[b] - n[a]); if (ks.length) lineas.push('Motivos cuando avisó: ' + ks.map(k => `${MOTIVOS[k].toLowerCase()} ${n[k]}`).join(', '));
  }
  if (g) lineas.push(`<b>${g.puntos} pts</b> en ${g.pj} partidos de DHB · ${(g.puntos / g.pj).toFixed(2).replace('.', ',')} por partido`);
  if (!tiles.length && !lineas.length) return '';
  return pfSec('Temporada', per.t === 'Últimos 60 días' ? per.t : '', `${tiles.length ? `<div class="pf-t" style="--c:${tiles.length === 4 ? 2 : tiles.length}">${tiles.map(t => `<div><b>${t[0]}</b><span>${t[1]}</span>${t[2] ? `<span>${t[2]}</span>` : ''}</div>`).join('')}</div>` : ''}${lineas.map(l => `<p class="pf-n">${l}</p>`).join('')}`);
}
function infPeriodo(k = S.infPer || 'bloque') {
  const h = hoy(), t = desdeInicio(masDias(h, -60));
  if (k === '4sem') return { k, desde: masDias(h, -27), hasta: h, t: 'Últimas 4 semanas', csv: '4sem' };
  if (k === 'temp') return { k, desde: t, hasta: h, t: t === INICIO ? 'Temporada' : 'Últimos 60 días', csv: 'temporada' }; // S.d.entrenos trae solo 60 días: no mentir sobre el período
  return { k: 'bloque', desde: BLOQUE.ini, hasta: BLOQUE.fin, t: `Bloque ${+BLOQUE.ini.slice(8, 10)}–${BLOQUE.fin.slice(8, 10)}/${BLOQUE.fin.slice(5, 7)}`, csv: 'bloque' };
}
function filasInforme(per) {
  const fs = jugadores().map(p => ({ p, r: pctAsist(p, per.desde, per.hasta) }));
  const g = x => x.p.lesionado ? 2 : x.r.pct == null ? 1 : 0; // con % · sin % ('—') · lesionados
  return fs.sort((a, b) => g(a) - g(b) || (g(a) === 0 ? a.r.pct - b.r.pct : 0) || a.p.nombre.localeCompare(b.p.nombre, 'es'));
}
function vInforme() {
  if (!esStaff()) return '';
  const per = infPeriodo(), h = hoy(), modo = S.infModo || 'tabla';
  /* R21-II: columnas de la grilla = entrenos con el criterio exacto de pctAsist (uno por entreno, no por fecha), por fecha ascendente */
  const cols = S.d.entrenos.filter(e => { const f = e.fecha.slice(0, 10); return f >= per.desde && f <= per.hasta && f <= h && S.d.asist.some(a => a.entrenamiento_id === e.id); })
    .sort((x, y) => x.fecha.slice(0, 10).localeCompare(y.fecha.slice(0, 10))), hayLista = cols.length > 0;
  const chips = ['bloque', '4sem', 'temp'].map(k => { const t = infPeriodo(k).t; return `<button data-act="infPer" data-per="${k}" class="${per.k === k ? 'on' : ''}" title="${t}">${k === '4sem' ? 'Últ. 4 sem.' : t}</button>`; }).join(''); // R17-2: rótulo corto, los 3 en una línea a 390
  const fila = ({ p, r }) => { const les = p.lesionado, pc = les || r.pct == null ? '—' : r.pct + '%';
    return `<tr><td><div class="infn"><span class="nm">${esc(p.nombre)}</span>${!les && r.pct != null && r.pct < 100 ? `<button class="ico" data-act="infCopiar" data-j="${p.id}" aria-label="Copiar mensaje para ${esc(p.nombre)}" title="Copiar mensaje">💬</button>` : ''}</div>${les ? '<span class="pill les">Lesionado</span>' : ''}</td>
      <td>${r.n ? `${r.P}/${r.T}/${r.A}/${r.F}` : '—'}</td><td class="pc">${pc}${!les && r.pct != null ? `<i class="pcb" style="width:${r.pct}%;background:${color(r.pct)}"></i>` : ''}</td><td>${r.ult ? fechaCorta(r.ult) : '—'}</td></tr>`; };
  const modos = `<div class="chips infm">${[['tabla', 'Tabla'], ['grilla', 'Grilla']].map(([k, t]) => `<button data-act="infModo" data-m="${k}" class="${modo === k ? 'on' : ''}" aria-pressed="${modo === k}">${t}</button>`).join('')}</div>`;
  const cuerpo = modo === 'grilla' ? vGrilla(per, cols) : `<table class="inf"><thead><tr><th>Jugador</th><th>P/T/A/F</th><th>%</th><th>Último</th></tr></thead><tbody>${filasInforme(per).map(fila).join('')}</tbody></table>`;
  return `<div class="card infc"><h2>Informe</h2><div class="chips">${chips}</div>
    ${hayLista ? `${modos}${cuerpo}
    <div class="row exp"><button class="mini" data-act="infCsv">CSV</button></div>` : '<p class="muted" style="margin:8px 0 0">Todavía no hay listas en este período</p>'}</div>`;
}
/* R21-II: grilla jugador × entreno. Mismas filas y orden que la tabla. Antes del alta '·' (no cuenta); lesionado: fila atenuada con '—'.
   Pie: % del plantel por fecha (pctPlantel(f, f)); con dos entrenos el mismo día, el pie es el de la fecha */
function vGrilla(per, cols) {
  const MARCA = { presente: ['gP', '✓'], tarde: ['gT', 'T'], diferenciado: ['gD', 'D'], aviso: ['gA', 'A'] };
  const celda = (p, alta, e) => { const f = e.fecha.slice(0, 10); if (p.lesionado) return '<td>—</td>'; if (f < alta) return '<td class="g0">·</td>';
    const [c, t] = MARCA[S.d.asist.find(a => a.entrenamiento_id === e.id && a.jugador_id === p.id)?.estado] || ['gF', '✕']; return `<td class="${c}">${t}</td>`; };
  const filas = filasInforme(per).map(({ p }) => { const alta = p.created_at ? hoyEn(Date.parse(p.created_at)) : '';
    return `<tr${p.lesionado ? ' class="gles"' : ''}><th scope="row"><span class="nm">${esc(p.nombre)}</span>${p.lesionado ? '<span class="pill les">Lesionado</span>' : ''}</th>${cols.map(e => celda(p, alta, e)).join('')}</tr>`; }).join('');
  const head = cols.map(e => { const [d, n] = fechaCorta(e.fecha.slice(0, 10)).split(' '); return `<th scope="col">${d}<br>${n}</th>`; }).join('');
  const pie = cols.map(e => { const f = e.fecha.slice(0, 10), { pct } = pctPlantel(f, f); return `<td>${pct != null ? pct + '%' : '—'}</td>`; }).join('');
  return `<div class="grillaw${cols.length > 6 ? ' fade" data-f="1' : ''}"><table class="grilla"><thead><tr><th scope="col">Jugador</th>${head}</tr></thead><tbody>${filas}</tbody>
    <tfoot><tr><th scope="row">Plantel (sin lesionados)</th>${pie}</tr></tfoot></table></div>`;
}
function vEntrenamiento() {
  const ent = S.d.entrenos.find(e => e.fecha === S.fecha);
  const lista = jugadores().filter(p => pasaFiltro(p));
  const est = p => ent ? (S.d.asist.find(a => a.entrenamiento_id === ent.id && a.jugador_id === p.id) || {}).estado : S.entPend.has(S.fecha) ? S.asisPend.get(p.id) : undefined;
  const marcados = lista.filter(p => PRES(est(p))).length, fut = S.fecha > hoy();
  /* Disponibilidad (¿Venís?): el staff la ve antes. Nunca escribe asistencia sola */
  const dsp = p => dispoDe(S.fecha, p.id), c = { si: 0, tarde: 0, no: 0 }; lista.forEach(p => { const x = dsp(p); if (x) c[x.estado]++; });
  const verDsp = fut || S.d.dispo.some(x => x.fecha === S.fecha), sinR = lista.length - c.si - c.tarde - c.no;
  const nLote = lidera() && !fut ? loteFilas().length : 0;
  const pillD = p => { const x = dsp(p); return x ? `<span class="pill dsp ${x.estado}">${{ si: 'Va', tarde: 'Tarde', no: 'No' }[x.estado]}${x.nota ? ': ' + esc(x.nota) : ''}</span>` : ''; };
  return `<div class="card"><h2>Entrenamiento del ${fechaLarga(S.fecha)}</h2><p class="muted" style="margin:0">${fut ? 'La asistencia se carga desde el mismo día del entrenamiento. Acá ves quién avisó que viene.' : `${marcados} de ${lista.length} presentes. Sin marcar cuenta como falta.`}</p>
    ${verDsp ? vDspBar(c, sinR) : ''}${(van => van.length ? `<div class="vsoc"><b class="vlab">VAN</b><div class="avs">${van.slice(0, 8).map(p => av(p.id, 'av sm')).join('')}</div>${van.length > 8 ? `<span class="muted">+${van.length - 8}</span>` : ''}</div>` : '')(lista.filter(p => dsp(p)?.estado === 'si'))}${(n => n ? `<p class="muted les-n">Entre los que vienen hay ${n} ${n === 1 ? 'lesionado: entrena' : 'lesionados: entrenan'} diferenciado</p>` : '')(lista.filter(p => p.lesionado && ['si', 'tarde'].includes(dsp(p)?.estado)).length)}
    ${nLote ? `<button class="mini lote" data-act="loteDispo" data-k="lote:${S.fecha}">Marcar los que avisaron (${nLote})</button>` : ''}
    ${lista.length ? `<div class="row exp"><button class="mini" data-act="copiarDispo">Copiar para WhatsApp</button>${esStaff() ? '<button class="mini" data-act="csvDispo">CSV</button>' : ''}${lidera() && S.fecha >= hoy() && sinR > 0 ? `<button class="mini" data-act="recordarDispo">Recordar a los que faltan (${sinR})</button>` : ''}</div>` : ''}${btnResumen()}</div>
    ${vPorPuesto(lista, est, dsp)}${vPlan()}<div class="seg">${FILTROS.map(f => `<button data-filtro="${f}" class="${S.filtro === f ? 'on' : ''}">${f}</button>`).join('')}</div>${S.filtro === 'Forwards' || S.filtro === 'Backs' ? '<p class="muted seg-nota">Según el puesto que eligió cada uno. Quien todavía no lo cargó no aparece.</p>' : ''}
    <div class="card">${lista.map(p => `<div class="pl" data-d="${dsp(p)?.estado || ''}"><div class="row">${av(p.id, 'av sm')}<span class="nm sp">${esc(p.nombre)}${dsp(p)?.nota === 'Vacaciones' ? ' <span class="chip vac" title="Vacaciones">🏖</span>' : ''}</span>${pillD(p)}${p.lesionado ? '<span class="pill les">Lesionado</span>' : ''}<span class="muted">${p.equipo || ''}</span></div>
      ${fut ? '' : `<div class="att">${[['presente', 'Presente'], ['tarde', 'Tarde'], ['diferenciado', 'Diferen&shy;ciado'], ['aviso', 'Avisó'], ['falto', 'Faltó']].map(([k, t]) => `<button data-asis="${k}" data-j="${p.id}" class="${est(p) === k ? k : ''}${est(p) !== k && (k === 'aviso' ? dsp(p)?.estado === 'no' : k === 'diferenciado' && p.lesionado && !est(p)) ? ' sug' : ''}">${t}</button>`).join('')}</div>${ent && lidera() && est(p) === 'aviso' ? `<div class="mot" role="group" aria-label="Motivo de ${esc(p.nombre)}">${Object.entries(MOTIVOS).map(([m, x]) => `<button class="mini${motivoDe(ent.id, p.id) === m ? ' ok' : ''}" data-act="motivo" data-id="${ent.id}" data-j="${p.id}" data-m="${m}" data-k="mot:${ent.id}|${p.id}" aria-pressed="${motivoDe(ent.id, p.id) === m}">${x}</button>`).join('')}</div>` : ''}`}</div>`).join('') || '<p class="muted">No hay jugadores aprobados todavía.</p>'}</div>`;
}
/* R14-III (V14-3): barra apilada de disponibilidad + chips solo de los estados > 0 */
function vDspBar(c, sinR) {
  const tot = c.si + c.tarde + c.no + sinR, aria = `Vienen ${c.si} · Tarde ${c.tarde} · No ${c.no} · Sin responder ${sinR}`;
  if (!tot) return '';
  if (!(c.si + c.tarde + c.no)) return `<div class="dspbar" role="img" aria-label="${aria}"><i style="width:100%;background:var(--dsp-sr)"></i></div><p class="dspk">Nadie confirmó todavía · ${sinR} sin responder</p>`;
  const seg = [[c.si, 'var(--att-si)', 'VAN'], [c.tarde, 'var(--att-tarde)', 'TARDE'], [c.no, 'var(--att-falto)', 'NO'], [sinR, 'var(--dsp-sr)', 'SIN RESPONDER']].filter(([n]) => n > 0);
  return `<div class="dspbar" role="img" aria-label="${aria}">${seg.map(([n, col]) => `<i style="width:${(n / tot * 100).toFixed(3)}%;background:${col}"></i>`).join('')}</div>
    <p class="dspk">${seg.map(([n, , t]) => `<span><b>${n}</b> ${t}</span>`).join('<span aria-hidden="true">·</span>')}</p>`;
}
/* r46: quiénes vienen (o vinieron, si ya hay lista) por puesto. Los lesionados van aparte: no entran al scrum */
function vPorPuesto(lista, est, dsp) {
  const hay = lista.some(p => est(p)), L = lista.filter(p => hay ? PRES(est(p)) : ['si', 'tarde'].includes(dsp(p)?.estado)), les = L.filter(p => p.lesionado || est(p) === 'diferenciado'), van = L.filter(p => !les.includes(p));
  if (!van.length) return '';
  const de = k => van.filter(p => p.puesto === k), noms = ps => ps.map(p => esc(corto(p.id)).replace(/\.$/, '')).join(', ');
  const grupo = (t, g) => { const ks = Object.keys(PUESTOS).filter(k => PUESTOS[k][2] === g), n = ks.reduce((s, k) => s + de(k).length, 0), hayK = k => de(k).length || van.some(p => p.puesto2 === k), no = ks.filter(k => !hayK(k));
    return `<h3>${t} · ${n}</h3>${ks.filter(hayK).map(k => { const ps = de(k), otros = van.filter(p => p.puesto2 === k); return `<div class="pp-f${ps.length ? '' : ' cero'}"><b>${ps.length}</b><span>${PUESTOS[k][ps.length === 1 ? 0 : 1]}<small>${[noms(ps), otros.length ? `también puede${otros.length > 1 ? 'n' : ''}: ${noms(otros)}` : ''].filter(Boolean).join(' · ')}</small></span></div>`; }).join('')}${no.length ? `<p class="muted pp-s">Nadie de: ${no.map(k => PUESTOS[k][0].toLowerCase()).join(', ')}</p>` : ''}`; };
  const sin = van.filter(p => !p.puesto), con = van.length - sin.length, ab = S.ppAbierto ?? S.fecha >= hoy();
  return `<details class="card qdq pp"${ab ? ' open' : ''}><summary><span class="sp"><b class="perf-t">${hay ? 'Vinieron' : 'Vienen'} por puesto</b><span class="muted perf-r">${con} de ${van.length} con puesto cargado</span></span><i class="perf-ch" aria-hidden="true">›</i></summary>
    <div class="qdq-c">${con ? grupo('Forwards', 'Forwards') + grupo('Backs', 'Backs') : ''}${sin.length ? `<p class="muted pp-s">Sin puesto cargado: ${noms(sin)}</p>` : ''}${les.length ? `<p class="muted pp-s">Aparte, diferenciado: ${noms(les)}</p>` : ''}</div></details>`;
}
/* r46: cobertura de los puestos críticos. Cuenta a quien lo juega (principal, otro o el número que le pusieron), sin lesionados ni los que avisaron que no pueden */
const COB = { pilar: 3, hooker: 2, medio: 2 };
function vCobertura(pa, conv) {
  if (!conv.length || pa.fecha < hoy()) return '';
  const ok_ = conv.map(c => ({ c, p: S.d.perfiles.find(x => x.id === c.jugador_id) })).filter(({ c, p }) => p && !p.lesionado && dispoDe(pa.fecha, c.jugador_id)?.estado !== 'no');
  const n = k => ok_.filter(({ c, p }) => [p.puesto, p.puesto2, PUESTO_N[c.numero]].includes(k)).length, sin = ok_.filter(({ c, p }) => !p.puesto && c.numero > 15).length;
  return `<div class="cob">${Object.entries(COB).map(([k, m]) => { const x = n(k); return `<span class="pill ${x >= m ? 'sello' : 'pend'}">${x >= m ? '✓' : '⚠'} ${PUESTOS[k][1]} ${x}/${m}</span>`; }).join('')}</div>${sin ? `<p class="muted cob-n">${sin === 1 ? '1 suplente' : sin + ' suplentes'} sin puesto cargado</p>` : ''}`;
}
/* R28-II: card del staff arriba de la lista (solo días de entreno: vPartido no la llama) */
function vPlan() {
  if (!lidera()) return '';
  const x = planDe(S.fecha);
  if (hayPlan(x)) return `<div class="card plan"><h2>Plan de la sesión</h2>${planLista(x, true)}<div class="row"><button class="btn ghost sm" data-act="planEditar">Editar</button><button class="btn sm" data-act="planCopiar">Copiar para el grupo</button></div></div>`;
  const ant = (S.d.plan || []).filter(p => hayPlan(p) && p.fecha < S.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  return `<div class="card plan"><h2>Plan de la sesión</h2><p class="muted" style="margin:0 0 10px">Sin plan todavía</p><div class="row"><button class="btn sm" data-act="planEditar">Armar plan</button>${ant ? `<button class="btn ghost sm" data-act="planDesde" data-f="${ant.fecha}">Copiar el del ${fechaCorta(ant.fecha)}</button>` : ''}</div></div>`;
}
/* R31-II: resumen del entreno para el grupo (staff). Cero requests. Nunca nombra a quien faltó ni a quien no tiene fila */
const btnResumen = () => esStaff() && S.fecha <= hoy() && pctPlantel(S.fecha, S.fecha).pct !== null ? '<button class="btn ghost sm res-btn" data-act="resumenAbrir">Resumen para el grupo</button>' : '';
function resumenTexto(dia) {
  const filas = eid => S.d.asist.filter(a => a.entrenamiento_id === eid);
  const ent = S.d.entrenos.find(e => e.fecha.slice(0, 10) === dia); if (!ent) return '';
  const K = filas(ent.id).filter(a => PRES(a.estado)).length, { pct } = pctPlantel(dia, dia);
  const L = [`🏉 Entreno del ${fechaCorta(dia)}: vinimos ${K} (${pct}% del plantel) 💚⚫`];
  const lun = masDias(dia, -((diaSem(dia) + 6) % 7));
  const sem = S.d.entrenos.filter(e => { const f = e.fecha.slice(0, 10); return f >= lun && f <= dia && filas(e.id).length; });
  if (sem.length >= 2) {
    const perf = [...new Set(filas(ent.id).filter(a => PRES(a.estado)).map(a => a.jugador_id))].filter(j => sem.every(e => filas(e.id).some(a => a.jugador_id === j && PRES(a.estado))));
    if (perf.length) L.push('🔥 Semana perfecta: ' + listaY(perf.map(corto).sort((a, b) => a.localeCompare(b, 'es'))));
  }
  if (S.d.kudosOk) {
    const c = {}; S.d.kudos.filter(k => k.eid === ent.id).forEach(k => c[k.para] = (c[k.para] || 0) + 1);
    const top = Object.entries(c).sort((a, b) => b[1] - a[1] || corto(a[0]).localeCompare(corto(b[0]), 'es')).slice(0, 3);
    if (top.length) L.push('🙌 Más reconocidos: ' + top.map(([id, n]) => `${corto(id)} (${n})`).join(', '));
  }
  const h = hoy(), prox = proxEntreno(h > dia ? h : masDias(dia, 1), true); // el entreno del resumen no es 'el próximo'
  L.push(prox && !modoVuelta(h, prox) ? 'Próximo: ' + fechaCorta(prox) : 'Volvemos el ' + fechaCorta(fVuelta()));
  return L.join('\n');
}
const PL_MAX = 12;
const filaPlan = (b, i) => `<div class="pl-ed"><input class="f" id="plT${i}" maxlength="60" placeholder="Bloque (ej. Entrada en calor)" value="${esc(b.t ?? '')}" aria-label="Bloque ${i + 1}"><input class="f" id="plM${i}" type="number" min="1" max="120" step="5" inputmode="numeric" placeholder="min" value="${esc(String(b.min ?? ''))}" aria-label="Minutos del bloque ${i + 1}"><button class="mini" data-act="planMenos" data-i="${i}" aria-label="Quitar bloque ${i + 1}">✕</button></div>`;
const filasLeidas = () => [...$modal.querySelectorAll('.pl-ed')].map((r, i) => ({ t: document.getElementById('plT' + i).value, min: document.getElementById('plM' + i).value }));
function pintarFilas(bl, foco) {
  const c = document.getElementById('plFilas'); c.innerHTML = bl.map(filaPlan).join('');
  const mas = $modal.querySelector('[data-act=planMas]'); if (mas) mas.disabled = bl.length >= PL_MAX;
  if (foco != null) document.getElementById('plT' + foco)?.focus();
}
function planModal(base) {
  const x = base || planDe(S.fecha) || {}, habia = hayPlan(planDe(S.fecha)), bl = (x.bloques || []).length ? x.bloques.slice(0, PL_MAX) : [{ t: '', min: '' }], nota = x.nota || '';
  modal(`Plan del ${fechaCorta(S.fecha)}`, `<div id="plFilas"></div><button class="btn ghost sm" data-act="planMas">+ Bloque</button>
    <label class="f" for="plNota" style="display:block;margin-top:12px">Nota (opcional)</label><textarea class="f" id="plNota" maxlength="500" placeholder="Material, cancha, horario…">${esc(nota)}</textarea><p class="muted pl-cont" id="plCont">${nota.length}/500</p>
    <div class="row"><button class="btn sp" data-act="planGuardar" data-k="plan:${S.fecha}">Guardar</button>${habia ? `<button class="btn ghost" data-act="planVaciar" data-k="plan:${S.fecha}">Vaciar plan</button>` : ''}</div>`);
  pintarFilas(bl);
  document.getElementById('plNota').addEventListener('input', e => { document.getElementById('plCont').textContent = `${e.target.value.length}/500`; });
}
/* Validación antes de cualquier request. Una fila del todo vacía se ignora */
function leerPlan() {
  const filas = filasLeidas().filter(b => b.t.trim() || String(b.min).trim()), nota = document.getElementById('plNota').value.trim();
  if (filas.length > PL_MAX) return toast(`Máximo ${PL_MAX} bloques`), null;
  if (filas.some(b => !b.t.trim())) return toast('Ponele nombre a cada bloque'), null;
  if (filas.some(b => !/^\d+$/.test(String(b.min).trim()) || +b.min < 1 || +b.min > 120)) return toast('Los minutos van de 1 a 120, sin decimales'), null;
  if (nota.length > 500) return toast('La nota tiene un máximo de 500 caracteres'), null;
  if (!filas.length && !nota) return toast('Agregá al menos un bloque o una nota'), null;
  return { bloques: filas.map(b => ({ t: b.t.trim(), min: +b.min })), nota };
}
async function guardarPlan(bloques, nota) {
  let r; try { r = await sb.from('plan_sesion').upsert({ fecha: S.fecha, bloques, nota: nota || null }, { onConflict: 'fecha' }).select(); } catch (e) { r = { error: e }; }
  if (r.error) return toast(r.error.code === '42501' ? 'Solo el staff y el capitán pueden editar el plan' : esErrRed(r.error.message || '') ? TXT_RED_G : 'No se pudo guardar el plan');
  const row = (r.data || [])[0] || { fecha: S.fecha, bloques, nota: nota || null };
  S.d.plan = (S.d.plan || []).filter(x => x.fecha !== row.fecha).concat(row);
  cerrar(); toast(hayPlan(row) ? 'Plan guardado' : 'Plan vaciado'); renderQuieto();
}
/* R7: filas del lote "Marcar los que avisaron": dijeron Voy/Tarde, respetan el filtro y todavía no tienen asistencia (ni toque en curso) */
function loteFilas(fecha = S.fecha) {
  const ent = S.d.entrenos.find(e => e.fecha === fecha);
  return jugadores().filter(p => pasaFiltro(p)).map(p => ({ p, d: dispoDe(fecha, p.id) }))
    .filter(({ p, d }) => d && (d.estado === 'si' || d.estado === 'tarde') && !S.asisPend.has(p.id)
      && !(ent && (S.asisWant.has(ent.id + '|' + p.id) || S.d.asist.some(a => a.entrenamiento_id === ent.id && a.jugador_id === p.id))));
}
const sinTilde = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const busOk = n => { const q = sinTilde(S.cvBusca).trim(); return !q || q.split(/\s+/).every(w => sinTilde(n).includes(w)); };
const partidoActual = () => S.d.partidos.find(x => x.fecha === S.fecha && x.division === S.div);
function fixtureDelDia() { return fixtureDe(S.fecha, S.div); }
/* Rival del día: DHB sale del fixture de iSquad; Regional, del calendario del club */
function fixtureDe(fecha, div = 'DHB') {
  const t = S.d.torneo || {}, lista = (div === 'DHB' ? t.fixture : t.fixture_regional) || [];
  const m = lista.find(x => x.fecha.slice(0, 10) === fecha);
  if (!m) return {};
  const loc = m.local.includes('Ponent');
  return { rival: loc ? m.visitante : m.local, local: loc, hora: m.fecha.length > 10 ? m.fecha.slice(11, 16) : '', campo: m.campo };
}
/* r54: titulares que vinieron y no tienen minutos cargados. El botón nunca pisa un valor puesto a mano */
const minFaltan = pa => S.d.convocados.filter(c => c.partido_id === pa.id && c.numero <= 15 && c.estado === 'vino' && c.minutos == null);
function vPartido() {
  const seg = `<div class="seg">${['DHB', 'Regional'].map(f => `<button data-div="${f}" class="${S.div === f ? 'on' : ''}">${f}</button>`).join('')}</div>`;
  const pa = partidoActual();
  if (!pa) {
    const f = fixtureDelDia();
    return `${seg}<div class="card"><h2>Partido ${S.div} · ${fechaLarga(S.fecha)}</h2>
      <label class="f">Rival</label><input class="f" id="pRival" data-nokeep value="${esc(f.rival || '')}">
      <label class="f">Condición</label><select class="f" id="pLocal"><option value="1" ${f.local !== false ? 'selected' : ''}>Local</option><option value="0" ${f.local === false ? 'selected' : ''}>Visitante</option></select>
      <label class="f">Hora</label><input class="f" id="pHora" type="time" value="${esc(f.hora || '')}">
      <label class="f">Cancha</label><input class="f" id="pCampo" data-nokeep value="${esc(f.campo || '')}">
      <button class="btn" style="width:100%" data-act="crearPartido">Armar convocatoria</button></div>`;
  }
  const conv = S.d.convocados.filter(c => c.partido_id === pa.id).sort((a, b) => a.numero - b.numero);
  const usados = conv.map(c => c.jugador_id);
  const pend = [...S.convPend].filter(k => k.startsWith(pa.id + '|')).map(k => k.slice(String(pa.id).length + 1)).filter(j => !usados.includes(j));
  // r59: el mismo finde, quien está en DHB no se ofrece para Regional; en DHB se ve si ya está en Regional
  const cerca = q => q.id !== pa.id && q.division !== pa.division && Math.abs(Date.parse(q.fecha) - Date.parse(pa.fecha)) <= 3 * 864e5;
  const enOtro = new Set(S.d.convocados.filter(c => S.d.partidos.some(q => q.id === c.partido_id && cerca(q))).map(c => c.jugador_id));
  const libres = jugadores().filter(p => !usados.includes(p.id) && !pend.includes(p.id) && !(pa.division === 'Regional' && enOtro.has(p.id))).sort((a, b) => (a.equipo === S.div ? 0 : 1) - (b.equipo === S.div ? 0 : 1) || a.nombre.localeCompare(b.nombre));
  const jugado = pa.fecha <= hoy();
  const cf = confPartido(pa), chipConf = j => { const x = dispoDe(pa.fecha, j); return x?.estado === 'si' ? '<span class="cconf si">✓ Confirmó</span>' : x?.estado === 'no' ? `<span class="cconf no"${x.nota ? ` title="${esc(x.nota)}"` : ''}>✕ No puede</span>` : ''; }; // R23-II
  const fila = c => `<div class="cv"><select class="num" data-num="${c.jugador_id}" aria-label="Número de ${esc(nombre(c.jugador_id))}">${Array.from({ length: 23 }, (_, i) => `<option ${c.numero === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>
    <div class="sp"><div class="nm">${esc(nombre(c.jugador_id))}</div><div class="muted">${posicion(c.numero)}</div>${(q => (t => t ? `<div class="cvent ${entrenoNiv(q, pa.fecha) || 'muted'}">${t}</div>` : '')(entrenoConv(q, pa.fecha)))(S.d.perfiles.find(x => x.id === c.jugador_id))}${chipConf(c.jugador_id)}</div>
    ${jugado ? `<div class="cvc"><button class="mini ${c.estado === 'vino' ? 'ok' : ''}" data-cv="vino" data-j="${c.jugador_id}">Vino</button><button class="mini ${c.estado === 'falto' ? 'no' : ''}" data-cv="falto" data-j="${c.jugador_id}">No vino</button>
      <label class="pts">Pts<input type="number" min="0" data-pts="${c.jugador_id}" value="${c.puntos || 0}"></label>${c.estado === 'falto' ? '' : `<label class="pts">Min<input type="number" min="0" max="100" inputmode="numeric" data-min="${c.jugador_id}" value="${c.minutos ?? ''}" placeholder="—"></label>`}<button class="x sm" data-act="quitarConv" data-j="${c.jugador_id}" title="Quitar">×</button></div>` : `<button class="x sm" data-act="quitarConv" data-j="${c.jugador_id}" title="Quitar">×</button>`}</div>`;
  return `${seg}<div class="card"><div class="row"><h2 class="sp" style="margin:0">${S.div} vs ${esc(pa.rival || 'rival a definir')}</h2><button class="btn sm" data-act="copiarConv">Copiar</button><button class="btn lime sm" data-act="pdf">PDF</button></div>
      <p class="muted" style="margin:4px 0 0">${fechaLarga(pa.fecha)} · ${pa.local ? 'Local' : 'Visitante'}${pa.hora ? ' · ' + esc(pa.hora) : ''}${pa.campo ? ' · ' + esc(pa.campo) : ''} · <a href="#" data-act="borrarPartido">borrar</a></p></div>
    <div class="card"><h2>Convocados ${conv.length}/23</h2>${pa.mvp_id ? `<p class="mvp-n">🏅 MVP: ${esc(nombre(pa.mvp_id))}</p>` : ''}${jugado ? '<p class="muted">Marcá quién vino. Convocado que no vino resta 50 puntos. Cargá los puntos y los minutos que jugó cada uno.</p>' + (nMin => nMin ? `<button class="mini" data-act="minTit" data-k="mintit:${pa.id}">80 min a los titulares (${nMin})</button>` : '')(minFaltan(pa).length) : '<p class="muted">Del 1 al 15 titulares, del 16 al 23 suplentes. Cambiá el número para reordenar.</p>'}${conv.length ? vDspBar({ si: cf.si.length, tarde: 0, no: cf.no.length }, cf.sinR.length) : ''}${vCobertura(pa, conv)}
      ${conv.map(fila).join('')}${pend.map(j => `<div class="cv cvpend" aria-busy="true"><span class="num">…</span><div class="sp"><div class="nm">${esc(nombre(j))}</div><div class="muted">Convocando…</div></div></div>`).join('')}${conv.length || pend.length ? '' : '<p class="muted">Tocá jugadores de la lista de abajo para convocarlos en orden.</p>'}</div>
    <div class="card"><h2>Agregar</h2>${libres.length > 6 ? `<input type="search" class="f cvbusca" id="cvBusca" placeholder="Buscar por nombre…" autocomplete="off" aria-label="Buscar jugador">` : ''}${libres.map(p => `<button class="addp" data-add="${p.id}" data-n="${esc(sinTilde(p.nombre))}"${busOk(p.nombre) ? '' : ' hidden'}>+ ${esc(p.nombre)} <span class="muted">${[p.equipo, puestoTxt(p), p.lesionado ? 'lesionado' : '', p.provisorio ? 'sin app' : '', enOtro.has(p.id) ? 'ya va en ' + (pa.division === 'DHB' ? 'Regional' : 'DHB') : ''].filter(Boolean).join(' · ')}</span>${(t => t ? `<small class="cvent ${entrenoNiv(p, pa.fecha) || 'muted'}">${t}</small>` : '')(entrenoConv(p, pa.fecha))}</button>`).join('') || '<p class="muted">No quedan jugadores.</p>'}<p class="muted cvnada"${libres.some(p => busOk(p.nombre)) || !libres.length ? ' hidden' : ''}>Nadie con ese nombre. Si no está en la app, agregalo abajo.</p>
      <div class="nolist"><label for="nlNombre">¿No está en la lista?</label><div class="row"><input class="f" id="nlNombre" placeholder="Nombre y apellido" autocomplete="off" maxlength="60"><button class="btn sm" data-act="agregarNoListado">Agregar</button></div><small class="muted">Queda como jugador sin app. Si después entra con ese nombre y lo aprobás, se le pasa todo a su cuenta.</small></div></div>`;
}

/* R24-1: 'Tu XV en la cancha' — la convocatoria como formación (LINEAS), banco 16+ y la lista de siempre */
function vConvModal(pa) {
  const conv = S.d.convocados.filter(c => c.partido_id === pa.id).sort((a, b) => (a.numero || 99) - (b.numero || 99));
  const lista = `<div class="card">${conv.map(c => {
      const les = S.d.perfiles.find(p => p.id === c.jugador_id)?.lesionado;
      return `<div class="cvl${c.jugador_id === S.me.id ? ' yo' : ''}"><b class="cvn">${c.numero || '—'}</b>${av(c.jugador_id, 'av sm')}<span class="sp">${esc(nombre(c.jugador_id))}</span>${les ? '<span class="pill les">Lesionado</span>' : ''}<span class="muted">${c.numero ? esc(posicion(c.numero)) : ''}</span></div>`; }).join('')}</div>`;
  const head = `<p class="muted" style="margin:0 0 10px">${fechaLarga(pa.fecha)} · ${pa.division || ''} · ${conv.length} convocados</p>`;
  if (!conv.some(c => c.numero >= 1 && c.numero <= 15)) return head + lista;
  const modo = S.xvModo === 'lista' ? 'lista' : 'cancha';
  const tog = `<div class="chips xvtog" role="group" aria-label="Vista de la convocatoria">${[['cancha', 'Cancha'], ['lista', 'Lista']].map(([k, t]) => `<button data-act="xvModo" data-m="${k}" class="${modo === k ? 'on' : ''}" aria-pressed="${modo === k}">${t}</button>`).join('')}</div>`;
  if (modo === 'lista') return head + tog + lista;
  const puesto = c => c ? `<div class="xp${c.jugador_id === S.me.id ? ' yo' : ''}">${av(c.jugador_id, 'av sm')}<span class="xpn">${esc(nombre(c.jugador_id).split(' ')[0])}</span><b>${c.numero}</b></div>` : '';
  const xv = `<div class="xv" aria-label="Formación">${LINEAS.map(l => `<div class="xl">${l.map(n => puesto(conv.find(c => c.numero === n)) || `<div class="xp vac"><span class="xpo">${n}</span></div>`).join('')}</div>`).join('')}</div>`;
  const banco = conv.filter(c => c.numero > 15);
  return head + tog + xv + (banco.length ? `<p class="xvh">Banco</p><div class="banco">${banco.map(puesto).join('')}</div>` : '') + lista;
}

/* PDF de presentación del equipo (se imprime como PDF desde el navegador) */
function pdfConvocatoria(ventana) { // r59: A4 vertical, fotos, capitanía, tabla e ida
  const pa = partidoActual();
  const conv = S.d.convocados.filter(c => c.partido_id === pa.id).sort((a, b) => a.numero - b.numero);
  const pf = id => S.d.perfiles.find(p => p.id === id) || {};
  const corto = n => { const w = String(n || '').split(/\s+/).filter(x => x && !NO_INI.has(x.toLowerCase())); return (w.join(' ') || n || 'Rival'); };
  const ft = id => S.d.fotos?.[id] ? `<img src="${esc(S.d.fotos[id])}" alt="">` : `<span>${esc(iniciales(nombre(id)))}</span>`;
  const cap = id => (k => k ? `<i class="cap">${k[0]}</i>` : '')(CAPIT[pf(id).capitania]);
  const nom = id => { const w = nombre(id).split(/\s+/); return `<strong>${esc(w[0] || '')}</strong><em>${esc(w.slice(1).join(' '))}</em>`; };
  const ficha = n => { const c = conv.find(x => x.numero === n);
    return c ? `<div class="j"><div class="ph">${ft(c.jugador_id)}<b>${n}</b>${cap(c.jugador_id)}</div><div class="tx">${nom(c.jugador_id)}<small>${POS[n]}</small></div></div>`
      : `<div class="j vac"><div class="ph"><span>—</span><b>${n}</b></div><div class="tx"><em>Sin asignar</em><small>${POS[n]}</small></div></div>`; };
  const sup = conv.filter(c => c.numero > 15);
  // r61: horarios del día de partido, contados hacia atrás desde el inicio que fija la federación
  const hm = /^(\d{1,2}):(\d{2})/.exec(pa.hora || ''), antes = m => { if (!hm) return '--:--'; const t = (+hm[1] * 60 + +hm[2] - m + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const agenda = [['Hora en el campo', 120], ['En el vestuario', 100], ['Charla partido', 60], ['Entrada en calor', 50], ['Inicio partido', 0]].map(([k, m], i, a) => `<div class="hr${i === a.length - 1 ? ' ko' : ''}"><b>${antes(m)}</b><span>${k}</span></div>`).join('');
  const staff = S.d.perfiles.filter(p => p.estado === 'aprobado' && p.rol === 'entrenador').sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '')); // r60: cuerpo técnico en el PDF
  const tec = p => `<span class="tc">${ft(p.id)}${esc(p.nombre || '')}</span>`;
  const banco = c => `<div class="j"><div class="ph">${ft(c.jugador_id)}<b>${c.numero}</b>${cap(c.jugador_id)}</div><div class="tx">${nom(c.jugador_id)}<small>${esc(puestoTxt(pf(c.jugador_id)) || 'Suplente')}</small></div></div>`;
  // torneo (solo DHB tiene tabla en iSquad)
  const t = pa.division === 'DHB' ? (S.d.torneo || {}) : {}, rv = sinTilde(corto(pa.rival));
  const fila = f => f ? `${f.pos}º · ${f.pts} pts` : '';
  const yo = (t.tabla || []).find(f => f.ponent), el = rv ? (t.tabla || []).find(f => sinTilde(f.equipo).includes(rv)) : null;
  const fx = (t.fixture || []).find(m => m.fecha.slice(0, 10) === pa.fecha);
  const ida = rv ? (t.fixture || []).find(m => m.gl != null && m.fecha.slice(0, 10) < pa.fecha && sinTilde(m.local + ' ' + m.visitante).includes(rv)) : null;
  const idaTxt = ida ? `${ida.local.includes('Ponent') ? 'Ida en casa' : 'Ida de visitante'}: ${esc(corto(ida.local))} ${ida.gl} – ${ida.gv} ${esc(corto(ida.visitante))}` : '';
  const meta = [fechaLarga(pa.fecha), pa.hora ? pa.hora + ' h' : '', pa.campo || '', pa.local ? 'Local' : 'Visitante', fx?.j ? 'Jornada ' + fx.j : ''].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('');
  const escudo = `<svg viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#0b5a3e"/><ellipse cx="256" cy="256" rx="170" ry="110" fill="none" stroke="#c8f06c" stroke-width="22" transform="rotate(-35 256 256)"/><text x="256" y="300" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="150" fill="#fff">RCP</text></svg>`;
  const equipo = (nm, ttl, sub, local) => `<div class="eq">${local ? escudo : `<div class="cr">${esc(iniciales(nm))}</div>`}<b>${esc(ttl)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
  ventana.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=794"><title>Convocatoria ${esc(pa.division)} vs ${esc(pa.rival || '')}</title>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
  <style>@page{size:A4 portrait;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  html,body{margin:0;background:#0b2e22}body{font-family:Inter,sans-serif;color:#fff}
  .s{width:210mm;height:297mm;overflow:hidden;padding:9mm 10mm 5mm;display:flex;flex-direction:column;gap:4mm;background:radial-gradient(ellipse at 50% 0%,#127a54 0%,#0d3a2b 55%,#0a2a1f 100%)}
  .top{display:flex;justify-content:space-between;align-items:center;font:700 12px "Barlow Condensed";letter-spacing:.14em;color:#c8f06c}.top span:last-child{color:#a7c3b5}
  .vsr{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:6mm}
  .eq{display:flex;flex-direction:column;align-items:center;text-align:center;gap:1.5mm}.eq svg,.cr{width:20mm;height:20mm;border-radius:5mm}
  .cr{display:grid;place-items:center;background:#fff;color:#0d3a2b;font:800 26px "Barlow Condensed"}
  .eq b{font:800 30px/1 "Barlow Condensed";text-transform:uppercase;letter-spacing:.01em}.eq small{font-size:11px;color:#a7c3b5}
  .vs{font:800 34px "Barlow Condensed";color:#c8f06c}
  .meta{display:flex;justify-content:center;flex-wrap:wrap;gap:2mm}.meta span{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:99px;padding:1.2mm 3.5mm;font-size:11px;font-weight:600}
  .hrs{display:grid;grid-template-columns:repeat(5,1fr);gap:2mm}.hr{background:#fff;color:#0d3a2b;border-radius:3mm;padding:1.8mm 1mm;text-align:center;display:flex;flex-direction:column;gap:.4mm}.hr b{font:800 25px/1 "Barlow Condensed"}.hr span{font:700 9.5px "Barlow Condensed";text-transform:uppercase;letter-spacing:.08em}.hr.ko{background:#c8f06c}
  .ida{text-align:center;font-size:10.5px;color:#a7c3b5;margin-top:-2mm}
  .cancha{flex:1;position:relative;border-radius:5mm;padding:4mm 3mm;display:flex;flex-direction:column;justify-content:space-around;
    background:repeating-linear-gradient(180deg,rgba(255,255,255,.045) 0 13mm,transparent 13mm 26mm),linear-gradient(#167a52,#0f5e40);border:1.5px solid rgba(255,255,255,.35)}
  .cancha:before,.cancha:after{content:"";position:absolute;left:0;right:0;border-top:1.5px dashed rgba(255,255,255,.28)}.cancha:before{top:38%}.cancha:after{top:73%}
  .ln{display:flex;justify-content:center;gap:2mm;position:relative;z-index:1}
  .j{width:60mm;display:flex;align-items:center;gap:3mm;background:rgba(5,30,21,.78);border-radius:3.5mm;padding:1.8mm 2.5mm 1.8mm 2mm}
  .ph{position:relative;flex:none;width:16.5mm;height:16.5mm}.ph img,.ph span{width:16.5mm;height:16.5mm;border-radius:50%;object-fit:cover;display:grid;place-items:center;background:#2a6b52;border:1.5px solid #c8f06c;font:800 19px "Barlow Condensed";color:#fff}
  .ph b{position:absolute;left:-1.5mm;bottom:-1.2mm;min-width:7mm;height:7mm;border-radius:99px;background:#c8f06c;color:#0d3a2b;font:800 15px/7mm "Barlow Condensed";text-align:center;padding:0 1mm}
  .cap{position:absolute;right:-1.5mm;top:-1.2mm;width:5.5mm;height:5.5mm;border-radius:50%;background:#fff;color:#0d3a2b;font:800 9px/5.5mm "Barlow Condensed";font-style:normal;text-align:center}
  .tx{display:flex;flex-direction:column;line-height:1.12;min-width:0}.tx strong{font-size:16px}.tx em{font-style:normal;font-size:12px;color:#e3eee8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tx small{font-size:9.5px;color:#c8f06c;text-transform:uppercase;letter-spacing:.06em;margin-top:.6mm}
  .vac{opacity:.45}.vac .ph span{border-style:dashed}
  .bh{display:flex;align-items:baseline;gap:3mm}.bh h2{font:800 20px "Barlow Condensed";color:#c8f06c;margin:0;letter-spacing:.04em}.bh span{font-size:10.5px;color:#a7c3b5}
  .banco{display:grid;grid-template-columns:repeat(3,1fr);gap:2.5mm}.banco .j{width:auto}
  .ct{display:flex;align-items:center;flex-wrap:wrap;gap:1mm 3.5mm}.ct b{color:#c8f06c}
  .tc{display:flex;align-items:center;gap:1.5mm;font:600 11.5px Inter;letter-spacing:0;color:#fff}.tc img,.tc span{width:6.5mm;height:6.5mm;border-radius:50%;object-fit:cover;display:grid;place-items:center;background:#2a6b52;border:1px solid #c8f06c;font:800 10px "Barlow Condensed"}
  .pie{display:flex;justify-content:space-between;align-items:center;gap:3mm;font:700 11px "Barlow Condensed";letter-spacing:.12em;color:#a7c3b5;border-top:1px solid rgba(255,255,255,.15);padding-top:2mm}
  /* r64: en pantalla (celular) la hoja ocupa todo el alto y las tarjetas de la cancha van verticales; al imprimir sigue la A4 */
  @media screen{.s{height:auto;min-height:100vh;gap:4mm;padding:9mm 8mm 7mm}.top{font-size:15px}.eq svg,.cr{width:21mm;height:21mm}.cr{font-size:28px}.eq b{font-size:38px}.eq small{font-size:14px}.vs{font-size:44px}.meta span{font-size:14px;padding:1.6mm 4mm}.ida{font-size:13px;margin-top:-3mm}.hr{padding:2.4mm 1mm}.hr b{font-size:31px}.hr span{font-size:11.5px}.cancha{padding:4mm 2mm;gap:2mm}.ln{gap:2mm}.cancha .j{width:62mm;flex-direction:column;text-align:center;gap:1.2mm;padding:2mm 1.5mm 1.8mm;border-radius:4.5mm}.cancha .ph,.cancha .ph img,.cancha .ph span{width:19mm;height:19mm}.cancha .ph span{font-size:25px}.cancha .tx{align-items:center;max-width:100%}.cancha .tx small{display:none}.tx strong{font-size:19px}.tx em{font-size:14.5px}.tx small{font-size:11.5px}.ph b{min-width:8.5mm;height:8.5mm;font-size:19px;line-height:8.5mm}.cap{width:7mm;height:7mm;font-size:12px;line-height:7mm}.banco .ph,.banco .ph img,.banco .ph span{width:17mm;height:17mm}.banco .j{padding:2.2mm 2mm}.bh h2{font-size:27px}.bh span{font-size:13.5px}.pie{font-size:13px}.tc{font-size:13.5px}.tc img,.tc span{width:8mm;height:8mm}}</style></head><body><div class="s">
  <div class="top"><span>CONVOCATORIA ${esc(pa.division || '')}</span><span>${conv.length} JUGADORES</span></div>
  <div class="vsr">${equipo('Ponent', 'Ponent', fila(yo), true)}<div class="vs">VS</div>${equipo(corto(pa.rival), corto(pa.rival || 'Rival'), fila(el), false)}</div>
  <div class="meta">${meta}</div>${idaTxt ? `<div class="ida">${idaTxt}</div>` : ''}
  <div class="hrs">${agenda}</div>
  <div class="cancha">${LINEAS.map(l => `<div class="ln">${l.map(ficha).join('')}</div>`).join('')}</div>
  ${sup.length ? `<div class="bh"><h2>SUPLENTES</h2><span>${sup.length} en el banco</span></div><div class="banco">${sup.map(banco).join('')}</div>` : ''}
  <div class="pie">${staff.length ? `<span class="ct"><b>CUERPO TÉCNICO</b>${staff.map(tec).join('')}</span><span>RUGBY CLUB PONENT · ¡VAMOS!</span>` : '<span>RUGBY CLUB PONENT · PALMA</span><span>¡VAMOS PONENT!</span>'}</div></div>
  <script>Promise.all([document.fonts.ready, ...[...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))]).then(() => setTimeout(() => print(), 300))<\/script></body></html>`);
  ventana.document.close();
}

/* --- Equipo --- */
/* R25-II: 'Quién debe qué' (staff). Misma pendLista que ve cada jugador, sin lo que solo sabe su celular (convocatoria vista, fijado) y sin RM */
const ESPEJO = 'https://nickson-7.github.io/ponent/';
const qdqDe = p => pendLista(p, false).filter(x => x.k !== 'rm');
function qdqTexto(p, L) { return 'Hola ' + p.nombre.split(' ')[0] + ', en la app de Ponent te falta: ' + L.map(x => x.txt).join(', ') + '. ' + ESPEJO; }
/* r48: con avisos activados, 'Recordar' manda la notificación; si no, abre WhatsApp. Uno por hora como mucho (lo controla la base) */
const avisado = p => { const x = (S.d.push || []).find(x => x.jugador_id === p.id)?.avisado_at; return !!x && Date.now() - Date.parse(x) < 36e5; };
/* r52: las dos vías en 'Se nos está yendo', 'Lesionados' y 'Quién debe qué'. La plantilla sale de acá para el aviso y para WhatsApp */
const PLANT = { // [aviso, WhatsApp]. El aviso se lee con el celular bloqueado: el de lesionados no nombra la lesión
  yendo: n => [`${n}, te extrañamos en el entreno. ¿Todo bien? Si te sumás al próximo, avisanos en el ¿Venís?`, `Hola ${n}, te extrañamos en el entreno. ¿Todo bien? ${ESPEJO}`],
  les: n => [`${n}, ¿cómo venís? Contanos cómo seguís y, si querés, venite igual al entreno.`, `Hola ${n}, ¿cómo venís con la recuperación? Si querés, venite igual al entreno. ${LES_ASIS}. ${ESPEJO}`],
  qdq: (n, p) => ['Te falta: ' + qdqDe(p).map(x => x.txt).join(' · '), qdqTexto(p, qdqDe(p))] };
const plant = (p, k) => PLANT[k](p.nombre.split(' ')[0], p);
const tienePush = p => (S.d.push || []).some(x => x.jugador_id === p.id);
function avBtns(p, k, seg = '') {
  const ds = seg ? ` data-id="${seg}"` : '';
  return `<div class="av-bts">${tienePush(p) ? `<button class="btn sm" data-act="pushAvisar" data-j="${p.id}" data-k="${k}"${ds}${avisado(p) ? ' disabled' : ''}>${avisado(p) ? 'Avisado ✓' : '🔔 Avisar'}</button>` : ''}
    <a class="btn ghost sm" target="_blank" rel="noopener"${seg ? ' data-act="segLes"' + ds : ''} href="https://wa.me/?text=${encodeURIComponent(plant(p, k)[1])}">WhatsApp</a></div>`;
}
const avNota = L => { const n = L.filter(tienePush).length; return n === L.length ? '' : `<p class="muted lesseg-n">🔔 Avisar aparece en quienes activaron los avisos: ${n} de ${L.length}</p>`; };
async function mandarAvisos(ms) { let r; // → cuántos salieron, o null si no se pudo
  try { r = await sb.functions.invoke('push-recordatorio', { body: { mensajes: ms } }); } catch (e) { r = { error: e }; }
  if (r.error || !r.data?.ok) { console.warn('avisos', r.error || r.data); return null; }
  return r.data; }
const recargarPush = async () => { const r = await sb.rpc('push_activos'); if (!r.error && Array.isArray(r.data)) S.d.push = r.data; };
const segMarcar = id => { try { localStorage.setItem(SEGLES + S.user.id, JSON.stringify({ ...segLesDe(), [id]: hoy() })); } catch {} };
function vQdq() {
  if (!lidera()) return '';
  const js = jugadores().filter(p => juegaP(p) && !p.provisorio), filas = js.map(p => ({ p, L: qdqDe(p) })), deben = filas.filter(x => x.L.length).sort((a, b) => b.L.length - a.L.length || a.p.nombre.localeCompare(b.p.nombre, 'es'));
  return `<details class="card qdq"${S.qdqAbierto ? ' open' : ''}><summary><span class="sp"><b class="perf-t">Quién debe qué</b><span class="muted perf-r">${js.length - deben.length} de ${js.length} al día</span></span><i class="perf-ch" aria-hidden="true">›</i></summary>
    <div class="qdq-c">${deben.map(({ p, L }) => `<div class="li qdq-f">${av(p.id, 'av sm')}<div class="sp"><b>${esc(p.nombre)}</b><div class="qdq-ch">${L.map(x => `<span class="pill qdq-p">${esc(x.txt)}</span>`).join('')}</div></div>
      ${avBtns(p, 'qdq')}</div>`).join('') || '<p class="muted">Todos al día.</p>'}
    ${deben.length ? `${avNota(deben.map(x => x.p))}<div class="row qdq-fin">${(n => `<button class="btn sm" data-act="pushTodos"${n ? '' : ' disabled'}>🔔 Enviar a todos${n ? ` (${n})` : ''}</button>`)(deben.filter(x => tienePush(x.p) && !avisado(x.p)).length)}<button class="btn ghost sm" data-act="qdqCopiar">Copiar para el grupo</button></div>` : ''}</div></details>`;
}
/* R26-1: 'Se nos está yendo' (staff). Faltas seguidas desde la última vez que vino, con el criterio de racha():
   solo sesiones válidas con lista cargada y desde su alta (el corte de pctAsist); avisó congela, hoy sin marca no cuenta */
function yendo(p, h = hastaR()) {
  const alta = p.created_at ? hoyEn(Date.parse(p.created_at)) : '';
  const ses = sesionesValidas(h).filter(e => e.fecha >= alta && S.d.asist.some(a => a.entrenamiento_id === e.id));
  let n = 0, ult = null;
  for (const e of ses) { const s = estDe(e.id, p.id);
    if (e.fecha === h && !s) continue;
    if (s === 'aviso') continue;
    if (PRES(s)) { ult = e.fecha; break; }
    n++; }
  return { n, ult };
}
function vYendo() {
  if (!lidera()) return '';
  const h = hastaR(), L = jugadores().filter(p => juegaP(p) && !p.lesionado && !p.provisorio).map(p => ({ p, ...yendo(p, h) })).filter(x => x.n >= 2)
    .sort((a, b) => b.n - a.n || a.p.nombre.localeCompare(b.p.nombre, 'es'));
  if (!L.length) return '';
  return `<details class="card qdq yendo"${S.yendoAbierto ? ' open' : ''}><summary><span class="sp"><b class="perf-t">Se nos está yendo · ${L.length}</b></span><i class="perf-ch" aria-hidden="true">›</i></summary>
    <div class="qdq-c">${L.map(({ p, n, ult }) => `<div class="li qdq-f">${av(p.id, 'av sm')}<div class="sp"><b>${esc(p.nombre)}</b><div class="qdq-ch"><span class="pill yd-c ${n >= 3 ? 'r' : 'a'}">${n >= 3 ? '3+ seguidas' : '2 seguidas'}</span><span class="muted">${ult ? 'Última vez: ' + fechaCorta(ult) : 'Todavía no vino'}</span></div></div>
      ${avBtns(p, 'yendo')}</div>`).join('')}${avNota(L.map(x => x.p))}</div></details>`;
}
/* R36-1: seguimiento semanal de lesionados (staff). Sin zona ni nota: solo cuánto hace, la vuelta estimada y cuándo le escribiste
   (el registro es de este celular: ponent_segles:<uid>) */
const SEGLES = 'ponent_segles:';
const segLesDe = () => { try { return JSON.parse(localStorage.getItem(SEGLES + S.user.id) || '{}') || {}; } catch { return {}; } };
function vLesSeg() {
  if (!lidera()) return '';
  // el capitán no ve partes médicos: solo quién está lesionado, que ya lo ve todo el plantel
  const L = esStaff() ? (S.d.partes || []).filter(x => !x.alta && x.jugador_id !== S.user.id) : jugadores().filter(p => p.lesionado && p.id !== S.user.id).map(p => ({ id: 'j' + p.id, jugador_id: p.id }));
  if (!L.length) return '';
  const h = hoy(), seg = segLesDe();
  const per = id => S.d.perfiles.find(p => p.id === id) || { id, nombre: '—' };
  return `<details class="card qdq lesseg"${S.lesSegAbierto ? ' open' : ''}><summary><span class="sp"><b class="perf-t">Lesionados · ${L.length}</b></span><i class="perf-ch" aria-hidden="true">›</i></summary>
    <div class="qdq-c">${L.map(x => `<div class="li qdq-f">${av(x.jugador_id, 'av sm')}<div class="sp"><b>${esc(nombre(x.jugador_id))}</b><div class="qdq-ch">${x.desde ? `<span class="muted">Lesionado hace ${(n => n + (n === 1 ? ' día' : ' días'))(diasEntre(x.desde, h))}${x.vuelta_est ? ' · vuelve ~' + fechaCorta(x.vuelta_est) : ' · sin fecha de vuelta'}</span>` : vuelveTxt(per(x.jugador_id))}<span class="muted">${seg[x.id] ? 'Le escribiste el ' + fechaCorta(seg[x.id]) : 'Sin seguimiento todavía'}</span></div></div>
      ${avBtns(per(x.jugador_id), 'les', x.id)}</div>`).join('')}
    ${avNota(L.map(x => per(x.jugador_id)))}<p class="muted lesseg-n">La fecha en que le escribiste se guarda en este celular</p></div></details>`;
}
/* r49: quién va a faltar por vacaciones (staff): cuántos por entreno o partido, y las fechas de cada uno */
function vVacStaff() {
  if (!lidera()) return '';
  const L = jugadores().map(p => ({ p, T: tramosVac(p.id) })).filter(x => x.T.length).sort((a, b) => a.T[0].a.localeCompare(b.T[0].a) || a.p.nombre.localeCompare(b.p.nombre, 'es'));
  if (!L.length) return '';
  const ids = new Set(L.map(x => x.p.id)), c = {}; S.d.dispo.forEach(x => { if (x.nota === 'Vacaciones' && x.fecha >= hoy() && ids.has(x.jugador_id)) c[x.fecha] = (c[x.fecha] || 0) + 1; });
  const fs = Object.keys(c).sort();
  return `<details class="card qdq vacst"${S.vacStAbierto ? ' open' : ''}><summary><span class="sp"><b class="perf-t">Vacaciones · ${L.length}</b></span><i class="perf-ch" aria-hidden="true">›</i></summary>
    <div class="qdq-c"><p class="muted vacst-t">Cuántos faltan por día</p><div class="qdq-ch vacst-f">${fs.slice(0, 12).map(f => `<span class="pill qdq-p">${fechaCorta(f)}: <b>${c[f]}</b></span>`).join('')}${fs.length > 12 ? `<span class="muted">y ${fs.length - 12} más</span>` : ''}</div>
    ${L.map(({ p, T }) => `<div class="li qdq-f">${av(p.id, 'av sm')}<div class="sp"><b>${esc(p.nombre)}</b>${T.map(t => `<div class="muted">${tramoTxt(t)}</div>`).join('')}</div></div>`).join('')}</div></details>`;
}
function qdqGrupo() { // una línea para el ¿Venís? y una por material con pendientes
  const deben = jugadores().filter(juegaP).map(p => ({ p, L: qdqDe(p) })), lin = new Map();
  deben.forEach(({ p, L }) => L.forEach(x => { if (x.k === 'conf') return;
    const t = x.k === 'venis' ? 'Falta responder ' + x.txt : x.k === 'ver' ? 'Falta ver ' + x.txt.slice(5) : 'Falta el test de ' + x.txt.slice(15);
    if (!lin.has(t)) lin.set(t, []); lin.get(t).push(p.nombre); }));
  return [...lin].sort((a, b) => (b[0].startsWith('Falta responder')) - (a[0].startsWith('Falta responder'))).map(([t, ns]) => t + ': ' + ns.join(', ')).join('\n');
}
function vEquipo() {
  const rachas = new Map(), rachaDe = p => { if (!rachas.has(p.id)) rachas.set(p.id, juegaP(p) ? racha(p, hastaR()).actual : 0); return rachas.get(p.id); };
  const conDatos = s => !s.lesionado && !!s.ses;
  const lista = jugadores().filter(p => pasaFiltro(p))
    .map(p => ({ p, s: puntaje(p) })).sort((a, b) => (conDatos(b.s) - conDatos(a.s)) || (conDatos(a.s) ? b.s.total - a.s.total : 0) || a.p.nombre.localeCompare(b.p.nombre, 'es'));
  let pos = 0; const hayDatos = lista.some(x => conDatos(x.s)); // sin nadie con datos no se reserva la columna del puesto
  const fila = ({ p, s }) => { const ok = conDatos(s), c = ok ? color(s.total) : '#aab5af';
    return `<div class="li" data-ficha="${p.id}" role="button" tabindex="0" style="cursor:pointer">
      ${hayDatos ? `<span class="ppos">${ok ? '#' + ++pos : ''}</span>` : ''}${av(p.id, 'av pl').replace('class="av pl"', `class="av pl" style="border:2px solid ${c}"`)}
      <div class="sp"><div class="nm">${esc(p.nombre)}${capTag(p)}${(n => n >= 2 ? ` <span class="pill racha">🔥${n}</span>` : '')(rachaDe(p))}${aplicado(p) ? ' <span class="pill sello">★</span>' : ''}</div>
      ${s.lesionado ? `<span class="pill les">Lesionado</span>${vuelveTxt(p)}` : `<div class="pbar">${ok ? `<i style="width:${s.total}%;background:${c}"></i>` : ''}</div>${ok ? '' : '<small class="muted">Sin entrenos</small>'}`}</div>
      <b class="pnum" style="color:${ok ? c : 'var(--sub)'}" aria-label="${ok ? `Puntaje ${s.total} de 100` : s.lesionado ? 'Lesionado' : 'Sin entrenos'}">${ok ? s.total : '—'}</b></div>`; };
  const seg = `<div class="seg">${FILTROS.map(f => `<button data-filtro="${f}" class="${S.filtro === f ? 'on' : ''}">${f}</button>`).join('')}</div>${S.filtro === 'Forwards' || S.filtro === 'Backs' ? '<p class="muted seg-nota">Según el puesto que eligió cada uno. Quien todavía no lo cargó no aparece.</p>' : ''}`;
  if (!hayDatos && lista.length) { // R22-III: pretemporada (nadie con datos en el filtro): card de arranque + pared del plantel, por nombre
    const tp = textoProx(), por = [...lista].sort((a, b) => a.p.nombre.localeCompare(b.p.nombre, 'es'));
    return `${seg}${vYendo()}${vLesSeg()}${vVacStaff()}${vQdq()}${vEvoStaff()}<div class="card pre"><div class="kick">RANKING DE CONVOCATORIA</div>${tp ? `<h2>${tp}</h2>` : ''}<p class="muted">Se suma con cada entreno: asistencia 45 · jueves 15 · puntualidad 10 · tarjetas 10 · tests del material 20</p></div>
    <div class="roster">${por.map(({ p }, i) => `<div class="li" data-ficha="${p.id}" role="button" tabindex="0" style="cursor:pointer;--i:${i}">${av(p.id, 'av pl')}<span class="nm1">${esc(nomPilaDe(p, por.map(x => x.p)))}</span>${p.lesionado ? `<span class="pill les">Lesionado</span>${vuelveTxt(p)}` : ''}</div>`).join('')}</div>`;
  }
  return `${seg}${vYendo()}${vLesSeg()}${vVacStaff()}${vQdq()}${vEvoStaff()}
    ${vConstantes(lista.map(x => x.p), rachaDe)}${vKudosRank()}
    <div class="card">${(n => n ? `<p class="muted pj-n">Puntaje calculado sobre ${n === 1 ? '1 entreno' : n + ' entrenos'} de las últimas 4 semanas${n < 4 ? '. Con tan pocos, todavía diferencia poco' : ''}</p>` : '')((lista.find(x => conDatos(x.s)) || { s: {} }).s.ses)}${lista.map(fila).join('') || vacio(ICON.equipo, S.filtro === 'Forwards' || S.filtro === 'Backs' ? 'Nadie cargó su puesto todavía.' : 'No hay jugadores aprobados todavía.')}</div>
    <p class="muted">Verde 75-100: para jugar · Amarillo 50-74: en el límite · Rojo 0-49: no llega.</p>`;
}
/* Los más constantes: % de asistencia (presente+tarde / sesiones válidas cargadas) en 4 semanas, mínimo 3 sesiones.
   Solo el top 5 (y tu puesto si calificás): nunca se lista a los peores, y 0% no entra */
function vConstantes(ps, rachaDe) {
  const h = hastaR(), ses = sesionesValidas(h).filter(e => e.fecha >= masDias(h, -28));
  const tabla = ses.length < 3 ? [] : ps.filter(juegaP).map(p => ({ p, pct: Math.round(100 * ses.filter(e => PRES(estDe(e.id, p.id))).length / ses.length) }))
    .filter(x => x.pct > 0).sort((a, b) => b.pct - a.pct || rachaDe(b.p) - rachaDe(a.p) || a.p.nombre.localeCompare(b.p.nombre, 'es'));
  if (!tabla.length) return `<div class="card const"><h2>Los más constantes</h2><p class="muted" style="margin:0">${ses.length < 3 ? 'Se arma con 3 entrenos cargados' : 'Todavía nadie sumó asistencias en las últimas 4 semanas'}</p></div>`;
  const li = (x, i) => `<li${x.p.id === S.me.id ? ' class="yo"' : ''}><b>${i + 1}</b>${av(x.p.id, 'av sm')}<span class="sp">${esc(x.p.nombre)}</span><b>${x.pct}%</b></li>`;
  const yo = tabla.findIndex(x => x.p.id === S.me.id);
  return `<div class="card const"><h2>Los más constantes</h2><p class="muted" style="margin:0 0 6px">Asistencia de las últimas 4 semanas</p><ol>${tabla.slice(0, 5).map(li).join('')}</ol>
    ${yo >= 5 ? `<p class="yop">Vos: puesto ${yo + 1} · ${tabla[yo].pct}%</p>` : ''}</div>`;
}
/* Puntos de iSquad por nombre: todas las palabras del nombre en la app tienen que estar en el de iSquad */
const normN = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/\s+/).filter(w => w.length > 1);
function puntosDe(p) {
  const mio = normN(p.nombre); if (mio.length < 2) return null;
  const c = ((S.d.torneo || {}).goleadores || []).filter(g => { const w = normN(g.nombre); return mio.every(x => w.includes(x)); });
  return c.length === 1 && c[0].pj ? c[0] : null;
}
function anotadoresModal() {
  modal('Actualizar anotadores', `<ol class="muted" style="padding-left:18px"><li>Abrí la <a href="https://resultadosrugby.isquad.es/maqueta/#v=goleadoras&t=9999&am=0&s=1&se=0&temp=2627&cat=0&comp=418&id=1301&gq=Rugby+Club+Ponent" target="_blank" rel="noopener">página de anotadores en iSquad</a>.</li><li>Seleccioná todo (Ctrl+A o mantené apretado en el celu) y copiá.</li><li>Pegalo acá abajo.</li></ol>
    <textarea class="f" id="anotTxt" rows="8" placeholder="Pegá acá el texto de la página"></textarea><button class="btn" style="width:100%" data-act="guardarAnot">Guardar</button>`);
}
function leerAnotadores(txt) {
  const l = txt.split('\n').map(x => x.trim()).filter(Boolean), out = [], vistos = new Set();
  l.forEach((x, i) => { if (x === 'Rugby Club Ponent' && l[i - 1] === 'RC' && /^\d+$/.test(l[i + 1] || '') && /^\d+$/.test(l[i + 2] || '') && !vistos.has(l[i - 2])) {
    vistos.add(l[i - 2]); out.push({ nombre: l[i - 2], puntos: +l[i + 1], pj: +l[i + 2] }); } });
  return out.sort((a, b) => b.puntos - a.puntos);
}
/* r41h: lo mismo que se ve al tocar tu nombre en Equipo, reutilizado en 'Ver perfil' → Mi ficha */
/* r42: el perfil es una sola tarjeta con secciones. La usan 'Ver perfil' (Inicio) y la ficha de Equipo */
const pfSec = (t, nota, cuerpo, cls = '') => `<section class="pf-s${cls ? ' ' + cls : ''}">${t ? `<div class="pf-h"><h3>${t}</h3>${nota ? `<span>${nota}</span>` : ''}</div>` : ''}${cuerpo}</section>`;
const heroPuntaje = (p, s) => !!s && !s.lesionado && !sinDatos(s) && !partidoHoy(); // ¿el hero ya muestra número y desglose?
const idsInsig = () => Object.keys(INSIG).filter(id => !(id === 'reconocido' && !S.d.kudosOk) && !(id === 'anotador' && !S.d.convocados.some(c => 'puntos' in c)));
/* En tu perfil, el puntaje va solo si el hero no lo está mostrando (lesionado, sin entrenos o día de partido) */
function secPuntaje(p, enInicio) {
  if (!enInicio) return pfSec('', '', bloquePuntaje(p));
  const s = puntaje(p);
  if (heroPuntaje(p, s)) return '';
  return pfSec('Puntaje', '', s.lesionado ? `<p class="pf-n">${LES_CONV}</p>` : sinDatos(s) ? desglose(s) : bloquePuntaje(p, true));
}
function secInsignias(p) {
  const h = hastaR(), ins = insignias(p, h), propia = p.id === S.me.id;
  if (!ins.length && !propia) return '';
  return pfSec('Insignias', `${ins.length} de ${idsInsig().length}`, `${ins.length ? filaIns(ins) : '<p class="pf-n">Tu primera insignia llega con tu primer entreno.</p>'}${propia ? vAlbum(p, ins, h, true) : ''}`);
}
function secMaterial(p) {
  const ob = S.d.recursos.filter(r => r.obligatorio);
  if (!ob.length) return pfSec('Material obligatorio', '', '<p class="pf-n">No hay material obligatorio.</p>');
  const est = ob.map(r => { const v = S.d.vistos.find(x => x.recurso_id === r.id && x.jugador_id === p.id), t = (r.preguntas || []).length;
    return { r, ok: !!v && (!t || !!v.test_ok), txt: !v ? (p.id === S.me.id ? 'Sin ver' : 'No lo vio') : t && !v.test_ok ? 'Test pendiente' : 'Completo' }; });
  const n = est.filter(x => x.ok).length, todo = n === ob.length;
  return `<details class="pf-s pf-d"${todo ? '' : ' open'}><summary><h3>Material obligatorio</h3><span class="pf-c${todo ? ' ok' : ''}">${n} de ${ob.length}${todo ? ' ✓' : ''}</span></summary>
    <div class="pf-b">${est.map(x => `<div class="pf-f"><span class="sp">${esc(x.r.titulo)}</span><span class="pill ${x.ok ? 'pf-ok' : 'pend'}">${x.txt}</span></div>`).join('')}</div></details>`;
}
/* v3-21: cada jugador marca su propia lesión (las reglas lo piden); el alta la da el staff */
/* r47: fecha de vuelta que el jugador aceptó mostrar. '' si no la habilitó o ya pasó */
const vuelveTxt = p => { const v = p.lesionado && (S.d.vueltas || []).find(x => x.jugador_id === p.id)?.vuelta; return v && v >= hoy() ? `<small class="muted vuelve">vuelve ~${v.slice(8, 10)}/${v.slice(5, 7)}</small>` : ''; };
function secLesion(p) {
  if (!p.lesionado) return pfSec('', '', '<div class="pf-f pf-les"><span class="sp"><b>¿Te lesionaste?</b><small>Marcalo con la fecha en que creés que volvés.</small></span><button class="btn ghost sm" data-act="lesionMia">Marcar lesión</button></div>');
  const x = parteDe(p.id);
  return pfSec('Lesión', x ? 'Desde el ' + fechaCorta(x.desde) : '', `${x ? `<p style="margin:0"><b>${esc(x.zona)}</b>${x.vuelta_est ? ` · vuelta estimada ${fechaCorta(x.vuelta_est)}` : ''}</p>${x.nota ? `<p class="pf-n" style="margin-top:4px;white-space:pre-wrap">${esc(x.nota)}</p>` : ''}` : ''}<p class="pf-n" style="margin-top:6px">Cuando estés para volver, avisale al entrenador: el alta la da el staff.</p>${x?.vuelta_est ? `<label class="pf-f"><span class="sp">Que el plantel vea cuándo vuelvo<small>Opcional. Se ve solo la fecha, nunca qué te pasó.</small></span><input type="checkbox" data-vueltapub${x.publica ? ' checked' : ''}></label>` : ''}`);
}
/* extra: secciones propias de cada pantalla (tu perfil: editar y cuenta) */
function fichaComun(p, enInicio) {
  const j = juegaP(p);
  return `<div class="card pf">${j ? secPuntaje(p, enInicio) : ''}${enInicio && j ? pfSec('Para mejorar esta semana', p.feedback && p.feedback_at ? fechaLarga(p.feedback_at) : '', p.feedback ? `<p class="pf-fb">${esc(p.feedback)}</p>` : '<p class="pf-n">Todavía no hay devolución del entrenador.</p>') : ''}${enInicio && j ? secLesion(p) : ''}
    ${vTemporada(p)}${j ? secInsignias(p) : ''}${j && S.d.kudosOk ? vKudosRec(p, p.id === S.me.id) : ''}${j && enInicio ? pfSec('Puesto y experiencia', '', puestoFilas(p, 'Principal') + aniosFila(p)) : j && !esStaff() && p.puesto ? pfSec('Puesto', '', `<p class="pf-n"><b>${puestoTxt(p)}</b></p>`) : ''}${secFisico(p, enInicio)}${secEvo(p)}${j || !enInicio ? secMaterial(p) : ''}${enInicio ? secCuenta(p) : ''}</div>`;
}
function fichaModal(id) {
  const p = S.d.perfiles.find(x => x.id === id); if (!p) return;
  const tj = S.d.tarjetas.filter(t => t.jugador_id === id);
  const verFeedback = esStaff() || id === S.me.id;
  modal(p.nombre, `${S.d.fotos[id] ? `<img class="fotoG" src="${S.d.fotos[id]}" alt="">` : ''}${fichaComun(p)}
    ${verFeedback ? `<div class="card"><h2>Para mejorar esta semana</h2><div id="fbBox" data-j="${id}"><p class="muted" style="margin:0">Cargando…</p></div></div>` : ''}
    ${esStaff() ? `<div class="card"><h2>Estado</h2><div class="row"><span class="sp">${p.lesionado ? LES_CONV : 'Disponible'}</span><button class="btn ghost sm" data-act="lesion" data-j="${id}">${p.lesionado ? 'Marcar recuperado' : 'Marcar lesionado'}</button></div>
      ${(pt => pt ? `<p class="muted" style="margin:8px 0 0">${esc([pt.zona, 'desde ' + fechaCorta(pt.desde), pt.vuelta_est ? 'vuelve ' + fechaCorta(pt.vuelta_est) : ''].filter(Boolean).join(' · '))}${pt.creado_por === id ? ' · lo cargó el jugador' : ''}</p>${pt.nota ? `<p style="margin:4px 0 0;white-space:pre-wrap">${esc(pt.nota)}</p>` : ''}` : '')(parteDe(id))}
      <div class="row" style="margin-top:10px"><span class="sp">Equipo</span><select class="f" style="width:auto;margin:0" data-equipo="${id}" aria-label="Equipo de ${esc(p.nombre)}"><option ${p.equipo === 'DHB' ? 'selected' : ''}>DHB</option><option ${p.equipo === 'Regional' ? 'selected' : ''}>Regional</option></select></div>${juegaP(p) ? puestoFilas(p) + aniosFila(p) : ''}</div>
    <div class="card"><h2>Tarjetas</h2>${tj.map(t => `<div class="li"><span class="pill ${t.tipo === 'roja' ? 'pend' : 'sello'}">${t.tipo}</span><span class="sp">${fechaLarga(t.fecha)}</span><button class="btn ghost sm" data-act="borrarTarjeta" data-id="${t.id}">Borrar</button></div>`).join('') || '<p class="muted">Sin tarjetas.</p>'}
      <div class="row" style="margin-top:8px"><button class="btn sm" style="background:var(--amb);color:#201600" data-act="tarjeta" data-tipo="amarilla" data-j="${id}">+ Amarilla</button><button class="btn sm red" data-act="tarjeta" data-tipo="roja" data-j="${id}">+ Roja</button></div></div>` : ''}`);
  if (verFeedback) cargarFeedback(id);
  if (id === S.me.id || esStaff()) cargarRm(id);
}
/* ===== R6: historial de RM (tabla rm_hist, lazy: solo al abrir la ficha, cacheado en S.rmHist) ===== */
const RM = [['rm_banca', 'banca', 'Banca'], ['rm_sentadilla', 'sentadilla', 'Sentadilla'], ['rm_muerto', 'muerto', 'Peso muerto']];
const coma = (n, d = 0) => (+n).toFixed(d).replace('.', ',').replace(/,0+$/, '');
async function cargarRm(id) {
  if (!S.rmHist[id]) {
    let r; try { r = await sb.from('rm_hist').select('ejercicio,kg,created_at').eq('jugador_id', id).order('created_at'); } catch (e) { r = { error: e }; }
    if (r.error) { console.warn('rm_hist', r.error); return; }
    S.rmHist[id] = r.data || [];
  }
  const p = S.d.perfiles.find(x => x.id === id);
  if (p) document.querySelectorAll('.rmbox').forEach(b => { if (b.dataset.j === id) b.innerHTML = vRmHist(p); });
}
const spark = xs => { const mn = Math.min(...xs), mx = Math.max(...xs), W = 80, H = 24, pad = 3;
  const pts = xs.map((v, i) => [pad + i * (W - 2 * pad) / (xs.length - 1), mx === mn ? H / 2 : H - pad - (v - mn) * (H - 2 * pad) / (mx - mn)]);
  const [lx, ly] = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${pts.map(q => q.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" style="stroke:var(--grn)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3" style="fill:var(--lime);stroke:var(--grn)" stroke-width="1"/></svg>`; };
/* Una fila por levantamiento: marca actual a la derecha; mejor marca, RM/peso y curva solo para vos y el staff (llegan con cargarRm) */
function vRmHist(p) {
  const det = p.id === S.me.id || esStaff(), h = det && S.rmHist[p.id] || [];
  return RM.map(([k, ej, t]) => {
    const xs = h.filter(x => x.ejercicio === ej).map(x => +x.kg), act = tieneDato(p[k]) ? +p[k] : null, mejor = Math.max(act || 0, ...xs);
    const sub = det && mejor > 0 ? [mejor > (act || 0) ? `Mejor marca ${coma(mejor, 1)} kg` : 'Mejor marca', tieneDato(p.peso) && +p.peso > 0 ? `RM/peso ${coma(mejor / p.peso, 2)}x` : ''].filter(Boolean).map(x => `<span>${x}</span>`).join(' ') : '';
    return `<div class="pf-f"><div class="sp"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div>${xs.length >= 2 ? spark(xs) : ''}<b class="pf-kg">${act == null ? '—' : `${coma(act, 1)}<i>kg</i>`}</b></div>`;
  }).join('');
}
function secFisico(p, editar) {
  const campos = p.id === S.me.id || esStaff() || p.peso_publico ? FISICO : FISICO.filter(([k]) => k !== 'peso'); // v3-18
  const med = campos.filter(([k]) => k === 'altura' || k === 'peso');
  const ver = campos.some(([k]) => tieneDato(p[k])) ? `<div class="pf-t" style="--c:${med.length}">${med.map(([k, t, u]) => `<div><b>${tieneDato(p[k]) ? `${esc(p[k])}<i>${u}</i>` : '—'}</b><span>${t}</span></div>`).join('')}</div><div class="rmbox" data-j="${p.id}">${vRmHist(p)}</div>`
    : `<p class="pf-n">${editar ? 'Todavía no cargaste tus datos físicos.' : 'Todavía no cargó sus datos físicos.'}</p>`;
  return pfSec('Físico y marcas', '', `<div class="pf-ver">${ver}</div>${editar ? `<details class="perf pf-ed"${S.perfAbierto ? ' open' : ''}><summary aria-label="Editar físico y marcas"><span class="pf-a">Editar</span><span class="pf-z">Cerrar</span></summary>${camposFisico(p)}<button class="btn pf-g" data-act="guardarFisico">Guardar</button></details>` : ''}`, 'pf-fis');
}
function guardarRm(antes, v) {
  const yo = S.me.id, filas = RM.filter(([k]) => v[k] > 0 && +v[k] !== +antes[k]).map(([k, ej]) => ({ jugador_id: yo, ejercicio: ej, kg: v[k] }));
  if (!filas.length) return;
  const h = S.rmHist[yo];
  const recs = h ? filas.filter(f => { const xs = h.filter(x => x.ejercicio === f.ejercicio).map(x => +x.kg); return xs.length && f.kg > Math.max(...xs); }) : [];
  Promise.resolve(sb.from('rm_hist').insert(filas)).then(r => {
    if (r.error) return console.warn('rm_hist', r.error);
    const ahora = new Date(Date.now()).toISOString();
    if (S.rmHist[yo]) S.rmHist[yo].push(...filas.map(f => ({ ejercicio: f.ejercicio, kg: f.kg, created_at: ahora })));
    if (recs.length) { toast('Nuevo récord 🏋️ ' + recs.map(f => `${RM.find(x => x[1] === f.ejercicio)[2]} ${f.kg} kg`).join(' · '), null, 3200, 'rec'); navigator.vibrate?.([10, 40, 10]); }
  }).catch(e => console.warn('rm_hist', e));
}
/* El feedback ya no viaja con los perfiles: se pide solo el propio (o cualquiera si sos staff) por rpc */
async function cargarFeedback(id) {
  const { data, error } = await sb.rpc('mi_feedback', { p: id });
  const box = document.getElementById('fbBox'); if (!box || box.dataset.j !== id) return; // se cerró o se abrió otra ficha
  if (error) { console.warn('mi_feedback', error); box.innerHTML = '<p class="muted" style="margin:0">No se pudo cargar la devolución.</p>'; return; }
  const fb = (data || [])[0] || {};
  box.innerHTML = esStaff() ? `<textarea class="f" id="fb">${esc(fb.feedback || '')}</textarea><button class="btn sm" data-act="feedback" data-j="${id}">Guardar devolución</button>`
    : `<p style="white-space:pre-wrap;margin:0">${esc(fb.feedback || 'Sin devolución todavía.')}</p>`;
}
/* ===== r55: Evolución. Test físico (staff), notas 1-5 del entrenador y del propio jugador, historial de peso y devoluciones.
   Lo ven solo el staff y el propio jugador (RLS v3-29). Se carga al mostrarse (S.evo[id]) */
const TESTS = [['bronco', 'Bronco', -1], ['sprint30', 'Velocidad 30 m', -1], ['flexiones', 'Flexiones', 1]]; // -1: menos es mejor
const HABS = [['tackle', 'Tackle'], ['pase', 'Pase'], ['ruck', 'Ruck'], ['lectura', 'Lectura de juego'], ['actitud', 'Actitud']];
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const tTxt = (k, v) => k === 'bronco' ? mmss(+v) : k === 'sprint30' ? coma(v, 2) + ' s' : String(v);
const tVal = (k, v) => k === 'sprint30' ? `${coma(v, 2)}<i>s</i>` : tTxt(k, v);
const prom = o => HABS.reduce((a, [k]) => a + o[k], 0) / HABS.length;
const signo = (d, dec = 0) => (d > 0 ? '+' : d < 0 ? '−' : '') + coma(Math.abs(d), dec);
const parseT = (k, s) => { s = (s || '').trim(); if (!s) return null;
  if (k === 'bronco') { const m = s.match(/^(\d{1,2})[:.,'](\d{2})$/), v = m ? +m[1] * 60 + +m[2] : /^\d{3}$/.test(s) ? +s : NaN; return v >= 120 && v <= 900 ? v : NaN; }
  if (k === 'sprint30') { const v = +s.replace(',', '.'); return v >= 3 && v <= 9 ? Math.round(v * 100) / 100 : NaN; }
  const v = /^\d{1,3}$/.test(s) ? +s : NaN; return v <= 150 ? v : NaN; };
const verEvo = p => juegaP(p) && (p.id === S.me.id || esStaff());
async function cargarEvo(id, forzar) {
  if (S.evo[id] && !forzar) return; S.evoPend ??= new Set(); if (S.evoPend.has(id)) return; S.evoPend.add(id);
  const q = (t, c, o) => sb.from(t).select(c).eq('jugador_id', id).order(o).order('id');
  let R; try { R = await Promise.all([q('tests_fisicos', 'fecha,bronco,sprint30,flexiones', 'fecha'), q('evaluaciones', 'id,tipo,fecha,tackle,pase,ruck,lectura,actitud,autor', 'fecha'), q('peso_hist', 'kg,created_at', 'created_at'), q('feedback_hist', 'texto,created_at', 'created_at')]); } catch (e) { R = [{ error: e }]; }
  S.evoPend.delete(id);
  const err = R.find(r => r.error); if (err) console.warn('evo', err.error);
  S.evo[id] = err ? { error: true } : { tests: R[0].data || [], ev: R[1].data || [], peso: R[2].data || [], fb: R[3].data || [] };
  const p = S.d.perfiles.find(x => x.id === id); if (p) document.querySelectorAll('.evobox').forEach(b => { if (b.dataset.j === id) b.innerHTML = vEvoCuerpo(p); });
}
function secEvo(p) {
  if (!verEvo(p)) return '';
  if (!S.evo[p.id]) setTimeout(() => cargarEvo(p.id));
  return pfSec('Evolución', '', `<div class="evobox" data-j="${p.id}">${S.evo[p.id] ? vEvoCuerpo(p) : '<p class="pf-n">Cargando…</p>'}</div>`, 'pf-evo');
}
const evoDelta = (d, txt) => `<span class="${d > 0 ? 'evo-up' : d < 0 ? 'evo-dn' : ''}">${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${txt}</span>`;
function vEvoCuerpo(p) {
  const E = S.evo[p.id]; if (!E || E.error) return '<p class="pf-n">No se pudo cargar. Revisá tu conexión.</p>';
  const yo = p.id === S.me.id, out = [];
  const ultT = E.tests[E.tests.length - 1];
  const filasT = TESTS.map(([k, t, dir]) => { const xs = E.tests.filter(x => x[k] != null); if (!xs.length) return '';
    const u = xs[xs.length - 1], a = xs[xs.length - 2], d = a ? (+u[k] - +a[k]) * dir : 0;
    return `<div class="pf-f"><div class="sp"><b>${t}</b><small>${a ? `${evoDelta(d, d > 0 ? 'mejoró' : d < 0 ? 'bajó' : 'igual')} · antes ${tTxt(k, a[k])}` : 'Primera medición'}</small></div>${xs.length >= 2 ? spark(xs.map(x => +x[k] * dir)) : ''}<b class="pf-kg">${tVal(k, u[k])}</b></div>`; }).join('');
  if (filasT) out.push(`<div class="evo-h"><b>Test físico</b><span>${fechaCorta(ultT.fecha)}</span></div>${filasT}`);
  const en = E.ev.filter(x => x.tipo === 'entrenador'), au = E.ev.filter(x => x.tipo === 'auto'), u = en[en.length - 1], a = en[en.length - 2], ua = au[au.length - 1];
  if (u || ua) {
    const filasN = HABS.map(([k, t]) => { const sub = [u && a ? evoDelta(u[k] - a[k], u[k] === a[k] ? 'igual' : signo(u[k] - a[k])) : '', ua ? `${yo ? 'Vos' : 'Él'}: ${ua[k]}` : ''].filter(Boolean).join(' · ');
      return `<div class="pf-f"><div class="sp"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div>${en.length >= 2 ? spark(en.map(x => x[k])) : ''}<b class="pf-kg">${u ? u[k] : '—'}<i>/5</i></b></div>`; }).join('');
    out.push(`<div class="evo-h"><b>Notas del entrenador</b><span>${u ? fechaCorta(u.fecha) : 'Sin notas todavía'}</span></div>${filasN}${u ? `<p class="pf-n evo-pr">Promedio <b>${coma(prom(u), 1)}</b>${a ? ` · antes ${coma(prom(a), 1)}` : ''}${ua ? ` · ${yo ? 'tu' : 'su'} autoevaluación ${coma(prom(ua), 1)}` : ''}</p>` : ''}`);
  }
  if (E.peso.length >= 2) { const x0 = E.peso[0], x1 = E.peso[E.peso.length - 1], d = +x1.kg - +x0.kg;
    out.push(`<div class="pf-f"><div class="sp"><b>Peso</b><small>Era ${coma(x0.kg, 1)} kg el ${(f => f.slice(8, 10) + '/' + f.slice(5, 7))(hoyEn(Date.parse(x0.created_at)))}</small></div>${spark(E.peso.map(x => +x.kg))}<b class="pf-kg">${signo(d, 1)}<i>kg</i></b></div>`); }
  if (!out.length) out.push(`<p class="pf-n">${yo ? 'Todavía no tenés mediciones.' : 'Todavía no tiene mediciones.'} El staff carga el test físico y las notas cada 6 semanas.</p>`);
  if (E.fb.length >= 2) out.push(`<details class="evo-fb"><summary>Devoluciones anteriores (${E.fb.length - 1})</summary>${E.fb.slice(0, -1).reverse().map(x => `<p><small class="muted">${fechaLarga(x.created_at)}</small><br>${esc(x.texto)}</p>`).join('')}</details>`);
  const bt = yo ? `<button class="btn ghost sm" data-act="evoNotas" data-tipo="auto" data-j="${p.id}">Autoevaluarme</button>` : esStaff() ? `<button class="btn ghost sm" data-act="evoNotas" data-tipo="entrenador" data-j="${p.id}">Cargar notas</button><button class="btn ghost sm" data-act="evoTest" data-j="${p.id}">Cargar test</button>` : '';
  return out.join('') + (bt ? `<div class="row evo-b">${bt}</div>` : '');
}
const evoVolver = j => { if (S.evoDesde && j) fichaModal(j); else cerrar(); renderQuieto(); };
function formNotas(id, tipo) {
  const p = S.d.perfiles.find(x => x.id === id); if (!p) return;
  const ed = [...(S.evo[id]?.ev || [])].reverse().find(x => x.tipo === tipo && x.autor === S.me.id && diasEntre(x.fecha, hoy()) <= 7);
  S.evoDesde = $modal.hidden ? null : 'ficha';
  modal(tipo === 'auto' ? 'Autoevaluación' : 'Notas de ' + p.nombre, `<div class="card"><p class="muted" style="margin-top:0">1 flojo · 3 cumple · 5 referente del equipo.${tipo === 'auto' ? ' Lo ven solo vos y el staff.' : ' Las ven solo el staff y el jugador.'}</p>
    ${HABS.map(([k, t]) => `<div class="evo-q" role="radiogroup" aria-label="${t}"><span>${t}</span><div class="evo-o">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="ev_${k}" value="${n}"${ed && ed[k] === n ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div></div>`).join('')}
    ${ed ? `<p class="muted">Editás la del ${fechaCorta(ed.fecha)}.</p>` : ''}<button class="btn" data-act="evoGuardar" data-j="${id}" data-tipo="${tipo}"${ed ? ` data-id="${ed.id}"` : ''}>Guardar</button></div>`);
}
function formTest(ids) {
  const ps = ids.map(i => S.d.perfiles.find(p => p.id === i)).filter(Boolean); if (!ps.length) return toast('No hay jugadores para cargar');
  const uno = ps.length === 1; S.evoDesde = uno && !$modal.hidden ? 'ficha' : null;
  const ph = { bronco: '5:30', sprint30: '4,35', flexiones: '30' }, nm = { bronco: 'Bronco', sprint30: '30 m', flexiones: 'Flexiones' };
  modal(uno ? 'Test físico de ' + ps[0].nombre : 'Test físico del plantel', `<div class="card"><label class="evo-fe"><span>Fecha del test</span><input type="date" class="f" id="evoFecha" value="${hoy()}" max="${hoy()}"></label>
    <p class="muted">Bronco en minutos y segundos (5:30), 30 m en segundos (4,35) y flexiones seguidas. Lo que no midieron, vacío.</p>
    <div class="evo-tg${uno ? ' uno' : ''}">${uno ? '' : '<span></span>'}${TESTS.map(([k]) => `<b>${nm[k]}</b>`).join('')}
    ${ps.map((p, i) => `${uno ? '' : `<span class="nm">${esc(p.nombre)}</span>`}${TESTS.map(([k]) => `<input class="f evo-in" data-j="${p.id}" data-k="${k}" inputmode="${k === 'sprint30' ? 'decimal' : k === 'bronco' ? 'text' : 'numeric'}" autocomplete="off" placeholder="${i ? '' : ph[k]}" aria-label="${nm[k]} de ${esc(p.nombre)}">`).join('')}`).join('')}</div>
    <button class="btn" data-act="evoTestGuardar" style="margin-top:12px">Guardar</button></div>`);
}
/* Staff, en Equipo: quién mejoró y quién se estancó entre las dos últimas mediciones */
async function cargarEvoAll() {
  if (S.evoAllPend) return; S.evoAllPend = true;
  let R; try { R = await Promise.all([sb.from('tests_fisicos').select('jugador_id,fecha,bronco,sprint30,flexiones').order('fecha').order('id'), sb.from('evaluaciones').select('jugador_id,fecha,tackle,pase,ruck,lectura,actitud').eq('tipo', 'entrenador').order('fecha').order('id')]); } catch (e) { R = [{ error: e }]; }
  S.evoAllPend = false; const err = R.find(r => r.error);
  if (err) { console.warn('evoAll', err.error); toast('No se pudo cargar la evolución del plantel'); return; }
  S.evoAll = { tests: R[0].data || [], ev: R[1].data || [] }; renderQuieto();
}
function vEvoStaff() {
  if (!esStaff()) return '';
  const A = S.evoAll, js = jugadores().filter(juegaP);
  if (S.evoStAbierto && !A) setTimeout(cargarEvoAll);
  let res = '', cuerpo = '<p class="muted">Cargando…</p>';
  if (A) {
    const fil = js.map(p => { const en = A.ev.filter(x => x.jugador_id === p.id), br = A.tests.filter(x => x.jugador_id === p.id && x.bronco != null);
      const u = en[en.length - 1], a = en[en.length - 2], b1 = br[br.length - 1], b0 = br[br.length - 2];
      const dn = u && a ? prom(u) - prom(a) : null, db = b1 && b0 ? b0.bronco - b1.bronco : null;
      return { p, u, a, b0, b1, dn, db, medido: !!(u || A.tests.some(x => x.jugador_id === p.id)), clave: dn ?? (db == null ? null : Math.sign(db) * 0.01) }; });
    const med = fil.filter(x => x.medido), cmp = med.filter(x => x.clave != null).sort((a, b) => b.clave - a.clave);
    const fila = x => `<div class="li" data-ficha="${x.p.id}" role="button" tabindex="0" style="cursor:pointer">${av(x.p.id, 'av sm')}<div class="sp"><b>${esc(x.p.nombre)}</b><small class="muted">${[x.dn != null ? `Notas ${coma(prom(x.a), 1)} → ${coma(prom(x.u), 1)}` : '', x.db != null ? `Bronco ${mmss(x.b0.bronco)} → ${mmss(x.b1.bronco)}` : ''].filter(Boolean).join(' · ')}</small></div>${x.dn != null ? `<b class="${x.dn > 0 ? 'evo-up' : x.dn < 0 ? 'evo-dn' : ''}">${signo(x.dn, 1)}</b>` : ''}</div>`;
    const ult = med.filter(x => x.u), habs = ult.length ? HABS.map(([k, t]) => [t, ult.reduce((s, x) => s + x.u[k], 0) / ult.length]).sort((a, b) => a[1] - b[1]) : [];
    const lin = ['Forwards', 'Backs'].map(l => { const xs = ult.filter(x => lineaDe(x.p.id) === l); return xs.length ? `${l} ${coma(xs.reduce((s, x) => s + prom(x.u), 0) / xs.length, 1)}` : ''; }).filter(Boolean).join(' · ');
    const sin = js.filter(p => !med.some(x => x.p === p));
    res = `${med.length} de ${js.length} medidos`;
    cuerpo = !med.length ? '<p class="muted">Todavía no hay mediciones. El primer test se carga con el botón de abajo y las notas desde la ficha de cada jugador.</p>'
      : `${habs.length ? `<p class="pf-n">Promedio de notas${lin ? ': ' + lin : ''}. Lo más flojo del plantel: <b>${habs[0][0]} ${coma(habs[0][1], 1)}</b>, lo mejor: <b>${habs[habs.length - 1][0]} ${coma(habs[habs.length - 1][1], 1)}</b>.</p>` : ''}
        ${cmp.filter(x => x.clave > 0).length ? `<div class="evo-h"><b>Mejoraron</b></div>${cmp.filter(x => x.clave > 0).map(fila).join('')}` : ''}
        ${cmp.filter(x => x.clave <= 0).length ? `<div class="evo-h"><b>Se estancaron o bajaron</b></div>${cmp.filter(x => x.clave <= 0).map(fila).join('')}` : ''}
        ${med.length > cmp.length ? `<p class="pf-n" style="margin-top:8px">Con una sola medición: ${med.length - cmp.length}.</p>` : ''}
        ${sin.length ? `<p class="pf-n" style="margin-top:4px">Sin medir: ${sin.map(p => esc(corto(p.id))).join(', ')}</p>` : ''}`;
  }
  return `<details class="card qdq evost"${S.evoStAbierto ? ' open' : ''}><summary><span class="sp"><b class="perf-t">Evolución del plantel</b><span class="muted perf-r">${res || 'Test físico y notas'}</span></span><i class="perf-ch" aria-hidden="true">›</i></summary>
    <div class="qdq-c">${cuerpo}<div class="row qdq-fin"><button class="btn sm" data-act="evoTestPlantel">Cargar test del plantel</button></div></div></details>`;
}

/* --- Posts --- */
const PIN = c => `<svg class="pin${c ? ' ' + c : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2.5h8l-1.6 6.2L18 12.5H6l3.6-3.8z"/><line x1="12" y1="13" x2="12" y2="21.5"/></svg>`; // R20-III: chincheta (sin emoji)
function vPosts() {
  const me = S.me.id;
  const raiz = S.d.posts.filter(x => !x.parent_id).sort((a, b) => (b.fijado - a.fijado) || b.created_at.localeCompare(a.created_at));
  const resp = id => S.d.posts.filter(x => x.parent_id === id).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const likeBtn = x => { const likes = S.d.likes.filter(l => l.post_id === x.id), mio = likes.some(l => l.jugador_id === me);
    return `<button class="like ${mio ? 'on' : ''}${S.likesPend.has(x.id) ? ' pend' : ''}" data-like="${x.id}" aria-pressed="${mio}" aria-label="Me gusta, ${likes.length}">${mio ? '♥' : '♡'} ${likes.length || ''}</button>`; };
  const borrar = x => x.autor === me || esStaff() ? `<button class="x sm" data-act="borrarPost" data-id="${x.id}" title="Borrar">×</button>` : '';
  const post = x => { const rs = resp(x.id);
    return `<div class="post ${x.fijado ? 'fij' : ''}">${x.fijado ? `<div class="fijtag">${PIN()} Fijado</div>` : ''}<div class="row">${av(x.autor)}<div class="sp"><b>${esc(nombre(x.autor))}</b> <span class="muted">· ${hace(x.created_at)}</span></div>
      ${lidera() ? `<button class="x sm" data-act="fijar" data-id="${x.id}" title="${x.fijado ? 'Desfijar' : 'Fijar'}" aria-label="${x.fijado ? 'Desfijar' : 'Fijar'}" aria-pressed="${!!x.fijado}">${PIN(x.fijado ? '' : 'off')}</button>` : ''}${borrar(x)}</div>
      <p>${esc(x.texto)}</p><div class="row">${likeBtn(x)}<button class="like" data-act="responder" data-id="${x.id}">💬 ${rs.length || ''}</button></div>
      ${rs.length || S.resp === x.id ? `<div class="resps">${rs.map(r => `<div class="resp"><div class="row">${av(r.autor, 'av sm')}<div class="sp"><b>${esc(nombre(r.autor))}</b> <span class="muted">· ${hace(r.created_at)}</span></div>${borrar(r)}</div><p>${esc(r.texto)}</p>${likeBtn(r)}</div>`).join('')}
        ${S.resp === x.id ? `<div class="row"><input class="f sp" id="respTxt" maxlength="500" placeholder="Respondé…" style="margin:0"><button class="btn sm" data-act="enviarResp" data-id="${x.id}">Enviar</button></div>` : ''}</div>` : ''}</div>`; };
  if (S.news === undefined || (S.newsFallo && Date.now() - S.newsFallo > 300000)) cargarNoticias(); // R22-A: reintento a los 5 min si falló
  return `${vNoticias()}<div class="card"><textarea class="f cmpz" id="nuevoPost" rows="1" maxlength="500" placeholder="¿Qué querés contarle al plantel?"></textarea>
    <div class="row"><span class="muted sp">Máximo 500 caracteres. Respeto siempre.</span><button class="btn sm" data-act="publicar">Publicar</button></div></div>
    ${raiz.map(post).join('') || `<div class="card">${vacio(ICON.posts, 'Todavía no hay posts. Arrancá vos.')}</div>`}`;
}

/* Noticias de la Federación Española (API pública de ferugby.es) */
async function cargarNoticias() {
  S.news = null; S.newsFallo = 0; // R22-A: en curso no se vuelve a disparar desde vPosts
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 8000);
  try {
    const r = await fetch('https://ferugby.es/wp-json/wp/v2/posts?per_page=8&_embed=wp:featuredmedia&_fields=date,link,title,_links,_embedded', { signal: ac.signal });
    if (!r.ok) throw new Error('news ' + r.status);
    const d = await r.json();
    const txt = h => { const e = document.createElement('textarea'); e.innerHTML = h; return e.value; };
    S.news = d.map(x => { const m = ((x._embedded || {})['wp:featuredmedia'] || [{}])[0] || {}, sz = (m.media_details || {}).sizes || {};
      return { titulo: txt(x.title.rendered), link: x.link, fecha: x.date, img: (sz.medium_large || sz.large || {}).source_url || m.source_url }; }).filter(x => x.img);
    S.newsFallo = 0;
  } catch { S.news = []; S.newsFallo = Date.now(); } finally { clearTimeout(to); }
  if (S.tab !== 'posts') return;
  const n = $app.querySelector('.news.load');
  if (escribiendoAlgo() && n) n.outerHTML = vNoticias(); // R10-A: escribiendo, solo se cambia el carrusel (cero re-render)
  else render();
}
function vNoticias() {
  if (S.news === null || S.news === undefined) return '<div class="news load"></div>';
  if (!S.news.length) return '';
  return `<div class="news" id="news">${S.news.map((n, i) => `<a class="nw" href="${esc(urlSegura(n.link) || '#')}" target="_blank" rel="noopener noreferrer"><img src="${esc(n.img)}" alt="" loading="${i ? 'lazy' : 'eager'}"><div class="nwt"><span>FEDERACIÓN · ${fechaLarga(n.fecha)}</span><b>${esc(n.titulo)}</b></div></a>`).join('')}</div>
    <div class="dots" id="newsDots">${S.news.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>`;
}
/* El carrusel avanza solo cada 5 s */
setInterval(() => { const b = document.getElementById('news'); // R22-A: no avanza oculto, con reduced-motion ni con el dedo/foco encima
  if (!b || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches || b.matches(':hover, :focus-within')) return;
  const w = b.clientWidth, n = b.children.length, i = Math.round(b.scrollLeft / w);
  b.scrollTo({ left: ((i + 1) % n) * w, behavior: 'smooth' }); }, 5000);
document.addEventListener('scroll', e => { if (e.target.id !== 'news') return; const b = e.target, i = Math.round(b.scrollLeft / b.clientWidth);
  document.querySelectorAll('#newsDots i').forEach((d, k) => d.classList.toggle('on', k === i)); }, true);
// R21-fix1: la grilla pierde el fade al llegar al tope derecho (la última columna es el entreno más reciente)
document.addEventListener('scroll', e => { const g = e.target; if (g.matches?.('.grillaw[data-f], .banco')) fadeGrilla(g); }, true);

/* --- Material --- */
/* R8: festejo una sola vez por sección completa y por uid. La primera vez solo guarda (mismo patrón que celebrar()) */
const MAT = 'ponent_mat_v1';
function celebrarMat(completas, sec) {
  const uid = S.me.id; let prev = null; try { prev = JSON.parse(localStorage.getItem(MAT)); } catch {}
  const base = prev && prev.uid === uid ? (prev.secciones || []) : null;
  try { localStorage.setItem(MAT, JSON.stringify({ uid, secciones: [...new Set([...(base || []), ...completas])] })); } catch {}
  if (!base) return;
  const nuevas = completas.filter(k => !base.includes(k)); if (!nuevas.length) return;
  setTimeout(() => { toast(`¡Completaste ${sec[nuevas[0]]}! 🏉`); navigator.vibrate?.(20); }, 0);
}
/* Vistos del usuario: de una sección (k) o de las tres juntas. Lo usan Material y 'Tu bloque' */
function contarVistos(k) { const me = S.me.id, rs = S.d.recursos.filter(r => k ? r.seccion === k : ['jugada', 'recurso', 'partido'].includes(r.seccion));
  return { x: rs.filter(r => S.d.vistos.some(v => v.recurso_id === r.id && v.jugador_id === me)).length, y: rs.length }; }
/* R27-III (V27-1): 'NN resto' → número gigante + resto en lima; si no matchea, el poster de siempre */
function poster(r) {
  const m = /^(\d{1,3})(?:\s+(.+))?$/.exec(r.titulo.trim());
  return m ? `<i aria-hidden="true">▶</i><b class="vnum">${m[1]}</b>${m[2] ? ` <span class="vrest">${esc(m[2])}</span>` : ''}` : `<i aria-hidden="true">▶</i>${esc(r.titulo)}`;
}
/* Pedido 5: puntos clave de cada jugada (recursos.detalle, una línea = un punto; lo edita el staff) */
const detLineas = d => String(d || '').split('\n').map(x => x.replace(/^[\s•\-·*]+/, '').trim()).filter(Boolean);
function detPuntos(r) { const l = detLineas(r.detalle); return l.length ? `<ul class="det-pts">${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''; }
/* Cada jugada se despliega por separado (pedido de Nico 14/12); el estado queda en el celular */
const JUGAB_K = 'ponent_jugab';
function jugAb() { if (!S.jugAb) { let a = []; try { a = JSON.parse(localStorage.getItem(JUGAB_K) || '[]'); } catch {} S.jugAb = new Set(Array.isArray(a) ? a : []); } return S.jugAb; }
function jugAbGuardar() { try { localStorage.setItem(JUGAB_K, JSON.stringify([...jugAb()])); } catch {} }
function vMaterial() {
  const sec = { jugada: 'Jugadas grabadas', recurso: 'Recursos generales', partido: 'Partidos' };
  const me = S.me.id, total = jugadores().length;
  const item = r => {
    const v = S.d.vistos.find(x => x.recurso_id === r.id && x.jugador_id === me);
    const nq = (r.preguntas || []).length;
    const vistosN = S.d.vistos.filter(x => x.recurso_id === r.id && jugadores().some(j => j.id === x.jugador_id)).length;
    const abrir = r.url === '#codigos' ? '<button class="btn ghost sm" data-act="codigos">Abrir libro</button>' : urlSegura(r.url) ? `<a class="btn ghost sm" href="${esc(urlSegura(r.url))}" target="_blank" rel="noopener noreferrer">Abrir</a>` : '';
    if (r.video) return `<details class="vid jd" id="rec-${r.id}" data-id="${r.id}"${jugAb().has(r.id) ? ' open' : ''}><summary class="vidh"><b>${esc(r.titulo)}</b><span class="jd-r">${r.obligatorio ? '<span class="pill pend">Obligatorio</span>' : ''}${v ? '<span class="jd-ok" aria-label="Visto">✓</span>' : ''}<i class="jd-ch" aria-hidden="true">›</i></span></summary>${detPuntos(r)}
      ${S.d.videos[r.id] ? `<div class="vbox"><video src="${S.d.videos[r.id]}" loop muted playsinline preload="none"></video><button class="vplay" data-act="playVid" aria-label="Reproducir ${esc(r.titulo)}">${poster(r)}</button></div>` : '<p class="muted">No se pudo cargar el video.</p>'}
      <div class="acts">${v ? '<span class="pill sello">✓ Visto</span>' : `<button class="btn sm" data-act="visto" data-id="${r.id}">Marcar visto</button>`}
      ${nq ? (v && v.test_ok ? '<span class="pill sello">✓ Test aprobado</span>' : `<button class="btn sm lime" data-act="test" data-id="${r.id}">Hacer test</button>`) : ''}${v && nq && !S.sinRevision ? `<button class="btn ghost sm" data-act="verTest" data-id="${r.id}">Ver respuestas</button>` : ''}
      ${lidera() ? `<button class="btn ghost sm" data-act="detEditar" data-id="${r.id}">${r.detalle ? 'Editar puntos' : '+ Puntos clave'}</button>` : ''}${esStaff() ? `<button class="btn ghost sm" data-act="quienes" data-id="${r.id}">Lo vieron ${vistosN}/${total}</button><button class="btn ghost sm" data-act="borrarRec" data-id="${r.id}">Borrar</button>` : ''}</div></details>`;
    return `<div class="res" id="rec-${r.id}"><div class="th">${r.seccion === 'recurso' ? '▤' : '▶'}</div><div class="sp"><b>${esc(r.titulo)}</b> ${r.obligatorio ? '<span class="pill pend">Obligatorio</span>' : ''}
      ${detPuntos(r)}
      <div class="acts">${abrir}
      ${v ? '<span class="pill sello">✓ Visto</span>' : `<button class="btn sm" data-act="visto" data-id="${r.id}">Marcar visto</button>`}
      ${nq ? (v && v.test_ok ? '<span class="pill sello">✓ Test aprobado</span>' : `<button class="btn sm lime" data-act="test" data-id="${r.id}">Hacer test</button>`) : ''}${v && nq && !S.sinRevision ? `<button class="btn ghost sm" data-act="verTest" data-id="${r.id}">Ver respuestas</button>` : ''}
      ${lidera() ? `<button class="btn ghost sm" data-act="detEditar" data-id="${r.id}">${r.detalle ? 'Editar puntos' : '+ Puntos clave'}</button>` : ''}${esStaff() ? `<button class="btn ghost sm" data-act="quienes" data-id="${r.id}">Lo vieron ${vistosN}/${total}</button><button class="btn ghost sm" data-act="borrarRec" data-id="${r.id}">Borrar</button>` : ''}</div></div></div>`;
  };
  const completas = [], ms = matSecEstado();
  /* R35-II: cada sección se pliega; cerrada por defecto salvo que tenga algo pendiente (entonces arranca abierta aunque se haya guardado cerrada) */
  const plegable = (k, t, res, np, cuerpo) => { const ab = np > 0 || !!ms[k];
    return `<div class="card" data-sec="${k}"><button class="sec-h" data-act="matSec" data-k="${k}" aria-expanded="${ab}" aria-controls="ms-${k}"><span class="sec-t">${t}</span><span class="sec-r">${np ? `<span class="ms-pend">● ${np} pendiente${np === 1 ? '' : 's'}</span>` : `<span class="sec-res">${res}</span>`}<svg class="sec-chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button><div id="ms-${k}" class="sec-b"${ab ? '' : ' hidden'}>${cuerpo}</div></div>`; };
  const nMan = rolesManual(S.me).length;
  const html = `${plegable('reglas', 'Reglas', `Versión ${S.d.regla ? S.d.regla.version : '—'} · aceptada`, 0, `<div class="li"><span class="sp">Reglas del club</span><button class="btn ghost sm" data-act="verReglas">Ver</button></div>`)}
    ${plegable('manual', 'Manual de uso', `${nMan} manual${nMan === 1 ? '' : 'es'}`, 0, rolesManual(S.me).map(r => `<div class="li"><span class="sp">${TIT_MANUAL[r]}</span><button class="btn ghost sm" data-act="verManual" data-rol="${r}">Ver</button></div>`).join(''))}
    <div class="card codcard" data-act="codigos" role="button" tabindex="0"><div><h2 style="margin:0">Libro de códigos</h2><p class="muted" style="margin:4px 0 0">${(n => n === 0 ? 'Todavía sin códigos' : n + ' código' + (n === 1 ? '' : 's') + ' · ataque, defensa, sectores y pie')(S.d.codigos.length)}</p></div><span class="go">›</span></div>
    ${esStaff() ? '<button class="btn" style="width:100%;margin-bottom:12px" data-act="nuevoRec">+ Agregar material</button>' : ''}
    ${Object.entries(sec).map(([k, t]) => { const rs = S.d.recursos.filter(r => r.seccion === k);
      const { x, y } = contarVistos(k), falta = y - x;
      if (y && !falta) completas.push(k);
      const prog = y ? `<div class="mat-prog"><div class="row"><b class="sp">Vistos ${x}/${y}</b>${falta ? '' : '<span class="pill mat-ok">✓ Sección completa</span>'}</div>
        <div class="mat-bar" role="progressbar" aria-label="Vistos en ${esc(t)}" aria-valuemin="0" aria-valuemax="${y}" aria-valuenow="${x}"><i style="width:${Math.round(x / y * 100)}%"></i></div>
        ${falta && falta <= 2 ? `<p class="muted">Te ${falta === 1 ? 'falta' : 'faltan'} ${falta} para completar ${esc(t.toLowerCase())}</p>` : ''}</div>` : '';
      const grupos = [...new Set(rs.map(r => r.grupo || ''))].sort((a, b) => (a === '') - (b === '') || a.localeCompare(b, 'es', { numeric: true }));
      const cuerpo = grupos.map(g => { const del = rs.filter(r => (r.grupo || '') === g).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es', { numeric: true }));
        return `${g ? `<h3 class="grp">${esc(g)}</h3>` : ''}<div class="${del.some(r => r.video) ? 'vids' : ''}">${del.map(item).join('')}</div>`; }).join('');
      return plegable(k, t, !rs.length ? 'Vacía' : y && !falta ? '✓ Completa' : `Vistos ${x}/${y}`, rs.filter(r => pendRec(r)).length, `${prog}${cuerpo || vacio(ICON.material, 'Todavía no hay nada cargado.')}`); }).join('')}`;
  celebrarMat(completas, sec);
  return html;
}
/* R35-II: secciones abiertas de Material, por usuario (ponent_matsec:<uid>, no se borra al salir) */
function matSecEstado() { if (!S.matSec) { let o = {}; try { o = JSON.parse(localStorage.getItem('ponent_matsec:' + S.me.id)) || {}; } catch {} S.matSec = o; } return S.matSec; }
function matSecPoner(k, v) { matSecEstado()[k] = v; try { localStorage.setItem('ponent_matsec:' + S.me.id, JSON.stringify(S.matSec)); } catch {} }
/* Libro de códigos con buscador */
function codigosModal() {
  const bloques = [...new Set(S.d.codigos.map(c => c.bloque))];
  modal('Libro de códigos', `<input class="f" id="codBuscar" type="search" placeholder="Buscar: Negro, Patriki, 900…" autocomplete="off">
    ${bloques.map(b => `<div class="codblk"><h3 class="grp">${esc(b)}</h3>${S.d.codigos.filter(c => c.bloque === b).map(c => `<div class="cod" data-q="${esc((c.nombre + ' ' + c.detalle).toLowerCase())}"><b>${esc(c.nombre)}</b><p>${esc(c.detalle)}</p></div>`).join('')}</div>`).join('')}
    <p class="muted" id="codNada" hidden>No hay códigos con esa búsqueda.</p>`);
  const sinTilde = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  document.getElementById('codBuscar').oninput = e => { const q = sinTilde(e.target.value.trim().toLowerCase()); let n = 0;
    $modal.querySelectorAll('.cod').forEach(c => { const ok = !q || sinTilde(c.dataset.q).includes(q); c.hidden = !ok; n += ok; });
    $modal.querySelectorAll('.codblk').forEach(b => b.hidden = ![...b.querySelectorAll('.cod')].some(c => !c.hidden));
    document.getElementById('codNada').hidden = n > 0; };
}
function nuevoRecModal() {
  const q = i => `<div class="card"><label class="f">Pregunta ${i + 1}</label><input class="f" id="q${i}">
    ${[0, 1, 2].map(o => `<div class="row"><input type="radio" name="c${i}" value="${o}" ${o === 0 ? 'checked' : ''}><input class="f" style="margin:3px 0" id="q${i}o${o}" placeholder="Opción ${o + 1}"></div>`).join('')}<p class="muted" style="margin:4px 0 0">Marcá con el círculo la respuesta correcta.</p></div>`;
  modal('Agregar material', `<label class="f">Título</label><input class="f" id="rTit">
    <label class="f">Detalle (opcional)</label><input class="f" id="rDet">
    <label class="f">Sección</label><select class="f" id="rSec"><option value="jugada">Jugadas grabadas</option><option value="recurso">Recursos generales</option><option value="partido">Partidos</option></select>
    <label class="f">Videos desde el celu o la compu (uno o varios, máx. 50 MB c/u)</label><input class="f" type="file" id="rVid" accept="video/*" multiple>
    <label class="f">Grupo (opcional, ej. Line forwards · Rojo)</label><input class="f" id="rGrupo" placeholder="Si subís varios, el nombre de cada archivo es el título">
    <label class="f">…o un link (YouTube no listado o documento)</label><input class="f" id="rUrl" placeholder="https://youtu.be/…">
    <label class="row" style="margin-bottom:10px"><input type="checkbox" id="rOb"> Obligatorio (cuenta para el sello Jugador Aplicado)</label>
    <p class="muted">Test opcional: completá las 3 preguntas para que el material tenga test. Se aprueba con 3 de 3.</p>${[0, 1, 2].map(q).join('')}
    <button class="btn" style="width:100%" data-act="guardarRec">Guardar</button>`);
}
/* R27-II: revisión del test (mi_test). La correcta solo llega si aprobó o si mira el staff. Devuelve false si no se pudo abrir */
async function revisarModal(id, jug, desdeTest) {
  const r = S.d.recursos.find(x => x.id === id); if (!r) return false;
  const otro = jug && jug !== S.me.id ? S.d.perfiles.find(p => p.id === jug) : null;
  let res; try { res = await sb.rpc('mi_test', { p_recurso: id, p_jugador: otro ? jug : null }); } catch (e) { res = { error: e }; }
  if (res.error) {
    if (res.error.code === 'PGRST202' || res.status === 404) { S.sinRevision = true; if (!desdeTest) { toast('Todavía no está activo'); renderQuieto(); } return false; }
    console.warn('mi_test', res.error); if (!desdeTest) toast(esErrRed(res.error.message || String(res.error)) ? TXT_RED_G : 'No se pudo abrir la revisión'); return false;
  }
  const d = res.data || {}, c = Array.isArray(d.correctas) ? d.correctas : null, qs = r.preguntas || [], n = d.intentos || 0;
  const preg = (q, i, resp, ok) => `<div class="rv-q${ok == null ? '' : ok ? ' ok' : ' mal'}"><p>${i + 1}. ${esc(q.q)}${ok == null ? '' : ok ? ' <b class="rv-t">✓ Bien</b>' : ' <b class="rv-t">✗ Mal</b>'}</p>${(q.opciones || []).map((o, j) => { const tuya = resp && resp[i] === j, corr = c && c[i] === j;
    return `<div class="rv-o${tuya ? ' tuya' : ''}${corr ? ' corr' : ''}">${esc(o)}${tuya ? ' <small>Tu respuesta</small>' : ''}${corr ? ' <small class="rv-c">✓ Correcta</small>' : ''}</div>`; }).join('')}</div>`;
  const cta = otro ? '' : `<button class="btn lime" style="width:100%" data-act="test" data-id="${id}">Volver a intentarlo</button>`;
  const bien = Array.isArray(d.bien) ? d.bien : [];
  let html;
  if (!n && !d.aprobado) html = `<p class="muted">${otro ? 'Todavía no hizo el test.' : 'Todavía no hiciste el test.'}</p>${cta}`;
  else if (!n) html = `<p class="muted">${otro ? 'Lo hizo' : 'Lo hiciste'} antes de que guardáramos las respuestas: acá están las correctas.</p>${qs.map((q, i) => preg(q, i, null, null)).join('')}`;
  else {
    const mal = d.ult_mal && c && d.aprobado ? qs.map((q, i) => d.ult_mal[i] !== c[i] ? preg(q, i, d.ult_mal, false) : '').join('') : '';
    html = `<p class="muted">${d.aprobado ? '✓ Aprobado' : 'Todavía no aprobado'} · ${n} ${n === 1 ? 'intento' : 'intentos'}. ${d.aprobado ? 'Tu último envío:' : 'Así te fue en el último:'}</p>
      ${qs.map((q, i) => preg(q, i, d.ult, bien[i] ?? null)).join('')}
      ${mal ? `<h3 class="rv-h">Donde te equivocaste antes</h3>${mal}` : ''}${d.aprobado ? '' : cta}`;
  }
  modal((otro ? otro.nombre + ' · ' : 'Revisá tu test · ') + r.titulo, html);
  return true;
}
function testModal(id) {
  const r = S.d.recursos.find(x => x.id === id);
  modal('Test: ' + r.titulo, `${r.preguntas.map((q, i) => `<div class="q"><p>${i + 1}. ${esc(q.q)}</p>${q.opciones.map((o, j) => `<label><input type="radio" name="t${i}" value="${j}"> ${esc(o)}</label>`).join('')}</div>`).join('')}
    <button class="btn lime" style="width:100%" data-act="enviarTest" data-id="${id}">Enviar respuestas</button>`);
}

/* --- R7: Torneo "modo estadio" (todo sale de S.d.torneo, cero queries) --- */
const NO_INI = new Set(['club', 'rugby', 'rc', 'de', 'del', 'el', 'la', 'xv', 'vpc', 'cf', 'ue']);
const iniciales = n => { const w = String(n || '').split(/\s+/).filter(x => x && !NO_INI.has(x.toLowerCase())); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || String(n || '??')).slice(0, 2)).toUpperCase(); };
const partidoHoy = (t = S.d.torneo) => (t?.fixture || []).find(m => m.fecha.slice(0, 10) === hoy()); // R15-II
const proxPartido = (t = S.d.torneo) => (t?.fixture || []).find(m => m.gl == null && m.fecha.slice(0, 10) >= hoy());
function infoProx(m) {
  const f = m.fecha.slice(0, 10), loc = m.local.includes('Ponent'), d = new Date(f + 'T12:00:00');
  return { loc, rival: loc ? m.visitante : m.local, hora: m.fecha.length > 10 ? esc(m.fecha.slice(11, 16)) : '', campo: m.campo, // R19-II: hora escapada (va cruda a innerHTML en hero/etiqueta)
    dias: Math.round((d - new Date(hoy() + 'T12:00:00')) / 864e5), dia: `${DIAS_C[d.getDay()]} ${d.getDate()}` };
}
/* R19-III: 'Agendalo' · el partido al calendario del celular con un .ics armado en el cliente (cero red). Función pura */
function icsPartido(m, ahora = new Date()) {
  const f = m.fecha.slice(0, 10), hh = m.fecha.slice(11, 16), conHora = !!hh && hh !== '00:00';
  const loc = String(m.local).includes('Ponent'), rival = loc ? m.visitante : m.local, [y, mo, d] = f.split('-').map(Number);
  const p2 = n => String(n).padStart(2, '0'), ymd = t => `${t.getUTCFullYear()}${p2(t.getUTCMonth() + 1)}${p2(t.getUTCDate())}`;
  const txt = v => String(v ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ponent RC//App//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Madrid',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'END:VTIMEZONE', 'BEGIN:VEVENT', `UID:ponent-dhb-${f}@ponent-app.pages.dev`, `DTSTAMP:${ahora.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`];
  if (conHora) {
    const [h, mi] = hh.split(':').map(Number), fin = new Date(Date.UTC(y, mo - 1, d, h + 2, mi));
    L.push(`DTSTART;TZID=Europe/Madrid:${f.replace(/-/g, '')}T${p2(h)}${p2(mi)}00`, `DTEND;TZID=Europe/Madrid:${ymd(fin)}T${p2(fin.getUTCHours())}${p2(fin.getUTCMinutes())}00`);
  } else L.push(`DTSTART;VALUE=DATE:${f.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${ymd(new Date(Date.UTC(y, mo - 1, d + 1)))}`);
  L.push(`SUMMARY:${txt(`Ponent ${loc ? 'vs' : '@'} ${rival}`)}`);
  if (m.campo) L.push(`LOCATION:${txt(m.campo + (loc ? ', Palma' : ''))}`);
  L.push(`DESCRIPTION:${txt(['DHB Grupo B', m.j ? `Jornada ${m.j}` : '', loc ? 'Local' : 'Visitante'].filter(Boolean).join(' · '))}`,
    'BEGIN:VALARM', `TRIGGER:${conHora ? '-PT3H' : '-PT15H'}`, 'ACTION:DISPLAY', 'DESCRIPTION:Partido', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
  const te = new TextEncoder(), fold = l => { // 75 octetos UTF-8 por línea física, sin partir un carácter; la continuación (con el espacio) también ≤75
    const out = []; let cur = '', n = 0, max = 75;
    for (const ch of l) { const b = te.encode(ch).length; if (n + b > max) { out.push(cur); cur = ' '; n = 1; max = 75; } cur += ch; n += b; }
    out.push(cur); return out.join('\r\n'); };
  return L.map(fold).join('\r\n') + '\r\n';
}
/* R30-III / R32-III: nombre de pila con la inicial del apellido solo si el nombre de pila se repite en la lista */
const pilaDe = p => String(p.nombre || '').trim().split(/\s+/)[0];
const nomPilaDe = (p, lista) => { const w = String(p.nombre || '').trim().split(/\s+/); return lista.filter(q => pilaDe(q) === w[0]).length > 1 && w[1] ? `${w[0]} ${w[1][0]}.` : w[0]; };
const btnAgendar = (m, rival) => m && m.gl == null && m.fecha.slice(0, 10) >= hoy() ? `<button class="ico agendar" data-act="agendar" data-f="${esc(m.fecha)}" aria-label="Agendá el partido vs ${esc(rival)}" title="Agendalo">${ICON.cal}</button>` : '';
const escudos = i => `<div class="esc"><b class="pon">PON</b><span>vs</span><b class="riv">${esc(iniciales(i.rival))}</b></div>`;
const etiqueta = i => i.dias === 0 ? `<i class="pulso" aria-hidden="true"></i>HOY${i.hora ? ' · ' + i.hora : ''}` : i.dias === 1 ? `MAÑANA${i.hora ? ' · ' + i.hora : ''}` : `Faltan ${i.dias} días`;
function vMatch(t) {
  const m = proxPartido(t); if (!m) return '';
  const i = infoProx(m), tb = t.tabla || [], me = tb.find(f => f.ponent), q = tb.find(f => f.pos === 5);
  const puesto = me ? `Puesto ${me.pos}º · ${me.pos <= 5 ? 'En zona de clasificación' : q ? `a ${q.pts - me.pts} pts del 5º` : ''}` : '';
  const forma = (t.fixture || []).filter(x => x.gl != null).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(-5).map(x => {
    const l = x.local.includes('Ponent'), a = l ? x.gl : x.gv, b = l ? x.gv : x.gl, r = a > b ? 'G' : a < b ? 'P' : 'E';
    return `<i class="f${r}" title="J${x.j} ${a}–${b}">${r}</i>`; }).join('');
  /* R39-III: 'Ver detalles' · tabla Ponent/rival, la ida y cómo llegar (sin datos inventados) */
  const rv = tb.find(f => f.equipo === i.rival), filaT = f => `<tr${f.ponent ? ' class="me"' : ''}><td>${esc(f.equipo)}</td><td>${esc(f.pos)}º</td><td>${esc(f.pts)}</td><td>${esc(f.pj)}</td><td>${f.dif > 0 ? '+' : ''}${esc(f.dif)}</td></tr>`;
  const ida = (t.fixture || []).filter(x => x.gl != null && (x.local === i.rival || x.visitante === i.rival)).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  const idaT = ida ? (() => { const l = ida.local.includes('Ponent'), a = l ? ida.gl : ida.gv, b = l ? ida.gv : ida.gl; return `<p class="m-ida">Ida: PON ${esc(a)}–${esc(b)} ${esc(iniciales(i.rival))}</p>`; })() : '';
  const det = (me ? `<table class="m-tb"><thead><tr><th>Equipo</th><th>Puesto</th><th>Pts</th><th>PJ</th><th>Dif</th></tr></thead><tbody>${filaT(me)}${rv ? filaT(rv) : ''}</tbody></table>` : '') + idaT
    + (i.campo ? `<p class="m-lugar"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(i.campo + ' ' + (i.loc ? 'Palma' : i.rival))}" target="_blank" rel="noopener">Cómo llegar · ${esc(i.campo)}</a>${i.hora ? ' · ' + esc(i.hora) : ''}</p>` : '');
  return `<section class="match">${btnAgendar(m, i.rival)}<div class="mtop">${escudos(i)}</div>
    <div class="mlab">${etiqueta(i)}</div>${i.dias > 1 ? `<div class="msub">${i.dia}${i.hora ? ' · ' + i.hora : ''}</div>` : ''}
    <div class="mrv">vs ${esc(i.rival)}</div><div class="mcampo">${i.loc ? 'Local' : 'Visitante'}${i.campo ? ' · ' + esc(i.campo) : ''}</div>
    ${puesto ? `<div class="mpos">${puesto}</div>` : ''}${forma ? `<div class="mforma"><span>Últimos 5</span><span class="forma" aria-label="Últimos 5 resultados">${forma}</span></div>` : ''}${det ? `<details class="m-det"${S.mDetAbierto ? ' open' : ''}><summary>Ver detalles</summary>${det}</details>` : ''}</section>`;
}
/* Versión chica para Inicio: solo si el partido es hoy o mañana. Lleva a la tabla (está en Inicio) */
function vMatchMini() {
  const h = partidoHoy(); // R16-III: día de partido sin resultado y antes del kickoff → 'Cómo llegar' (la hora ya está en el hero)
  if (h && h.gl == null) {
    const i = infoProx(h), k = i.hora ? mins(i.hora) - mins(horaPalma(Date.now())) : null;
    if (k != null && k <= 0) return `<button class="match mm" data-act="irTorneo">${escudos(i)}<span class="sp"><b class="mlab">${k <= -100 ? 'Ver el resultado' : 'Tabla y fixture'}</b><small>vs ${esc(i.rival)}</small></span><span aria-hidden="true">›</span></button>`; // r16-fix1: en juego / final no repite 'HOY · hora' (ya lo dice el hero)
    if (h.campo) return `<a class="match mm" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.campo + ' ' + (i.loc ? 'Palma' : h.local))}" target="_blank" rel="noopener">${escudos(i)}<span class="sp"><b class="mlab">Cómo llegar</b><small>${esc(h.campo)} · ${i.loc ? 'Local' : 'Visitante'}</small></span><span aria-hidden="true">›</span></a>`;
  }
  const m = proxPartido(); if (!m) return '';
  const i = infoProx(m); if (i.dias > 1) return '';
  return `<button class="match mm" data-act="irTorneo">${escudos(i)}<span class="sp"><b class="mlab">${etiqueta(i)}</b><small>vs ${esc(i.rival)}</small></span><span aria-hidden="true">›</span></button>`;
}

/* R8: podio de anotadores. Columnas = hasta 3 puestos distintos ≤ 3º (los empatados comparten columna); orden visual 2-1-3 */
const normExacto = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const perfilPorNombre = n => { const k = normExacto(n), c = S.d.perfiles.filter(p => normExacto(p.nombre) === k); return c.length === 1 ? c[0] : null; };
/* R40-III: podio fantasma del estado vacío (mismo orden pod-o0/1/2 que vPodio). Solo el podio es decorativo; el texto se lee */
const podioVacio = txt => `<div class="pod pod-vacio" aria-hidden="true">${[[0, 84], [1, 60], [2, 48]].map(([o, h]) => `<div class="pod-col pod-o${o}"><div class="av">?</div><div class="pod-bar" style="height:${h}px"></div></div>`).join('')}</div><p class="muted" style="margin:0 0 4px">${txt}</p>`;
function vPodio(lista, fila, label = 'Podio de anotadores', quien = 'anotador', max = Infinity, apilar = false) { // 13/12: centro = 1er puesto, izq = 2º puesto distinto, der = 3º distinto (los empatados comparten columna)
  if (!lista.length) return '';
  const ps = [...new Set(lista.map(x => x.pos))].sort((a, b) => a - b), de = i => ps[i] == null ? [] : lista.filter(x => x.pos === ps[i]);
  const centro = de(0), izq = de(1), der = de(2);
  const enPodio = [...centro, ...izq, ...der], resto = lista.filter(x => !enPodio.includes(x));
  const ini = n => esc(String(n).split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase());
  const persona = (x, extra, uno) => `<div class="pod-p${extra ? ' pod-extra' : ''}${x.yo ? ' anot-yo' : ''}">${uno ? '<span class="pod-corona" aria-hidden="true">👑</span>' : ''}${x.id ? av(x.id, 'pod-av') : `<div class="pod-av">${ini(x.n)}</div>`}<span class="pod-nm">${esc(x.n)}</span>${x.pts != null ? `<b class="pod-pts">${x.pts}</b>` : ''}</div>`;
  /* R33-III: con apilar, una columna de 3+ empatados es una pila de caras solapadas (máx. 4 + '+N', el propio primero) con UN valor y 'N empatados' */
  const pila = (xs, p) => { const y = xs.find(x => x.yo), vs = (y ? [y, ...xs.filter(x => x !== y)] : xs).slice(0, 4), resto = xs.length - vs.length;
    const nms = vs.map(x => x.n), aria = resto ? `${nms.join(', ')} y ${resto} más` : `${nms.slice(0, -1).join(', ')} y ${nms[nms.length - 1]}`;
    return `<div class="pod-pp pod-pila-w">${p === 1 ? '<span class="pod-corona" aria-hidden="true">👑</span>' : ''}<div class="pod-pila" role="img" aria-label="${esc(aria)}">${vs.map(x => x.id ? av(x.id, 'pod-av' + (x.yo ? ' anot-yo' : '')) : `<div class="pod-av${x.yo ? ' anot-yo' : ''}">${ini(x.n)}</div>`).join('')}${resto ? `<span class="pod-mas">+${resto}</span>` : ''}</div>`
      + `${xs[0].pts != null ? `<b class="pod-pts">${xs[0].pts}</b>` : ''}<span class="pod-nm pod-1l">${y ? `Vos y ${xs.length - 1} más` : xs.length === 2 ? `${esc(xs[0].n.split(' ')[0])} y ${esc(xs[1].n.split(' ')[0])}` : `${xs.length} empatados`}</span></div>`; };
  const col = (cls, o, xs) => { const p = xs[0]?.pos;
    if (apilar && xs.length >= (p === 1 ? 3 : 2)) return /* R36 (V36-2): en el 2º/3º puesto, 2 empatados ya van en pila */ `<div class="pod-col ${cls} pod-${o + 1} pod-o${o}">${pila(xs, p)}<div class="pod-base"><span>${p}º</span></div></div>`;
    let vs = xs; if (xs.length > max) { vs = xs.slice(0, max); const y = xs.find(x => x.yo); if (y && !vs.includes(y)) vs = [...xs.slice(0, max - 1), y]; } // R32-II: tope por columna, el propio siempre adentro
    return xs.length ? `<div class="pod-col ${cls} pod-${o + 1} pod-o${o}"><div class="pod-pp">${vs.map((x, i) => persona(x, p !== 1 && i > 0, p === 1)).join('')}${xs.length > vs.length ? `<span class="pod-mas">+${xs.length - vs.length}</span>` : ''}</div><div class="pod-base"><span>${p}º</span></div></div>`
      : `<div class="pod-col ${cls} pod-vacio pod-o${o}" aria-hidden="true"><div class="pod-base"></div></div>`; };
  return `<div class="podio" aria-label="${esc(label)}">${col('pod-c1', 0, centro)}${col('pod-izq', 1, izq)}${col('pod-der', 2, der)}</div>`
    + (resto.length ? `<details class="anot-mas"><summary>${resto.length === 1 ? `Ver el ${quien} restante` : `Ver los ${resto.length} ${quien}es restantes`}</summary>${resto.map(fila).join('')}</details>` : '');
}
/* --- Torneo (pantalla inicial) --- */
function vTorneo(compacto) {
  const t = S.d.torneo || { tabla: [], fixture: [], goleadores: [] }, ed = S.editTorneo && esStaff();
  const tabla = `<table class="tn-tabla"><thead><tr><th>#</th><th>Equipo</th><th>PJ</th><th>Dif</th><th>Pts</th></tr></thead><tbody>${t.tabla.map((f, i) => `<tr class="${f.pos === 5 ? 'cut' : ''} ${f.ponent ? 'me' : ''}"><td><span class="tn-pos${f.pos <= 5 ? ' in' : ''}">${f.pos}</span></td><td>${esc(f.equipo)}</td>
    ${ed ? `<td><input data-tb="${i}" data-k="pj" value="${f.pj}"></td><td><input data-tb="${i}" data-k="dif" value="${f.dif}"></td><td><input data-tb="${i}" data-k="pts" value="${f.pts}"></td>` : `<td>${f.pj}</td><td>${f.dif > 0 ? '+' : ''}${f.dif}</td><td>${f.pts}</td>`}</tr>`).join('')}</tbody></table>`;
  const prox = proxPartido(t);
  const rs = []; // R38-II: G/E/P de cada jugado, mismo criterio que el chip
  const fxs = t.fixture.map((m, i) => {
    const d = new Date(m.fecha.slice(0, 10) + 'T12:00:00'), loc = m.local.includes('Ponent'), jug = m.gl != null;
    const gano = jug && ((loc && m.gl > m.gv) || (!loc && m.gv > m.gl));
    rs[i] = jug ? (m.gl === m.gv ? 'E' : gano ? 'G' : 'P') : null;
    const hora = m.fecha.length > 10 ? esc(m.fecha.slice(11, 16)) : '';
    const rival = loc ? m.visitante : m.local, emp = jug && m.gl === m.gv, lbl = `J${m.j} · ${loc ? 'vs' : '@'} ${rival} · ${loc ? 'Local' : 'Visitante'}${m.campo ? ' · ' + m.campo : ''}`;
    return `<div class="fx ${m === prox ? 'prox' : ''}" title="${esc(m.campo || '')}" aria-label="${esc(lbl)}"><div class="d">${d.getDate()}<small>${MESES[d.getMonth()]}</small></div><div class="sp fxm"><b class="fxr">${loc ? 'vs' : '@'} ${esc(rival)}</b><div class="muted">J${m.j} · ${loc ? 'Local' : 'Visitante'}${hora ? ' · ' + hora : ''}</div></div>
      ${ed ? `<input data-fx="${i}" data-k="gl" value="${m.gl ?? ''}">–<input data-fx="${i}" data-k="gv" value="${m.gv ?? ''}">` : jug ? `<span class="res-chip ${emp ? 'e' : gano ? 'g' : 'p'}" title="Ponent ${loc ? m.gl : m.gv} – rival ${loc ? m.gv : m.gl}" aria-label="Ponent ${loc ? m.gl : m.gv} – rival ${loc ? m.gv : m.gl}">${loc ? m.gl : m.gv}–${loc ? m.gv : m.gl}</span>` : m.fecha.slice(0, 10) === hoy() ? '<span class="pill hoy">Hoy</span>' : m === prox ? '<span class="pill sello">Próximo</span>' : ''}</div>`;
  });
  const jugados = t.fixture.map((m, i) => i).filter(i => rs[i]).reverse(), cnt = k => jugados.filter(i => rs[i] === k).length;
  const fx = compacto && !ed ? t.fixture.map((m, i) => rs[i] ? '' : fxs[i]).join('') + (jugados.length ? `<details class="anot-mas fx-jug"${S.fxJugAbierto ? ' open' : ''}><summary><span>Jugados (${jugados.length})</span><span class="forma" aria-label="${cnt('G')} ganados, ${cnt('E')} empatados, ${cnt('P')} perdidos">${jugados.slice(0, 5).map(i => `<i class="f${rs[i]}">${rs[i]}</i>`).join('')}</span></summary>${jugados.map(i => fxs[i]).join('')}</details>` : '')
    : fxs.join(''); // R38-II: en Inicio, lo próximo a la vista y los jugados plegados (el último arriba)
  const syncMal = t.sync_estado && t.sync_estado !== 'ok';
  return `${vMatch(t)}<div class="card"><h2>Tabla</h2>${t.tabla.length ? `${tabla}<p class="muted">La línea punteada marca el 5º puesto, el objetivo de la 1ª fase.${t.actualizado ? ' Actualizado el ' + fechaLarga(t.actualizado) + '.' : ''} Se actualiza solo desde iSquad los domingos a la noche.</p>` : '<p class="muted">La tabla aparece cuando se juegue la primera fecha.</p>'}
      ${syncMal && esStaff() ? `<p class="tn-sync" title="${esc(t.sync_estado)}">⚠ iSquad sin conexión · cargalo a mano</p>` : ''}</div>
    <div class="card"><h2>Fixture del Ponent</h2>${fx}</div>
    ${esStaff() ? (ed ? '<button class="btn" style="width:100%" data-act="guardarTorneo">Guardar tabla y resultados</button>'
      : '<div class="row"><button class="btn ghost sp" data-act="sync">Actualizar desde iSquad</button><button class="btn ghost sp" data-act="editarTorneo">Editar a mano</button></div>') : ''}`;
}

/* --- Accesos (solo admin) --- */
function vAdmin() {
  const pend = S.d.perfiles.filter(p => p.estado === 'pendiente' && p.solicitado);
  const apro = S.d.perfiles.filter(p => p.estado === 'aprobado');
  const fuera = S.d.perfiles.filter(p => p.estado === 'rechazado');
  const v = S.d.regla && S.d.regla.version;
  const sinAceptar = apro.filter(p => !S.d.acept.some(a => a.jugador_id === p.id && a.version === v));
  const mail = id => esc(S.d.emails[id] || '');
  /* r45: mismo nombre lo frena la base; acá se avisa el parecido (todas las palabras de uno están en el otro, mínimo 2) */
  const parecido = p => { const a = normN(p.nombre); const q = apro.find(x => { const b = normN(x.nombre), [c, l] = a.length <= b.length ? [a, b] : [b, a]; return c.length >= 2 && c.every(w => l.includes(w)); });
    return q ? `<div class="rep-n">¿Cuenta repetida? Ya está ${esc(q.nombre)}</div>` : ''; };
  const nomF = p => nomPilaDe(p, sinAceptar); // R30-III (R32-III: helper a nivel módulo)
  return `<div class="card"><h2>Solicitudes (${pend.length})</h2>${pend.map(p => `<div class="li mailrow"><div class="sp"><div class="nm">${esc(p.nombre)}</div><div class="muted">${mail(p.id)}${p.equipo ? ' · ' + p.equipo : ''}</div>${parecido(p)}</div>
      <button class="btn sm" data-act="aprobar" data-j="${p.id}">Aprobar</button><button class="btn ghost sm" data-act="rechazar" data-j="${p.id}">✕</button></div>`).join('') || vacio(ICON.admin, 'No hay solicitudes pendientes.')}</div>
    <div class="card"><h2>Reglas · versión ${v ?? '—'}</h2><p class="muted">Aceptaron ${apro.length - sinAceptar.length} de ${apro.length}.${sinAceptar.length ? ' Faltan:' : ''}</p>${sinAceptar.length ? `<div class="fchips">${sinAceptar.map(p => `<span class="fchip" title="${esc(p.nombre)}">${av(p.id, 'av')}${esc(nomF(p))}</span>`).join('')}</div>` : ''}
      <button class="btn ghost sm" data-act="editarReglas">Editar reglas (todos vuelven a aceptar)</button></div>
    <div class="card"><h2>Manuales</h2>${['jugador', 'capitan', 'entrenador', 'admin'].map(r => { const m = S.d.manuales.find(x => x.rol === r); return `<div class="li"><span class="sp">${TIT_MANUAL[r]} <span class="muted">· v${m ? m.version : '—'}</span></span><button class="btn ghost sm" data-act="editarManual" data-rol="${r}">Editar</button></div>`; }).join('')}</div>
    <div class="card"><h2>Plantel aprobado (${apro.length})</h2>${apro.map(p => `<div class="li wrap"><div class="sp"><div class="nm">${esc(p.nombre)}</div><div class="muted">${mail(p.id)}</div></div>
      <select class="f" style="width:auto;margin:0" data-equipo="${p.id}" aria-label="Equipo de ${esc(p.nombre)}"><option ${p.equipo === 'DHB' ? 'selected' : ''}>DHB</option><option ${p.equipo === 'Regional' ? 'selected' : ''}>Regional</option></select>
      <select class="f" style="width:auto;margin:0" data-rol="${p.id}" aria-label="Rol de ${esc(p.nombre)}"><option value="jugador" ${p.rol === 'jugador' ? 'selected' : ''}>Jugador</option><option value="entrenador" ${p.rol === 'entrenador' ? 'selected' : ''}>Entrenador</option><option value="admin" ${p.rol === 'admin' ? 'selected' : ''}>Admin</option></select>
      <select class="f" style="width:auto;margin:0" data-capit="${p.id}" aria-label="Capitanía de ${esc(p.nombre)}"><option value="">—</option><option value="capitan" ${p.capitania === 'capitan' ? 'selected' : ''}>Capitán</option><option value="subcapitan" ${p.capitania === 'subcapitan' ? 'selected' : ''}>Subcapitán</option></select>
      ${p.id !== S.me.id ? `<button class="btn ghost sm" style="color:var(--red)" data-act="expulsar" data-j="${p.id}">Expulsar</button>` : ''}</div>`).join('')}</div>
    ${fuera.length ? `<div class="card"><h2>Sin acceso (${fuera.length})</h2>${fuera.map(p => `<div class="li mailrow"><div class="sp"><div class="nm">${esc(p.nombre)}</div><div class="muted">${mail(p.id)}</div></div><button class="btn ghost sm" data-act="aprobar" data-j="${p.id}">Readmitir</button></div>`).join('')}</div>` : ''}`;
}

/* ===== Modal ===== */
function modal(t, html) { // R20-I: diálogo accesible; #app inerte mientras está abierto; el foco va a la × (no a un campo: en el celular abriría el teclado)
  if ($modal.hidden) S.modalPrev = document.activeElement; // con el modal ya abierto (reabrirFicha) no se pisa: el activeElement es del modal viejo
  $modal.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mdT"><div class="hd"><h2 id="mdT">${esc(t)}</h2><button class="x" data-act="cerrar" aria-label="Cerrar">×</button></div>${html}</div>`;
  $modal.hidden = false; $app.inert = true; marcarOvf();
  requestAnimationFrame(() => { if (!$modal.contains(document.activeElement)) $modal.querySelector('.x')?.focus({ preventScroll: true }); });
}
/* Fila de insignias que desborda: fade a la derecha (.ovf) */
const fadeGrilla = g => g.classList.toggle('fade', g.scrollLeft + g.clientWidth < g.scrollWidth - 1); // R21-fix2: sin overflow (escritorio) no hay fade
const marcarOvf = () => requestAnimationFrame(() => { document.querySelectorAll('.ins').forEach(e => e.classList.toggle('ovf', e.scrollWidth > e.clientWidth)); document.querySelectorAll('.grillaw[data-f], .banco').forEach(fadeGrilla); });
addEventListener('resize', () => document.querySelectorAll('.grillaw[data-f], .banco').forEach(fadeGrilla), { passive: true });
const cerrar = () => { $modal.hidden = true; $modal.innerHTML = ''; $app.inert = false; let p = S.modalPrev; S.modalPrev = null;
  if (p && !p.isConnected && p.dataset?.ficha) p = $app.querySelector(`[data-ficha="${CSS.escape(p.dataset.ficha)}"]`); // reabrirFicha re-renderizó: la misma fila, nodo nuevo
  if (p?.isConnected) p.focus({ preventScroll: true }); recargaPendiente(); };
/* R20-B: tocar el fondo no tira lo escrito (la × sí descarta) */
const modalSucio = () => [...$modal.querySelectorAll('textarea, input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]):not([type=search])')].some(x => x.value !== x.defaultValue);

/* ===== Acciones ===== */
const esErrRed = m => /Failed to fetch|NetworkError|Load failed/.test(m || ''); // R26-B
const TXT_RED = 'No se pudo enviar: revisá tu conexión. Tus respuestas siguen marcadas';
const TXT_RED_G = 'Sin conexión: probá de nuevo';
/* R29-B: errores en castellano (warn, nunca console.error: no ensucia la red global de R26-B) */
function msgErr(e) {
  console.warn('ok', e);
  const m = e?.message || '', c = e?.code;
  if (esErrRed(m)) return TXT_RED_G;
  if (/JWT/i.test(m) || c === 'PGRST301') return 'Tu sesión venció: recargá la app';
  if (c === '42501' || String(e?.statusCode) === '403') return 'No tenés permiso para hacer esto'; // Storage no trae code
  if (c === '23505') return 'Eso ya estaba cargado';
  if (c === '23514' || c === '22P02') return 'Algún dato está fuera de rango';
  if (c === 'P0001') return m; // raise propios, ya en castellano
  return 'No se pudo guardar: probá de nuevo';
}
async function ok(res, msg) { if (res.error) { toast(msgErr(res.error)); return false; } if (msg) toast(msg); return true; }
async function refrescar() { if (!(await cargar())) toast('Sin conexión: mostrando lo último que cargó'); render(); }
const reabrirFicha = async id => { const ok = await cargar(); render(); fichaModal(id); if (!ok) toast('Se guardó, pero no pude actualizar la ficha. Revisá tu conexión.', null, 5000); }; // R15-III

/* ===== R5: exportar para el staff (nunca manda nada: el entrenador pega o abre el CSV) ===== */
// R22-B: celda CSV con anti-inyección de fórmulas (Excel/Sheets): strings que arrancan con = + - @ tab o CR llevan ' adelante; los números quedan numéricos
const csvQ = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
async function copiarTexto(txt) {
  try { if (await Promise.race([navigator.clipboard.writeText(txt).then(() => true), new Promise(r => setTimeout(() => r(false), 1500))])) return true; } catch {}
  const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.append(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {} ta.remove(); return ok;
}
/* Lista del filtro actual, alfabética, con disponibilidad y asistencia de S.fecha */
function filasDispo() {
  const ent = S.d.entrenos.find(e => e.fecha === S.fecha);
  return jugadores().filter(p => pasaFiltro(p)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map(p => ({ p, d: dispoDe(S.fecha, p.id), a: ent && (S.d.asist.find(x => x.entrenamiento_id === ent.id && x.jugador_id === p.id) || {}).estado }));
}
const acciones = {
  mvpSel(t) { S.mvpSel[t.dataset.id] = t.dataset.j; renderQuieto(); },
  kudoAbrir(t) { const eid = +t.dataset.id, j = t.dataset.j; // R29-II
    modal('Kudo para ' + nombre(j), `<p class="muted" style="margin:0 0 10px">¿Qué se destacó?</p><div class="kd-mot">${Object.entries(KUDO).map(([k, [ico, txt]]) => `<button class="btn ghost" data-act="darKudo" data-id="${eid}" data-j="${j}" data-m="${k}" data-k="kudo:${eid}">${ico} ${txt}</button>`).join('')}</div>`); },
  async darKudo(t) {
    const eid = +t.dataset.id, para = t.dataset.j, motivo = t.dataset.m, yo = S.me.id, ya = () => S.d.kudos.some(x => x.eid === eid && x.de === yo && x.para === para);
    if (!KUDO[motivo] || ya()) return cerrar();
    let r; try { r = await sb.from('kudos').insert({ entrenamiento_id: eid, para, motivo }); } catch (e) { r = { error: e }; } // 'de' lo pone la base (auth.uid())
    const c = r.error?.code;
    if (r.error && c !== '23505') {
      console.warn('kudos', r.error);
      if (esErrRed(r.error.message)) return toast('Sin conexión: no se dio el kudo'); // el modal queda abierto
      if (c === 'P0001' || c === '42501') { cerrar(); toast(c === 'P0001' ? 'Ya diste tus 3 kudos de este entreno' : 'Los kudos de ese entreno ya cerraron'); return renderQuieto(); }
      return toast('No se pudo dar el kudo');
    }
    if (!ya()) S.d.kudos.push({ eid, de: yo, para, motivo, fecha: ((S.d.entrenos.find(x => x.id === eid) || {}).fecha || '').slice(0, 10) }); // 23505 = ya estaba: éxito sin duplicar
    cerrar(); navigator.vibrate?.(8); toast('Kudo para ' + corto(para) + ' 🙌'); renderQuieto();
  },
  async sacarKudo(t) {
    const eid = +t.dataset.id, para = t.dataset.j, yo = S.me.id;
    let r; try { r = await sb.from('kudos').delete().eq('entrenamiento_id', eid).eq('de', yo).eq('para', para); } catch (e) { r = { error: e }; }
    if (!(await ok(r))) return;
    S.d.kudos = S.d.kudos.filter(x => !(x.eid === eid && x.de === yo && x.para === para)); toast('Kudo sacado'); renderQuieto();
  },
  async agregarNoListado(t) { // r58: jugador provisorio (v3-31/32) y convocado de una
    const pa = partidoActual(), inp = document.getElementById('nlNombre'); if (!pa || !inp) return;
    const n = inp.value.trim().replace(/\s+/g, ' '); if (n.length < 3 || !n.includes(' ')) return toast('Escribí nombre y apellido');
    t.disabled = true;
    let r; try { r = await sb.rpc('crear_provisorio', { p_nombre: n, p_equipo: pa.division || S.div }); } catch (e) { r = { error: e }; }
    t.disabled = false;
    if (r.error) return toast(r.error.code === 'P0001' ? r.error.message : msgErr(r.error));
    const id = r.data;
    if (!S.d.perfiles.some(p => p.id === id)) S.d.perfiles.push({ id, nombre: n, equipo: pa.division || S.div, rol: 'jugador', estado: 'aprobado', solicitado: true, provisorio: true, lesionado: false, created_at: new Date(Date.now()).toISOString() });
    inp.value = ''; inp.defaultValue = ''; toast(n + ' agregado'); await convocar(id); refrescar();
  },
  irGym() { cerrar(); S.tab = 'gym'; render(); scrollTo(0, 0); }, // r66
  irMaterial() { cerrar(); S.tab = 'material'; render(); scrollTo(0, 0); }, // r56
  evoNotas(t) { formNotas(t.dataset.j, t.dataset.tipo); }, // r55
  evoTest(t) { formTest([t.dataset.j]); },
  evoTestPlantel() { formTest(jugadores().filter(p => juegaP(p) && !p.lesionado).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map(p => p.id)); },
  async evoGuardar(t) {
    const j = t.dataset.j, tipo = t.dataset.tipo, v = {};
    for (const [k, n] of HABS) { const c = $modal.querySelector(`input[name=ev_${k}]:checked`); if (!c) return toast('Falta puntuar: ' + n); v[k] = +c.value; }
    let r; try { r = t.dataset.id ? await sb.from('evaluaciones').update(v).eq('id', +t.dataset.id).select('id') : await sb.from('evaluaciones').insert({ jugador_id: j, tipo, fecha: hoy(), ...v }).select('id'); } catch (e) { r = { error: e }; }
    if (r.error) return toast(msgErr(r.error)); if (!r.data?.length) return toast('No tenés permiso para hacer esto');
    toast(tipo === 'auto' ? 'Autoevaluación guardada' : 'Notas guardadas'); S.evoAll = null; await cargarEvo(j, true); evoVolver(j);
  },
  async evoTestGuardar() {
    const f = $modal.querySelector('#evoFecha')?.value || hoy(); if (f > hoy()) return toast('La fecha no puede ser futura');
    const by = new Map(); let mal = null;
    $modal.querySelectorAll('.evo-in').forEach(i => { const v = parseT(i.dataset.k, i.value); i.classList.toggle('err', Number.isNaN(v)); if (v === null) return; if (Number.isNaN(v)) { mal ??= i; return; }
      const o = by.get(i.dataset.j) || { jugador_id: i.dataset.j, fecha: f }; o[i.dataset.k] = v; by.set(i.dataset.j, o); });
    if (mal) { mal.focus(); return toast(mal.dataset.k === 'bronco' ? 'Bronco: escribilo como 5:30' : mal.dataset.k === 'sprint30' ? '30 m: en segundos, como 4,35' : 'Flexiones: un número entero'); }
    if (!by.size) return toast('No cargaste ningún valor');
    let r; try { r = await sb.from('tests_fisicos').insert([...by.values()]).select('id'); } catch (e) { r = { error: e }; }
    if (r.error) return toast(msgErr(r.error)); if (!r.data?.length) return toast('No tenés permiso para hacer esto');
    by.forEach((_, j) => delete S.evo[j]); S.evoAll = null; toast(by.size === 1 ? 'Test guardado' : `Test guardado de ${by.size} jugadores`);
    const uno = by.size === 1 ? [...by.keys()][0] : null; if (uno) await cargarEvo(uno, true); evoVolver(uno);
  },
  async minTit() { // r54
    const pa = partidoActual(); if (!pa || !esStaff()) return; const fs = minFaltan(pa), ids = fs.map(c => c.jugador_id); if (!ids.length) return;
    let r; try { r = await sb.from('convocados').update({ minutos: 80 }).eq('partido_id', pa.id).in('jugador_id', ids).is('minutos', null); } catch (e) { r = { error: e }; }
    if (!(await ok(r, '80 minutos cargados. Corregí a los que salieron antes'))) return;
    fs.forEach(c => { c.minutos = 80; }); renderQuieto();
  },
  async motivo(t) { // r54
    const eid = +t.dataset.id, j = t.dataset.j, m = t.dataset.m; if (!lidera() || motivoDe(eid, j) === m) return;
    let r; try { r = await sb.from('asistencia_motivos').upsert({ entrenamiento_id: eid, jugador_id: j, motivo: m }); } catch (e) { r = { error: e }; }
    if (r.error) { console.warn('motivo', r.error); return toast(esErrRed(r.error.message || '') ? 'Sin conexión: no se guardó el motivo' : 'No se pudo guardar el motivo'); }
    S.d.motivos = (S.d.motivos || []).filter(x => !(x.entrenamiento_id === eid && x.jugador_id === j)); S.d.motivos.push({ entrenamiento_id: eid, jugador_id: j, motivo: m }); renderQuieto();
  },
  mvpAbrir(t) { S.mvpAb = +t.dataset.id; renderQuieto(); },
  async mvpElegir(t) { // r53
    const pa = S.d.partidos.find(x => x.id === +t.dataset.id), j = pa && S.mvpSel[pa.id]; if (!j) return;
    t.disabled = true; let r; try { r = await sb.rpc('mvp_elegir', { p_partido: pa.id, p_jugador: j }); } catch (e) { r = { error: e }; }
    if (r.error) { console.warn('mvp', r.error); t.disabled = false; return toast(r.error.code === 'P0001' ? r.error.message : esErrRed(r.error.message || '') ? 'Sin conexión: no se guardó el MVP' : 'No se pudo guardar el MVP'); }
    pa.mvp_id = j; S.mvpAb = undefined; navigator.vibrate?.(8); toast('MVP: ' + corto(j) + ' 🏅'); renderQuieto();
  },
  async copiarDispo() {
    if (!lidera()) return;
    const f = filasDispo(), g = k => f.filter(x => (x.d?.estado || null) === k);
    const L = (ico, t, xs, siempre) => xs.length || siempre ? `\n${ico} ${t} ${xs.length}: ${xs.map(x => x.p.nombre + (x.d?.nota ? ` (${x.d.nota})` : '')).join(', ')}` : '';
    let txt = `🏉 Entreno ${fechaLarga(S.fecha)} (${S.filtro})` + L('✅', 'Vienen', g('si')) + L('⏰', 'Tarde', g('tarde')) + L('❌', 'No', g('no')) + L('❔', 'Sin responder', g(null), true);
    const as = f.filter(x => x.a);
    if (S.fecha <= hoy() && as.length) { const n = k => as.filter(x => x.a === k).length; txt += `\n📋 Presentes ${n('presente')} · Tarde ${n('tarde')}${n('diferenciado') ? ` · Diferenciado ${n('diferenciado')}` : ''} · Avisó ${n('aviso')}`; }
    toast(await copiarTexto(txt) ? 'Copiado, pegalo en el grupo' : 'No se pudo copiar');
  },
  /* R7: pasar lista en un toque sobre marcar() (misma cola de intención). Nunca borra: el deshacer marca "Faltó" */
  async loteDispo() {
    if (!lidera()) return;
    const fecha = S.fecha; if (fecha > hoy()) return;
    const filas = loteFilas(fecha); if (!filas.length) return;
    const ent = S.d.entrenos.find(e => e.fecha === fecha), items = {}, previo = {};
    filas.forEach(({ p, d }) => { items[p.id] = p.lesionado ? 'diferenciado' : d.estado === 'tarde' ? 'tarde' : 'presente'; // r45: el lesionado que avisó va como diferenciado
      previo[p.id] = ent ? (S.asisConf.has(ent.id + '|' + p.id) ? S.asisConf.get(ent.id + '|' + p.id) : S.d.asist.find(a => a.entrenamiento_id === ent.id && a.jugador_id === p.id)?.estado ?? null) : null; });
    S.lote = { fecha, items, previo };
    const ps = Object.entries(items).map(([j, v]) => marcar(j, v, fecha));
    const pe = S.entPend.get(fecha); if (pe) await pe; // un solo POST /entrenamientos para todo el lote
    const L0 = S.lote;
    if (S.d.entrenos?.some(e => e.fecha === fecha)) toast(`Marcados ${filas.length}`, { act: 'deshacerLote', txt: 'Deshacer deja sin presente', fin: () => { if (S.lote === L0) S.lote = null; recargaPendiente(); } });
    else { S.lote = null; recargaPendiente(); } // no se pudo crear el entreno: marcar() ya avisó
    await Promise.all(ps);
  },
  deshacerLote(el) {
    const L = S.lote, tt = el.closest('.toast'); S.lote = null;
    if (!L || !lidera()) { tt?._quitar?.(); return; }
    const ent = S.d.entrenos.find(e => e.fecha === L.fecha);
    const actual = j => ent ? S.d.asist.find(a => a.entrenamiento_id === ent.id && a.jugador_id === j)?.estado : S.asisPend.get(j);
    const ps = Object.entries(L.items).filter(([j, v]) => actual(j) === v).map(([j]) => marcar(j, 'falto', L.fecha)); // si alguien la tocó a mano, no se toca
    tt?._quitar?.(); // después de arrancar los upserts: así la recarga pendiente los ve en vuelo
    return Promise.all(ps);
  },
  /* R7: texto para WhatsApp con los que no respondieron ¿Venís? (no manda nada solo) */
  async recordarDispo() {
    if (!lidera()) return;
    const f = filasDispo().filter(x => !x.d); if (!f.length) return toast('Ya respondieron todos');
    const pal = p => p.nombre.trim().split(/\s+/), cuenta = {};
    jugadores().forEach(p => { const k = pal(p)[0].toLowerCase(); cuenta[k] = (cuenta[k] || 0) + 1; });
    const nm = p => { const w = pal(p); return cuenta[w[0].toLowerCase()] > 1 && w[1] ? `${w[0]} ${w[1][0]}.` : w[0]; };
    const d = new Date(S.fecha + 'T12:00:00'), nombres = f.map(x => nm(x.p)).sort((a, b) => a.localeCompare(b, 'es'));
    const txt = `🏉 ¿Venís el ${DIAS_C[d.getDay()].toLowerCase()} ${d.getDate()}? Faltan responder: ${nombres.join(', ').replace(/\.$/, '')}. Entrá a ${ESPEJO} y tocá Voy / Tarde / No 🙌`;
    toast(await copiarTexto(txt) ? 'Copiado, pegalo en el grupo' : 'No se pudo copiar');
  },
  csvDispo() {
    if (!esStaff()) return;
    const D = { si: 'Va', tarde: 'Tarde', no: 'No' };
    const rows = [['Nombre', 'Equipo', 'Puesto', 'Disponibilidad', 'Nota', 'Asistencia', 'Lesionado'],
      ...filasDispo().map(({ p, d, a }) => [p.nombre, p.equipo, puestoTxt(p), D[d?.estado], d?.nota, a, p.lesionado ? 'Sí' : ''])];
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(csvQ).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `ponent-entreno-${S.fecha}.csv`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000); toast('CSV descargado');
  },
  async copiarConv() {
    if (!esStaff()) return;
    const pa = partidoActual(); if (!pa) return;
    const conv = S.d.convocados.filter(c => c.partido_id === pa.id).sort((a, b) => a.numero - b.numero);
    if (!conv.length) return toast('Todavía no hay convocados');
    const cab = [`${S.div} vs ${pa.rival || 'rival a definir'}`, fechaLarga(pa.fecha), pa.hora, pa.local ? 'Local' : 'Visitante'].filter(Boolean).join(' · ');
    const lin = c => `${c.numero}. ${nombre(c.jugador_id)}${c.numero <= 15 ? ` (${posicion(c.numero)})` : ''}`;
    const tit = conv.filter(c => c.numero <= 15), sup = conv.filter(c => c.numero > 15);
    const txt = [cab, ...tit.map(lin), ...(sup.length ? ['Suplentes:', ...sup.map(lin)] : [])].join('\n');
    toast(await copiarTexto(txt) ? 'Copiado, pegalo en el grupo' : 'No se pudo copiar');
  },
  reVista() { refrescar(); },
  reintentar() { $app.innerHTML = '<div class="splash">Cargando…</div>'; vigilar(); sb.auth.getSession().then(trasSesion).catch(e => { console.warn('reintentar', e); renderSinConexion(); }); },
  responder(el) { const i0 = document.getElementById('respTxt'); if (i0) i0.value = ''; // R10-A: el borrador no salta a otro post
    S.resp = S.resp === +el.dataset.id ? null : +el.dataset.id; render(); const i = document.getElementById('respTxt'); if (i) i.focus(); },
  enviarResp(el) { return postNuevo(document.getElementById('respTxt'), { parent_id: +el.dataset.id }); },
  async fijar(el) { // R10-B: 1 request (antes update + recarga entera)
    const x = S.d.posts.find(p => p.id === +el.dataset.id); if (!x) return;
    let r; try { r = await sb.from('posts').update({ fijado: !x.fijado }).eq('id', x.id).select('id,fijado'); } catch (e) { r = { error: e }; }
    const f = (r.data || [])[0];
    if (r.error || !f) { if (r.error) console.warn('fijar', r.error); return toast('No se pudo fijar'); }
    x.fijado = f.fijado; toast(f.fijado ? 'Fijado' : 'Desfijado'); renderQuieto();
  },
  async guardarFisico(el) { leerBorrador();
    const { v, error } = validarFisico(); if (error) return toast(error);
    el.disabled = true;
    let r; try { r = await sb.from('profiles').update(v).eq('id', S.me.id).select('id'); } catch (e) { r = { error: e }; } // R31-C
    el.disabled = false;
    if (r.error) return toast(r.error.code === '23514' ? 'No se guardó. Revisá los números y probá de nuevo.' : msgErr(r.error));
    if (!r.data?.length) return toast('No tenés permiso para hacer esto');
    const antes = { ...S.me }; Object.assign(S.me, v); S.borrador = {}; delete S.evo[S.me.id];
    guardarRm(antes, v); // best-effort, no bloquea ni avisa si falla
    if (!S.me.foto_at) { toast('Datos guardados. Falta subir tu foto.'); return render(); }
    S.perfAbierto = false; toast('Perfil guardado'); refrescar(); },
  login: () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } }),
  logout: async () => { await Promise.race([apagarPush().catch(e => console.warn('push', e)), new Promise(r => setTimeout(r, 3000))]); limpiarSesion(); let r; try { r = await sb.auth.signOut({ scope: 'local' }); } catch (e) { r = { error: e }; } if (r?.error) console.warn('signOut', r.error); try { localStorage.removeItem(SKEY); } catch {} location.reload(); }, // R31-B: scope local (no cierra las otras sesiones) y sale aun sin señal
  cerrar,
  async solicitar() {
    let n = document.getElementById('sNombre').value; if (n === '__otro') n = document.getElementById('sOtro').value.trim();
    if (!n) return toast('Elegí tu nombre');
    if (await ok(await sb.from('profiles').update({ nombre: n, equipo: document.getElementById('sEquipo').value, solicitado: true }).eq('id', S.me.id))) refrescar();
  },
  async aceptar() {
    const pend = pendientes(), me = S.me.id;
    const r = pend.find(x => x.tipo === 'reglas');
    if (r) {
      if (S.d.rquiz.length < 5) return toast('El quiz de reglas todavía no está cargado. Avisale a un entrenador.');
      if (!S.quiz) { nuevoQuiz(); render(); return toast('Respondé el quiz'); } // R25-I: nunca más S.quiz.map sobre null
      const resp = S.quiz.map((_, i) => { const c = document.querySelector(`input[name=rq${i}]:checked`); return c ? +c.value : -1; });
      if (resp.includes(-1)) return toast('Respondé las 5 preguntas');
      const { data: n, error } = await sb.rpc('aceptar_reglas', { p_ids: S.quiz.map(p => p.id), p_resp: resp });
      if (error) return toast(msgErr(error));
      if (n < 4) { nuevoQuiz(); render(); scrollTo(0, 0); return toast(`Sacaste ${n} de 5. Necesitás 4: releé las reglas y probá de nuevo.`); }
      S.d.acept.push({ jugador_id: me, version: r.version, aceptado_at: new Date(Date.now()).toISOString() }); // R25-I: la base ya las registró (rpc)
      S.instPop = !instalada(); // R25-III: al llegar a Inicio se ofrece instalarla (una vez)
      toast(`¡Aprobado! ${n} de 5`); S.quiz = null;
    }
    const ms = pend.filter(x => x.tipo === 'manual').map(x => ({ jugador_id: me, rol: x.rol, version: x.version }));
    if (ms.length) {
      let res; try { res = await sb.from('manual_acept').insert(ms); } catch (e) { res = { error: e }; }
      if (res.error && res.error.code !== '23505') { console.warn('manual_acept', res.error); toast((r ? 'Las reglas quedaron aceptadas. ' : '') + 'No se pudo guardar el manual: tocá de nuevo'); return render(); }
      S.d.macept.push(...ms);
    }
    S.tab = 'inicio'; refrescar();
  },
  verReglas: () => modal('Reglas', `<div class="card" style="white-space:pre-wrap">${esc(S.d.regla.contenido)}</div>`),
  verManual: el => { const m = S.d.manuales.find(x => x.rol === el.dataset.rol); modal(TIT_MANUAL[el.dataset.rol], `<div class="card" style="white-space:pre-wrap">${esc(m ? m.contenido : '')}</div>`); },
  async aprobar(el) { if (await ok(await sb.from('profiles').update({ estado: 'aprobado' }).eq('id', el.dataset.j), 'Aprobado')) refrescar(); },
  async rechazar(el) { if (confirm('¿Rechazar esta solicitud?') && await ok(await sb.from('profiles').update({ estado: 'rechazado' }).eq('id', el.dataset.j))) refrescar(); },
  async expulsar(el) { if (confirm(`¿Expulsar a ${nombre(el.dataset.j)}? Pierde el acceso al instante.`) && await ok(await sb.from('profiles').update({ estado: 'rechazado' }).eq('id', el.dataset.j), 'Expulsado')) refrescar(); },
  async feedback(el) { const v = document.getElementById('fb').value, at = new Date().toISOString();
    if (await ok(await sb.from('profiles').update({ feedback: v, feedback_at: at }).eq('id', el.dataset.j), 'Devolución guardada')) { delete S.evo[el.dataset.j]; if (el.dataset.j === S.me.id) Object.assign(S.me, { feedback: v, feedback_at: at }); reabrirFicha(el.dataset.j); } },
  /* R14-II: marcar lesionado abre el parte (zona + vuelta estimada); recuperado cierra el parte abierto (si hay) y desmarca.
     profiles.lesionado sigue siendo la fuente de verdad del puntaje */
  async lesion(el) { const p = S.d.perfiles.find(x => x.id === el.dataset.j); if (!p) return;
    if (!p.lesionado) return modal('Marcar lesionado · ' + p.nombre, `<div class="card"><label>Zona<input class="f" id="ptZona" maxlength="40" placeholder="ej. tobillo izquierdo"></label>
      <label>Vuelta estimada (opcional)<input class="f" id="ptVuelta" type="date" min="${hoy()}"></label>
      <label>Nota (opcional, solo la ve el staff)<textarea class="f" id="ptNota" maxlength="300"></textarea></label>
      <button class="btn" data-act="lesionGuardar" data-j="${p.id}">Guardar</button></div>`);
    if (!confirm(`¿${p.nombre} ya está recuperado? Se cierra su parte con alta de hoy.`)) return; // R34-A
    try {
      const r = await sb.from('partes_medicos').update({ alta: hoy() }).eq('jugador_id', p.id).is('alta', null);
      if (await ok(r) && await ok(await sb.from('profiles').update({ lesionado: false }).eq('id', p.id))) reabrirFicha(p.id);
    } catch (e) { console.warn('lesion', e); toast('Sin conexión: probá de nuevo'); } },
  difNo(el) { lsSet(difKey(el.dataset.f), '1'); renderQuieto(); },
  lesionMia(el, e) { e?.preventDefault(); if (S.me.lesionado) return toast('Ya figurás como lesionado');
    modal('Marcar mi lesión', `<div class="card"><label>¿Qué te lesionaste?<input class="f" id="lmZona" maxlength="40" placeholder="ej. tobillo izquierdo"></label>
      <label>¿Desde cuándo?<input class="f" id="lmDesde" type="date" min="${masDias(hoy(), -60)}" max="${hoy()}" value="${el?.dataset?.d || hoy()}"></label>
      <label>¿Cuándo creés que volvés?<input class="f" id="lmVuelta" type="date" min="${hoy()}" max="${masDias(hoy(), 365)}"></label>
      <label>Nota (opcional)<textarea class="f" id="lmNota" maxlength="300" placeholder="ej. turno con el médico el jueves"></textarea></label>
      <label class="pf-f"><span class="sp">Que el plantel vea cuándo vuelvo<small>Opcional. Se ve solo la fecha.</small></span><input type="checkbox" id="lmPub"></label>
      <p class="muted" style="margin:8px 0 10px">El plantel ve que estás lesionado. Qué te pasó y la nota las ven solo vos y el staff. No contás para el puntaje hasta que el staff te dé el alta.</p>
      <button class="btn" style="width:100%" data-act="lesionMiaGuardar">Guardar</button></div>`); },
  async lesionMiaGuardar(el) { const v = x => (document.getElementById(x)?.value || '').trim(), zona = v('lmZona'), desde = v('lmDesde'), vuelta = v('lmVuelta');
    if (!zona) return toast('Poné qué te lesionaste');
    if (!desde || desde > hoy()) return toast('Revisá desde cuándo');
    if (!vuelta || vuelta < hoy()) return toast('Poné una fecha estimada de vuelta');
    const pub = !!document.getElementById('lmPub')?.checked; el.disabled = true;
    let r; try { r = await sb.rpc('lesion_propia', { p_zona: zona, p_desde: desde, p_vuelta: vuelta, p_nota: v('lmNota') }); } catch (e) { r = { error: e }; }
    el.disabled = false;
    if (!r.error && pub) { let q; try { q = await sb.rpc('vuelta_publica_set', { p_publica: true }); } catch (e) { q = { error: e }; }
      if (q.error) { console.warn('vuelta_publica', q.error); cerrar(); toast('Lesión cargada, pero la fecha quedó oculta. Tildala en Ver perfil.'); return refrescar(); } }
    if (await ok(r, 'Lesión cargada. ¡A recuperarse!')) { cerrar(); refrescar(); } }, // sin red el modal queda abierto
  async lesionGuardar(el) { const id = el.dataset.j, v = x => (document.getElementById(x)?.value || '').trim();
    const zona = v('ptZona').slice(0, 40); if (!zona) return toast('Poné la zona de la lesión');
    try { // R26-B: sin red el modal queda abierto
      const ya = await sb.from('partes_medicos').select('id').eq('jugador_id', id).is('alta', null).limit(1); if (!await ok(ya)) return; // R34-A: un reintento no duplica el parte
      if (!ya.data?.length) { const r = await sb.from('partes_medicos').insert({ jugador_id: id, zona, desde: hoy(), vuelta_est: v('ptVuelta') || null, nota: v('ptNota').slice(0, 300) });
        if (!await ok(r)) return; } // si el parte no se guardó, no se marca
      if (await ok(await sb.from('profiles').update({ lesionado: true }).eq('id', id), 'Parte cargado')) reabrirFicha(id);
    } catch (e) { console.warn('lesion', e); toast('Sin conexión: probá de nuevo'); } },
  async tarjeta(el) { try { if (await ok(await sb.from('tarjetas').insert({ jugador_id: el.dataset.j, tipo: el.dataset.tipo, fecha: hoy() }), 'Tarjeta cargada')) reabrirFicha(el.dataset.j); } catch (e) { console.warn('tarjeta', e); toast('Sin conexión: probá de nuevo'); } },
  async borrarTarjeta(el) { const t = S.d.tarjetas.find(x => x.id == el.dataset.id); try { if (confirm('¿Borrar la tarjeta?') && await ok(await sb.from('tarjetas').delete().eq('id', t.id))) reabrirFicha(t.jugador_id); } catch (e) { console.warn('tarjeta', e); toast('Sin conexión: probá de nuevo'); } },
  /* R8: sin recargar las 19 tablas: se suma la fila a S.d.vistos y se redibuja (el contador X/Y se actualiza) */
  async visto(el) {
    const id = +el.dataset.id, yo = S.me.id;
    let r; try { r = await sb.from('vistos').insert({ recurso_id: id, jugador_id: yo }).select().single(); } catch (e) { r = { error: e }; }
    if (r.error?.code === '23505') r = { data: null, error: null }; // R27-A: ya estaba visto (otro dispositivo) = éxito
    if (!(await ok(r, 'Marcado como visto'))) return;
    if (S.d.vistos && S.me?.id === yo && !S.d.vistos.some(x => x.recurso_id === id && x.jugador_id === yo)) S.d.vistos.push(r.data || { recurso_id: id, jugador_id: yo, test_ok: false });
    renderQuieto();
  },
  /* R8: portada sin controls hasta el toque. play() dentro del gesto (iOS); si falla, quedan los controles nativos y la portada */
  playVid(el) {
    const box = el.closest('.vbox'), v = box?.querySelector('video'); if (!v) return;
    v.controls = true;
    let p; try { p = v.play(); } catch { return; }
    Promise.resolve(p).then(() => box.classList.add('on')).catch(() => { v.controls = true; box.classList.remove('on'); });
  },
  test: el => testModal(+el.dataset.id),
  verTest: el => revisarModal(+el.dataset.id, el.dataset.j || null),
  async enviarTest(el) {
    const r = S.d.recursos.find(x => x.id == el.dataset.id);
    const resp = r.preguntas.map((_, i) => { const c = $modal.querySelector(`input[name=t${i}]:checked`); return c ? +c.value : -1; });
    if (resp.includes(-1)) return toast('Respondé todas las preguntas');
    let data, error; // R26-B: sin red el modal queda abierto con las respuestas marcadas
    try { ({ data, error } = await sb.rpc('responder_test', { p_recurso: r.id, p_resp: resp })); } catch (e) { console.warn('test', e); return toast(TXT_RED); }
    if (error) return toast(esErrRed(error.message) ? TXT_RED : 'No se pudo enviar el test. Probá de nuevo');
    if (!data && !S.sinRevision && await revisarModal(r.id, null, true)) { toast('No aprobaste: mirá cuáles te fallaron y probá de nuevo'); refrescar(); return; } // R27-II
    cerrar(); toast(data ? `¡Aprobado! ${r.preguntas.length} de ${r.preguntas.length}` : 'No aprobaste: revisá el material y probá de nuevo'); refrescar();
  },
  nuevoRec: nuevoRecModal,
  codigos: codigosModal,
  fzEj(el) { S.fzEj = el.dataset.ej; renderQuieto(); },
  jdmMes(el) { S.jdmMes = el.dataset.m; renderQuieto(); }, // R37-II: toggle del mes (sin localStorage)
  lbTab(el) { S.lbTab = el.dataset.t; try { localStorage.setItem(LB_KEY, S.lbTab); } catch {} renderQuieto(); }, // R32-II
  infPer(el) { S.infPer = el.dataset.per; renderQuieto(); }, // R14-III: sin localStorage
  infModo(el) { S.infModo = el.dataset.m; renderQuieto(); }, // R21-II: 'tabla' por defecto, sin localStorage
  async infCopiar() { if (!esStaff()) return; const f = proxEntreno(hoy()); if (!f) return;
    toast(await copiarTexto('¿Te vemos en el próximo entreno? ' + fechaCorta(f)) ? 'Copiado: mandáselo por WhatsApp' : 'No se pudo copiar'); },
  infCsv() {
    if (!esStaff()) return;
    const per = infPeriodo();
    const rows = [['Jugador', 'Equipo', 'P', 'T', 'A', 'F', '%', 'Último presente', 'Lesionado', 'Puntaje hoy (4 semanas)'],
      ...filasInforme(per).map(({ p, r }) => [p.nombre, p.equipo, r.P, r.T, r.A, r.F, p.lesionado || r.pct == null ? '' : r.pct, r.ult ? r.ult.split('-').reverse().join('/') : '', p.lesionado ? 'Sí' : '', (s => s.lesionado || !s.ses ? '' : s.total)(puntaje(p))])];
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(csvQ).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `ponent-asistencia-${per.csv}.csv`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000); toast('CSV descargado');
  },
  fzRm(el) { const i = document.getElementById('f_' + FZ[el.dataset.ej][0]); if (i) { i.scrollIntoView({ block: 'center' }); i.focus({ preventScroll: true }); } },
  responderCod(el) { const h = hoy(), { rec, q } = codHoy(h), c = q?.ops[+el.dataset.i]; if (!c || rec) return renderQuieto();
    try { localStorage.setItem(ck(h), JSON.stringify({ r: c === q.ok ? 'ok' : 'mal', sel: c.nombre, q: q.ok.id, ops: q.ops.map(x => x.id) })); } catch {}
    if (c === q.ok) S.codPop = h; renderQuieto(); },
  codMas(el) { el.parentElement.querySelector('.cod-det')?.classList.toggle('abierto'); },
  anotadores: anotadoresModal,
  async guardarAnot() {
    const g = leerAnotadores(document.getElementById('anotTxt').value);
    if (!g.length) return toast('No encontré anotadores en ese texto. Copiá la página entera de iSquad.');
    if (await ok(await sb.from('torneo').update({ goleadores: g, goleadores_at: new Date().toISOString() }).eq('id', 1), `${g.length} anotadores actualizados`)) { cerrar(); refrescar(); }
  },
  async guardarRec() {
    const g = id => document.getElementById(id).value.trim();
    const vids = [...document.getElementById('rVid').files];
    if (vids.length) return subirVideos(vids, g('rGrupo'), g('rSec'), document.getElementById('rOb').checked, vids.length === 1 ? g('rTit') : '');
    if (!g('rTit') || !g('rUrl')) return toast('Falta el título o el link');
    if (g('rUrl') !== '#codigos' && !urlSegura(g('rUrl'))) return toast('El link tiene que empezar con https://'); // R11-E
    const qs = [0, 1, 2].map(i => ({ q: g('q' + i), opciones: [0, 1, 2].map(o => g(`q${i}o${o}`)), c: +$modal.querySelector(`input[name=c${i}]:checked`).value }));
    const completas = qs.filter(q => q.q && q.opciones.every(Boolean));
    if (completas.length && completas.length < 3) return toast('Completá las 3 preguntas o ninguna');
    const { data, error } = await sb.from('recursos').insert({ titulo: g('rTit'), detalle: g('rDet') || null, seccion: g('rSec'), url: g('rUrl'), obligatorio: document.getElementById('rOb').checked, preguntas: completas.map(({ q, opciones }) => ({ q, opciones })) }).select().single();
    if (error) return toast(msgErr(error));
    if (completas.length) { // R27-C: sin respuestas el test no se puede aprobar: se borra el recurso y el modal queda abierto
      let rr; try { rr = await sb.from('recursos_respuestas').insert({ recurso_id: data.id, correctas: completas.map(q => q.c) }); } catch (e) { rr = { error: e }; }
      if (rr.error) { let del; try { del = await sb.from('recursos').delete().eq('id', data.id); } catch (e) { del = { error: e }; }
        if (del.error) { console.warn('recurso sin respuestas', data.id, del.error); cerrar(); toast('Se publicó sin respuestas: borralo desde Material y cargalo de nuevo', null, 6000); refrescar(); return; } // R28-C
        return toast(esErrRed(rr.error.message || '') ? 'Sin conexión: probá de nuevo' : 'No se pudo guardar el test: probá de nuevo'); }
    }
    cerrar(); toast('Material agregado'); refrescar();
  },
  async borrarRec(el) { const r = S.d.recursos.find(x => x.id == el.dataset.id);
    if (confirm('¿Borrar este material?') && await ok(await sb.from('recursos').delete().eq('id', el.dataset.id))) { if (r && r.video) { let rm; try { rm = await sb.storage.from('videos').remove([r.video]); } catch (e) { rm = { error: e }; } // R28-A
        if (rm?.error) { console.warn('video huérfano', r.video); toast('Se borró el material, pero el video quedó guardado: avisale al admin', null, 6000); } }
      refrescar(); } },
  verPerfil() { S.verPerfil = !S.verPerfil; S.perfAbierto = false; render(); if (S.verPerfil) cargarRm(S.me.id); if (S.verPerfil) $app.querySelector('#perfil')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  detEditar(el) { const r = S.d.recursos.find(x => x.id == el.dataset.id); if (!r) return;
    modal('Puntos clave · ' + r.titulo, `<div class="card"><p class="muted" style="margin:0 0 8px">Un punto por línea. Se muestra abajo del video para todo el plantel.</p><textarea class="f" id="detTxt" rows="7" maxlength="1500" placeholder="Ej: El que amaga adelante queda enseguida como opción para recibir">${esc(detLineas(r.detalle).join('\n'))}</textarea><button class="btn" style="width:100%;margin-top:10px" data-act="detGuardar" data-id="${r.id}">Guardar</button></div>`); },
  async detGuardar(el) { const v = detLineas((document.getElementById('detTxt') || {}).value).join('\n');
    if (await ok(await sb.rpc('puntos_clave_set', { p_id: +el.dataset.id, p_detalle: v || null }))) { cerrar(); toast(v ? 'Puntos guardados' : 'Puntos borrados'); refrescar(); } },
  quienes(el) {
    const id = +el.dataset.id, r = S.d.recursos.find(x => x.id === id);
    const fila = p => { const v = S.d.vistos.find(x => x.recurso_id === id && x.jugador_id === p.id); return `<div class="li"><span class="sp">${esc(p.nombre)}</span><span class="pill ${v ? 'sello' : 'pend'}">${!v ? 'No lo vio' : (r.preguntas || []).length ? (v.test_ok ? 'Visto · test ✓' : 'Visto · test pendiente') : 'Visto'}</span>${v && (r.preguntas || []).length && !S.sinRevision ? `<button class="btn ghost sm" data-act="verTest" data-id="${id}" data-j="${p.id}">Ver</button>` : ''}</div>`; };
    modal(r.titulo, `<div class="card">${jugadores().map(fila).join('')}</div>`);
  },
  planEditar() { planModal(); }, // R28-II
  planDesde(el) { planModal(planDe(el.dataset.f)); },
  planMas() { const bl = filasLeidas(); if (bl.length >= PL_MAX) return; bl.push({ t: '', min: '' }); pintarFilas(bl, bl.length - 1); },
  planMenos(el) { const bl = filasLeidas(); bl.splice(+el.dataset.i, 1); if (!bl.length) bl.push({ t: '', min: '' }); pintarFilas(bl, Math.min(+el.dataset.i, bl.length - 1)); },
  async planGuardar() { const v = leerPlan(); if (v) await guardarPlan(v.bloques, v.nota); },
  async planVaciar() { await guardarPlan([], null); },
  async planCopiar() { const x = planDe(S.fecha); if (hayPlan(x)) toast(await copiarTexto(planTexto(x)) ? 'Copiado: pegalo en el grupo' : 'No se pudo copiar'); },
  agendar(el) { // R19-III
    const m = (S.d.torneo?.fixture || []).find(x => x.fecha === el.dataset.f);
    if (!m) return toast('No encontramos el partido');
    const url = URL.createObjectURL(new Blob([icsPartido(m)], { type: 'text/calendar;charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = `ponent-${m.fecha.slice(0, 10)}.ics`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Abrilo para agregarlo a tu calendario');
  },
  editarTorneo() { S.editTorneo = true; render(); },
  async guardarTorneo() {
    const t = structuredClone(S.d.torneo);
    document.querySelectorAll('[data-tb]').forEach(i => { t.tabla[+i.dataset.tb][i.dataset.k] = Number(i.value) || 0; });
    document.querySelectorAll('[data-fx]').forEach(i => { t.fixture[+i.dataset.fx][i.dataset.k] = i.value === '' ? null : Number(i.value); });
    t.tabla.sort((a, b) => b.pts - a.pts || b.dif - a.dif).forEach((f, i) => f.pos = i + 1);
    if (await ok(await sb.from('torneo').update({ tabla: t.tabla, fixture: t.fixture, actualizado: new Date().toISOString() }).eq('id', 1), 'Torneo actualizado')) { S.editTorneo = false; refrescar(); }
  },
  async sync(el) {
    el.disabled = true; el.textContent = 'Actualizando…';
    const { data, error } = await sb.functions.invoke('sync-isquad');
    toast(error ? 'No se pudo conectar' : data.ok ? `Actualizado: jornada ${data.jornada}` : 'iSquad no respondió: cargalo a mano');
    refrescar();
  },
  editarReglas() {
    modal('Editar reglas', `<p class="muted">Al publicar, se crea la versión ${(S.d.regla?.version || 0) + 1} y todos tienen que volver a aceptarlas.</p>
      <textarea class="f" id="rg" style="min-height:50vh">${esc(S.d.regla?.contenido || '')}</textarea><button class="btn" style="width:100%" data-act="publicarReglas">Publicar nueva versión</button>`);
  },
  async publicarReglas() { if (await ok(await sb.from('reglas').insert({ version: (S.d.regla?.version || 0) + 1, contenido: document.getElementById('rg').value }), 'Reglas publicadas')) { cerrar(); refrescar(); } },
  editarManual(el) {
    const m = S.d.manuales.find(x => x.rol === el.dataset.rol);
    modal('Editar ' + TIT_MANUAL[el.dataset.rol].toLowerCase(), `<p class="muted">Al publicar, se crea la versión ${(m?.version || 0) + 1} y los que tengan ese rol vuelven a aceptarlo.</p>
      <textarea class="f" id="mn" style="min-height:50vh">${esc(m?.contenido || '')}</textarea><button class="btn" style="width:100%" data-act="publicarManual" data-rol="${el.dataset.rol}">Publicar nueva versión</button>`);
  },
  async publicarManual(el) {
    const m = S.d.manuales.find(x => x.rol === el.dataset.rol);
    if (await ok(await sb.from('manuales').upsert({ rol: el.dataset.rol, version: (m?.version || 0) + 1, contenido: document.getElementById('mn').value }), 'Manual publicado')) { cerrar(); refrescar(); }
  },
  /* Partidos */
  async crearPartido() {
    const g = id => document.getElementById(id).value.trim();
    if (await ok(await sb.from('partidos').insert({ fecha: S.fecha, division: S.div, rival: g('pRival') || null, local: g('pLocal') === '1', hora: g('pHora') || null, campo: g('pCampo') || null }))) refrescar();
  },
  async borrarPartido(el, e) { e.preventDefault(); if (confirm('¿Borrar el partido y su convocatoria?') && await ok(await sb.from('partidos').delete().eq('id', partidoActual().id))) refrescar(); },
  quitarConv(el) {
    const pa = partidoActual(), jid = el.dataset.j; if (!pa) return;
    return enCola(async () => { // misma cola que convocar: un quitar no se cruza con un convocar en vuelo
      let r; try { r = await sb.from('convocados').delete().eq('partido_id', pa.id).eq('jugador_id', jid); } catch (e) { r = { error: e }; }
      if (r.error) { console.warn('quitarConv', r.error); toast('No se pudo quitar'); return refrescar(); }
      if (S.d.convocados) { S.d.convocados = S.d.convocados.filter(c => !(c.partido_id === pa.id && c.jugador_id === jid)); renderQuieto(); }
    }).finally(recargaPendiente);
  },
  pdf() {
    const pa = partidoActual();
    if (!S.d.convocados.some(c => c.partido_id === pa.id)) return toast('Primero convocá jugadores');
    const w = window.open('', '_blank');
    if (!w) return toast('Permití las ventanas emergentes para generar el PDF');
    pdfConvocatoria(w);
  },
  /* Posts */
  publicar() { return postNuevo(document.getElementById('nuevoPost'), {}); },
  /* Solo admin, sin botón visible: simula racha/insignias en memoria (nada se escribe en la base). Recargar vuelve a lo real.
     data-hasta = "hoy" simulado (def. 2027-01-14); data-j14 = estado de Nico el jue 14/01 (def. sin marcar) */
  dbgRacha(el) {
    if (!esAdmin()) return;
    const yo = S.me.id, j14 = el.dataset.j14 || null;
    const plan = [['2026-12-14', 'falto'], ['2026-12-15', 'presente'], ['2026-12-17', 'presente'], ['2026-12-19', 'falto'], ['2026-12-22', 'falto'],
      ['2027-01-04', 'aviso'], ['2027-01-05', 'presente'], ['2027-01-11', 'presente'], ['2027-01-12', 'tarde'], ['2027-01-14', j14]]; // sin fila el jue 07/01
    S.d.entrenos = plan.map(([fecha], i) => ({ id: -(i + 1), fecha }));
    S.d.asist = plan.map(([, e], i) => e && { entrenamiento_id: -(i + 1), jugador_id: yo, estado: e }).filter(Boolean);
    S.d.partidos = [{ id: -1, fecha: '2026-12-19', division: 'DHB' }];
    S.d.convocados = [{ partido_id: -1, jugador_id: yo, numero: 9, estado: 'vino', puntos: 5 }];
    S.d.tarjetas = [];
    S.dbgHasta = el.dataset.hasta || '2027-01-14';
    render();
  },
  venis(el) { responder(el.dataset.f, el.dataset.e); },
  verConvocatoria(el) { // R10-II
    const pa = S.d.partidos.find(x => x.id === +el.dataset.id); if (!pa) return;
    S.xvPa = pa.id; S.xvModo = S.xvModo || 'cancha';
    modal(`vs ${pa.rival || 'rival a definir'}`, `<div id="xvBody">${vConvModal(pa)}</div>`);
  },
  xvModo(el) { // R24-1: re-render solo del cuerpo del modal; el foco queda en el botón del toggle
    const pa = S.d.partidos.find(x => x.id === S.xvPa), box = document.getElementById('xvBody'); if (!pa || !box) return;
    S.xvModo = el.dataset.m; box.innerHTML = vConvModal(pa); marcarOvf();
    box.querySelector(`.xvtog [data-m="${S.xvModo}"]`)?.focus({ preventScroll: true });
  },
  resumenAbrir() { const t = resumenTexto(S.fecha); if (!t) return;
    modal('Resumen para el grupo', `<textarea class="f res-ta" id="resTxt" readonly rows="6">${esc(t)}</textarea><div class="row res-row"><button class="btn sm" data-act="resumenCopiar">Copiar</button>${navigator.share ? '<button class="btn ghost sm" data-act="resumenShare">Compartir</button>' : ''}</div>`); },
  async resumenCopiar() { const ta = document.getElementById('resTxt'); if (!ta) return;
    if (await copiarTexto(ta.value)) toast('Copiado: pegalo en el grupo'); else { toast('No se pudo copiar'); ta.focus({ preventScroll: true }); ta.select(); } },
  async resumenShare() { const ta = document.getElementById('resTxt'); if (!ta) return;
    try { await navigator.share({ text: ta.value }); } catch (e) { if (e?.name !== 'AbortError') console.warn('share', e); } },
  vacHice() {
    const h = hoy(); if (h < VAC_ACT.ini || h > VAC_ACT.fin) return;
    const d = vacDias(); if (d.includes(h)) return renderQuieto();
    d.push(h); d.sort(); if (!vacGuardar(d)) return;
    if (d.length >= VAC_ACT.meta) { let ok = true; try { ok = localStorage.getItem(vacK() + ':ok') === '1'; if (!ok) localStorage.setItem(vacK() + ':ok', '1'); } catch {} if (!ok) toast('Llegás a la vuelta en forma 🔥'); }
    renderQuieto();
  },
  vacDeshacer(el, e) { e?.preventDefault(); const h = hoy(), d = vacDias(); if (d.includes(h) && !vacGuardar(d.filter(f => f !== h))) return; renderQuieto(); },
  async vacCompartir() {
    const text = vacTexto(vacDias().length);
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    toast(await copiarTexto(text) ? 'Copiado: pegalo en el grupo' : 'No se pudo copiar');
  },
  async compartirBloque() {
    const text = bloqueTexto(S.me);
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    toast(await copiarTexto(text) ? 'Copiado: pegalo en el grupo' : 'No se pudo copiar');
  },
  async compartirConv() {
    const m = convMia(); if (!m) return; const text = convTexto(m);
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    toast(await copiarTexto(text) ? 'Copiado, pegalo donde quieras' : 'No se pudo copiar');
  },
  irConvocatoria(el) { // R10-III: lleva a Entreno → Partido (el rival y la hora salen del fixture; no crea nada)
    S.tab = 'entreno'; S.fecha = el.dataset.f; S.div = el.dataset.dv || 'DHB'; S.pFecha = el.dataset.f; render(); scrollTo(0, 0);
  },
  irTorneo() { document.getElementById('torneo')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); },
  instalar: () => instalarModal(),
  async instAndroid() { const e = window.__bip; if (!e) return instalarModal();
    window.__bip = null; // el aviso sirve una sola vez
    try { await e.prompt(); const c = await e.userChoice; if (c?.outcome === 'accepted') { toast('Listo, buscala en tu pantalla de inicio'); return cerrar(); } } catch (err) { console.warn('instalar', err); }
    if (!$modal.hidden && $modal.querySelector('.inst')) instalarModal(); },
  instCerrar() { lsSet('ponent_inst_x', '1'); renderQuieto(); },
  instGuia() { cerrar(); guiaIOS(); },
  async pushAvisar(el) { // r52
    const p = S.d.perfiles.find(x => x.id === el.dataset.j), k = el.dataset.k; if (!p || (k === 'qdq' && !qdqDe(p).length)) return renderQuieto();
    el.disabled = true; const d = await mandarAvisos([{ id: p.id, texto: plant(p, k)[0] }]);
    if (!d) { el.disabled = false; return toast('No se pudo enviar el aviso'); }
    if (d.enviados && el.dataset.id) segMarcar(el.dataset.id);
    await recargarPush(); renderQuieto();
    toast(d.enviados ? 'Aviso enviado a ' + p.nombre.split(' ')[0] : d.fallaron ? 'No le llegó: probá por WhatsApp' : 'Ya lo avisaron hace menos de una hora'); },
  async pushTodos(el) { // r52: a cada uno, lo que le falta a él
    const L = jugadores().filter(juegaP).filter(p => tienePush(p) && !avisado(p) && qdqDe(p).length); if (!L.length) return renderQuieto();
    if (!confirm(L.length === 1 ? `¿Mandarle el aviso a ${L[0].nombre}?` : `¿Mandar el aviso a ${L.length} jugadores? A cada uno le llega lo que le falta.`)) return;
    el.disabled = true; const d = await mandarAvisos(L.map(p => ({ id: p.id, texto: plant(p, 'qdq')[0] })));
    if (!d) { el.disabled = false; return toast('No se pudieron enviar los avisos'); }
    await recargarPush(); renderQuieto();
    toast(`${d.enviados === 1 ? 'Aviso enviado a 1 jugador' : `Aviso enviado a ${d.enviados} jugadores`}${d.fallaron ? `. A ${d.fallaron} no le llegó` : ''}`, null, 5000); },
  pushCerrar() { lsSet('ponent_push_x', '1'); renderQuieto(); },
  async pushOff() { try { await apagarPush(); S.pushOn = false; lsSet('ponent_push_x', '1'); toast('Avisos desactivados'); renderQuieto(); } catch (e) { console.warn('push', e); toast('No se pudieron desactivar'); } },
  async pushOn() { try { await activarPush(); } catch (e) { console.warn('push', e); toast('No se pudieron activar los avisos'); } }, // pedido 15
  async instCopiar() { toast(await copiarTexto(ESPEJO) ? 'Link copiado: pegalo en Safari' : 'No se pudo copiar'); },
  async qdqCopiar() { toast(await copiarTexto(qdqGrupo()) ? 'Copiado, pegalo en el grupo' : 'No se pudo copiar'); },
  irPend() { const c = $app.querySelector('.card.pend'); if (c) c.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); else acciones.arriba(); }, // R25-II
  segLes(el) { // R36-1: el <a> abre WhatsApp solo (sin preventDefault); acá solo se anota la fecha en este celular
    segMarcar(el.dataset.id);
    setTimeout(renderQuieto); },
  irLesSeg() { S.tab = 'equipo'; S.lesSegAbierto = true; render(); $app.querySelector('.lesseg')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); },
  pendIr(el) { // R25-II: cada fila de 'Pendientes' lleva al lugar donde se resuelve
    const k = el.dataset.pk, v = el.dataset.pv, ir = sel => { const x = $app.querySelector(sel); if (x) x.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return x; };
    if (k === 'venis') ir('.card.venis');
    else if (k === 'conf') ir('.cconf-box');
    else if (k === 'conv') { el.dataset.id = v; acciones.verConvocatoria(el); }
    else if (k === 'rec') { const r = S.d.recursos.find(x => String(x.id) === v); if (r) { matSecPoner(r.seccion, true); if (r.video) { jugAb().add(r.id); jugAbGuardar(); } } S.tab = 'material'; render(); scrollTo(0, 0); ir('#rec-' + CSS.escape(v)); }
    else if (k === 'fij') { S.tab = 'posts'; render(); scrollTo(0, 0); }
    else if (k === 'rm') { S.verPerfil = true; S.perfAbierto = true; render(); cargarRm(S.me.id); const i = ir('#f_rm_banca'); i?.focus({ preventScroll: true }); }
  },
  matSec(el) { const ab = el.getAttribute('aria-expanded') !== 'true', b = document.getElementById(el.getAttribute('aria-controls')); // R35-II: sin render() (los <video> no se recrean)
    matSecPoner(el.dataset.k, ab); el.setAttribute('aria-expanded', String(ab)); if (b) b.hidden = !ab; },
  arriba() { scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); },
  venisCambiar(el, e) { e.preventDefault(); S.venisAbierto[el.dataset.f] = true; render(); },
  vacAbrir(el, e) { e.preventDefault(); S.vacAbierto = !S.vacAbierto; renderQuieto(); }, // R33-1
  async vacGuardar() {
    const a = document.getElementById('vacDesde')?.value, b = document.getElementById('vacHasta')?.value;
    if (!a || !b) return toast('Elegí desde y hasta');
    if ((a > b ? a : b) > masDias(hoy(), VAC_MAX)) return toast('Podés cargar hasta el ' + fechaCorta(masDias(hoy(), VAC_MAX)));
    const fs = diasRango(a, b), yo = S.me.id;
    if (!fs.length) return toast('En esas fechas no hay entrenos ni partidos');
    if (fs.some(f => S.dispoPend.has(f))) return toast('Esperá un segundo');
    const ya = fs.find(f => ['si', 'tarde'].includes(dispoDe(f, yo)?.estado));
    if (ya && !confirm('Ya habías dicho que venías el ' + fechaCorta(ya) + '. ¿Lo cambiamos a vacaciones?')) return;
    const ISO = new Date(Date.now()).toISOString(), rows = fs.map(f => ({ fecha: f, jugador_id: yo, estado: 'no', nota: 'Vacaciones', updated_at: ISO }));
    const prev = fs.map(f => dispoDe(f, yo) || null);
    const poner = (f, row) => { S.d.dispo = S.d.dispo.filter(x => !(x.fecha === f && x.jugador_id === yo)); if (row) S.d.dispo.push(row); S.dispoLocal.set(f, { row, yo, t: Date.now() }); };
    rows.forEach(r => { poner(r.fecha, r); S.dispoPend.add(r.fecha); }); S.vacAbierto = false; renderQuieto();
    try { const r = await sb.from('disponibilidad').upsert(rows, { onConflict: 'fecha,jugador_id' }); if (r.error) throw r.error; toast('Listo: el staff ya lo ve. Son ' + fs.length + (fs.length === 1 ? ' fecha' : ' fechas')); }
    catch (e) { console.warn('vacaciones', e); fs.forEach((f, i) => poner(f, prev[i])); toast(msgErr(e)); }
    finally { fs.forEach(f => S.dispoPend.delete(f)); renderQuieto(); }
  },
  async vacCancelar(el) {
    if (S.dispoPend.size) return toast('Esperá un segundo');
    if (!confirm('¿Cancelar estas vacaciones? Vas a tener que contestar ¿Venís? de nuevo.')) return;
    const yo = S.me.id, { a, b } = el.dataset, prev = S.d.dispo.filter(x => x.jugador_id === yo && x.nota === 'Vacaciones' && x.fecha >= a && x.fecha <= b);
    S.d.dispo = S.d.dispo.filter(x => !prev.includes(x)); prev.forEach(x => S.dispoLocal.set(x.fecha, { row: null, yo, t: Date.now() })); renderQuieto();
    try { const r = await sb.from('disponibilidad').delete().eq('jugador_id', yo).eq('nota', 'Vacaciones').gte('fecha', a).lte('fecha', b); if (r.error) throw r.error; toast('Vacaciones canceladas'); }
    catch (e) { console.warn('vacaciones', e); prev.forEach(x => { S.d.dispo.push(x); S.dispoLocal.set(x.fecha, { row: x, yo, t: Date.now() }); }); toast(msgErr(e)); renderQuieto(); }
  },
  confPart(el) { responder(el.dataset.f, el.dataset.e); }, // R23-II: misma cola de intención que ¿Venís?
  confCambiar(el, e) { e.preventDefault(); S.venisAbierto[el.dataset.f] = true; renderQuieto(); },
  dbgJuega() { if (!esAdmin()) return; S.me.juega = S.me.juega === false ? undefined : false; render(); },
  async borrarPost(el) { // R10-B: 1 request; se van el post, sus respuestas y los likes de todos
    if (!confirm('¿Borrar el post?')) return;
    const id = +el.dataset.id;
    let r; try { r = await sb.from('posts').delete().eq('id', id).select('id'); } catch (e) { r = { error: e }; }
    if (r.error || !(r.data || []).length) { if (r.error) console.warn('borrarPost', r.error); return toast('No se pudo borrar'); }
    const ids = new Set([id, ...S.d.posts.filter(x => x.parent_id === id).map(x => x.id)]);
    S.d.posts = S.d.posts.filter(x => !ids.has(x.id)); S.d.likes = S.d.likes.filter(l => !ids.has(l.post_id));
    if (ids.has(S.resp)) S.resp = null;
    renderQuieto();
  },
};

/* Asistencia a entrenamiento: un toque, guarda al instante */
/* Primer toque del día: un solo insert por fecha (los demás toques esperan la misma promesa) y la marca se ve al instante */
async function marcar(jid, estado, fecha = S.fecha) {
  let ent = S.d.entrenos.find(e => e.fecha === fecha);
  if (!ent) {
    let p = S.entPend.get(fecha);
    if (!p) {
      p = Promise.resolve(sb.from('entrenamientos').insert({ fecha }).select().single())
        .then(r => r.error?.code === '23505' ? sb.from('entrenamientos').select().eq('fecha', fecha).single() : r)
        .catch(e => ({ error: e }));
      S.entPend.set(fecha, p);
    }
    S.asisPend.set(jid, estado); render();
    const r = await p;
    if (S.entPend.get(fecha) === p) S.entPend.delete(fecha);
    if (r.error) { if (S.asisPend.size) { S.asisPend.clear(); toast('No se pudo crear el entreno, probá de nuevo'); render(); } return; }
    ent = S.d.entrenos.find(e => e.id === r.data.id);
    if (!ent) { ent = r.data; S.d.entrenos.push(ent); }
    if (!S.asisPend.has(jid)) return; // otro toque ya la resolvió (o se limpió la sesión)
    estado = S.asisPend.get(jid); S.asisPend.delete(jid); // el último toque sobre ese jugador gana
  }
  /* Igual que like(): gana el último toque, un solo upsert en vuelo por jugador y en serie */
  const k = ent.id + '|' + jid, eid = ent.id;
  const fila = () => S.d.asist.find(a => a.entrenamiento_id === eid && a.jugador_id === jid);
  const aplicar = v => { const f = fila(); if (v == null) S.d.asist = S.d.asist.filter(a => a !== f); else if (f) f.estado = v; else S.d.asist.push({ entrenamiento_id: eid, jugador_id: jid, estado: v }); };
  if (!S.asisConf.has(k)) S.asisConf.set(k, fila()?.estado ?? null);
  S.asisWant.set(k, estado); aplicar(estado); renderQuieto();
  if (S.asisVuelo.has(k)) return;
  S.asisVuelo.add(k);
  while (S.asisWant.has(k) && S.asisWant.get(k) !== S.asisConf.get(k)) {
    const v = S.asisWant.get(k);
    let r; try { r = await sb.from('asistencias').upsert({ entrenamiento_id: eid, jugador_id: jid, estado: v }); } catch (e) { r = { error: e }; }
    if (!S.asisVuelo.has(k)) return; // se limpió la sesión en el medio
    if (r.error) { console.warn('asistencia', r.error); aplicar(S.asisConf.get(k)); S.asisWant.delete(k); toast('No se pudo guardar la asistencia'); renderQuieto(); break; }
    S.asisConf.set(k, v);
  }
  S.asisVuelo.delete(k); S.asisWant.delete(k); S.asisConf.delete(k); // el próximo toque parte de S.d (ya confirmado)
  recargaPendiente();
}
/* Convocatoria: el siguiente número libre del 1 al 23.
   R7: los toques se encolan en serie (S.convCola) y cada uno calcula el número libre cuando le toca, desde S.d.convocados ya actualizado:
   así 3 toques rápidos dan 1, 2, 3 y no tres veces el mismo. No hay unique(partido_id, numero) en la base a propósito:
   el swap de cambiarNumero son 2 PATCH separados y en el medio hay dos filas con el mismo número (chocaría). */
const enCola = fn => (S.convCola = (S.convCola || Promise.resolve()).then(fn).catch(e => console.warn('convocados', e)));
function convocar(jid) {
  const pa = partidoActual(); if (!pa) return;
  const k = pa.id + '|' + jid;
  S.convPend.add(k); renderQuieto(); // se ve al instante como pendiente
  return enCola(() => convocar1(pa, jid)).finally(() => { if (S.convPend.delete(k)) renderQuieto(); recargaPendiente(); });
}
async function convocar1(pa, jid) {
  if (!S.d.convocados) return; // se cerró la sesión en el medio
  const usados = S.d.convocados.filter(c => c.partido_id === pa.id).map(c => c.numero);
  if (S.d.convocados.some(c => c.partido_id === pa.id && c.jugador_id === jid)) return;
  const n = Array.from({ length: 23 }, (_, i) => i + 1).find(i => !usados.includes(i));
  if (!n) return toast('Ya hay 23 convocados');
  let r; try { r = await sb.from('convocados').insert({ partido_id: pa.id, jugador_id: jid, numero: n }).select().single(); } catch (e) { r = { error: e }; }
  if (r.error) { console.warn('convocar', r.error); S.convPend.delete(pa.id + '|' + jid); toast('No se pudo convocar'); return refrescar(); }
  if (S.d.convocados) { S.convPend.delete(pa.id + '|' + jid); S.d.convocados.push(r.data); renderQuieto(); }
}
/* R23-I: swap con rollback. Si el 2º PATCH falla, el otro vuelve a su número; si todo sale bien, estado local + renderQuieto (0 requests extra) */
async function cambiarNumero(jid, n) {
  const pa = partidoActual(), yo = pa && S.d.convocados?.find(c => c.partido_id === pa.id && c.jugador_id === jid);
  if (!pa || !yo) return refrescar(); // fila borrada por otro staff o sesión cerrada
  const viejo = yo.numero ?? null, otro = S.d.convocados.find(c => c.partido_id === pa.id && c.numero === n && c.jugador_id !== jid);
  const upd = (num, j) => sb.from('convocados').update({ numero: num }).eq('partido_id', pa.id).eq('jugador_id', j).then(r => r, e => ({ error: e }));
  if (otro && !(await ok(await upd(viejo, otro.jugador_id)))) return refrescar();
  if (!(await ok(await upd(n, jid)))) {
    if (otro) { const r = await upd(n, otro.jugador_id); if (r.error) console.warn('rollback numero', r.error); }
    return refrescar();
  }
  yo.numero = n; if (otro) otro.numero = viejo;
  renderQuieto();
}
/* Vino / No vino: mismo patrón que marcar() (R6-1): gana el último toque, un solo PATCH en vuelo por jugador, en serie */
async function marcarPartido(jid, estado) {
  const pa = partidoActual(); if (!pa) return;
  const pid = pa.id, k = 'p' + pid + '|' + jid, fila = () => S.d.convocados?.find(x => x.partido_id === pid && x.jugador_id === jid);
  const c = fila(); if (!c) return;
  const nuevo = (c.estado ?? null) === estado ? null : estado;
  const aplicar = v => { const f = fila(); if (f) f.estado = v; };
  if (!S.cvConf.has(k)) S.cvConf.set(k, c.estado ?? null);
  S.cvWant.set(k, nuevo); aplicar(nuevo); renderQuieto();
  if (S.cvVuelo.has(k)) return;
  S.cvVuelo.add(k);
  while (S.cvWant.has(k) && S.cvWant.get(k) !== S.cvConf.get(k)) {
    const v = S.cvWant.get(k);
    let r; try { r = await sb.from('convocados').update({ estado: v }).eq('partido_id', pid).eq('jugador_id', jid); } catch (e) { r = { error: e }; }
    if (!S.cvVuelo.has(k)) return; // se limpió la sesión en el medio
    if (r.error) { console.warn('convocados estado', r.error); aplicar(S.cvConf.get(k)); S.cvWant.delete(k); toast('No se pudo guardar'); renderQuieto(); break; }
    S.cvConf.set(k, v);
  }
  S.cvVuelo.delete(k); S.cvWant.delete(k); S.cvConf.delete(k);
  recargaPendiente();
}
async function guardarMin(el, jid) { // r54: vacío = sin cargar (no es lo mismo que 0)
  const pa = partidoActual(); if (!pa) return;
  const v = el.value === '' ? null : Math.min(100, Math.max(0, Math.round(+el.value) || 0));
  let r; try { r = await sb.from('convocados').update({ minutos: v }).eq('partido_id', pa.id).eq('jugador_id', jid); } catch (e) { r = { error: e }; }
  if (r.error) { console.warn('minutos', r.error); toast('No se pudieron guardar los minutos'); return refrescar(); }
  const c = S.d.convocados?.find(x => x.partido_id === pa.id && x.jugador_id === jid); if (c) c.minutos = v;
  el.value = v ?? ''; toast('Minutos guardados'); recargaPendiente();
}
async function guardarPts(el, jid) {
  const pa = partidoActual(); if (!pa) return;
  const v = Math.max(0, +el.value || 0);
  let r; try { r = await sb.from('convocados').update({ puntos: v }).eq('partido_id', pa.id).eq('jugador_id', jid); } catch (e) { r = { error: e }; }
  if (r.error) { console.warn('puntos', r.error); toast('No se pudieron guardar los puntos'); return refrescar(); }
  const c = S.d.convocados?.find(x => x.partido_id === pa.id && x.jugador_id === jid); if (c) c.puntos = v;
  toast('Puntos guardados'); recargaPendiente();
}

/* Like optimista que nunca se pierde: cada tap cambia la UI al instante y anota la intención (S.likesWant).
   Un solo request en vuelo por post; al volver, si la intención cambió, manda lo que falte. Taps pares en vuelo = 0 requests extra. */
const renderQuieto = () => { const y = scrollY; render(); scrollTo(0, y); };
async function like(id) {
  const yo = S.me.id, tengo = () => S.d.likes.some(l => l.post_id === id && l.jugador_id === yo);
  const aplicar = v => { S.d.likes = S.d.likes.filter(l => !(l.post_id === id && l.jugador_id === yo)); if (v) S.d.likes.push({ post_id: id, jugador_id: yo }); S.likesLocal.set(id, { mio: v, yo, t: Date.now() }); };
  const enVuelo = S.likesPend.has(id), deseado = !tengo();
  let conf = !deseado; // lo último confirmado en la base (válido si no había nada en vuelo)
  S.likesWant.set(id, deseado); S.likesPend.add(id); aplicar(deseado);
  navigator.vibrate?.(8);
  renderQuieto();
  if (deseado) { const b = $app.querySelector(`[data-like="${id}"]`); if (b) { b.classList.add('pop'); setTimeout(() => b.classList.remove('pop'), 400); } }
  if (enVuelo) return;
  while (S.likesWant.has(id) && S.likesWant.get(id) !== conf) {
    const v = S.likesWant.get(id);
    let r; try { r = await (v ? sb.from('post_likes').insert({ post_id: id, jugador_id: yo }) : sb.from('post_likes').delete().eq('post_id', id).eq('jugador_id', yo)); } catch (e) { r = { error: e }; }
    if (r.error?.code === '23505' && v) r = {}; // R27-A: el like ya existía = éxito
    if (r.error) { console.warn('like', r.error); aplicar(conf); toast('No se pudo guardar el me gusta'); break; }
    conf = v;
  }
  S.likesPend.delete(id); S.likesWant.delete(id); renderQuieto(); recargaPendiente();
}
/* Foto de perfil: se recorta cuadrada y se achica a 256 px (~25 KB) antes de subir */
async function subirFoto(file, input) {
  leerBorrador();
  if (S.subiendo) return;
  S.subiendo = true; toast('Subiendo foto…');
  try {
    const img = await abrirImagen(file);
    const w = img.width, h = img.height, lado = Math.min(w, h), c = document.createElement('canvas');
    c.width = c.height = 256;
    c.getContext('2d').drawImage(img, (w - lado) / 2, (h - lado) / 2, lado, lado, 0, 0, 256, 256);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); // JPEG: lo generan todos los navegadores (Safari no genera WebP)
    if (!blob) throw new Error('sin imagen');
    const up = await sb.storage.from('fotos').upload(S.me.id + '.webp', blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '604800' });
    if (up.error) throw new Error('storage: ' + up.error.message);
    const r = await sb.from('profiles').update({ foto_at: new Date().toISOString() }).eq('id', S.me.id);
    if (r.error) throw new Error('perfil: ' + r.error.message);
    toast('Foto actualizada'); await refrescar();
  } catch (e) {
    console.warn('subirFoto', e);
    toast(/storage|perfil/.test(e.message) ? 'No se pudo subir la foto. Probá de nuevo.' : 'No pude leer esa imagen. Probá con otra foto (JPG o PNG).');
  } finally { S.subiendo = false; if (input) input.value = ''; recargaPendiente(); }
}
/* Sube videos a la app (sin YouTube). Título = nombre del archivo; si vienen de una carpeta, el grupo es la carpeta */
const tituloDe = n => n.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().replace(/^./, c => c.toUpperCase());
async function subirVideos(files, grupo, seccion, obligatorio, titulo1) {
  const grande = files.find(f => f.size > 12 * 1024 * 1024); // R8: tope 12 MB (1 GB de storage free): sin request a storage
  if (grande) return toast(`"${grande.name}" pesa ${(grande.size / 1048576).toFixed(1)} MB: exportalo en 720p (máx. 12 MB) antes de subirlo`, null, 6000);
  const btn = $modal.querySelector('[data-act=guardarRec]'), txt0 = btn?.textContent || 'Guardar'; if (btn) btn.disabled = true;
  let okN = 0;
  try { // R28-A: cada archivo falla solo y el botón siempre se libera
    for (const [i, f] of files.entries()) {
      try {
        if (btn) btn.textContent = `Subiendo ${i + 1} de ${files.length}…`;
        const carpeta = (f.webkitRelativePath || '').split('/').slice(-2, -1)[0];
        const path = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${(f.name.split('.').pop() || 'mp4').toLowerCase()}`;
        const up = await sb.storage.from('videos').upload(path, f, { contentType: f.type || 'video/mp4', cacheControl: '604800' });
        if (up.error) { toast(esErrRed(up.error.message) ? `Sin conexión: no se subió ${f.name}` : `No se subió ${f.name}: ${up.error.message}`); continue; }
        let r; try { r = await sb.from('recursos').insert({ titulo: titulo1 || tituloDe(f.name), seccion: seccion || 'jugada', grupo: grupo || carpeta || null, video: path, url: '', obligatorio }); } catch (e) { r = { error: e }; }
        if (r.error) {
          let rm; try { rm = await sb.storage.from('videos').remove([path]); } catch (e) { rm = { error: e }; }
          if (rm?.error) console.warn('video huérfano', path, rm.error);
          toast(`No se guardó ${f.name}`); continue;
        }
        okN++;
      } catch (e) { toast(esErrRed(e?.message || '') ? `Sin conexión: no se subió ${f.name}` : `No se subió ${f.name}`); continue; }
    }
  } finally { if (btn?.isConnected) { btn.disabled = false; btn.textContent = txt0; } }
  if (okN > 0) { cerrar(); toast(`${okN} de ${files.length} videos subidos`); refrescar(); } // con 0 el modal queda abierto con los archivos elegidos
}
/* Abre la foto respetando la orientación del celular; si el navegador no puede, usa <img> */
async function abrirImagen(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {}
  const url = URL.createObjectURL(file);
  try { const img = new Image(); img.src = url; await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

$app.addEventListener('toggle', e => { if (e.target.matches?.('details.pp')) { S.ppAbierto = e.target.open; return; } if (e.target.matches?.('details.jd')) { const id = +e.target.dataset.id; if (e.target.open) jugAb().add(id); else { jugAb().delete(id); e.target.querySelector('video')?.pause(); } jugAbGuardar(); return; } if (e.target.matches?.('details.evost')) { S.evoStAbierto = e.target.open; if (e.target.open && !S.evoAll) cargarEvoAll(); return; } if (e.target.matches?.('details.pf-aj')) S.ajAbierto = e.target.open; else if (e.target.matches?.('details.perf')) S.perfAbierto = e.target.open; else if (e.target.matches?.('details.yendo')) S.yendoAbierto = e.target.open; else if (e.target.matches?.('details.vacst')) S.vacStAbierto = e.target.open; else if (e.target.matches?.('details.lesseg')) S.lesSegAbierto = e.target.open; else if (e.target.matches?.('details.fx-jug')) S.fxJugAbierto = e.target.open; else if (e.target.matches?.('details.m-det')) S.mDetAbierto = e.target.open; else if (e.target.matches?.('details.alb')) S.albAbierto = e.target.open; else if (e.target.matches?.('details.qdq')) S.qdqAbierto = e.target.open; else if (e.target.matches?.('details.plan-j')) S.planJ = e.target.open; }, true); // R18-III: 'toggle' no burbujea
$app.addEventListener('play', e => { if (e.target.tagName !== 'VIDEO') return; $app.querySelectorAll('video').forEach(v => { if (v !== e.target && !v.paused) v.pause(); }); }, true); // R27-A: un solo video a la vez ('play' no burbujea)
Object.assign(acciones, gymAcciones); // r65
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act],[data-tab],[data-filtro],[data-asis],[data-ficha],[data-fecha],[data-div],[data-add],[data-cv],[data-like]'); if (!t) { if (e.target === $modal) { if (modalSucio()) toast('Tenés cambios sin guardar: tocá × para descartarlos'); else cerrar(); } return; }
  const d = t.dataset;
  if (d.tab) { S.tab = d.tab; S.editTorneo = false; render(); scrollTo(0, 0); }
  else if (d.filtro) { S.filtro = d.filtro; render(); }
  else if (d.fecha) { S.fecha = d.fecha; render(); }
  else if (d.div) { S.div = d.div; render(); }
  else if (d.asis) marcar(d.j, d.asis);
  else if (d.add) { const b = document.getElementById('cvBusca'); if (b && b.value) { b.value = ''; S.cvBusca = ''; } guard(t, 'add:' + d.add, () => convocar(d.add)); }
  else if (d.cv) marcarPartido(d.j, d.cv);
  else if (d.like) like(+d.like);
  else if (d.ficha) fichaModal(d.ficha);
  else if (acciones[d.act]) { const fn = () => acciones[d.act](t, e); if (LIBRES.has(d.act)) fn(); else guard(t, d.k || d.act + ':' + (d.id || d.j || d.f || ''), fn); }
});
/* Guard de doble envío: misma acción sobre el mismo objeto no corre dos veces mientras la primera está en vuelo.
   like/asistencia/¿Venís? quedan afuera: tienen su propia cola de intención (nunca bloquear esos taps) */
const LIBRES = new Set(['instGuia', 'verPerfil', 'venis', 'venisCambiar', 'vacAbrir', 'vacGuardar', 'vacCancelar', 'confPart', 'confCambiar', 'arriba', 'irPend', 'pendIr', 'qdqCopiar', 'irTorneo', 'playVid', 'mvpSel', 'mvpAbrir', 'xvModo', 'kudoAbrir', 'matSec', 'segLes', 'irLesSeg']);
function guard(t, k, fn) {
  if (S.ocupado.has(k)) return;
  S.ocupado.add(k); t.setAttribute('aria-busy', 'true');
  const fin = () => { S.ocupado.delete(k); if (t.isConnected) t.removeAttribute('aria-busy'); recargaPendiente(); };
  let res; try { res = fn(); } catch (err) { fin(); throw err; }
  Promise.resolve(res).finally(fin);
}
/* R26-B: red global. Un rechazo o error de app.js sin manejar da un solo toast en castellano (máx. 1 cada 4 s) y destraba
   los botones en aria-busy si no queda ningún guard vivo. AbortError (timeouts propios) no avisa */
function avisoFallo() {
  const t = Date.now(); if (document.hidden || t - (S.ultFallo || 0) < 4000) return; S.ultFallo = t;
  toast('Algo falló. Revisá tu conexión y probá de nuevo');
  document.querySelectorAll('[aria-busy=true]').forEach(b => { if (!S.ocupado.size) b.removeAttribute('aria-busy'); });
}
addEventListener('unhandledrejection', e => { if (e.reason?.name === 'AbortError') return; console.warn('sin manejar', e.reason); avisoFallo(); });
addEventListener('error', e => { if (e.filename?.includes('app.js')) { console.error(e.error); avisoFallo(); } });
document.addEventListener('change', async e => {
  const el = e.target, d = el.dataset;
  if (el.id === 'foto' && el.files[0]) subirFoto(el.files[0], el);
  else if (d.num) { const pa = partidoActual(); if (pa) guard(el, 'num:' + pa.id, () => cambiarNumero(d.num, +el.value)); else refrescar(); }
  else if (d.min !== undefined) { const pa = partidoActual(); if (pa) guard(el, 'min:' + pa.id + '|' + d.min, () => guardarMin(el, d.min)); }
  else if (d.pts !== undefined) { const pa = partidoActual(); if (pa) guard(el, 'pts:' + pa.id + '|' + d.pts, () => guardarPts(el, d.pts)); }
  else if (d.vueltapub !== undefined) { // v3-24: opt-in, solo el dueño
    el.disabled = true; let r; try { r = await sb.rpc('vuelta_publica_set', { p_publica: el.checked }); } catch (e) { r = { error: e }; } el.disabled = false;
    if (!(await ok(r, el.checked ? 'El plantel ve cuándo volvés' : 'Tu fecha de vuelta queda solo para el staff'))) { el.checked = !el.checked; return; }
    const x = parteDe(S.me.id); if (x) { x.publica = el.checked; S.d.vueltas = S.d.vueltas.filter(v => v.jugador_id !== S.me.id); if (el.checked) S.d.vueltas.push({ jugador_id: S.me.id, vuelta: x.vuelta_est }); }
  }
  else if (d.pesopub !== undefined) { // v3-18: opt-in RGPD, arranca destildado
    let r; try { r = await sb.from('profiles').update({ peso_publico: el.checked }).eq('id', S.me.id).select('id'); } catch (e) { r = { error: e }; }
    if (await ok(r, el.checked ? 'El plantel ve tu peso' : 'Tu peso queda solo para el staff')) { S.me.peso_publico = el.checked; const yo = S.d.perfiles.find(p => p.id === S.me.id); if (yo) yo.peso_publico = el.checked; } else el.checked = !el.checked;
  }
  else if (d.capit) { // v3-17: uno de cada uno; la función saca al anterior
    let r; try { r = await sb.rpc('capitania_set', { p_jugador: d.capit, p_valor: el.value || null }); } catch (e) { r = { error: e }; }
    if (await ok(r, 'Capitanía actualizada')) refrescar(); else el.value = (S.d.perfiles.find(p => p.id === d.capit) || {}).capitania || '';
  }
  else if (d.desde) { // r54
    const q = S.d.perfiles.find(p => p.id === d.desde); if (!q) return;
    const v = { rugby_desde: +el.value || null };
    el.disabled = true; let r; try { r = await sb.from('profiles').update(v).eq('id', q.id).select('id'); } catch (e) { r = { error: e }; } el.disabled = false;
    if (!r.error && !r.data?.length) r = { error: { code: '42501' } };
    if (!(await ok(r, 'Guardado'))) { el.value = q.rugby_desde || ''; return; }
    Object.assign(q, v); if (S.me.id === q.id) Object.assign(S.me, v);
    if ($modal.hidden) renderQuieto();
  }
  else if (d.pst) { // r46: se guarda al elegir. El otro puesto se vacía si queda sin principal o repetido
    const q = S.d.perfiles.find(p => p.id === d.pst); if (!q) return;
    const v = { [d.k]: el.value || null }; if (d.k === 'puesto' && q.puesto2 && (!v.puesto || v.puesto === q.puesto2)) v.puesto2 = null;
    el.disabled = true; let r; try { r = await sb.from('profiles').update(v).eq('id', q.id).select('id'); } catch (e) { r = { error: e }; } el.disabled = false;
    if (!r.error && !r.data?.length) r = { error: { code: '42501' } };
    if (!(await ok(r, d.k === 'puesto' && v.puesto && !S.verPerfil && $modal.hidden ? 'Puesto guardado. Si jugás de otro más, sumalo en Ver perfil' : 'Puesto guardado'))) { el.value = q[d.k] || ''; return; }
    Object.assign(q, v); if (S.me.id === q.id) Object.assign(S.me, v);
    if (!$modal.hidden) await reabrirFicha(q.id); else renderQuieto();
  }
  else if (d.rol || d.equipo) { // R23-I: si falla, el select vuelve al valor previo
    const id = d.rol || d.equipo, k = d.rol ? 'rol' : 'equipo', prev = (S.d.perfiles.find(p => p.id === id) || {})[k] ?? '';
    let r; try { r = await sb.from('profiles').update({ [k]: el.value }).eq('id', id); } catch (e) { r = { error: e }; }
    if (!(await ok(r, d.rol ? 'Rol actualizado' : 'Equipo actualizado'))) el.value = prev;
    else if (d.rol) refrescar();
    else if (!$modal.hidden) await reabrirFicha(id); else refrescar(); // R15-III: data-equipo es el id del jugador
  }
});
/* Videos con preload none: la portada (▶ + título) se va cuando el video arranca o ya tiene imagen */
['play', 'loadeddata'].forEach(ev => document.addEventListener(ev, e => e.target.closest?.('.vbox')?.classList.add('on'), true));
/* Teclado: Enter/Espacio en divs con role=button (filas de Equipo, card de códigos) = click */
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role=button]:not(button)') && !e.target.closest('input,textarea,select')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('keydown', e => { if (e.key !== 'Escape' || $modal.hidden) return; if (e.target.type === 'search' && e.target.value) return; if (modalSucio()) toast('Tenés cambios sin guardar: tocá × para descartarlos'); else cerrar(); }); // R39-B: Esc = tocar el fondo (modalSucio); en un search con texto, el 1er Esc lo borra (nativo)
/* Motivo de "No puedo": se guarda al salir del campo o con Enter */
const esNotaDispo = el => el.id === 'venisNota' || el.id === 'confNota'; // R23-fix1: ¿Venís? y 'Confirmá que jugás' tienen ids distintos (el snapshot de campos va por id)
document.addEventListener('input', e => {
  if (e.target.id === 'cvBusca') { // r59: filtra sin redibujar (el foco no se pierde)
    S.cvBusca = e.target.value; let n = 0;
    document.querySelectorAll('.addp[data-add]').forEach(b => { const ok = busOk(b.dataset.n); b.hidden = !ok; n += ok; });
    const z = document.querySelector('.cvnada'); if (z) z.hidden = n > 0;
  }
});
document.addEventListener('input', e => { if (esNotaDispo(e.target)) { S.notaBorr = e.target.value; S.notaBorrF = e.target.dataset.f; } });
document.addEventListener('keydown', e => { if (esNotaDispo(e.target) && e.key === 'Enter') e.target.blur(); });
document.addEventListener('focusout', e => {
  const el = e.target, rt = e.relatedTarget; if (!esNotaDispo(el) || !el.isConnected || (rt && el.closest('.venis,.cconf-box')?.contains(rt))) return; // si tocó otro botón de SU card, manda ese tap
  const f = el.dataset.f, v = el.value.trim().slice(0, 80);
  const guardar = () => { const mia = dispoDe(f, S.me.id); if (S.notaBorrF === f) S.notaBorr = undefined; S.venisAbierto[f] = false;
    if (mia && mia.estado === 'no' && v !== (mia.nota || '')) responder(f, 'no', v); else render(); };
  if (!rt?.closest?.('[data-act],[data-tab]')) return guardar();
  // tocó un botón de otra card/pestaña: primero dejamos que llegue su click (el render reemplaza el DOM y se lo comería), después guardamos esta nota
  let hecho = false; const tras = () => setTimeout(ir), ir = () => { if (hecho) return; hecho = true; document.removeEventListener('click', tras, true); guardar(); };
  document.addEventListener('click', tras, true); setTimeout(ir, 800);
});
/* Los chips de fechas arrancan mostrando la fecha elegida */
new MutationObserver(() => { const d = $app.querySelector('.cod-det'), m = d && d.nextElementSibling; if (m && !d.classList.contains('abierto')) m.hidden = !(d.scrollHeight > d.clientHeight + 1); }).observe($app, { childList: true });
new MutationObserver(() => { const box = document.getElementById('chips'), c = box && box.querySelector('.on'); if (c) box.scrollLeft = c.offsetLeft - box.clientWidth / 2 + c.offsetWidth / 2; }).observe($app, { childList: true });

/* Cierre de sesión: nada de la cuenta anterior queda en memoria ni en el dispositivo (celulares compartidos).
   La racha (ponent_racha_v1) se queda: es por uid y no expone datos. El SW no cachea nada de Supabase. */
function limpiarSesion() {
  if (!$modal.hidden) { $modal.hidden = true; $modal.innerHTML = ''; } $app.inert = false; S.modalPrev = null; // R20-I: la ficha abierta no queda tapando el login
  S.cargaN++; // una carga en vuelo de la sesión anterior ya no repuebla S.d
  Object.assign(S, { pushOn: undefined, mvpAb: undefined, mvpSel: {}, convCambio: undefined, pFecha: undefined, lote: null, me: null, d: {}, cargado: false, cargadoAt: 0, offline: null, matSec: undefined, rmHist: {}, evo: {}, evoAll: null, evoStAbierto: false, resp: null, borrador: {}, venisAbierto: {}, notaBorr: undefined, venisPop: undefined, quiz: null, dbgHasta: undefined, dbgCeleb: undefined, fecha: fechaInicial(), diaVisto: hoy() });
  [S.likesWant, S.likesLocal, S.likesPend, S.dispoLocal, S.dispoWant, S.dispoPend, S.entPend, S.asisPend, S.ocupado, S.asisWant, S.asisConf, S.asisVuelo, S.convPend, S.cvWant, S.cvConf, S.cvVuelo].forEach(x => x.clear());
  S.convCola = null;
  S.badge = undefined; try { navigator.clearAppBadge?.()?.catch?.(() => {}); } catch {}
  try { localStorage.removeItem(URLS); localStorage.removeItem(MAT); Object.keys(localStorage).filter(LEGACY_COD).forEach(k => localStorage.removeItem(k)); Object.keys(localStorage).filter(k => k.startsWith(SNAP)).forEach(k => localStorage.removeItem(k)); } catch {} // R35-A: copias offline fuera (racha, matsec y la sesión no se tocan) // cod:<uid>:* se queda (es de esa cuenta)
}
window.limpiarSesion = limpiarSesion; // debug desde la consola

/* ===== Arranque ===== */
/* getSession y el evento SIGNED_IN llegan casi juntos: una sola carga por apertura (antes eran 2 = doble egress) */
function arrancar(session) {
  if (S.arranque) return S.arranque;
  if (S.cargado && session?.user?.id && session.user.id === S.user?.id) return;
  return (S.arranque = arrancar1(session).finally(() => { S.arranque = null; }));
}
/* R30-A: sin red y con el token vencido, getSession devuelve session null + error reintentable: eso no es 'sin sesión'.
   Con una sesión guardada se muestra 'No pudimos conectar' (no el login); auth-js reintenta solo y el TOKEN_REFRESHED arranca la app.
   Refresh token inválido (400) = auth-js borra la sesión y sale el login, igual que antes */
function trasSesion({ data, error } = {}) {
  if (!data?.session && error && (error.name === 'AuthRetryableFetchError' || error.status === 0 || esErrRed(error.message || '')) && sesionGuardada()) { console.warn('sesion sin red', error); return renderSinConexion(); }
  return arrancar(data?.session);
}
async function arrancar1(session) {
  try {
    S.user = session?.user || null;
    if (S.user && !(await cargar())) {
      if (!S.cargado) { if (!snapOffline()) return renderSinConexion(); render(); const h = Math.floor((Date.now() - S.offline) / 36e5); return toast('Sin conexión: mostrando datos de hace ' + (h < 1 ? 'minutos' : h + ' h')); }
      toast('Sin conexión: mostrando lo último que cargó'); }
    render(); if (S.user && !S.offline) revisarPush();
  } catch (e) { console.warn('arrancar', e); if (!S.cargado) renderSinConexion(); }
}
sb.auth.onAuthStateChange((ev, session) => { if ((ev === 'SIGNED_IN' || ev === 'TOKEN_REFRESHED') && !S.user) arrancar(session); if (ev === 'SIGNED_OUT') { limpiarSesion(); S.user = null; render(); } });
/* Header compacto al scrollear: solo cambia una clase (nunca re-renderiza) */
let compPend = false;
addEventListener('scroll', () => { if (compPend) return; compPend = true; requestAnimationFrame(() => { compPend = false; compactar(); }); }, { passive: true });
vigilar();
sb.auth.getSession().then(trasSesion).catch(e => { console.warn('sesion', e); renderSinConexion(); });

/* Si hay una versión nueva publicada, recarga sola (al volver a la app o cada 5 min), salvo que estés escribiendo.
   R8: con algo en vuelo, el modal abierto o el Deshacer del lote vivo, queda pendiente (S.verPend) y recarga al terminar */
/* R33-A: un gate (solicitud, perfil inicial, reglas+quiz) con algo contestado cuenta como 'escribiendo': ni recarga ni re-render */
function gateSucio() { return [...$app.querySelectorAll('.gate input:not([type=file]), .gate select, .gate textarea, .vac-f input')].some(e => e.type === 'radio' || e.type === 'checkbox' ? e.checked !== e.defaultChecked : e.tagName === 'SELECT' ? e.selectedIndex !== Math.max(0, [...e.options].findIndex(o => o.defaultSelected)) : e.value !== e.defaultValue) || (!!$app.querySelector('.gate #f_altura') && FISICO.some(([k]) => String(S.borrador[k] ?? '').trim() !== '' && String(S.borrador[k]).trim() !== String(S.me?.[k] ?? ''))); } // R34-C: vacaciones abiertas con fechas · R34-B: perfil inicial con algo tipeado (tras subir la foto el value ya es el borrador) · select sin 'selected' arranca en el 0 con defaultSelected false: se compara el índice
function borradorVivo() { return [...$app.querySelectorAll(CAMPOS)].some(e => e.value.trim() !== '' && (e.value !== e.defaultValue || (/^f_/.test(e.id) && e.value.trim() !== String(S.me?.[e.id.slice(2)] ?? '')))); } // R37-B: texto sin guardar aunque el campo no tenga foco (solo frena la recarga por versión) · R38-A: f_* contra S.me
function escribiendoAlgo() { return ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || gateSucio(); }
function recargaPendiente() { if (S.verPend && S.user && !document.hidden && !escribiendoAlgo() && !borradorVivo() && !enVueloAlgo() && $modal.hidden && !S.lote) location.reload(); }
window.__ponent = { S, toast, gateSucio, borradorVivo: () => borradorVivo(), insignias: (p, h) => insignias(p, h), vDesafio: p => vDesafio(p), fVuelta: () => fVuelta(), cargar: () => cargar(), refrescar: () => refrescar(), renderQuieto: () => renderQuieto(), hoyEn, codDelDia: h => codDelDia(h), codHoy: h => codHoy(h), bloqueTexto: () => bloqueTexto(S.me), contarVistos: k => contarVistos(k), hashStr, recargaPendiente, chequearVersion: () => chequearVersion(), subirVideos: (...a) => subirVideos(...a), tickVersion: () => tickVersion(), icsPartido, pctPlantel: (d, h) => pctPlantel(d, h), textoProx: () => textoProx(), semanaActual: (p, h) => semanaActual(p, h), semPartido: (p, f) => semPartido(p, f), confPartido: pa => confPartido(pa), fechaInicial: () => fechaInicial(), nuevoDia: () => nuevoDia(), pendientesYo: () => pendientesYo(), pendLista: (p, y) => pendLista(p, y), qdqGrupo: () => qdqGrupo(), yendo: (p, h) => yendo(p, h), racha: (p, h) => racha(p, h) }; // debug desde la consola
const VERSION = document.querySelector('meta[name=app-version]')?.content;
let chkVuelo = false; // R26-A: tickVersion no apila fetch si el anterior sigue colgado
async function chequearVersion() {
  if (chkVuelo) return false;
  chkVuelo = true;
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 5000); // R26-A: sin red colgada eterna (mismo patrón que cargarNoticias)
  try {
    const h = await (await fetch('./', { cache: 'no-store', signal: ac.signal })).text();
    const v = (h.match(/name="app-version" content="([^"]+)"/) || [])[1];
    if (v && VERSION && v !== VERSION) {
      if (escribiendoAlgo() || borradorVivo() || enVueloAlgo() || !$modal.hidden || S.lote) { S.verPend = v; return true; } // R8: espera a que termine
      location.reload(); return true;
    }
  } catch {} finally { clearTimeout(to); chkVuelo = false; }
  return false;
}
/* Al volver a la app: si no hay versión nueva y los datos tienen más de 90 s, recarga liviana (sin toast si falla).
   Nunca con algo en vuelo, el modal abierto o escribiendo. */
function enVueloAlgo() { return S.likesPend.size || S.dispoPend.size || S.entPend.size || S.asisVuelo.size || S.cvVuelo.size || S.convPend.size || S.ocupado.size || S.subiendo; } // R39-A: subir la foto también frena la recarga
/* R24-A: si cambió el día (app abierta de un día para el otro), Entreno salta a la fecha nueva. Con algo en vuelo, el modal,
   el lote o el foco en un campo queda pendiente: diaVisto solo se actualiza cuando el salto se aplica */
function nuevoDia() { const h = hoy(); if (h === S.diaVisto) return false; if (S.entPend.size || S.asisVuelo.size || S.lote || !$modal.hidden || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return false; S.diaVisto = h; S.fecha = fechaInicial(); S.pFecha = undefined; return true; }
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  if (await chequearVersion()) return;
  if (!S.cargado) return reconectar(); // R32-A
  const nd = nuevoDia();
  const foco = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
  if (S.cargado && Date.now() - S.cargadoAt > 90000 && $modal.hidden && !foco && !enVueloAlgo() && !S.cargaVuelo) cargar().then(ok => ok && !enVueloAlgo() && $modal.hidden && !gateSucio() && renderQuieto());
  else if (nd && S.user && !gateSucio()) renderQuieto();
});
function tickVersion() { if (document.visibilityState === 'visible') chequearVersion().then(v => { if (!v && nuevoDia() && S.user && !gateSucio()) renderQuieto(); }); }
setInterval(tickVersion, 5 * 60 * 1000); // R9-C: en segundo plano no recarga ni consulta (al volver lo hace visibilitychange)
