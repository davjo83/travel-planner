// Control de Flota — servidor (Cloudflare Worker + D1)
// Sirve la app y una API con usuarios, roles y datos compartidos entre celulares.
import { ASSETS } from './assets.js';

const COLECCIONES = ['vehiculos', 'conductores', 'liquidaciones', 'ajustes'];
const SESION_DIAS = 30;
const ITER = 100000;

// ------------------------------------------------------------------ utilidades
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const err = (msg, status = 400) => json({ error: msg }, status);
const ahora = () => new Date().toISOString();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const randHex = (n = 32) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const uid = () => Date.now().toString(36) + randHex(5);

async function hashPass(pass, saltB64) {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256);
  return { hash: b64(bits), salt: b64(salt) };
}
function igual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const publico = (u) => ({ id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol, vehiculos: JSON.parse(u.vehiculos || '[]'), activo: !!u.activo, creado: u.creado });

function cookieSesion(token, maxAge) {
  return `cf_sesion=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
function leerCookie(req, nombre) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + nombre + '=([^;]+)'));
  return m ? m[1] : null;
}

async function usuarioActual(req, env) {
  const token = leerCookie(req, 'cf_sesion');
  if (!token) return null;
  const row = await env.DB.prepare(
    'SELECT u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token = ? AND s.expira > ? AND u.activo = 1'
  ).bind(token, Date.now()).first();
  return row ? { ...publico(row), token } : null;
}

async function crearSesion(env, usuarioId) {
  const token = randHex(32);
  await env.DB.prepare('INSERT INTO sesiones (token, usuario_id, expira) VALUES (?, ?, ?)')
    .bind(token, usuarioId, Date.now() + SESION_DIAS * 86400000).run();
  await env.DB.prepare('DELETE FROM sesiones WHERE expira < ?').bind(Date.now()).run();
  return token;
}

const validarPass = (p) => (typeof p === 'string' && p.length >= 6 ? null : 'La contraseña debe tener al menos 6 caracteres.');
const normUsuario = (u) => String(u || '').trim().toLowerCase();

// ------------------------------------------------------------------ permisos sobre los datos
async function leerDoc(env, col, id) {
  const r = await env.DB.prepare('SELECT data FROM docs WHERE coleccion = ? AND id = ?').bind(col, id).first();
  return r ? JSON.parse(r.data) : null;
}
function puedeVer(u, col, doc) {
  if (u.rol !== 'propietario') return true;
  if (col === 'ajustes') return true;
  if (col === 'vehiculos') return u.vehiculos.includes(doc.id);
  if (col === 'liquidaciones') return u.vehiculos.includes(doc.vehiculoId);
  return false;
}
function puedeEscribir(u, col, previo, nuevo) {
  if (u.rol === 'admin') return null;
  if (u.rol === 'propietario') return 'Tu usuario es de solo lectura.';
  // operador
  if (col === 'ajustes') return 'Solo el administrador puede cambiar los ajustes.';
  if (col === 'liquidaciones' && previo?.estado === 'definitiva') return 'La rendición ya es definitiva: solo el administrador puede modificarla.';
  return null;
}
function puedeBorrar(u, col, previo) {
  if (u.rol === 'admin') return null;
  if (u.rol === 'propietario') return 'Tu usuario es de solo lectura.';
  if (col === 'vehiculos' || col === 'ajustes') return 'Solo el administrador puede eliminar esto.';
  if (col === 'liquidaciones' && previo?.estado === 'definitiva') return 'La rendición es definitiva: solo el administrador puede eliminarla.';
  return null;
}

// ------------------------------------------------------------------ API
async function api(req, env, url) {
  const p = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const m = req.method;
  const body = async () => { try { return await req.json(); } catch { return {}; } };

  // --- estado / primer uso
  if (p[0] === 'estado' && m === 'GET') {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM usuarios').first();
    const u = await usuarioActual(req, env);
    return json({ setup: !n.n, usuario: u ? { ...u, token: undefined } : null });
  }
  if (p[0] === 'setup' && m === 'POST') {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM usuarios').first();
    if (n.n) return err('El sistema ya fue configurado.', 403);
    const b = await body();
    if (env.SETUP_CODE && String(b.codigo || '').trim().toUpperCase() !== env.SETUP_CODE) return err('Código de configuración incorrecto.', 403);
    const usuario = normUsuario(b.usuario);
    if (!usuario || !b.nombre) return err('Completá usuario y nombre.');
    const e = validarPass(b.password); if (e) return err(e);
    const { hash, salt } = await hashPass(b.password);
    const id = uid();
    await env.DB.prepare('INSERT INTO usuarios (id, usuario, nombre, rol, vehiculos, pass_hash, pass_salt, activo, creado) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)')
      .bind(id, usuario, String(b.nombre).trim(), 'admin', '[]', hash, salt, ahora()).run();
    const token = await crearSesion(env, id);
    return json({ ok: true }, 200, { 'set-cookie': cookieSesion(token, SESION_DIAS * 86400) });
  }
  if (p[0] === 'login' && m === 'POST') {
    const b = await body();
    const row = await env.DB.prepare('SELECT * FROM usuarios WHERE usuario = ?').bind(normUsuario(b.usuario)).first();
    const { hash } = await hashPass(String(b.password || ''), row?.pass_salt || 'AAAAAAAAAAAAAAAAAAAAAA==');
    if (!row || !igual(hash, row.pass_hash)) return err('Usuario o contraseña incorrectos.', 401);
    if (!row.activo) return err('Este usuario está desactivado.', 403);
    const token = await crearSesion(env, row.id);
    return json({ ok: true }, 200, { 'set-cookie': cookieSesion(token, SESION_DIAS * 86400) });
  }
  if (p[0] === 'logout' && m === 'POST') {
    const t = leerCookie(req, 'cf_sesion');
    if (t) await env.DB.prepare('DELETE FROM sesiones WHERE token = ?').bind(t).run();
    return json({ ok: true }, 200, { 'set-cookie': cookieSesion('', 0) });
  }

  // --- de acá en adelante hay que estar logueado
  const u = await usuarioActual(req, env);
  if (!u) return err('Tenés que iniciar sesión.', 401);

  if (p[0] === 'password' && m === 'POST') {
    const b = await body();
    const row = await env.DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(u.id).first();
    const { hash } = await hashPass(String(b.actual || ''), row.pass_salt);
    if (!igual(hash, row.pass_hash)) return err('La contraseña actual no es correcta.', 403);
    const e = validarPass(b.nueva); if (e) return err(e);
    const n = await hashPass(b.nueva);
    await env.DB.prepare('UPDATE usuarios SET pass_hash = ?, pass_salt = ? WHERE id = ?').bind(n.hash, n.salt, u.id).run();
    await env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ? AND token != ?').bind(u.id, u.token).run();
    return json({ ok: true });
  }

  // --- usuarios (solo admin)
  if (p[0] === 'usuarios') {
    if (u.rol !== 'admin') return err('Solo el administrador gestiona usuarios.', 403);
    if (m === 'GET') {
      const { results } = await env.DB.prepare('SELECT * FROM usuarios ORDER BY nombre').all();
      return json(results.map(publico));
    }
    if (m === 'POST' && !p[1]) {
      const b = await body();
      const usuario = normUsuario(b.usuario);
      if (!usuario || !b.nombre) return err('Completá usuario y nombre.');
      if (!['admin', 'operador', 'propietario'].includes(b.rol)) return err('Rol inválido.');
      const e = validarPass(b.password); if (e) return err(e);
      const existe = await env.DB.prepare('SELECT 1 FROM usuarios WHERE usuario = ?').bind(usuario).first();
      if (existe) return err('Ese nombre de usuario ya existe.');
      const { hash, salt } = await hashPass(b.password);
      const id = uid();
      await env.DB.prepare('INSERT INTO usuarios (id, usuario, nombre, rol, vehiculos, pass_hash, pass_salt, activo, creado) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)')
        .bind(id, usuario, String(b.nombre).trim(), b.rol, JSON.stringify(b.vehiculos || []), hash, salt, ahora()).run();
      return json({ ok: true, id });
    }
    if (m === 'PUT' && p[1]) {
      const b = await body();
      const row = await env.DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(p[1]).first();
      if (!row) return err('Usuario no encontrado.', 404);
      if (p[1] === u.id && (b.rol && b.rol !== 'admin' || b.activo === false)) return err('No podés quitarte el rol de administrador ni desactivarte a vos mismo.');
      const rol = b.rol || row.rol;
      if (!['admin', 'operador', 'propietario'].includes(rol)) return err('Rol inválido.');
      await env.DB.prepare('UPDATE usuarios SET nombre = ?, rol = ?, vehiculos = ?, activo = ? WHERE id = ?')
        .bind(String(b.nombre ?? row.nombre).trim(), rol, JSON.stringify(b.vehiculos ?? JSON.parse(row.vehiculos)), b.activo === undefined ? row.activo : b.activo ? 1 : 0, p[1]).run();
      if (b.password) {
        const e = validarPass(b.password); if (e) return err(e);
        const n = await hashPass(b.password);
        await env.DB.prepare('UPDATE usuarios SET pass_hash = ?, pass_salt = ? WHERE id = ?').bind(n.hash, n.salt, p[1]).run();
        await env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(p[1]).run();
      }
      if (b.activo === false) await env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(p[1]).run();
      return json({ ok: true });
    }
    if (m === 'DELETE' && p[1]) {
      if (p[1] === u.id) return err('No podés eliminar tu propio usuario.');
      await env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(p[1]).run();
      await env.DB.prepare('DELETE FROM usuarios WHERE id = ?').bind(p[1]).run();
      return json({ ok: true });
    }
  }

  // --- documentos
  if (p[0] === 'docs' && COLECCIONES.includes(p[1])) {
    const col = p[1];
    const id = p[2] ? decodeURIComponent(p[2]) : null;
    if (m === 'GET' && !id) {
      const { results } = await env.DB.prepare('SELECT data FROM docs WHERE coleccion = ?').bind(col).all();
      return json(results.map((r) => JSON.parse(r.data)).filter((d) => puedeVer(u, col, d)));
    }
    if (m === 'GET' && id) {
      const d = await leerDoc(env, col, id);
      if (!d || !puedeVer(u, col, d)) return json(null, 404);
      return json(d);
    }
    if (m === 'PUT' && id) {
      const nuevo = await body();
      if (!nuevo || nuevo.id !== id) return err('Datos inválidos.');
      const previo = await leerDoc(env, col, id);
      const e = puedeEscribir(u, col, previo, nuevo); if (e) return err(e, 403);
      const txt = JSON.stringify(nuevo);
      if (txt.length > 1800000) return err('El registro es demasiado grande.');
      await env.DB.prepare('INSERT INTO docs (coleccion, id, data, actualizado, actualizado_por) VALUES (?, ?, ?, ?, ?) ON CONFLICT (coleccion, id) DO UPDATE SET data = excluded.data, actualizado = excluded.actualizado, actualizado_por = excluded.actualizado_por')
        .bind(col, id, txt, ahora(), u.nombre).run();
      return json(nuevo);
    }
    if (m === 'DELETE' && id) {
      const previo = await leerDoc(env, col, id);
      const e = puedeBorrar(u, col, previo); if (e) return err(e, 403);
      await env.DB.prepare('DELETE FROM docs WHERE coleccion = ? AND id = ?').bind(col, id).run();
      return json({ ok: true });
    }
  }

  // --- fotos
  if (p[0] === 'fotos') {
    if (m === 'POST') {
      if (u.rol === 'propietario') return err('Tu usuario es de solo lectura.', 403);
      const b = await body();
      const mt = String(b.data || '').match(/^data:(image\/[a-z+]+);base64,(.+)$/);
      if (!mt) return err('Imagen inválida.');
      if (mt[2].length > 1800000) return err('La imagen es demasiado grande.');
      const id = uid();
      await env.DB.prepare('INSERT INTO fotos (id, tipo, data, creado, creado_por) VALUES (?, ?, ?, ?, ?)').bind(id, mt[1], mt[2], ahora(), u.nombre).run();
      return json({ url: `/api/fotos/${id}` });
    }
    if (m === 'GET' && p[1]) {
      const r = await env.DB.prepare('SELECT tipo, data FROM fotos WHERE id = ?').bind(p[1]).first();
      if (!r) return new Response('No encontrada', { status: 404 });
      const bytes = Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0));
      return new Response(bytes, { headers: { 'content-type': r.tipo, 'cache-control': 'private, max-age=31536000, immutable' } });
    }
  }

  // --- respaldo completo (solo admin)
  if (p[0] === 'respaldo') {
    if (u.rol !== 'admin') return err('Solo el administrador puede hacer respaldos.', 403);
    if (m === 'GET') {
      const out = { app: 'control-flota', version: 2, exportado: ahora() };
      const { results } = await env.DB.prepare('SELECT coleccion, data FROM docs').all();
      for (const c of COLECCIONES) out[c] = results.filter((r) => r.coleccion === c).map((r) => JSON.parse(r.data));
      out.fotos = (await env.DB.prepare('SELECT * FROM fotos').all()).results;
      return json(out, 200, { 'content-disposition': `attachment; filename="control-flota-respaldo-${ahora().slice(0, 10)}.json"` });
    }
    if (m === 'POST') {
      const b = await body();
      if (b.app !== 'control-flota') return err('El archivo no es un respaldo de Control de Flota.');
      const stmts = [env.DB.prepare('DELETE FROM docs')];
      for (const c of COLECCIONES)
        for (const d of b[c] || [])
          stmts.push(env.DB.prepare('INSERT INTO docs (coleccion, id, data, actualizado, actualizado_por) VALUES (?, ?, ?, ?, ?)').bind(c, d.id, JSON.stringify(d), ahora(), u.nombre));
      for (const f of b.fotos || [])
        stmts.push(env.DB.prepare('INSERT OR REPLACE INTO fotos (id, tipo, data, creado, creado_por) VALUES (?, ?, ?, ?, ?)').bind(f.id, f.tipo, f.data, f.creado || ahora(), f.creado_por || u.nombre));
      await env.DB.batch(stmts);
      return json({ ok: true });
    }
  }

  return err('Ruta no encontrada.', 404);
}

// ------------------------------------------------------------------ archivos estáticos
function estatico(url) {
  let path = url.pathname;
  if (path === '/' || !ASSETS[path]) path = ASSETS[path] ? path : '/index.html';
  const a = ASSETS[path];
  const bytes = Uint8Array.from(atob(a.b64), (c) => c.charCodeAt(0));
  const larga = path.startsWith('/img/');
  return new Response(bytes, {
    headers: {
      'content-type': a.type,
      'cache-control': larga ? 'public, max-age=86400' : 'no-cache',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'same-origin',
    },
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET') {
          const origin = req.headers.get('origin');
          if (origin && origin !== url.origin) return err('Origen no permitido.', 403);
        }
        return await api(req, env, url);
      }
      return estatico(url);
    } catch (e) {
      console.error(e);
      return err('Error del servidor: ' + (e.message || e), 500);
    }
  },
};
