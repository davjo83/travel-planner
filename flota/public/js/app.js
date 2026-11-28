import { db, uid, api } from './db.js';
import {
  fmtGs, fmtNum, fmtKm, parseNum, esc, today, addDays, fmtFecha, fmtPeriodo, rangoDias, diasEntre,
  calcular, estadoService, estadoSeguro, comprimirImagen, CATEGORIAS_EGRESO, MANTENIMIENTO_ITEMS, fromISO,
} from './util.js';
import { datosEjemplo } from './ejemplo.js';
import { planillaHTML, textoResumen } from './planilla.js';
import { pdfPlanilla, excelRendicion, excelInforme, pdfInforme, filasRendiciones, cargarLib } from './exportar.js';

const $app = document.getElementById('app');
const AJUSTES_DEF = {
  id: 'general',
  empresa: 'FG S.A.',
  subtitulo: 'Gestión de Flota',
  descripcion: 'Alquiler y Administración de Vehículos',
  umbralServiceKm: 1000,
  diasAvisoSeguro: 30,
  periodo: 7,
  ejemploCargado: false,
  ultimaNotificacion: {},
};
let ajustes = { ...AJUSTES_DEF };
let yo = null; // usuario logueado
const puedeEditar = () => yo && yo.rol !== 'propietario';
const esAdmin = () => yo?.rol === 'admin';
const puedeTocarLiq = (l) => esAdmin() || (puedeEditar() && l.estado !== 'definitiva');
const ROLES = { admin: 'Administrador', operador: 'Operador/a', propietario: 'Propietario' };
const subir = async (file, max, q) => api.subirFoto(await comprimirImagen(file, max, q));

// ---------------------------------------------------------------- iconos
const I = {
  home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  car: '<path d="M5 17h14M4 17v-4l2-5a2 2 0 0 1 2-1h8a2 2 0 0 1 2 1l2 5v4M4 13h16"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  shield: '<path d="M12 3 5 6v6c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6z"/>',
  alert: '<path d="M12 3 2 20h20zM12 10v4M12 17h.01"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-8h16v8h-3M7 14h10v7H7z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V4h12"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  menu: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  pdf: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M9.5 16.5v-4h1.3a1.2 1.2 0 0 1 0 2.4H9.5M14 12.5v4"/>',
  xls: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 8"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
};
export const icon = (n, cls = '') =>
  `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[n] || ''}</svg>`;

// ---------------------------------------------------------------- helpers UI
function toast(msg, tipo = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + tipo;
  t.textContent = msg;
  document.body.appendChild(t);
  // Arriba de todo, también de las ventanas abiertas (que van en la capa superior del navegador)
  if (t.showPopover) { t.popover = 'manual'; try { t.showPopover(); } catch {} }
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, 2800);
}

function modal({ titulo, cuerpo, botones = [{ texto: 'Cerrar', valor: null }] }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'modal' + (botones.length > 2 ? ' muchos' : '');
    d.innerHTML = `<form method="dialog">
      <h3>${esc(titulo)}</h3>
      <div class="modal-body">${cuerpo}</div>
      <div class="modal-actions">${botones
        .map((b, i) => `<button type="button" class="btn ${b.clase || (i === botones.length - 1 ? 'primary' : 'ghost')}" data-i="${i}">${esc(b.texto)}</button>`)
        .join('')}</div></form>`;
    document.body.appendChild(d);
    d.addEventListener('click', (e) => {
      if (e.target === d) { d.close(); d.remove(); resolve(null); return; } // tocar afuera = cancelar
      const b = e.target.closest('button[data-i]');
      if (!b) return;
      const btn = botones[+b.dataset.i];
      const val = typeof btn.valor === 'function' ? btn.valor(d) : btn.valor;
      if (val === undefined) return; // validación falló
      d.close();
      d.remove();
      resolve(val);
    });
    d.addEventListener('cancel', () => {
      d.remove();
      resolve(null);
    });
    d.showModal();
  });
}
const confirmar = (titulo, texto, ok = 'Aceptar', clase = 'primary') =>
  modal({ titulo, cuerpo: `<p>${esc(texto)}</p>`, botones: [{ texto: 'Cancelar', valor: false }, { texto: ok, valor: true, clase }] });

function header(titulo, { back, acciones = '' } = {}) {
  return `<header class="topbar">
    ${back ? `<a class="icon-btn" href="${back}" aria-label="Volver">${icon('back')}</a>` : `<div class="brand-mini">${esc(ajustes.empresa)}</div>`}
    <h1>${esc(titulo)}</h1>
    <div class="topbar-actions">${acciones}</div>
  </header>`;
}

// Menú de abajo: SIEMPRE el mismo, en todas las pantallas, pegado al borde.
const SECCION = { conductores: 'mas', ajustes: 'mas', usuarios: 'mas', seguridad: 'mas', actividad: 'mas', mas: 'mas' };
function nav() {
  const raiz = (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]) || '';
  const activo = SECCION[raiz] || raiz;
  const items = [
    ['', 'home', 'Inicio'],
    ['vehiculos', 'car', 'Vehículos'],
    ['rendiciones', 'doc', 'Rendiciones'],
    ['informes', 'chart', 'Informes'],
    ['mas', 'menu', 'Más'],
  ];
  return `<nav class="tabbar">${items
    .map(([r, ic, t]) => `<a href="#/${r}" class="${activo === r ? 'on' : ''}">${icon(ic)}<span>${t}</span></a>`)
    .join('')}</nav>`;
}

const nombreVeh = (v) => (v ? `${v.marca || ''} ${v.modelo || ''}`.trim() || 'Vehículo' : 'Vehículo eliminado');
const fotoVeh = (v, cls = '') =>
  v?.foto ? `<img class="${cls}" src="${esc(v.foto)}" alt="">` : `<div class="${cls} foto-vacia">${icon('car')}</div>`;

// ---------------------------------------------------------------- galería de fotos del vehículo
const fotosDe = (v) => {
  const arr = [...(v?.fotos || [])];
  if (v?.foto && !arr.some((f) => f.url === v.foto)) arr.unshift({ url: v.foto });
  return arr;
};
function galeriaHTML(fotos, principal, editable) {
  return `<div class="galeria">${fotos.map((f, i) => `<button type="button" class="gal-item ${f.url === principal ? 'principal' : ''}" data-gal="${i}">
      <img src="${esc(f.url)}" alt="" loading="lazy">${f.url === principal ? '<span class="gal-badge">Principal</span>' : ''}</button>`).join('')}
    ${editable ? `<label class="gal-add">${icon('camera')}<span>Sacar foto</span><input type="file" accept="image/*" capture="environment" data-galadd hidden></label>
    <label class="gal-add">${icon('image')}<span>Elegir fotos</span><input type="file" accept="image/*" multiple data-galadd hidden></label>` : ''}
  </div>${editable && !fotos.length ? '<p class="muted small">Todavía no hay fotos. Sacá una o elegí varias del celular: frente, costados, interior, tablero…</p>' : ''}`;
}
// Engancha la galería: `estado()` devuelve {fotos, foto}; `guardar(fotos, foto)` persiste y redibuja.
function bindGaleria(raiz, estado, guardar, editable) {
  raiz.addEventListener('change', async (e) => {
    const inp = e.target.closest('[data-galadd]');
    if (!inp || !inp.files.length) return;
    const files = [...inp.files];
    inp.value = '';
    const { fotos, foto } = estado();
    let ok = 0;
    for (const [i, file] of files.entries()) {
      try {
        toast(files.length > 1 ? `Subiendo foto ${i + 1} de ${files.length}…` : 'Subiendo foto…');
        const url = await subir(file, 1600, 0.82);
        fotos.push({ url, fecha: today(), por: yo.nombre });
        ok++;
      } catch (err) { toast(err.message || 'No se pudo subir una foto', 'err'); }
    }
    if (ok) { await guardar(fotos, foto || fotos[0].url); toast(ok > 1 ? `${ok} fotos agregadas` : 'Foto agregada', 'ok'); }
  });
  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-gal]');
    if (!b) return;
    const { fotos, foto } = estado();
    const i = +b.dataset.gal;
    const f = fotos[i];
    const botones = [{ texto: 'Cerrar', valor: null }];
    if (editable) {
      botones.unshift({ texto: 'Eliminar', valor: 'del', clase: 'danger' });
      if (f.url !== foto) botones.push({ texto: 'Usar como principal', valor: 'ppal' });
    }
    const r = await modal({ titulo: `Foto ${i + 1} de ${fotos.length}`, cuerpo: `<img src="${esc(f.url)}" class="foto-grande" alt="">${f.fecha ? `<p class="muted small">Cargada el ${fmtFecha(f.fecha)}${f.por ? ' por ' + esc(f.por) : ''}</p>` : ''}`, botones });
    if (r === 'ppal') { await guardar(fotos, f.url); toast('Foto principal cambiada', 'ok'); }
    if (r === 'del' && await confirmar('Eliminar foto', '¿Sacar esta foto del vehículo?', 'Eliminar', 'danger')) {
      fotos.splice(i, 1);
      await guardar(fotos, f.url === foto ? fotos[0]?.url || '' : foto);
    }
  });
}

function serviceBar(s, compact = false) {
  if (!s.configurado) return `<p class="muted small">Service no configurado. Cargá el último service y el intervalo en el vehículo.</p>`;
  const txt =
    s.nivel === 'vencido'
      ? `Service vencido hace ${fmtNum(-s.restantes)} km`
      : `Faltan ${fmtNum(s.restantes)} km para el service`;
  return `<div class="svc ${s.nivel}">
    <div class="svc-top"><span>${icon('wrench')} Próximo service: <b>${fmtKm(s.proximo)}</b></span>${compact ? '' : `<span>${Math.round(s.pct)} %</span>`}</div>
    <div class="bar"><i style="width:${s.pct}%"></i></div>
    <div class="svc-bottom">${txt}</div>
  </div>`;
}

// ---------------------------------------------------------------- datos
const cargar = async () => {
  const [vehiculos, conductores, liquidaciones] = await Promise.all([
    db.all('vehiculos'), db.all('conductores'), db.all('liquidaciones'),
  ]);
  vehiculos.sort((a, b) => (a.idInterno || '').localeCompare(b.idInterno || '', 'es', { numeric: true }));
  conductores.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  liquidaciones.sort((a, b) => (b.hasta || '').localeCompare(a.hasta || '') || (b.creado || '').localeCompare(a.creado || ''));
  return { vehiculos, conductores, liquidaciones };
};

function alertasDe(vehiculos) {
  const out = [];
  for (const v of vehiculos) {
    if (v.activo === false) continue;
    const s = estadoService(v, ajustes.umbralServiceKm);
    if (s.configurado && s.nivel !== 'ok')
      out.push({
        v, tipo: 'service', nivel: s.nivel,
        texto: s.nivel === 'vencido'
          ? `Service VENCIDO: se pasó por ${fmtNum(-s.restantes)} km (tocaba a los ${fmtKm(s.proximo)}).`
          : `Se acerca el service: faltan ${fmtNum(s.restantes)} km (a los ${fmtKm(s.proximo)}).`,
      });
    const seg = estadoSeguro(v, ajustes.diasAvisoSeguro);
    if (seg.nivel === 'vencido' || seg.nivel === 'proximo')
      out.push({
        v, tipo: 'seguro', nivel: seg.nivel === 'vencido' ? 'vencido' : 'proximo',
        texto: seg.nivel === 'vencido' ? `Seguro vencido el ${fmtFecha(v.seguro.vencimiento)}.` : `El seguro vence en ${seg.dias} días (${fmtFecha(v.seguro.vencimiento)}).`,
      });
  }
  return out;
}

async function notificarAlertas(alertas) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const hoy = today();
  const reg = await navigator.serviceWorker?.getRegistration();
  let enviadas = {};
  try { enviadas = JSON.parse(localStorage.getItem('cf-notif') || '{}'); } catch {}
  for (const a of alertas) {
    const key = a.v.id + ':' + a.tipo;
    if (enviadas[key] === hoy) continue;
    const opts = { body: `${nombreVeh(a.v)} (${a.v.matricula || ''}): ${a.texto}`, icon: 'img/icon-192.png', tag: key };
    try {
      if (reg) await reg.showNotification('Feribar Flota', opts);
      else new Notification('Feribar Flota', opts);
    } catch {}
    enviadas[key] = hoy;
  }
  try { localStorage.setItem('cf-notif', JSON.stringify(enviadas)); } catch {}
}

// ================================================================ VISTAS

// ---------------------------------------------------------------- Inicio
async function vInicio() {
  const { vehiculos, liquidaciones } = await cargar();
  const alertas = alertasDe(vehiculos);
  notificarAlertas(alertas);
  const activos = vehiculos.filter((v) => v.activo !== false);
  const ultimas = liquidaciones.slice(0, 5);
  const vmap = Object.fromEntries(vehiculos.map((v) => [v.id, v]));
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;

  const mesActual = today().slice(0, 7);
  const delMes = liquidaciones.filter((l) => (l.hasta || '').slice(0, 7) === mesActual);
  const totalMes = delMes.reduce((a, l) => a + calcular(l).total, 0);

  return `${header('Feribar Flota')}
  <main class="page">
    ${!standalone ? `<div class="hint">${icon('share')} <div><b>Instalala en el celular:</b> en iPhone tocá <i>Compartir → Agregar a inicio</i>; en Android, menú ⋮ → <i>Instalar app</i>.</div></div>` : ''}
    ${alertas.length ? `<section class="alertas">${alertas
      .map((a) => `<a class="alerta ${a.nivel}" href="#/vehiculos/${a.v.id}">${icon(a.tipo === 'service' ? 'wrench' : 'shield')}<div><b>${esc(nombreVeh(a.v))} · ${esc(a.v.matricula || '')}</b><span>${esc(a.texto)}</span></div></a>`)
      .join('')}</section>` : ''}

    <div class="kpis">
      <div class="kpi"><span>Vehículos activos</span><b>${activos.length}</b></div>
      <div class="kpi"><span>Transferido este mes</span><b>${fmtGs(totalMes)}</b></div>
    </div>

    ${puedeEditar() ? `<a class="btn primary block big" href="#/rendiciones/nueva">${icon('plus')} Nueva rendición</a>` : `<p class="muted small">Hola ${esc(yo.nombre)}: acá ves tus vehículos y sus rendiciones.</p>`}

    <h2 class="sec-title">Vehículos</h2>
    ${activos.length ? activos.map((v) => {
      const s = estadoService(v, ajustes.umbralServiceKm);
      const ult = liquidaciones.find((l) => l.vehiculoId === v.id);
      return `<a class="card veh-card" href="#/vehiculos/${v.id}">
        ${fotoVeh(v, 'veh-foto')}
        <div class="veh-info">
          <div class="veh-title"><b>${esc(nombreVeh(v))}</b><span class="chip">${esc(v.matricula || 's/ matrícula')}</span></div>
          <div class="muted small">${esc(v.propietario?.nombre || 'Sin propietario')} · ${fmtKm(v.kmActual)}</div>
          <div class="muted small">Última rendición: ${ult ? `${fmtFecha(ult.hasta)} · ${fmtGs(calcular(ult).total)}` : '—'}</div>
          ${serviceBar(s, true)}
        </div></a>`;
    }).join('') : `<div class="empty">${puedeEditar() ? `Todavía no cargaste vehículos.<br><a class="btn primary" href="#/vehiculos/nuevo">${icon('plus')} Agregar vehículo</a>` : 'No tenés vehículos asignados.'}</div>`}

    <h2 class="sec-title">Últimas rendiciones <a href="#/rendiciones" class="link">Ver todas</a></h2>
    ${ultimas.length ? `<div class="list">${ultimas.map((l) => filaLiq(l, vmap[l.vehiculoId])).join('')}</div>` : '<p class="muted">Sin rendiciones aún.</p>'}
  </main>`;
}

function filaLiq(l, v) {
  const c = calcular(l);
  return `<a class="row" href="#/rendiciones/${l.id}">
    <div><b>${esc(l.numero || 'Sin número')}</b> <span class="badge ${l.estado}">${l.estado === 'definitiva' ? 'Definitiva' : 'Borrador'}</span>
    <div class="muted small">${esc(nombreVeh(v) )} · ${esc(v?.matricula || l.veh?.matricula || '')}</div>
    <div class="muted small">${fmtPeriodo(l.desde, l.hasta)}</div></div>
    <div class="row-amount">${fmtGs(c.total)}<span class="muted small">${c.remunerados}/${c.totalDias} días</span></div>
  </a>`;
}

// ---------------------------------------------------------------- Vehículos
async function vVehiculos() {
  const { vehiculos } = await cargar();
  return `${header('Vehículos', { acciones: puedeEditar() ? `<a class="icon-btn" href="#/vehiculos/nuevo" aria-label="Agregar">${icon('plus')}</a>` : '' })}
  <main class="page">
    ${vehiculos.length ? vehiculos.map((v) => `<a class="card veh-card ${v.activo === false ? 'inactivo' : ''}" href="#/vehiculos/${v.id}">
      ${fotoVeh(v, 'veh-foto')}
      <div class="veh-info">
        <div class="veh-title"><b>${esc(nombreVeh(v))} ${esc(v.anio || '')}</b>${v.activo === false ? '<span class="chip gris">Inactivo</span>' : ''}</div>
        <div class="muted small">ID ${esc(v.idInterno || '—')} · ${esc(v.matricula || 's/ matrícula')} · ${esc(v.color || '')}</div>
        <div class="muted small">Propietario: ${esc(v.propietario?.nombre || '—')}</div>
        <div class="muted small">Tarifa: ${fmtGs(v.tarifaDiaria)} / día · ${fmtKm(v.kmActual)}</div>
      </div></a>`).join('') : '<div class="empty">Sin vehículos.</div>'}
    ${puedeEditar() ? `<a class="btn primary block" href="#/vehiculos/nuevo">${icon('plus')} Agregar vehículo</a>` : ''}
  </main>`;
}

let vehActual = null; // el vehículo que se está mostrando o editando
async function vVehiculo(id) {
  const v = await db.get('vehiculos', id);
  if (!v) return vNoEncontrado();
  vehActual = v;
  const { liquidaciones } = await cargar();
  const propias = liquidaciones.filter((l) => l.vehiculoId === id);
  const s = estadoService(v, ajustes.umbralServiceKm);
  const seg = estadoSeguro(v, ajustes.diasAvisoSeguro);
  const totalTransf = propias.reduce((a, l) => a + calcular(l).total, 0);
  const totalEgr = propias.reduce((a, l) => a + calcular(l).egresos, 0);
  const totalKm = propias.reduce((a, l) => a + calcular(l).recorrido, 0);
  const dato = (k, val) => `<div class="kv"><span>${k}</span><b>${esc(val || '—')}</b></div>`;

  return `${header(nombreVeh(v), { back: '#/vehiculos', acciones: puedeEditar() ? `<a class="icon-btn" href="#/vehiculos/${id}/editar" aria-label="Editar">${icon('edit')}</a>` : '' })}
  <main class="page">
    <div class="hero-foto">${fotoVeh(v, 'hero-img')}</div>
    ${puedeEditar() ? `<a class="btn primary block" href="#/rendiciones/nueva?v=${id}">${icon('plus')} Nueva rendición para este vehículo</a>` : ''}
    <section class="card" id="gal-veh">
      <h3>${icon('image')} Fotos del vehículo <span class="muted small">(${fotosDe(v).length})</span></h3>
      ${galeriaHTML(fotosDe(v), v.foto, puedeEditar())}
    </section>

    <section class="card">
      <h3>${icon('wrench')} Service</h3>
      ${serviceBar(s)}
      <div class="kvs">
        ${dato('Kilometraje actual', fmtKm(v.kmActual))}
        ${dato('Último service', v.ultimoServiceKm ? `${fmtKm(v.ultimoServiceKm)}${v.ultimoServiceFecha ? ' · ' + fmtFecha(v.ultimoServiceFecha) : ''}` : '—')}
        ${dato('Intervalo', v.intervaloServiceKm ? fmtKm(v.intervaloServiceKm) : '—')}
      </div>
      ${puedeEditar() ? `<div class="btn-row">
        <button class="btn" data-act="km">Actualizar km</button>
        <button class="btn primary" data-act="service">${icon('check')} Registrar service</button>
      </div>` : ''}
    </section>

    <section class="card">
      <h3>${icon('car')} Datos del vehículo</h3>
      <div class="kvs">
        ${dato('ID interno', v.idInterno)}${dato('Marca / modelo', nombreVeh(v))}${dato('Año', v.anio)}${dato('Color', v.color)}
        ${dato('Matrícula', v.matricula)}${dato('Chasis', v.chasis)}${dato('Tarifa diaria', fmtGs(v.tarifaDiaria))}${dato('GPS', v.gps)}
      </div>
    </section>

    <section class="card">
      <h3>${icon('user')} Propietario</h3>
      <div class="kvs">${dato('Nombre', v.propietario?.nombre)}${dato('C.I. / RUC', v.propietario?.ci)}${dato('Teléfono', v.propietario?.telefono)}${dato('Cuenta para transferir', v.propietario?.cuenta)}</div>
    </section>

    <section class="card">
      <h3>${icon('shield')} Seguro</h3>
      <div class="kvs">${dato('Aseguradora', v.seguro?.aseguradora)}${dato('Póliza', v.seguro?.poliza)}${dato('Vencimiento', v.seguro?.vencimiento ? fmtFecha(v.seguro.vencimiento) + (seg.nivel === 'vencido' ? ' (VENCIDO)' : seg.nivel === 'proximo' ? ` (vence en ${seg.dias} días)` : '') : '')}</div>
    </section>

    <section class="card">
      <h3>${icon('doc')} Historial</h3>
      <div class="kpis">
        <div class="kpi"><span>Total transferido</span><b>${fmtGs(totalTransf)}</b></div>
        <div class="kpi"><span>Egresos acumulados</span><b>${fmtGs(totalEgr)}</b></div>
        <div class="kpi"><span>Km registrados</span><b>${fmtKm(totalKm)}</b></div>
        <div class="kpi"><span>Rendiciones</span><b>${propias.length}</b></div>
      </div>
      ${propias.length ? `<div class="list">${propias.map((l) => filaLiq(l, v)).join('')}</div>` : '<p class="muted">Sin rendiciones.</p>'}
    </section>
    ${v.notas ? `<section class="card"><h3>Notas</h3><p class="pre">${esc(v.notas)}</p></section>` : ''}
  </main>`;
}

function bindVehiculo(id) {
  const gal = $app.querySelector('#gal-veh');
  if (gal) {
    bindGaleria(gal, () => ({ fotos: fotosDe(vehActual), foto: vehActual.foto }), async (fotos, foto) => {
      const v = { ...(await db.get('vehiculos', id)), fotos, foto };
      await db.put('vehiculos', v);
      router();
    }, puedeEditar());
  }
  $app.querySelector('[data-act="service"]')?.addEventListener('click', async () => {
    const v = await db.get('vehiculos', id);
    const r = await modal({
      titulo: 'Registrar service',
      cuerpo: `<label class="f">Kilometraje del service<input type="number" inputmode="numeric" id="m-km" value="${v.kmActual || ''}"></label>
               <label class="f">Fecha<input type="date" id="m-fecha" value="${today()}"></label>
               <label class="f">Intervalo hasta el próximo (km)<input type="number" inputmode="numeric" id="m-int" value="${v.intervaloServiceKm || 5000}"></label>`,
      botones: [{ texto: 'Cancelar', valor: null }, {
        texto: 'Guardar', valor: (d) => ({ km: parseNum(d.querySelector('#m-km').value), fecha: d.querySelector('#m-fecha').value, int: parseNum(d.querySelector('#m-int').value) }),
      }],
    });
    if (!r) return;
    v.ultimoServiceKm = r.km;
    v.ultimoServiceFecha = r.fecha;
    v.intervaloServiceKm = r.int || v.intervaloServiceKm;
    if (r.km > (v.kmActual || 0)) v.kmActual = r.km;
    await db.put('vehiculos', v);
    toast(`Service registrado. Próximo a los ${fmtKm(r.km + v.intervaloServiceKm)}`, 'ok');
    router();
  });
  $app.querySelector('[data-act="km"]')?.addEventListener('click', async () => {
    const v = await db.get('vehiculos', id);
    const km = await modal({
      titulo: 'Actualizar kilometraje',
      cuerpo: `<label class="f">Kilometraje actual<input type="number" inputmode="numeric" id="m-km" value="${v.kmActual || ''}"></label>`,
      botones: [{ texto: 'Cancelar', valor: null }, { texto: 'Guardar', valor: (d) => parseNum(d.querySelector('#m-km').value) }],
    });
    if (km == null) return;
    v.kmActual = km;
    await db.put('vehiculos', v);
    avisoService(v);
    router();
  });
}

function avisoService(v) {
  const s = estadoService(v, ajustes.umbralServiceKm);
  if (s.configurado && s.nivel !== 'ok') {
    modal({
      titulo: s.nivel === 'vencido' ? '⚠️ Service vencido' : '🔧 Se acerca el service',
      cuerpo: `<p><b>${esc(nombreVeh(v))} (${esc(v.matricula || '')})</b></p><p>${s.nivel === 'vencido' ? `Se pasó por ${fmtNum(-s.restantes)} km. El service tocaba a los ${fmtKm(s.proximo)}.` : `Faltan ${fmtNum(s.restantes)} km para el service (a los ${fmtKm(s.proximo)}).`}</p>`,
      botones: [{ texto: 'Entendido', valor: true }],
    });
  }
}

async function vVehiculoForm(id) {
  const v = id ? await db.get('vehiculos', id) : null;
  if (id && !v) return vNoEncontrado();
  vehActual = v;
  const x = v || { propietario: {}, seguro: {}, intervaloServiceKm: 5000, activo: true };
  if (!v) {
    const todos = await db.all('vehiculos');
    const max = todos.reduce((a, b) => Math.max(a, parseInt(b.idInterno) || 0), 0);
    x.idInterno = String(max ? max + 1 : 101);
  }
  const f = (label, name, val, type = 'text', extra = '') =>
    `<label class="f">${label}<input name="${name}" type="${type}" value="${esc(val ?? '')}" ${type === 'number' ? 'inputmode="numeric"' : ''} ${extra}></label>`;
  return `${header(v ? 'Editar vehículo' : 'Nuevo vehículo', { back: v ? `#/vehiculos/${id}` : '#/vehiculos' })}
  <main class="page">
  <form id="fveh" class="form">
    <fieldset id="gal-form"><legend>Fotos del vehículo</legend>
      <div id="gal-form-in">${galeriaHTML(fotosDe(x), x.foto, true)}</div>
      <p class="muted small">La foto <b>principal</b> sale en la planilla. Tocá una foto para elegirla como principal o borrarla.</p>
    </fieldset>
    <fieldset><legend>Vehículo</legend>
      <div class="grid2">${f('ID interno', 'idInterno', x.idInterno)}${f('Matrícula', 'matricula', x.matricula, 'text', 'required')}</div>
      <div class="grid2">${f('Marca', 'marca', x.marca, 'text', 'required placeholder="Hyundai"')}${f('Modelo', 'modelo', x.modelo, 'text', 'placeholder="Grand i10"')}</div>
      <div class="grid2">${f('Año', 'anio', x.anio, 'number')}${f('Color', 'color', x.color)}</div>
      ${f('Chasis', 'chasis', x.chasis)}
      ${f('Tarifa diaria (Gs.)', 'tarifaDiaria', x.tarifaDiaria, 'number', 'required')}
      ${f('GPS', 'gps', x.gps, 'text', 'placeholder="Operativo"')}
      <label class="check"><input type="checkbox" name="activo" ${x.activo !== false ? 'checked' : ''}> Vehículo activo</label>
    </fieldset>
    <fieldset><legend>Propietario</legend>
      ${f('Nombre', 'p_nombre', x.propietario?.nombre, 'text', 'required')}
      <div class="grid2">${f('C.I. / RUC', 'p_ci', x.propietario?.ci)}${f('Teléfono', 'p_telefono', x.propietario?.telefono, 'tel')}</div>
      ${f('Cuenta bancaria / alias para transferir', 'p_cuenta', x.propietario?.cuenta)}
    </fieldset>
    <fieldset><legend>Kilometraje y service</legend>
      ${f('Kilometraje actual', 'kmActual', x.kmActual, 'number')}
      <div class="grid2">${f('Km del último service', 'ultimoServiceKm', x.ultimoServiceKm, 'number')}${f('Fecha último service', 'ultimoServiceFecha', x.ultimoServiceFecha, 'date')}</div>
      ${f('Hacer service cada (km)', 'intervaloServiceKm', x.intervaloServiceKm, 'number')}
      <p class="muted small">El sistema calcula solo el próximo service y te avisa cuando falten ${fmtNum(ajustes.umbralServiceKm)} km o menos.</p>
    </fieldset>
    <fieldset><legend>Seguro</legend>
      ${f('Aseguradora', 's_aseguradora', x.seguro?.aseguradora)}
      <div class="grid2">${f('N.º de póliza', 's_poliza', x.seguro?.poliza)}${f('Vencimiento', 's_vencimiento', x.seguro?.vencimiento, 'date')}</div>
    </fieldset>
    <fieldset><legend>Notas</legend><textarea name="notas" rows="3">${esc(x.notas || '')}</textarea></fieldset>
    <button class="btn primary block big" type="submit">Guardar vehículo</button>
    ${v && esAdmin() ? `<button class="btn danger block" type="button" id="del-veh">${icon('trash')} Eliminar vehículo</button>` : ''}
  </form></main>`;
}

function bindVehiculoForm(id) {
  const form = $app.querySelector('#fveh');
  const gal = { fotos: fotosDe(vehActual), foto: vehActual?.foto || '' };
  bindGaleria($app.querySelector('#gal-form'), () => gal, async (fotos, foto) => {
    gal.fotos = fotos; gal.foto = foto;
    $app.querySelector('#gal-form-in').innerHTML = galeriaHTML(fotos, foto, true);
  }, true);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(form));
    const prev = id ? await db.get('vehiculos', id) : {};
    const v = {
      ...prev,
      id: id || uid(),
      foto: gal.foto || gal.fotos[0]?.url || '',
      fotos: gal.fotos,
      idInterno: fd.idInterno.trim(),
      matricula: fd.matricula.trim(),
      marca: fd.marca.trim(),
      modelo: fd.modelo.trim(),
      anio: fd.anio,
      color: fd.color.trim(),
      chasis: fd.chasis.trim(),
      tarifaDiaria: parseNum(fd.tarifaDiaria),
      gps: fd.gps.trim(),
      activo: !!fd.activo,
      propietario: { nombre: fd.p_nombre.trim(), ci: fd.p_ci.trim(), telefono: fd.p_telefono.trim(), cuenta: fd.p_cuenta.trim() },
      kmActual: parseNum(fd.kmActual),
      ultimoServiceKm: fd.ultimoServiceKm === '' ? null : parseNum(fd.ultimoServiceKm),
      ultimoServiceFecha: fd.ultimoServiceFecha,
      intervaloServiceKm: parseNum(fd.intervaloServiceKm),
      seguro: { aseguradora: fd.s_aseguradora.trim(), poliza: fd.s_poliza.trim(), vencimiento: fd.s_vencimiento },
      notas: fd.notas,
    };
    try { await db.put('vehiculos', v); } catch (err) { return toast(err.message, 'err'); }
    toast('Vehículo guardado', 'ok');
    location.hash = `#/vehiculos/${v.id}`;
  });
  $app.querySelector('#del-veh')?.addEventListener('click', async () => {
    const liqs = (await db.all('liquidaciones')).filter((l) => l.vehiculoId === id);
    const ok = await confirmar('Eliminar vehículo', liqs.length
      ? `Este vehículo tiene ${liqs.length} rendición(es). Se eliminarán también. ¿Seguro?`
      : '¿Seguro que querés eliminar este vehículo?', 'Eliminar', 'danger');
    if (!ok) return;
    for (const l of liqs) await db.del('liquidaciones', l.id);
    await db.del('vehiculos', id);
    toast('Vehículo eliminado');
    location.hash = '#/vehiculos';
  });
}

// ---------------------------------------------------------------- Conductores
async function vConductores() {
  const { conductores, liquidaciones } = await cargar();
  return `${header('Conductores', { back: '#/mas', acciones: `<button class="icon-btn" data-act="nuevo" aria-label="Agregar">${icon('plus')}</button>` })}
  <main class="page">
    ${conductores.length ? `<div class="list">${conductores.map((c) => {
      const n = liquidaciones.filter((l) => (l.conductores || []).some((x) => x.conductorId === c.id)).length;
      return `<button class="row" data-edit="${c.id}"><div><b>${esc(c.nombre)}</b><div class="muted small">C.I. ${esc(c.ci || '—')}${c.telefono ? ' · ' + esc(c.telefono) : ''}</div></div><div class="muted small">${n} rendición(es)</div></button>`;
    }).join('')}</div>` : '<div class="empty">Sin conductores cargados.</div>'}
    <button class="btn primary block" data-act="nuevo">${icon('plus')} Agregar conductor</button>
  </main>`;
}

async function editarConductor(id) {
  const c = id ? await db.get('conductores', id) : { nombre: '', ci: '', telefono: '', licencia: '' };
  const botones = [{ texto: 'Cancelar', valor: null }];
  if (id) botones.push({ texto: 'Eliminar', valor: 'eliminar', clase: 'danger' });
  botones.push({
    texto: 'Guardar',
    valor: (d) => {
      const nombre = d.querySelector('#c-nombre').value.trim();
      if (!nombre) { d.querySelector('#c-nombre').focus(); return undefined; }
      return { nombre, ci: d.querySelector('#c-ci').value.trim(), telefono: d.querySelector('#c-tel').value.trim(), licencia: d.querySelector('#c-lic').value.trim() };
    },
  });
  const r = await modal({
    titulo: id ? 'Editar conductor' : 'Nuevo conductor',
    cuerpo: `<label class="f">Nombre y apellido<input id="c-nombre" value="${esc(c.nombre)}"></label>
      <label class="f">C.I.<input id="c-ci" value="${esc(c.ci)}" inputmode="numeric"></label>
      <label class="f">Teléfono<input id="c-tel" type="tel" value="${esc(c.telefono)}"></label>
      <label class="f">Licencia / plataforma<input id="c-lic" value="${esc(c.licencia)}"></label>`,
    botones,
  });
  if (!r) return null;
  if (r === 'eliminar') {
    if (await confirmar('Eliminar conductor', `¿Eliminar a ${c.nombre}? Las rendiciones ya hechas conservan su nombre.`, 'Eliminar', 'danger')) {
      await db.del('conductores', id);
      toast('Conductor eliminado');
    }
    return null;
  }
  const nuevo = { ...c, ...r, id: id || uid() };
  await db.put('conductores', nuevo);
  toast('Conductor guardado', 'ok');
  return nuevo;
}

function bindConductores() {
  $app.querySelectorAll('[data-act="nuevo"]').forEach((b) => b.addEventListener('click', async () => { await editarConductor(); router(); }));
  $app.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', async () => { await editarConductor(b.dataset.edit); router(); }));
}

// ---------------------------------------------------------------- Rendiciones (lista)
async function vRendiciones(query) {
  const { vehiculos, liquidaciones } = await cargar();
  const filtro = query.get('v') || '';
  const vmap = Object.fromEntries(vehiculos.map((v) => [v.id, v]));
  const lista = filtro ? liquidaciones.filter((l) => l.vehiculoId === filtro) : liquidaciones;
  const total = lista.reduce((a, l) => a + calcular(l).total, 0);
  return `${header('Rendiciones', { acciones: puedeEditar() ? `<a class="icon-btn" href="#/rendiciones/nueva" aria-label="Nueva">${icon('plus')}</a>` : '' })}
  <main class="page">
    <label class="f">Filtrar por vehículo
      <select id="filtro"><option value="">Todos los vehículos</option>${vehiculos.map((v) => `<option value="${v.id}" ${v.id === filtro ? 'selected' : ''}>${esc(nombreVeh(v))} · ${esc(v.matricula || '')}</option>`).join('')}</select>
    </label>
    <div class="kpis"><div class="kpi"><span>Rendiciones</span><b>${lista.length}</b></div><div class="kpi"><span>Total transferido</span><b>${fmtGs(total)}</b></div></div>
    ${lista.length ? `<div class="list">${lista.map((l) => filaLiq(l, vmap[l.vehiculoId])).join('')}</div>` : '<div class="empty">No hay rendiciones.</div>'}
    ${puedeEditar() ? `<a class="btn primary block big" href="#/rendiciones/nueva${filtro ? '?v=' + filtro : ''}">${icon('plus')} Nueva rendición</a>` : ''}
  </main>`;
}

// ---------------------------------------------------------------- Informes
function rangoPreset(k) {
  const h = new Date();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ini = (y, m) => new Date(y, m, 1), fin = (y, m) => new Date(y, m + 1, 0);
  const y = h.getFullYear(), m = h.getMonth();
  if (k === 'mes') return [iso(ini(y, m)), iso(fin(y, m))];
  if (k === 'anterior') return [iso(ini(y, m - 1)), iso(fin(y, m - 1))];
  if (k === 'trimestre') return [iso(ini(y, m - 2)), iso(fin(y, m))];
  if (k === 'anio') return [`${y}-01-01`, `${y}-12-31`];
  return ['', ''];
}
function filtrosInforme(q) {
  const [d0, h0] = rangoPreset('mes');
  return { v: q.get('v') || '', p: q.get('p') || '', d: q.has('d') ? q.get('d') : d0, h: q.has('h') ? q.get('h') : h0, e: q.get('e') || '' };
}
function aplicarFiltros(liqs, vmap, f) {
  return liqs.filter((l) => {
    if (f.v && l.vehiculoId !== f.v) return false;
    if (f.p && (vmap[l.vehiculoId]?.propietario?.nombre || l.veh?.propietario || '') !== f.p) return false;
    if (f.d && (l.hasta || '') < f.d) return false;
    if (f.h && (l.hasta || '') > f.h) return false;
    if (f.e && l.estado !== f.e) return false;
    return true;
  });
}
function textoFiltros(f, vmap) {
  const partes = [];
  partes.push(f.d || f.h ? `Período: ${f.d ? fmtFecha(f.d) : 'inicio'} al ${f.h ? fmtFecha(f.h) : 'hoy'}` : 'Todas las fechas');
  partes.push(f.v ? `Vehículo: ${nombreVeh(vmap[f.v])} ${vmap[f.v]?.matricula || ''}` : 'Todos los vehículos');
  if (f.p) partes.push(`Propietario: ${f.p}`);
  if (f.e) partes.push(f.e === 'definitiva' ? 'Solo definitivas' : 'Solo borradores');
  return partes.join(' · ');
}

async function vInformes(q) {
  const { vehiculos, liquidaciones } = await cargar();
  const vmap = Object.fromEntries(vehiculos.map((v) => [v.id, v]));
  const f = filtrosInforme(q);
  const lista = aplicarFiltros(liquidaciones, vmap, f);
  const filas = filasRendiciones(lista, vmap);
  const tot = (k) => filas.reduce((a, x) => a + (Number(x[k]) || 0), 0);
  const propietarios = [...new Set(vehiculos.map((v) => v.propietario?.nombre).filter(Boolean))].sort();
  const porVeh = {};
  for (const x of filas) {
    const k = x.l.vehiculoId;
    const r = (porVeh[k] ||= { v: vmap[k], nombre: x.vehiculo, matricula: x.matricula, n: 0, total: 0, egresos: 0, dias: 0, km: 0 });
    r.n++; r.total += x.total; r.egresos += x.egresos + x.descuentos; r.dias += x.dias; r.km += x.recorrido;
  }
  const egresosCat = {};
  for (const l of lista) for (const e of l.egresos || []) egresosCat[e.categoria || 'Otros'] = (egresosCat[e.categoria || 'Otros'] || 0) + (Number(e.importe) || 0);
  const maxCat = Math.max(1, ...Object.values(egresosCat));
  const chip = (k, t) => { const [a, b] = rangoPreset(k); return `<button type="button" class="chip-btn ${f.d === a && f.h === b ? 'on' : ''}" data-preset="${k}">${t}</button>`; };

  return `${header('Informes')}
  <main class="page">
    <form id="finforme" class="card filtros">
      <div class="chips-row">${chip('mes', 'Este mes')}${chip('anterior', 'Mes pasado')}${chip('trimestre', '3 meses')}${chip('anio', 'Este año')}${chip('todo', 'Todo')}</div>
      <div class="grid2"><label class="f">Desde<input type="date" name="d" value="${esc(f.d)}"></label><label class="f">Hasta<input type="date" name="h" value="${esc(f.h)}"></label></div>
      <label class="f">Vehículo<select name="v"><option value="">Todos</option>${vehiculos.map((v) => `<option value="${v.id}" ${v.id === f.v ? 'selected' : ''}>${esc(nombreVeh(v))} · ${esc(v.matricula || '')}</option>`).join('')}</select></label>
      <div class="grid2">
        ${yo.rol !== 'propietario' ? `<label class="f">Propietario<select name="p"><option value="">Todos</option>${propietarios.map((x) => `<option ${x === f.p ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>` : ''}
        <label class="f">Estado<select name="e"><option value="">Todas</option><option value="definitiva" ${f.e === 'definitiva' ? 'selected' : ''}>Definitivas</option><option value="borrador" ${f.e === 'borrador' ? 'selected' : ''}>Borradores</option></select></label>
      </div>
    </form>

    <div class="descargas">
      <button class="btn primary" data-act="inf-pdf" ${filas.length ? '' : 'disabled'}>${icon('pdf')} Descargar PDF</button>
      <button class="btn verde" data-act="inf-xls" ${filas.length ? '' : 'disabled'}>${icon('xls')} Descargar Excel</button>
    </div>

    <div class="kpis">
      <div class="kpi"><span>Rendiciones</span><b>${filas.length}</b></div>
      <div class="kpi"><span>Días operativos</span><b>${fmtNum(tot('dias'))}</b></div>
      <div class="kpi"><span>Renta bruta</span><b>${fmtGs(tot('renta'))}</b></div>
      <div class="kpi"><span>Egresos + desc.</span><b class="rojo">${fmtGs(tot('egresos') + tot('descuentos'))}</b></div>
      <div class="kpi ancho verde"><span>Total transferido a propietarios</span><b>${fmtGs(tot('total'))}</b></div>
    </div>

    ${Object.keys(porVeh).length ? `<h2 class="sec-title">Por vehículo</h2>
    <div class="list">${Object.values(porVeh).map((r) => `<a class="row" href="#/informes?${new URLSearchParams({ ...f, v: r.v?.id || '' })}">
      <div><b>${esc(r.nombre)}</b> <span class="chip">${esc(r.matricula)}</span><div class="muted small">${r.n} rendición(es) · ${r.dias} días · ${fmtKm(r.km)}</div>${r.egresos ? `<div class="small rojo">Egresos: ${fmtGs(r.egresos)}</div>` : ''}</div>
      <div class="row-amount">${fmtGs(r.total)}</div></a>`).join('')}</div>` : ''}

    ${Object.keys(egresosCat).length ? `<h2 class="sec-title">Egresos por categoría</h2>
    <div class="card barras">${Object.entries(egresosCat).sort((a, b) => b[1] - a[1]).map(([c, n]) => `<div class="barra"><div class="barra-top"><span>${esc(c)}</span><b>${fmtGs(n)}</b></div><div class="bar"><i style="width:${(n / maxCat) * 100}%"></i></div></div>`).join('')}</div>` : ''}

    <h2 class="sec-title">Detalle</h2>
    ${lista.length ? `<div class="list">${lista.map((l) => filaLiq(l, vmap[l.vehiculoId])).join('')}</div>` : '<div class="empty">No hay rendiciones con estos filtros.</div>'}
  </main>`;
}

function bindInformes(q) {
  const form = $app.querySelector('#finforme');
  const ir = (f) => { location.hash = '#/informes?' + new URLSearchParams(f); };
  const actual = () => Object.fromEntries(new FormData(form));
  form.addEventListener('change', () => ir({ ...filtrosInforme(q), ...actual() }));
  form.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    const [d, h] = rangoPreset(b.dataset.preset);
    ir({ ...actual(), d, h });
  }));
  const generar = async (btn, fn) => {
    if (btn.disabled) return;
    const antes = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span> Armando…';
    try {
      const { vehiculos, liquidaciones } = await cargar();
      const vmap = Object.fromEntries(vehiculos.map((v) => [v.id, v]));
      const f = filtrosInforme(q);
      const filas = filasRendiciones(aplicarFiltros(liquidaciones, vmap, f), vmap);
      const titulo = `Informe de rendiciones ${f.d ? fmtFecha(f.d).replace(/\//g, '-') : ''}${f.h ? ' al ' + fmtFecha(f.h).replace(/\//g, '-') : ''}`.trim();
      await fn({ titulo, subtitulo: textoFiltros(f, vmap), empresa: ajustes.empresa, filas });
    } catch (err) { toast(err.message || 'No se pudo generar', 'err'); }
    btn.disabled = false;
    btn.innerHTML = antes;
  };
  $app.querySelector('[data-act="inf-pdf"]')?.addEventListener('click', (e) => generar(e.currentTarget, pdfInforme));
  $app.querySelector('[data-act="inf-xls"]')?.addEventListener('click', (e) => generar(e.currentTarget, excelInforme));
}

// ---------------------------------------------------------------- Rendición (vista planilla)
async function vRendicion(id) {
  const l = await db.get('liquidaciones', id);
  if (!l) return vNoEncontrado();
  const v = await db.get('vehiculos', l.vehiculoId);
  const tocar = puedeTocarLiq(l);
  return `${header(l.numero || 'Rendición', { back: '#/rendiciones', acciones: tocar ? `<a class="icon-btn" href="#/rendiciones/${id}/editar" aria-label="Editar">${icon('edit')}</a>` : '' })}
  <main class="page page-planilla">
    <div class="acciones-grid no-print">
      <button class="accion" data-act="pdf">${icon('pdf')}<span>PDF</span></button>
      <button class="accion" data-act="excel">${icon('xls')}<span>Excel</span></button>
      <button class="accion" data-act="compartir">${icon('share')}<span>WhatsApp</span></button>
      <button class="accion" data-act="imprimir">${icon('print')}<span>Imprimir</span></button>
    </div>
    ${puedeEditar() ? `<button class="btn block no-print" data-act="siguiente">${icon('copy')} Armar el siguiente período</button>` : ''}
    ${l.estado !== 'definitiva' && puedeEditar() ? `<button class="btn primary block no-print" data-act="definitiva">${icon('check')} Marcar como definitiva</button>` : ''}
    ${planillaHTML(l, v, ajustes)}
    ${l.actualizadoPor ? `<p class="muted small no-print">Última modificación: ${esc(l.actualizadoPor)} · ${new Date(l.actualizado).toLocaleString('es-PY')}</p>` : ''}
    ${tocar ? `<button class="btn danger block no-print" data-act="borrar">${icon('trash')} Eliminar rendición</button>` : ''}
  </main>`;
}

function bindRendicion(id) {
  const on = (act, fn) => $app.querySelector(`[data-act="${act}"]`)?.addEventListener('click', fn);
  on('imprimir', () => window.print());
  const conEspera = (act, txt, fn) => on(act, async (e) => {
    const b = e.currentTarget;
    if (b.disabled) return;
    b.disabled = true;
    const antes = b.innerHTML;
    b.innerHTML = `<span class="spin"></span><span>${txt}</span>`;
    try { await fn(); } catch (err) { toast(err.message || 'No se pudo generar el archivo', 'err'); }
    b.disabled = false;
    b.innerHTML = antes;
  });
  conEspera('pdf', 'Armando…', async () => {
    const l = await db.get('liquidaciones', id);
    const v = await db.get('vehiculos', l.vehiculoId);
    await pdfPlanilla(planillaHTML(l, v, ajustes), `${l.numero || 'rendicion'}`);
  });
  conEspera('excel', 'Armando…', async () => {
    const l = await db.get('liquidaciones', id);
    const v = await db.get('vehiculos', l.vehiculoId);
    await excelRendicion(l, v, ajustes);
  });
  on('compartir', async () => {
    const l = await db.get('liquidaciones', id);
    const v = await db.get('vehiculos', l.vehiculoId);
    const texto = textoResumen(l, v, ajustes);
    if (navigator.share) {
      try { await navigator.share({ title: l.numero, text: texto }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank');
  });
  on('definitiva', async () => {
    if (!(await confirmar('Marcar como definitiva', esAdmin() ? '¿Confirmás que la rendición está cerrada?' : 'Una vez definitiva, solo el administrador podrá modificarla. ¿Confirmás?'))) return;
    const l = await db.get('liquidaciones', id);
    l.estado = 'definitiva';
    l.actualizado = new Date().toISOString();
    await db.put('liquidaciones', l);
    toast('Rendición marcada como definitiva', 'ok');
    router();
  });
  on('siguiente', () => (location.hash = `#/rendiciones/nueva?desde=${id}`));
  on('borrar', async () => {
    if (!(await confirmar('Eliminar rendición', '¿Seguro? Esta acción no se puede deshacer.', 'Eliminar', 'danger'))) return;
    await db.del('liquidaciones', id);
    toast('Rendición eliminada');
    location.hash = '#/rendiciones';
  });
}

// ---------------------------------------------------------------- Rendición (formulario)
let draft = null;
let ctx = null; // { vehiculos, conductores, liquidaciones, esNueva, numeroManual }

function nuevaLiquidacionPara(v, liquidaciones, base) {
  const previas = liquidaciones.filter((l) => l.vehiculoId === v.id).sort((a, b) => (b.hasta || '').localeCompare(a.hasta || ''));
  const ult = base || previas[0];
  const periodo = Number(ajustes.periodo) || 7;
  const desde = ult?.hasta ? addDays(ult.hasta, 1) : addDays(today(), -(periodo - 1));
  const hasta = ult ? addDays(desde, diasEntre(ult.desde, ult.hasta) - 1) : addDays(desde, periodo - 1);
  const dias = {};
  rangoDias(desde, hasta).forEach((d) => (dias[d] = true));
  return {
    id: null,
    vehiculoId: v.id,
    numero: '',
    desde,
    hasta,
    fechaEmision: today(),
    estado: 'borrador',
    dias,
    motivoNoRemunerados: '',
    tarifaDiaria: v.tarifaDiaria || ult?.tarifaDiaria || 0,
    kmInicial: ult?.kmFinal || v.kmActual || 0,
    kmFinal: '',
    serviceRealizado: false,
    serviceKm: null,
    conductores: (ult?.conductores || []).map((c) => ({ ...c, desde, hasta })),
    egresos: [],
    descuentos: [],
    mantenimiento: (ult?.mantenimiento?.length ? ult.mantenimiento.map((m) => ({ ...m })) : MANTENIMIENTO_ITEMS.map((c) => ({ concepto: c, estado: 'ok', obs: 'Sin novedades' }))),
    seguroEstado: v.seguro?.aseguradora ? `Vigente – ${v.seguro.aseguradora}` : '',
    gpsEstado: v.gps ? `${v.gps}` : '',
    incidentes: 'Ninguno',
    multas: 'Ninguna pendiente',
    observaciones: '',
    adjuntos: { kmInicial: ult?.adjuntos?.kmFinal || null, kmFinal: null, informeMant: null, transferencia: null },
    docsMarcados: {},
  };
}

function numeroSugerido(d, liquidaciones) {
  const v = ctx.vehiculos.find((x) => x.id === d.vehiculoId);
  if (!v || !d.desde) return '';
  const [y, m] = d.desde.split('-');
  const base = `LQ-${y}-${m}-${v.idInterno || '000'}`;
  const otras = liquidaciones.filter((l) => l.id !== d.id && l.vehiculoId === d.vehiculoId && (l.desde || '').slice(0, 7) === d.desde.slice(0, 7));
  return otras.length ? `${base}-${otras.length + 1}` : base;
}

async function vRendicionForm(id, query) {
  const data = await cargar();
  ctx = { ...data, esNueva: !id, numeroManual: !!id };
  if (id) {
    const l = await db.get('liquidaciones', id);
    if (!l) return vNoEncontrado();
    draft = JSON.parse(JSON.stringify(l));
  } else {
    const base = query.get('desde') ? data.liquidaciones.find((l) => l.id === query.get('desde')) : null;
    const vid = base?.vehiculoId || query.get('v') || data.vehiculos.filter((v) => v.activo !== false)[0]?.id;
    const v = data.vehiculos.find((x) => x.id === vid);
    if (!v) {
      return `${header('Nueva rendición', { back: '#/rendiciones' })}<main class="page"><div class="empty">Primero cargá un vehículo.<br><a class="btn primary" href="#/vehiculos/nuevo">${icon('plus')} Agregar vehículo</a></div></main>`;
    }
    draft = nuevaLiquidacionPara(v, data.liquidaciones, base);
    draft.numero = numeroSugerido(draft, data.liquidaciones);
  }
  return `${header(id ? 'Editar rendición' : 'Nueva rendición', { back: id ? `#/rendiciones/${id}` : '#/rendiciones' })}
  <main class="page"><form id="fliq" class="form" autocomplete="off">${formLiqHTML()}</form></main>
  <div class="resumen-fijo" id="resumen-fijo"></div>`;
}

function formLiqHTML() {
  const d = draft;
  const veh = ctx.vehiculos.find((v) => v.id === d.vehiculoId);
  const inp = (label, path, type = 'text', extra = '') =>
    `<label class="f">${label}<input data-b="${path}" type="${type}" value="${esc(get(d, path) ?? '')}" ${type === 'number' ? 'inputmode="numeric"' : ''} ${extra}></label>`;
  return `
  <fieldset><legend>1 · Vehículo y período</legend>
    <label class="f">Vehículo
      <select data-b="vehiculoId" ${ctx.esNueva ? '' : 'disabled'}>${ctx.vehiculos.map((v) => `<option value="${v.id}" ${v.id === d.vehiculoId ? 'selected' : ''}>${esc(nombreVeh(v))} · ${esc(v.matricula || '')} · ${esc(v.propietario?.nombre || '')}</option>`).join('')}</select>
    </label>
    ${veh ? `<div class="veh-mini">${fotoVeh(veh, 'veh-foto sm')}<div class="small"><b>${esc(nombreVeh(veh))} ${esc(veh.anio || '')}</b><br>${esc(veh.color || '')} · ${esc(veh.matricula || '')}<br>Propietario: ${esc(veh.propietario?.nombre || '—')}</div></div>` : ''}
    <div class="grid2">${inp('Desde', 'desde', 'date')}${inp('Hasta', 'hasta', 'date')}</div>
    <div class="chips-row">
      <button type="button" class="chip-btn" data-per="7">Semana (7 días)</button>
      <button type="button" class="chip-btn" data-per="15">Quincena</button>
      <button type="button" class="chip-btn" data-per="mes">Hasta fin de mes</button>
    </div>
    <div class="grid2">${inp('N.º de liquidación', 'numero')}${inp('Fecha de emisión', 'fechaEmision', 'date')}</div>
    <label class="f">Estado
      <select data-b="estado"><option value="borrador" ${d.estado !== 'definitiva' ? 'selected' : ''}>Borrador</option><option value="definitiva" ${d.estado === 'definitiva' ? 'selected' : ''}>Definitiva</option></select>
    </label>
  </fieldset>

  <fieldset><legend>2 · Días operativos</legend>
    <p class="muted small">Tocá un día para marcarlo como <b>no remunerado</b> (vehículo parado, en taller, etc.).</p>
    <div id="dias">${diasHTML()}</div>
    ${inp('Motivo de días no remunerados', 'motivoNoRemunerados', 'text', 'placeholder="Ej.: en taller por reparación de embrague"')}
  </fieldset>

  <fieldset><legend>3 · Tarifa</legend>
    ${inp('Tarifa diaria (Gs.)', 'tarifaDiaria', 'number')}
  </fieldset>

  <fieldset><legend>4 · Kilometraje</legend>
    <div class="grid2">${inp('Km inicial (control anterior)', 'kmInicial', 'number')}${inp('Km final (hoy)', 'kmFinal', 'number', 'placeholder="Ej.: 153200"')}</div>
    <div id="km-calc"></div>
    <label class="check"><input type="checkbox" data-b="serviceRealizado" ${d.serviceRealizado ? 'checked' : ''}> Se hizo service en este período</label>
    <div id="svc-km" ${d.serviceRealizado ? '' : 'hidden'}>${inp('Km en que se hizo el service', 'serviceKm', 'number')}</div>
  </fieldset>

  <fieldset><legend>5 · Conductor(es)</legend>
    <div id="conductores">${conductoresHTML()}</div>
    <div class="btn-row"><button type="button" class="btn" data-add="conductor">${icon('plus')} Agregar conductor</button><button type="button" class="btn ghost" data-add="conductor-nuevo">${icon('user')} Nuevo conductor</button></div>
  </fieldset>

  <fieldset><legend>6 · Egresos operativos</legend>
    <p class="muted small">Cubiertas, gomería, reparaciones, service, prima o deducible del seguro, etc. Se descuentan del total.</p>
    <div id="egresos">${egresosHTML()}</div>
    <button type="button" class="btn" data-add="egreso">${icon('plus')} Agregar egreso</button>
  </fieldset>

  <fieldset><legend>7 · Descuentos / otros</legend>
    <div id="descuentos">${descuentosHTML()}</div>
    <button type="button" class="btn" data-add="descuento">${icon('plus')} Agregar descuento</button>
  </fieldset>

  <fieldset><legend>8 · Mantenimiento y estado del vehículo</legend>
    <div id="mant">${mantHTML()}</div>
    <button type="button" class="btn ghost" data-add="mant">${icon('plus')} Agregar ítem</button>
  </fieldset>

  <fieldset><legend>9 · Seguro, GPS e incidentes</legend>
    ${inp('Seguro', 'seguroEstado', 'text', 'placeholder="Vigente – Aseguradora"')}
    ${veh?.seguro?.poliza || veh?.seguro?.vencimiento ? `<p class="muted small">Póliza ${esc(veh.seguro.poliza || '—')} · vence ${fmtFecha(veh.seguro.vencimiento)}</p>` : ''}
    ${inp('GPS', 'gpsEstado', 'text', 'placeholder="Operativo (100 % del período)"')}
    ${inp('Accidentes / incidentes', 'incidentes')}
    ${inp('Multas / infracciones', 'multas')}
  </fieldset>

  <fieldset><legend>10 · Observaciones generales</legend>
    <textarea data-b="observaciones" rows="4" placeholder="Una observación por línea">${esc(d.observaciones || '')}</textarea>
    <button type="button" class="btn ghost" data-act="auto-obs">Generar observaciones automáticas</button>
  </fieldset>

  <fieldset><legend>11 · Documentación adjunta</legend>
    <div id="adjuntos">${adjuntosHTML()}</div>
  </fieldset>

  <button class="btn primary block big" type="submit">${icon('check')} Guardar rendición</button>`;
}

function diasHTML() {
  const ds = rangoDias(draft.desde, draft.hasta);
  if (!ds.length) return '<p class="error small">Revisá las fechas: "Hasta" debe ser posterior a "Desde".</p>';
  const sem = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
  return `<div class="dias-grid">${ds.map((d) => {
    const on = draft.dias?.[d] !== false;
    return `<button type="button" class="dia ${on ? 'on' : 'off'}" data-dia="${d}"><small>${sem[fromISO(d).getDay()]}</small><b>${+d.slice(8)}</b><span>${on ? '✓' : '✕'}</span></button>`;
  }).join('')}</div>`;
}

function conductoresHTML() {
  if (!draft.conductores.length) return '<p class="muted small">Sin conductores asignados.</p>';
  return draft.conductores.map((c, i) => `<div class="subcard">
    <div class="subcard-head"><b>Conductor ${i + 1}</b><button type="button" class="icon-btn sm" data-del="conductores.${i}" aria-label="Quitar">${icon('trash')}</button></div>
    <label class="f">Conductor<select data-cond="${i}">
      <option value="">Elegir…</option>
      ${ctx.conductores.map((x) => `<option value="${x.id}" ${x.id === c.conductorId ? 'selected' : ''}>${esc(x.nombre)} · C.I. ${esc(x.ci || '—')}</option>`).join('')}
      ${c.conductorId && !ctx.conductores.some((x) => x.id === c.conductorId) ? `<option value="${c.conductorId}" selected>${esc(c.nombre)}</option>` : ''}
    </select></label>
    <div class="grid2">
      <label class="f">Desde<input type="date" data-b="conductores.${i}.desde" value="${esc(c.desde || '')}"></label>
      <label class="f">Hasta<input type="date" data-b="conductores.${i}.hasta" value="${esc(c.hasta || '')}"></label>
    </div>
    <p class="muted small" data-cdias="${i}">${diasEntre(c.desde, c.hasta)} días</p>
  </div>`).join('');
}

function egresosHTML() {
  if (!draft.egresos.length) return '<p class="muted small">Sin egresos registrados.</p>';
  return draft.egresos.map((e, i) => `<div class="subcard">
    <div class="subcard-head"><b>Egreso ${i + 1}</b><button type="button" class="icon-btn sm" data-del="egresos.${i}" aria-label="Quitar">${icon('trash')}</button></div>
    <div class="grid2">
      <label class="f">Fecha<input type="date" data-b="egresos.${i}.fecha" value="${esc(e.fecha || '')}"></label>
      <label class="f">Categoría<select data-b="egresos.${i}.categoria">${CATEGORIAS_EGRESO.map((c) => `<option ${c === e.categoria ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    </div>
    <label class="f">Concepto<input data-b="egresos.${i}.concepto" value="${esc(e.concepto || '')}" placeholder="Ej.: 2 cubiertas delanteras"></label>
    <div class="grid2">
      <label class="f">Proveedor<input data-b="egresos.${i}.proveedor" value="${esc(e.proveedor || '')}"></label>
      <label class="f">Importe (Gs.)<input type="number" inputmode="numeric" data-b="egresos.${i}.importe" value="${esc(e.importe || '')}"></label>
    </div>
    ${fotoSlot(`egresos.${i}.foto`, e.foto, 'Comprobante')}
  </div>`).join('');
}

function descuentosHTML() {
  if (!draft.descuentos.length) return '<p class="muted small">Sin descuentos.</p>';
  return draft.descuentos.map((e, i) => `<div class="subcard row-inline">
    <label class="f grow">Concepto<input data-b="descuentos.${i}.concepto" value="${esc(e.concepto || '')}" placeholder="Ej.: comisión administración"></label>
    <label class="f w40">Importe<input type="number" inputmode="numeric" data-b="descuentos.${i}.importe" value="${esc(e.importe || '')}"></label>
    <button type="button" class="icon-btn sm" data-del="descuentos.${i}" aria-label="Quitar">${icon('trash')}</button>
  </div>`).join('');
}

function mantHTML() {
  return draft.mantenimiento.map((m, i) => `<div class="mant-row">
    <input class="mant-concepto" data-b="mantenimiento.${i}.concepto" value="${esc(m.concepto)}">
    <select data-b="mantenimiento.${i}.estado" class="estado-${m.estado}">
      <option value="ok" ${m.estado === 'ok' ? 'selected' : ''}>✓ OK</option>
      <option value="obs" ${m.estado === 'obs' ? 'selected' : ''}>! Revisar</option>
      <option value="mal" ${m.estado === 'mal' ? 'selected' : ''}>✕ Falla</option>
    </select>
    <input class="mant-obs" data-b="mantenimiento.${i}.obs" value="${esc(m.obs || '')}" placeholder="Observaciones">
    <button type="button" class="icon-btn sm" data-del="mantenimiento.${i}" aria-label="Quitar">${icon('trash')}</button>
  </div>`).join('');
}

function fotoSlot(path, val, label) {
  return `<div class="foto-slot ${val ? 'has' : ''}">
    ${val ? `<img src="${esc(val)}" alt="" data-ver="${path}">` : `<div class="foto-ph">${icon('camera')}</div>`}
    <div class="foto-slot-txt"><b>${label}</b><span class="muted small">${val ? 'Adjuntado' : 'Sin foto'}</span></div>
    <label class="btn sm">${val ? 'Cambiar' : 'Adjuntar'}<input type="file" accept="image/*" data-foto="${path}" hidden></label>
    ${val ? `<button type="button" class="icon-btn sm" data-quitar-foto="${path}" aria-label="Quitar foto">${icon('trash')}</button>` : ''}
  </div>`;
}

function adjuntosHTML() {
  const a = draft.adjuntos || {};
  const m = draft.docsMarcados || {};
  const chk = (k, txt) => `<label class="check small"><input type="checkbox" data-b="docsMarcados.${k}" ${m[k] ? 'checked' : ''}> ${txt}</label>`;
  const conComp = draft.egresos.filter((e) => e.foto).length;
  return `${fotoSlot('adjuntos.kmInicial', a.kmInicial, 'Foto tablero – km inicial')}
    ${fotoSlot('adjuntos.kmFinal', a.kmFinal, 'Foto tablero – km final')}
    ${fotoSlot('adjuntos.informeMant', a.informeMant, 'Informe de mantenimiento')}
    ${fotoSlot('adjuntos.transferencia', a.transferencia, 'Comprobante de transferencia al propietario')}
    <p class="muted small">Comprobantes de egresos adjuntados: ${conComp} de ${draft.egresos.length}.</p>
    <p class="muted small">Si tenés el documento en papel, marcalo como presentado:</p>
    ${chk('kmFotos', 'Registro de kilometraje presentado')}
    ${chk('egresos', 'Comprobantes de egresos presentados')}
    ${chk('informeMant', 'Informe de mantenimiento presentado')}
    ${chk('transferencia', 'Transferencia al propietario realizada')}`;
}

function get(o, path) {
  return path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
}
function set(o, path, val) {
  const ks = path.split('.');
  const last = ks.pop();
  const t = ks.reduce((a, k) => (a[k] ??= {}), o);
  t[last] = val;
}

function observacionesAuto() {
  const c = calcular(draft);
  const lines = [];
  lines.push(c.noRemunerados ? `El vehículo operó ${c.remunerados} de ${c.totalDias} días${draft.motivoNoRemunerados ? ` (${draft.motivoNoRemunerados})` : ''}.` : 'El vehículo operó con normalidad durante todo el período.');
  const hayIncid = draft.incidentes && !/^ningun/i.test(draft.incidentes);
  const hayMultas = draft.multas && !/^ningun/i.test(draft.multas);
  const reparaciones = draft.egresos.filter((e) => /Repar|Cubiert|Repuest/.test(e.categoria));
  if (!hayIncid && !hayMultas && !reparaciones.length) lines.push('No se registraron incidentes, multas ni reparaciones.');
  else {
    if (hayIncid) lines.push(`Incidentes: ${draft.incidentes}.`);
    if (hayMultas) lines.push(`Multas: ${draft.multas}.`);
    if (reparaciones.length) lines.push(`Gastos de reparación/cubiertas: ${reparaciones.map((e) => e.concepto || e.categoria).join(', ')}.`);
  }
  const s = servicioDraft();
  if (s.configurado) lines.push(`Próximo service recomendado: a los ${fmtKm(s.proximo)}.`);
  return lines.join('\n');
}

function servicioDraft() {
  const v = ctx.vehiculos.find((x) => x.id === draft.vehiculoId) || {};
  const ultimo = draft.serviceRealizado && draft.serviceKm ? draft.serviceKm : (draft.service?.ultimoKm ?? v.ultimoServiceKm);
  const intervalo = draft.service?.intervalo ?? v.intervaloServiceKm;
  const km = Number(draft.kmFinal) || Number(draft.kmInicial) || v.kmActual;
  return estadoService({ ultimoServiceKm: ultimo, intervaloServiceKm: intervalo }, ajustes.umbralServiceKm, km);
}

function actualizarCalculos() {
  const c = calcular(draft);
  const kmEl = $app.querySelector('#km-calc');
  if (kmEl) {
    const s = servicioDraft();
    const err = draft.kmFinal && Number(draft.kmFinal) < Number(draft.kmInicial) ? '<p class="error small">El km final es menor que el inicial.</p>' : '';
    kmEl.innerHTML = `${err}<div class="mini-kpis">
      <div><span>Recorrido</span><b>${fmtKm(c.recorrido)}</b></div>
      <div><span>Promedio diario</span><b>${fmtKm(c.promedio)}</b></div>
      <div><span>Ingreso por km</span><b>${fmtGs(c.ingresoKm)}</b></div>
    </div>${serviceBar(s)}`;
  }
  const r = document.getElementById('resumen-fijo');
  if (r) r.innerHTML = `<div><span>Renta bruta</span><b>${fmtGs(c.rentaBruta)}</b></div>
    <div><span>Egresos + desc.</span><b>- ${fmtGs(c.egresos + c.descuentos)}</b></div>
    <div class="tot"><span>A transferir</span><b>${fmtGs(c.total)}</b></div>`;
  $app.querySelectorAll('[data-cdias]').forEach((el) => {
    const x = draft.conductores[+el.dataset.cdias];
    if (x) el.textContent = `${diasEntre(x.desde, x.hasta)} días`;
  });
}

function rerender(sel, fn) {
  const el = $app.querySelector(sel);
  if (el) el.innerHTML = fn();
  actualizarCalculos();
}

function ajustarDias() {
  const nuevo = {};
  rangoDias(draft.desde, draft.hasta).forEach((d) => (nuevo[d] = draft.dias?.[d] !== false));
  draft.dias = nuevo;
  draft.conductores.forEach((c) => {
    if (!c.desde || c.desde < draft.desde || c.desde > draft.hasta) c.desde = draft.desde;
    if (!c.hasta || c.hasta > draft.hasta || c.hasta < draft.desde) c.hasta = draft.hasta;
  });
  if (ctx.esNueva && !ctx.numeroManual) {
    draft.numero = numeroSugerido(draft, ctx.liquidaciones);
    const n = $app.querySelector('[data-b="numero"]');
    if (n) n.value = draft.numero;
  }
  rerender('#dias', diasHTML);
  rerender('#conductores', conductoresHTML);
}

function bindRendicionForm(id) {
  const form = $app.querySelector('#fliq');
  if (!form) return;
  actualizarCalculos();

  form.addEventListener('input', (e) => {
    const t = e.target;
    const path = t.dataset.b;
    if (!path) return;
    let val = t.type === 'checkbox' ? t.checked : t.value;
    if (t.type === 'number') val = t.value === '' ? '' : parseNum(t.value);
    set(draft, path, val);
    if (path === 'numero') ctx.numeroManual = true;
    if (path === 'serviceRealizado') {
      $app.querySelector('#svc-km').hidden = !val;
      if (val && !draft.serviceKm) {
        draft.serviceKm = Number(draft.kmFinal) || Number(draft.kmInicial) || null;
        const si = $app.querySelector('[data-b="serviceKm"]');
        if (si) si.value = draft.serviceKm ?? '';
      }
    }
    if (/^mantenimiento\.\d+\.estado$/.test(path)) t.className = 'estado-' + val;
    actualizarCalculos();
  });

  form.addEventListener('change', (e) => {
    const t = e.target;
    const path = t.dataset.b;
    if (path === 'desde' || path === 'hasta') {
      if (path === 'desde' && draft.hasta < draft.desde) {
        draft.hasta = addDays(draft.desde, (Number(ajustes.periodo) || 7) - 1);
        form.querySelector('[data-b="hasta"]').value = draft.hasta;
      }
      ajustarDias();
    }
    if (path === 'vehiculoId') {
      const v = ctx.vehiculos.find((x) => x.id === t.value);
      const n = nuevaLiquidacionPara(v, ctx.liquidaciones);
      draft = n;
      ctx.numeroManual = false;
      draft.numero = numeroSugerido(draft, ctx.liquidaciones);
      form.innerHTML = formLiqHTML();
      actualizarCalculos();
    }
    if (t.dataset.cond != null) {
      const i = +t.dataset.cond;
      const c = ctx.conductores.find((x) => x.id === t.value);
      Object.assign(draft.conductores[i], { conductorId: t.value, nombre: c?.nombre || '', ci: c?.ci || '' });
    }
    if (t.dataset.foto) {
      const file = t.files[0];
      if (!file) return;
      toast('Subiendo foto…');
      subir(file).then((url) => {
        set(draft, t.dataset.foto, url);
        refrescarFotos(t.dataset.foto);
      }).catch((err) => toast(err.message || 'No se pudo cargar la foto', 'err'));
    }
  });

  form.addEventListener('click', async (e) => {
    const b = e.target.closest('button, img[data-ver]');
    if (!b) return;
    if (b.dataset.dia) {
      const d = b.dataset.dia;
      const on = draft.dias[d] === false;
      draft.dias[d] = on;
      b.className = `dia ${on ? 'on' : 'off'}`;
      b.querySelector('span').textContent = on ? '✓' : '✕';
      actualizarCalculos();
    } else if (b.dataset.per) {
      const p = b.dataset.per;
      if (p === 'mes') {
        const dt = fromISO(draft.desde);
        draft.hasta = `${draft.desde.slice(0, 7)}-${String(new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate()).padStart(2, '0')}`;
      } else draft.hasta = addDays(draft.desde, +p - 1);
      form.querySelector('[data-b="hasta"]').value = draft.hasta;
      ajustarDias();
    } else if (b.dataset.del) {
      const [lista, i] = b.dataset.del.split('.');
      draft[lista].splice(+i, 1);
      reRenderLista(lista);
    } else if (b.dataset.add) {
      const a = b.dataset.add;
      if (a === 'conductor') draft.conductores.push({ conductorId: '', nombre: '', ci: '', desde: draft.desde, hasta: draft.hasta });
      if (a === 'conductor-nuevo') {
        const c = await editarConductor();
        if (!c) return;
        ctx.conductores.push(c);
        draft.conductores.push({ conductorId: c.id, nombre: c.nombre, ci: c.ci, desde: draft.desde, hasta: draft.hasta });
      }
      if (a === 'egreso') draft.egresos.push({ fecha: draft.hasta <= today() ? draft.hasta : today(), categoria: CATEGORIAS_EGRESO[0], concepto: '', proveedor: '', importe: '', foto: null });
      if (a === 'descuento') draft.descuentos.push({ concepto: '', importe: '' });
      if (a === 'mant') draft.mantenimiento.push({ concepto: '', estado: 'ok', obs: '' });
      reRenderLista({ conductor: 'conductores', 'conductor-nuevo': 'conductores', egreso: 'egresos', descuento: 'descuentos', mant: 'mantenimiento' }[a]);
    } else if (b.dataset.quitarFoto) {
      set(draft, b.dataset.quitarFoto, null);
      refrescarFotos(b.dataset.quitarFoto);
    } else if (b.dataset.ver) {
      verFoto(get(draft, b.dataset.ver));
    } else if (b.dataset.act === 'auto-obs') {
      draft.observaciones = observacionesAuto();
      form.querySelector('[data-b="observaciones"]').value = draft.observaciones;
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    await guardarRendicion(id);
  });
}

function reRenderLista(lista) {
  const map = { conductores: ['#conductores', conductoresHTML], egresos: ['#egresos', egresosHTML], descuentos: ['#descuentos', descuentosHTML], mantenimiento: ['#mant', mantHTML] };
  const [sel, fn] = map[lista];
  rerender(sel, fn);
  if (lista === 'egresos') rerender('#adjuntos', adjuntosHTML);
}

function refrescarFotos(path) {
  if (path.startsWith('egresos')) reRenderLista('egresos');
  else rerender('#adjuntos', adjuntosHTML);
}

function verFoto(src) {
  if (!src) return;
  modal({ titulo: 'Foto', cuerpo: `<img src="${esc(src)}" style="width:100%;border-radius:8px">`, botones: [{ texto: 'Cerrar', valor: true }] });
}

async function guardarRendicion(id) {
  const d = draft;
  if (!d.vehiculoId) return toast('Elegí un vehículo', 'err');
  if (!rangoDias(d.desde, d.hasta).length) return toast('Revisá las fechas del período', 'err');
  if (d.kmFinal !== '' && d.kmFinal != null && Number(d.kmFinal) < Number(d.kmInicial)) {
    if (!(await confirmar('Kilometraje', 'El km final es menor que el inicial. ¿Guardar igual?'))) return;
  }
  const v = await db.get('vehiculos', d.vehiculoId);
  const ahora = new Date().toISOString();
  // Clave: el snapshot del vehículo queda "congelado" en la rendición
  if (d.estado !== 'definitiva' || !d.veh) {
    d.veh = {
      propietario: v.propietario?.nombre || '', marca: v.marca, modelo: v.modelo, anio: v.anio, color: v.color,
      matricula: v.matricula, chasis: v.chasis, idInterno: v.idInterno, seguro: { ...(v.seguro || {}) },
    };
  }
  if (!d.service || d.estado !== 'definitiva') d.service = { ultimoKm: v.ultimoServiceKm, intervalo: v.intervaloServiceKm };
  if (d.serviceRealizado && d.serviceKm) d.service = { ultimoKm: d.serviceKm, intervalo: v.intervaloServiceKm };
  d.kmFinal = d.kmFinal === '' ? null : d.kmFinal;
  d.egresos = d.egresos.map((e) => ({ ...e, importe: Number(e.importe) || 0 }));
  d.descuentos = d.descuentos.filter((x) => x.concepto || x.importe).map((x) => ({ ...x, importe: Number(x.importe) || 0 }));
  d.id = id || uid();
  d.creado ||= ahora;
  d.actualizado = ahora;
  delete d.ejemplo;
  d.actualizadoPor = yo.nombre;
  if (!d.creadoPor) d.creadoPor = yo.nombre;
  try { await db.put('liquidaciones', d); } catch (err) { return toast(err.message, 'err'); }

  // Actualiza el vehículo: kilometraje y service
  let cambio = false;
  if (d.kmFinal && d.kmFinal > (v.kmActual || 0)) { v.kmActual = d.kmFinal; cambio = true; }
  if (d.serviceRealizado && d.serviceKm && d.serviceKm >= (v.ultimoServiceKm || 0)) {
    v.ultimoServiceKm = d.serviceKm;
    v.ultimoServiceFecha = d.hasta;
    cambio = true;
  }
  if (cambio) await db.put('vehiculos', v);
  toast('Rendición guardada', 'ok');
  location.hash = `#/rendiciones/${d.id}`;
  setTimeout(() => avisoService(v), 400);
}

// ---------------------------------------------------------------- Ajustes
async function vAjustes() {
  const notif = 'Notification' in window ? Notification.permission : 'no-soportado';
  let hayEjemplo = false;
  if (esAdmin()) {
    const { vehiculos, conductores, liquidaciones } = await cargar();
    hayEjemplo = [...vehiculos, ...conductores, ...liquidaciones].some((x) => x.ejemplo);
  }
  const item = (href, ic, t, sub, extra = '') => `<a class="menu-item" href="${href}">${icon(ic)}<div><b>${t}</b><span>${sub}</span></div>${extra}${icon('chevron', 'flecha')}</a>`;
  return `${header('Más')}
  <main class="page">
  <section class="card cuenta">
    <div class="avatar">${esc((yo.nombre || '?').trim().charAt(0).toUpperCase())}</div>
    <div><b>${esc(yo.nombre)}</b><div class="muted small">@${esc(yo.usuario)} · ${ROLES[yo.rol]}</div>${yo.email ? `<div class="muted small">${esc(yo.email)}</div>` : ''}</div>
  </section>
  <div class="menu-lista">
    ${item('#/seguridad', 'lock', 'Seguridad', 'Contraseña, verificación en dos pasos y sesiones', yo.dosPasos ? '<span class="chip verde">2 pasos ✓</span>' : '<span class="chip naranja">Sin 2 pasos</span>')}
    ${puedeEditar() ? item('#/conductores', 'user', 'Conductores', 'Choferes que rinden los vehículos') : ''}
    ${esAdmin() ? item('#/usuarios', 'user', 'Usuarios y permisos', 'Crear, editar o borrar accesos') : ''}
    ${esAdmin() ? item('#/actividad', 'list', 'Registro de actividad', 'Quién entró y qué cambió') : ''}
  </div>
  ${esAdmin() ? `<form id="fajustes" class="form">
    <fieldset><legend>Empresa (encabezado de la planilla)</legend>
      <label class="f">Nombre<input name="empresa" value="${esc(ajustes.empresa)}"></label>
      <label class="f">Título<input name="subtitulo" value="${esc(ajustes.subtitulo)}"></label>
      <label class="f">Descripción<input name="descripcion" value="${esc(ajustes.descripcion)}"></label>
    </fieldset>
    <fieldset><legend>Alertas y período</legend>
      <label class="f">Avisar el service cuando falten (km)<input name="umbralServiceKm" type="number" inputmode="numeric" value="${ajustes.umbralServiceKm}"></label>
      <label class="f">Avisar vencimiento del seguro con (días)<input name="diasAvisoSeguro" type="number" inputmode="numeric" value="${ajustes.diasAvisoSeguro}"></label>
      <label class="f">Período por defecto de las rendiciones
        <select name="periodo"><option value="7" ${+ajustes.periodo === 7 ? 'selected' : ''}>Semanal (7 días)</option><option value="15" ${+ajustes.periodo === 15 ? 'selected' : ''}>Quincenal</option></select>
      </label>
    </fieldset>
    <fieldset><legend>Seguridad de todos los usuarios</legend>
      <label class="check"><input type="checkbox" name="exigir2fa" ${ajustes.exigir2fa ? 'checked' : ''}> Exigir verificación en dos pasos a todos</label>
      <p class="muted small">Quien no la tenga activada va a tener que activarla al entrar antes de poder usar la app.</p>
      <button type="submit" class="btn primary block">Guardar ajustes</button>
    </fieldset>
  </form>` : ''}
  <section class="card">
    <h3>${icon('alert')} Notificaciones</h3>
    <p class="small muted">Las alertas de service y seguro siempre aparecen en Inicio. Además podés activar avisos en este celular (en iPhone, solo con la app agregada a la pantalla de inicio).</p>
    <p class="small">Estado: <b>${notif === 'granted' ? 'Activadas' : notif === 'denied' ? 'Bloqueadas (activalas desde los ajustes del navegador)' : notif === 'no-soportado' ? 'No disponibles en este navegador' : 'Sin activar'}</b></p>
    ${notif === 'default' ? '<button class="btn" data-act="notif">Activar notificaciones</button>' : ''}
  </section>
  ${esAdmin() ? `<section class="card">
    <h3>Respaldo de datos</h3>
    <p class="small muted">Los datos están en la nube, pero conviene descargar un respaldo completo (con fotos) de vez en cuando.</p>
    <div class="btn-row">
      <button class="btn primary" data-act="exportar">Descargar respaldo</button>
      <label class="btn">Restaurar respaldo<input type="file" accept="application/json,.json" id="importar" hidden></label>
    </div>
  </section>
  <section class="card">
    <h3>Planilla de muestra</h3>
    ${hayEjemplo
      ? '<p class="small muted">Está cargado el ejemplo (Hyundai Grand i10, LQ-2026-10-142). Cuando ya no lo necesiten, borralo.</p><button class="btn danger" data-act="borrar-ejemplo">Borrar datos de ejemplo</button>'
      : '<p class="small muted">Podés volver a cargar la planilla de muestra para ver cómo se completa.</p><button class="btn" data-act="cargar-ejemplo">Cargar planilla de muestra</button>'}
  </section>` : ''}
  <button class="btn danger block" data-act="salir">Cerrar sesión</button>
  <p class="center muted small">Feribar Flota · v3.0</p>
  </main>`;
}

function bindAjustes() {
  const form = $app.querySelector('#fajustes');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(form));
    if (!!fd.exigir2fa && !ajustes.exigir2fa && !yo.dosPasos) {
      toast('Primero activá la verificación en dos pasos en tu propio usuario (Más → Seguridad).', 'err');
      return;
    }
    ajustes = { ...ajustes, ...fd, exigir2fa: !!fd.exigir2fa, umbralServiceKm: parseNum(fd.umbralServiceKm), diasAvisoSeguro: parseNum(fd.diasAvisoSeguro), periodo: parseNum(fd.periodo) };
    try { await db.put('ajustes', ajustes); toast('Ajustes guardados', 'ok'); } catch (err) { toast(err.message, 'err'); }
  });
  const on = (act, fn) => $app.querySelector(`[data-act="${act}"]`)?.addEventListener('click', fn);
  on('notif', async () => { await Notification.requestPermission(); router(); });
  on('salir', async () => {
    if (!(await confirmar('Cerrar sesión', '¿Querés salir de tu cuenta en este celular?', 'Salir'))) return;
    await api.logout().catch(() => {});
    yo = null;
    location.hash = '#/';
    pantallaLogin();
  });

  on('exportar', async () => {
    try {
      toast('Preparando respaldo…');
      const data = await db.exportAll();
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const nombre = `control-flota-respaldo-${today()}.json`;
      const file = new File([blob], nombre, { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Respaldo Feribar Flota' }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nombre;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (err) { toast(err.message, 'err'); }
  });
  $app.querySelector('#importar')?.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (!(await confirmar('Restaurar respaldo', 'Se reemplazarán TODOS los datos (vehículos, conductores y rendiciones) por los del respaldo. ¿Continuar?', 'Restaurar', 'danger'))) return;
    try {
      await db.importAll(JSON.parse(await f.text()));
      ajustes = { ...AJUSTES_DEF, ...((await db.get('ajustes', 'general')) || {}) };
      toast('Respaldo restaurado', 'ok');
      location.hash = '#/';
    } catch (err) {
      toast(err.message || 'Archivo inválido', 'err');
    }
  });
  on('borrar-ejemplo', async () => {
    if (!(await confirmar('Borrar ejemplo', 'Se borrarán el vehículo, conductor y rendición de ejemplo.', 'Borrar', 'danger'))) return;
    for (const s of ['vehiculos', 'conductores', 'liquidaciones'])
      for (const x of await db.all(s)) if (x.ejemplo) await db.del(s, x.id);
    toast('Datos de ejemplo borrados');
    router();
  });
  on('cargar-ejemplo', async () => {
    await cargarEjemplo();
    toast('Planilla de muestra cargada', 'ok');
    location.hash = '#/rendiciones/ej-liq-142';
  });
}

// ---------------------------------------------------------------- Seguridad (igual que OMNI)
const campoPass = (id, label, ac = 'current-password', extra = '', valor = '') =>
  `<label class="f">${label}<span class="pass-wrap"><input type="password" id="${id}" autocomplete="${ac}" autocapitalize="none" spellcheck="false" value="${esc(valor)}" ${extra}><button type="button" class="ver-pass" data-ver-pass aria-label="Mostrar">${icon('eye')}</button></span></label>`;
const REGLAS_PASS = '<p class="muted small">Mínimo 10 caracteres. No puede tener secuencias ni palabras fáciles (12345678, password, contraseña, paraguay, qwerty, admin123) ni tu nombre de usuario. Ejemplo válido: <b>Camion-Rojo-47</b>.</p>';
export function generarPass() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ', a = 'abcdefghijkmnopqrstuvwxyz', n = '23456789';
  const r = (s) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  return `${r(A)}${r(a)}${r(a)}${r(a)}${r(a)}-${r(n)}${r(n)}${r(n)}${r(n)}-${r(A)}${r(a)}${r(a)}`;
}

async function cambiarPassModal(forzado = false, previo = null) {
  // El error se muestra DENTRO de la ventana y lo escrito se conserva (antes el aviso quedaba detrás).
  const r = await modal({
    titulo: forzado ? 'Elegí tu contraseña' : 'Cambiar contraseña',
    cuerpo: `${previo?.error ? `<p class="error-caja">${esc(previo.error)}</p>` : ''}
      ${forzado ? '<p class="small">Entraste con una contraseña provisoria. Elegí una propia para seguir.</p>' : ''}
      ${campoPass('p-a', forzado ? 'Contraseña provisoria (la que te pasaron)' : 'Contraseña actual', 'current-password', '', previo?.a || '')}
      ${campoPass('p-n', 'Nueva contraseña', 'new-password', '', previo?.n || '')}
      ${campoPass('p-n2', 'Repetí la nueva', 'new-password', '', previo?.n || '')}
      <p class="error-caja" id="p-err" hidden></p>${REGLAS_PASS}`,
    botones: [{ texto: 'Cancelar', valor: null }, {
      texto: 'Guardar', valor: (d) => {
        const a = d.querySelector('#p-a').value, n = d.querySelector('#p-n').value, n2 = d.querySelector('#p-n2').value;
        const mal = (m) => { const e = d.querySelector('#p-err'); e.textContent = m; e.hidden = false; e.scrollIntoView({ block: 'nearest' }); return undefined; };
        if (!a) return mal(forzado ? 'Escribí la contraseña provisoria que te pasaron.' : 'Escribí tu contraseña actual.');
        if (n.length < 10) return mal(`La nueva tiene ${n.length} caracteres: tiene que tener al menos 10.`);
        if (n !== n2) return mal('Las dos contraseñas nuevas no coinciden.');
        if (n === a) return mal('La nueva tiene que ser distinta de la provisoria.');
        return { a, n };
      },
    }],
  });
  if (!r) return false;
  try { await api.cambiarPassword(r.a, r.n); toast('Contraseña actualizada. Se cerraron tus otras sesiones.', 'ok'); return true; }
  catch (err) {
    const actualMal = /actual/.test(err.message);
    const msj = actualMal && forzado ? 'La contraseña provisoria no es correcta. Escribila tal cual te la pasaron (respetando mayúsculas y guiones).' : err.message;
    return cambiarPassModal(forzado, { error: msj, a: actualMal ? '' : r.a, n: actualMal ? r.n : '' });
  }
}

async function qrSVG(texto) {
  try {
    await cargarLib('qr');
    const q = window.qrcode(0, 'M');
    q.addData(texto);
    q.make();
    return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
  } catch { return ''; }
}

function mostrarRespaldo(codigos) {
  const txt = codigos.join('\n');
  return modal({
    titulo: 'Códigos de respaldo',
    cuerpo: `<p class="small">Guardalos en un lugar seguro (foto, nota, papel). Si perdés el celular, cada código sirve <b>una sola vez</b> para entrar en lugar del código de la app.</p>
      <div class="codigos">${codigos.map((c) => `<code>${esc(c)}</code>`).join('')}</div>
      <button type="button" class="btn block" data-copiar="${esc(txt)}">${icon('copy')} Copiar los códigos</button>
      <p class="muted small">No se vuelven a mostrar. Si los perdés, podés generar nuevos desde Seguridad.</p>`,
    botones: [{ texto: 'Ya los guardé', valor: true }],
  });
}

async function activarDosPasos() {
  const pass = await modal({
    titulo: 'Verificación en dos pasos',
    cuerpo: `<p class="small">Además de la contraseña, al entrar te va a pedir un código de 6 números que genera una app en tu celular (Google Authenticator, Microsoft Authenticator o el llavero del iPhone). Así, aunque alguien sepa tu contraseña, no puede entrar.</p>
      ${campoPass('a-p', 'Para empezar, escribí tu contraseña')}`,
    botones: [{ texto: 'Cancelar', valor: null }, { texto: 'Continuar', valor: (d) => d.querySelector('#a-p').value || undefined }],
  });
  if (!pass) return false;
  let ini;
  try { ini = await api.dosPasosIniciar(pass); } catch (err) { toast(err.message, 'err'); return false; }
  const clave = ini.secret.replace(/(.{4})/g, '$1 ').trim();
  const qr = await qrSVG(ini.uri);
  for (;;) {
    const codigo = await modal({
      titulo: 'Vinculá tu app autenticadora',
      cuerpo: `<ol class="pasos">
          <li>Instalá <b>Google Authenticator</b> o <b>Microsoft Authenticator</b> (gratis) si no la tenés.</li>
          <li>En este celular tocá <b>Abrir en la app</b>. Desde otro equipo, escaneá el código QR.</li>
          <li>Escribí acá el código de 6 números que aparece.</li>
        </ol>
        <a class="btn primary block" href="${esc(ini.uri)}">${icon('lock')} Abrir en la app autenticadora</a>
        ${qr ? `<div class="qr">${qr}</div>` : ''}
        <p class="muted small center">¿No abre? Agregá una cuenta a mano con esta clave:</p>
        <div class="clave"><code>${esc(clave)}</code><button type="button" class="icon-btn sm" data-copiar="${esc(ini.secret)}" aria-label="Copiar">${icon('copy')}</button></div>
        <label class="f">Código de 6 números<input id="a-c" inputmode="numeric" autocomplete="one-time-code" maxlength="7" class="codigo-in" placeholder="000000"></label>`,
      botones: [{ texto: 'Cancelar', valor: null }, { texto: 'Activar', valor: (d) => d.querySelector('#a-c').value.replace(/\D/g, '') || undefined }],
    });
    if (!codigo) return false;
    try {
      const r = await api.dosPasosConfirmar(codigo);
      yo.dosPasos = true;
      await mostrarRespaldo(r.codigos);
      toast('Verificación en dos pasos activada', 'ok');
      return true;
    } catch (err) { toast(err.message, 'err'); }
  }
}

async function vSeguridad() {
  const [dp, sesiones] = await Promise.all([api.dosPasos(), api.sesiones()]);
  yo.dosPasos = dp.activo;
  const fh = (iso) => (iso ? new Date(iso).toLocaleString('es-PY', { dateStyle: 'short', timeStyle: 'short' }) : '—');
  return `${header('Seguridad', { back: '#/mas' })}
  <main class="page">
    <section class="card">
      <h3>${icon('lock')} Verificación en dos pasos</h3>
      ${dp.activo
        ? `<p class="estado-ok">${icon('check')} Activada. Al entrar se pide el código de tu app autenticadora.</p>
           <p class="muted small">Te quedan <b>${dp.respaldoRestantes}</b> códigos de respaldo sin usar.</p>
           <div class="btn-row"><button class="btn" data-act="respaldo">Nuevos códigos de respaldo</button><button class="btn danger" data-act="desactivar">Desactivar</button></div>`
        : `<p class="estado-mal">${icon('alert')} Desactivada. Tu cuenta está protegida solo con la contraseña.</p>
           <p class="muted small">Recomendado sobre todo para el administrador: aunque alguien consiga tu contraseña, no puede entrar sin tu celular.</p>
           <button class="btn primary block" data-act="activar">${icon('lock')} Activar verificación en dos pasos</button>`}
    </section>
    <section class="card">
      <h3>${icon('lock')} Contraseña</h3>
      <p class="muted small">Al cambiarla se cierran tus sesiones en los otros equipos.</p>
      <button class="btn block" data-act="pass">Cambiar contraseña</button>
    </section>
    <section class="card">
      <h3>${icon('user')} Correo para recuperar el acceso</h3>
      <p class="small">${yo.email ? `<b>${esc(yo.email)}</b>` : '<span class="estado-mal">Sin correo cargado: si olvidás la contraseña, solo el administrador te la puede reiniciar.</span>'}</p>
      <button class="btn block" data-act="email">${yo.email ? 'Cambiar correo' : 'Cargar correo'}</button>
    </section>
    <section class="card">
      <h3>${icon('list')} Sesiones abiertas (${sesiones.length})</h3>
      <div class="list">${sesiones.map((x) => `<div class="row"><div><b>${esc(x.dispositivo)}</b>${x.actual ? ' <span class="chip verde">Este equipo</span>' : ''}<div class="muted small">Desde ${fh(x.creado)}${x.ip ? ' · IP ' + esc(x.ip) : ''}</div></div></div>`).join('')}</div>
      ${sesiones.length > 1 ? '<button class="btn danger block" data-act="cerrar-otras">Cerrar las demás sesiones</button>' : '<p class="muted small">Solo estás conectado en este equipo.</p>'}
    </section>
    <div class="hint">${icon('shield')}<div>Después de <b>5 intentos fallidos</b> el usuario se bloquea 15 minutos. Todo ingreso y cambio queda en el registro de actividad.</div></div>
  </main>`;
}

function bindSeguridad() {
  const on = (act, fn) => $app.querySelector(`[data-act="${act}"]`)?.addEventListener('click', fn);
  on('activar', async () => { if (await activarDosPasos()) router(); });
  on('pass', () => cambiarPassModal());
  on('respaldo', async () => {
    const p = await modal({ titulo: 'Nuevos códigos de respaldo', cuerpo: `<p class="small">Los códigos anteriores dejan de servir.</p>${campoPass('r-p', 'Tu contraseña')}`, botones: [{ texto: 'Cancelar', valor: null }, { texto: 'Generar', valor: (d) => d.querySelector('#r-p').value || undefined }] });
    if (!p) return;
    try { const r = await api.dosPasosRespaldo(p); await mostrarRespaldo(r.codigos); router(); } catch (err) { toast(err.message, 'err'); }
  });
  on('desactivar', async () => {
    const r = await modal({ titulo: 'Desactivar dos pasos', cuerpo: `<p class="small">Tu cuenta va a quedar protegida solo con la contraseña.</p>${campoPass('d-p', 'Tu contraseña')}<label class="f">Código de la app (o uno de respaldo)<input id="d-c" inputmode="numeric" autocomplete="one-time-code" class="codigo-in"></label>`, botones: [{ texto: 'Cancelar', valor: null }, { texto: 'Desactivar', clase: 'danger', valor: (d) => ({ p: d.querySelector('#d-p').value, c: d.querySelector('#d-c').value }) }] });
    if (!r) return;
    try { await api.dosPasosDesactivar(r.p, r.c); yo.dosPasos = false; toast('Verificación en dos pasos desactivada'); router(); } catch (err) { toast(err.message, 'err'); }
  });
  on('email', async () => {
    const email = await modal({ titulo: 'Correo para recuperar', cuerpo: `<label class="f">Correo<input id="e-m" type="email" inputmode="email" autocapitalize="none" value="${esc(yo.email || '')}"></label><p class="muted small">Si olvidás la contraseña, te llega ahí un código para crear una nueva.</p>`, botones: [{ texto: 'Cancelar', valor: null }, { texto: 'Guardar', valor: (d) => d.querySelector('#e-m').value.trim() }] });
    if (email == null) return;
    try { await api.perfil({ email }); yo.email = email.toLowerCase(); toast('Correo guardado', 'ok'); router(); } catch (err) { toast(err.message, 'err'); }
  });
  on('cerrar-otras', async () => {
    if (!(await confirmar('Cerrar las demás sesiones', 'Se va a cerrar tu cuenta en todos los otros celulares y computadoras. Este queda abierto.', 'Cerrar sesiones', 'danger'))) return;
    try { await api.cerrarOtrasSesiones(); toast('Listo: solo quedó abierto este equipo', 'ok'); router(); } catch (err) { toast(err.message, 'err'); }
  });
}

async function vActividad() {
  const filas = await api.actividad(300);
  const fh = (iso) => new Date(iso).toLocaleString('es-PY', { dateStyle: 'short', timeStyle: 'short' });
  const tipo = (a) => (/fallido/i.test(a) ? 'mal' : /Ingreso|Configuración/.test(a) ? 'in' : /Elimin/.test(a) ? 'del' : /dos pasos|contraseña|Recuper|sesiones/i.test(a) ? 'seg' : '');
  return `${header('Actividad', { back: '#/mas' })}
  <main class="page">
    <p class="muted small">Los últimos ${filas.length} movimientos: ingresos, intentos fallidos, cambios de seguridad y de datos.</p>
    <div class="list actividad">${filas.map((x) => `<div class="row act ${tipo(x.accion)}"><div><b>${esc(x.accion)}</b>${x.detalle ? `<div class="small">${esc(x.detalle)}</div>` : ''}<div class="muted small">${esc(x.usuario || '—')} · ${fh(x.fecha)}${x.ip ? ' · ' + esc(x.ip) : ''}</div></div></div>`).join('') || '<div class="empty">Sin movimientos.</div>'}</div>
  </main>`;
}

// ---------------------------------------------------------------- Usuarios (solo admin)
async function vUsuarios() {
  const usuarios = await api.usuarios();
  const vehiculos = await db.all('vehiculos');
  const vmap = Object.fromEntries(vehiculos.map((v) => [v.id, v]));
  const fh = (iso) => (iso ? new Date(iso).toLocaleString('es-PY', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca');
  return `${header('Usuarios', { back: '#/mas', acciones: `<button class="icon-btn" data-act="nuevo" aria-label="Agregar">${icon('plus')}</button>` })}
  <main class="page">
    <button class="btn primary block" data-act="nuevo">${icon('plus')} Crear usuario</button>
    <div class="list">${usuarios.map((u) => `<button class="row" data-edit="${u.id}">
      <div><b>${esc(u.nombre)}</b> ${u.id === yo.id ? '<span class="chip">Vos</span>' : ''} ${u.activo ? '' : '<span class="badge borrador">Desactivado</span>'}
        <div class="muted small">@${esc(u.usuario)} · ${ROLES[u.rol]}${u.email ? ' · ' + esc(u.email) : ''}</div>
        ${u.rol === 'propietario' ? `<div class="muted small">Ve: ${u.vehiculos.map((id) => esc(vmap[id] ? `${nombreVeh(vmap[id])} ${vmap[id].matricula || ''}` : '—')).join(', ') || 'ningún vehículo'}</div>` : ''}
        <div class="tags">${u.dosPasos ? '<span class="chip verde">2 pasos ✓</span>' : '<span class="chip naranja">Sin 2 pasos</span>'}${u.debeCambiarPass ? '<span class="chip gris">Contraseña provisoria</span>' : ''}<span class="muted small">Último ingreso: ${fh(u.ultimoIngreso)}</span></div>
      </div>${icon('chevron', 'flecha')}</button>`).join('')}</div>
    <div class="hint">${icon('user')}<div><b>Administrador:</b> todo. <b>Operador/a:</b> carga vehículos, conductores y rendiciones; las definitivas solo las cambia el administrador. <b>Propietario:</b> solo ve sus vehículos y rendiciones.</div></div>
  </main>`;
}

async function editarUsuario(u, borrador = null) {
  const vehiculos = await db.all('vehiculos');
  const nuevo = !u;
  u = u || { usuario: '', nombre: '', email: '', rol: 'operador', vehiculos: [], activo: true, ...(borrador || {}) };
  const esYo = u.id === yo.id;
  const botones = [{ texto: 'Cancelar', valor: null }];
  if (!nuevo && !esYo) botones.push({ texto: 'Eliminar usuario', valor: 'eliminar', clase: 'danger' });
  botones.push({
    texto: nuevo ? 'Crear usuario' : 'Guardar',
    valor: (d) => {
      const q = (x) => d.querySelector(x);
      const r = {
        usuario: q('#u-usuario').value.trim().toLowerCase(), nombre: q('#u-nombre').value.trim(), email: q('#u-email').value.trim(), rol: q('#u-rol').value,
        password: q('#u-pass').value.trim(), activo: q('#u-activo').checked, quitarDosPasos: !!q('#u-2fa')?.checked,
        vehiculos: [...d.querySelectorAll('[data-uv]:checked')].map((x) => x.value),
      };
      if (!r.nombre || !r.usuario) { toast('Completá nombre y usuario', 'err'); return undefined; }
      if ((nuevo || r.password) && r.password.length < 10) { toast('La contraseña debe tener al menos 10 caracteres', 'err'); return undefined; }
      return r;
    },
  });
  const r = await modal({
    titulo: nuevo ? 'Nuevo usuario' : `Editar · @${u.usuario}`,
    cuerpo: `<label class="f">Nombre y apellido<input id="u-nombre" value="${esc(u.nombre)}" autocomplete="off"></label>
      <label class="f">Usuario (para entrar)<input id="u-usuario" value="${esc(u.usuario)}" autocapitalize="none" autocomplete="off" spellcheck="false" ${nuevo ? '' : 'disabled'}></label>
      <label class="f">Correo (para recuperar la contraseña)<input id="u-email" type="email" inputmode="email" autocapitalize="none" value="${esc(u.email || '')}"></label>
      <label class="f">Rol<select id="u-rol" ${esYo ? 'disabled' : ''}>${Object.entries(ROLES).map(([k, t]) => `<option value="${k}" ${u.rol === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <div id="u-vehs" ${u.rol === 'propietario' ? '' : 'hidden'}><p class="small muted">Vehículos que puede ver:</p>
        ${vehiculos.map((v) => `<label class="check small"><input type="checkbox" data-uv value="${v.id}" ${u.vehiculos.includes(v.id) ? 'checked' : ''}> ${esc(nombreVeh(v))} · ${esc(v.matricula || '')} (${esc(v.propietario?.nombre || '')})</label>`).join('') || '<p class="small">No hay vehículos cargados.</p>'}
      </div>
      <label class="f">${nuevo ? 'Contraseña provisoria' : 'Nueva contraseña provisoria (vacío = no cambiar)'}<span class="pass-wrap"><input id="u-pass" type="text" autocomplete="new-password" autocapitalize="none" spellcheck="false" value="${nuevo ? esc(borrador?.password || generarPass()) : ''}"><button type="button" class="ver-pass" data-generar="u-pass" aria-label="Generar">${icon('copy')}</button></span></label>
      <p class="muted small">La persona la cambia por una propia la primera vez que entra. El botón de la derecha genera una al azar.</p>
      ${!nuevo && !esYo && u.dosPasos ? '<label class="check small"><input type="checkbox" id="u-2fa"> Reiniciar su verificación en dos pasos (perdió el celular)</label>' : ''}
      <label class="check"><input type="checkbox" id="u-activo" ${u.activo ? 'checked' : ''} ${esYo ? 'disabled' : ''}> Usuario activo (puede entrar)</label>`,
    botones,
  });
  if (!r) return;
  try {
    if (r === 'eliminar') {
      if (await confirmar('Eliminar usuario', `¿Eliminar el acceso de ${u.nombre}? No se puede deshacer (si es temporal, mejor desactivalo).`, 'Eliminar', 'danger')) {
        await api.borrarUsuario(u.id);
        toast('Usuario eliminado');
      }
    } else if (nuevo) {
      await api.crearUsuario(r);
      const txt = `Feribar Flota\nLink: ${location.origin}\nUsuario: ${r.usuario}\nContraseña provisoria: ${r.password}\n(La vas a cambiar al entrar.)`;
      await modal({
        titulo: 'Usuario creado',
        cuerpo: `<p>Pasale estos datos a <b>${esc(r.nombre)}</b>:</p><pre class="datos-acceso">${esc(txt)}</pre>
          <button type="button" class="btn block" data-copiar="${esc(txt)}">${icon('copy')} Copiar para mandar por WhatsApp</button>`,
        botones: [{ texto: 'Listo', valor: true }],
      });
    } else {
      const cambios = { nombre: r.nombre, email: r.email, vehiculos: r.vehiculos };
      if (!esYo) { cambios.rol = r.rol; cambios.activo = r.activo; cambios.quitarDosPasos = r.quitarDosPasos; }
      if (r.password) cambios.password = r.password;
      await api.editarUsuario(u.id, cambios);
      if (esYo) { yo.nombre = r.nombre; yo.email = r.email; }
      toast(r.password ? 'Guardado. La contraseña provisoria nueva cierra sus sesiones.' : 'Usuario actualizado', 'ok');
    }
  } catch (err) { toast(err.message, 'err'); return nuevo ? editarUsuario(null, r) : editarUsuario(u); }
}

function bindUsuarios() {
  $app.querySelectorAll('[data-act="nuevo"]').forEach((b) => b.addEventListener('click', async () => { await editarUsuario(); router(); }));
  $app.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', async () => {
    const u = (await api.usuarios()).find((x) => x.id === b.dataset.edit);
    await editarUsuario(u);
    router();
  }));
}
function rolChange(e) {
  if (e.target.id !== 'u-rol') return;
  const box = document.getElementById('u-vehs');
  if (box) box.hidden = e.target.value !== 'propietario';
}

async function cargarEjemplo() {
  const { vehiculo, conductor, liquidacion } = datosEjemplo();
  await db.put('vehiculos', vehiculo);
  await db.put('conductores', conductor);
  await db.put('liquidaciones', liquidacion);
}

function vNoEncontrado() {
  return `${header('No encontrado', { back: '#/' })}<main class="page"><div class="empty">No se encontró lo que buscabas.</div></main>`;
}

function vSinPermiso() {
  return `${header('Sin permiso', { back: '#/' })}<main class="page"><div class="empty">Tu usuario no tiene permiso para esta sección.</div></main>`;
}

// ---------------------------------------------------------------- Login / primer uso
function tarjetaLogin(cuerpo) {
  document.body.classList.remove('con-resumen');
  $app.innerHTML = `<main class="login"><div class="login-card">
    <img src="img/icon-192.png" alt="" class="login-logo"><h1>Feribar Flota</h1>${cuerpo}</div></main>`;
}
function formLogin(sel, fn) {
  const form = $app.querySelector(sel);
  const errEl = form.querySelector('.error');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    errEl.textContent = '';
    try { await fn(Object.fromEntries(new FormData(form))); }
    catch (err) { errEl.textContent = err.message; btn.disabled = false; }
  });
  form.querySelector('input')?.focus();
}

function pantallaLogin(setup = false) {
  if (setup) {
    tarjetaLogin(`<p class="muted small">Primer uso: creá el usuario <b>administrador</b>.</p>
      <form id="flogin" class="form">
        <label class="f">Código de configuración<input name="codigo" required autocapitalize="characters" autocomplete="off"></label>
        <label class="f">Tu nombre<input name="nombre" required autocomplete="name"></label>
        <label class="f">Correo (para recuperar la contraseña)<input name="email" type="email" inputmode="email" autocapitalize="none" autocomplete="email"></label>
        <label class="f">Usuario<input name="usuario" required autocapitalize="none" autocomplete="username" spellcheck="false"></label>
        <label class="f">Contraseña<span class="pass-wrap"><input name="password" type="password" required minlength="10" autocomplete="new-password"><button type="button" class="ver-pass" data-ver-pass aria-label="Mostrar">${icon('eye')}</button></span></label>
        ${REGLAS_PASS}
        <button class="btn primary block big" type="submit">Crear administrador</button>
        <p class="error small"></p>
      </form>`);
    return formLogin('#flogin', async (fd) => { await api.setup(fd); await arrancar(); });
  }
  tarjetaLogin(`<p class="muted small">Ingresá con tu usuario y contraseña.</p>
    <form id="flogin" class="form">
      <label class="f">Usuario o correo<input name="usuario" required autocapitalize="none" autocomplete="username" spellcheck="false"></label>
      <label class="f">Contraseña<span class="pass-wrap"><input name="password" type="password" required autocomplete="current-password"><button type="button" class="ver-pass" data-ver-pass aria-label="Mostrar">${icon('eye')}</button></span></label>
      <button class="btn primary block big" type="submit">Ingresar</button>
      <p class="error small"></p>
    </form>
    <button class="link-btn" id="olvide">Olvidé mi contraseña</button>`);
  $app.querySelector('#olvide').addEventListener('click', () => pantallaRecuperar($app.querySelector('[name="usuario"]').value));
  formLogin('#flogin', async (fd) => {
    const r = await api.login(fd.usuario, fd.password);
    if (r?.paso === 'dos-pasos') return pantallaDosPasos(r.reto);
    await arrancar();
  });
}

function pantallaDosPasos(reto) {
  tarjetaLogin(`<div class="paso-ico">${icon('lock')}</div>
    <p class="small"><b>Verificación en dos pasos</b><br>Abrí tu app autenticadora y escribí el código de 6 números de <i>Feribar Flota</i>.</p>
    <form id="f2" class="form">
      <input name="codigo" class="codigo-in grande" inputmode="numeric" autocomplete="one-time-code" maxlength="9" placeholder="000000" required>
      <button class="btn primary block big" type="submit">Verificar</button>
      <p class="error small"></p>
    </form>
    <p class="muted small">¿No tenés el celular? Escribí uno de tus <b>códigos de respaldo</b> (XXXX-XXXX) en el mismo lugar.</p>
    <button class="link-btn" id="volver">Volver</button>`);
  $app.querySelector('#volver').addEventListener('click', () => pantallaLogin(false));
  const inp = $app.querySelector('[name="codigo"]');
  inp.addEventListener('input', () => { if (/^\d{6}$/.test(inp.value)) inp.form.requestSubmit(); });
  formLogin('#f2', async (fd) => {
    try { await api.loginDosPasos(reto, fd.codigo); }
    catch (err) { if (err.datos?.reiniciar) { pantallaLogin(false); toast(err.message, 'err'); return; } inp.select(); throw err; }
    await arrancar();
  });
}

function pantallaRecuperar(usuario = '') {
  tarjetaLogin(`<p class="small"><b>Recuperar el acceso</b><br>Te mandamos un código al correo cargado en tu usuario.</p>
    <form id="fr" class="form">
      <label class="f">Usuario o correo<input name="usuario" required autocapitalize="none" spellcheck="false" value="${esc(usuario)}"></label>
      <button class="btn primary block big" type="submit">Enviar código</button>
      <p class="error small"></p>
    </form>
    <p class="muted small">Si tu usuario no tiene correo cargado, pedile al administrador que te dé una contraseña provisoria.</p>
    <button class="link-btn" id="volver">Volver</button>`);
  $app.querySelector('#volver').addEventListener('click', () => pantallaLogin(false));
  formLogin('#fr', async (fd) => { await api.recuperar(fd.usuario); pantallaRecuperar2(fd.usuario); });
}
function pantallaRecuperar2(usuario) {
  tarjetaLogin(`<p class="small">Si <b>${esc(usuario)}</b> tiene un correo cargado, ya te llegó un código de 6 números (revisá también el correo no deseado). Vence en 15 minutos.</p>
    <form id="fr2" class="form">
      <label class="f">Código del correo<input name="codigo" class="codigo-in" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label>
      <label class="f">Nueva contraseña<span class="pass-wrap"><input name="nueva" type="password" required minlength="10" autocomplete="new-password"><button type="button" class="ver-pass" data-ver-pass aria-label="Mostrar">${icon('eye')}</button></span></label>
      ${REGLAS_PASS}
      <button class="btn primary block big" type="submit">Guardar contraseña</button>
      <p class="error small"></p>
    </form>
    <button class="link-btn" id="volver">Volver</button>`);
  $app.querySelector('#volver').addEventListener('click', () => pantallaLogin(false));
  formLogin('#fr2', async (fd) => {
    await api.recuperarConfirmar(usuario, fd.codigo, fd.nueva);
    toast('Contraseña nueva guardada. Ya podés entrar.', 'ok');
    pantallaLogin(false);
  });
}

// Candados: contraseña provisoria y dos pasos obligatorio (no se puede usar la app hasta resolverlos)
function pantallaCandado(tipo) {
  const pass = tipo === 'pass';
  tarjetaLogin(`<div class="paso-ico">${icon('lock')}</div>
    <p class="small">Hola <b>${esc(yo.nombre)}</b>.<br>${pass
      ? 'Entraste con una <b>contraseña provisoria</b>. Elegí una propia para empezar a usar la app.'
      : 'El administrador pide que todos usen la <b>verificación en dos pasos</b>. Activala para seguir: te lleva un minuto.'}</p>
    <button class="btn primary block big" id="resolver">${pass ? 'Elegir mi contraseña' : 'Activar verificación en dos pasos'}</button>
    <button class="link-btn" id="salir">Salir</button>`);
  $app.querySelector('#resolver').addEventListener('click', async () => {
    if (await (pass ? cambiarPassModal(true) : activarDosPasos())) arrancar();
  });
  $app.querySelector('#salir').addEventListener('click', async () => { await api.logout().catch(() => {}); yo = null; pantallaLogin(false); });
}

// ================================================================ ROUTER
async function router() {
  if (!yo) return;
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const q = new URLSearchParams(qs || '');
  const p = path.split('/').filter(Boolean);
  let html = '';
  let bind = null;
  const editarRuta = (p[0] === 'vehiculos' && (p[1] === 'nuevo' || p[2] === 'editar')) || (p[0] === 'rendiciones' && (p[1] === 'nueva' || p[2] === 'editar')) || p[0] === 'conductores';
  try {
    if (editarRuta && !puedeEditar()) html = vSinPermiso();
    else if (!p.length) html = await vInicio();
    else if (p[0] === 'vehiculos') {
      if (!p[1]) html = await vVehiculos();
      else if (p[1] === 'nuevo') { html = await vVehiculoForm(null); bind = () => bindVehiculoForm(null); }
      else if (p[2] === 'editar') { html = await vVehiculoForm(p[1]); bind = () => bindVehiculoForm(p[1]); }
      else { html = await vVehiculo(p[1]); bind = () => bindVehiculo(p[1]); }
    } else if (p[0] === 'rendiciones') {
      if (!p[1]) { html = await vRendiciones(q); bind = () => $app.querySelector('#filtro')?.addEventListener('change', (e) => (location.hash = '#/rendiciones' + (e.target.value ? '?v=' + e.target.value : ''))); }
      else if (p[1] === 'nueva') { html = await vRendicionForm(null, q); bind = () => bindRendicionForm(null); }
      else if (p[2] === 'editar') {
        const l = await db.get('liquidaciones', p[1]);
        if (l && !puedeTocarLiq(l)) html = `${header('Rendición definitiva', { back: `#/rendiciones/${p[1]}` })}<main class="page"><div class="empty">Esta rendición ya es definitiva. Solo el administrador puede modificarla.</div></main>`;
        else { html = await vRendicionForm(p[1], q); bind = () => bindRendicionForm(p[1]); }
      }
      else { html = await vRendicion(p[1]); bind = () => bindRendicion(p[1]); }
    } else if (p[0] === 'informes') { html = await vInformes(q); bind = () => bindInformes(q); }
    else if (p[0] === 'conductores') { html = await vConductores(); bind = bindConductores; }
    else if (p[0] === 'ajustes' || p[0] === 'mas') { html = await vAjustes(); bind = bindAjustes; }
    else if (p[0] === 'seguridad') { html = await vSeguridad(); bind = bindSeguridad; }
    else if (p[0] === 'actividad') {
      if (esAdmin()) { html = await vActividad(); } else html = vSinPermiso();
    }
    else if (p[0] === 'usuarios') {
      if (esAdmin()) { html = await vUsuarios(); bind = bindUsuarios; } else html = vSinPermiso();
    }
    else html = vNoEncontrado();
  } catch (err) {
    console.error(err);
    html = `${header('Error', { back: '#/' })}<main class="page"><div class="empty">${esc(err.message)}<br><button class="btn" onclick="location.reload()">Reintentar</button></div></main>`;
  }
  if (!yo) return;
  $app.innerHTML = `<div class="shell">${html}</div>${nav()}`;
  document.body.classList.toggle('con-resumen', !!$app.querySelector('#resumen-fijo'));
  // El contenido es lo único que se desplaza: la barra de arriba y el menú no se mueven.
  const pg = $app.querySelector('.page');
  if (pg) pg.scrollTop = 0;
  bind?.();
}

async function arrancar() {
  let estado;
  try {
    estado = await api.estado();
  } catch (err) {
    $app.innerHTML = `<main class="login"><div class="login-card"><h1>Sin conexión</h1><p class="muted">${esc(err.message)}</p><button class="btn primary" onclick="location.reload()">Reintentar</button></div></main>`;
    return;
  }
  if (estado.setup) return pantallaLogin(true);
  if (!estado.usuario) return pantallaLogin(false);
  yo = estado.usuario;
  if (yo.debeCambiarPass) return pantallaCandado('pass');
  if (estado.exigir2fa && !yo.dosPasos) return pantallaCandado('2fa');
  const guardados = await db.get('ajustes', 'general');
  ajustes = { ...AJUSTES_DEF, ...(guardados || {}) };
  if (esAdmin() && !ajustes.ejemploCargado) {
    // Primera vez: se carga la planilla de muestra
    const vs = await db.all('vehiculos');
    if (!vs.length) await cargarEjemplo();
    ajustes.ejemploCargado = true;
    await db.put('ajustes', ajustes);
  }
  router();
}

let iniciado = false;
function init() {
  if (iniciado) return;
  iniciado = true;
  window.addEventListener('hashchange', router);
  document.body.addEventListener('change', rolChange);
  window.addEventListener('sesion-vencida', () => {
    if (!yo) return;
    yo = null;
    toast('Tu sesión terminó. Ingresá de nuevo.', 'err');
    pantallaLogin(false);
  });
  window.addEventListener('candado', () => { if (yo) arrancar(); });
  // Botones comunes dentro de cualquier pantalla o ventana
  document.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-copiar]');
    if (c) {
      try { await navigator.clipboard.writeText(c.dataset.copiar); toast('Copiado', 'ok'); } catch { toast('No se pudo copiar: mantené apretado el texto', 'err'); }
      return;
    }
    const v = e.target.closest('[data-ver-pass]');
    if (v) { const i = v.parentElement.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; return; }
    const g = e.target.closest('[data-generar]');
    if (g) { const i = document.getElementById(g.dataset.generar); i.value = generarPass(); i.type = 'text'; }
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  arrancar();
}

init();
