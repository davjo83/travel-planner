// Control de Flota — servidor (Cloudflare Worker + D1)
// Sirve la app y una API con usuarios, roles, seguridad (dos pasos, bloqueo por
// intentos, recuperación por correo, registro de actividad) y datos compartidos.
import { ASSETS } from './assets.js';

const COLECCIONES = ['vehiculos', 'conductores', 'liquidaciones', 'ajustes'];
const SESION_DIAS = 30;
const ITER = 100000;
const PASS_MIN = 10;
const MAX_FALLOS_USUARIO = 5;   // por usuario en 15 minutos
const MAX_FALLOS_IP = 20;       // por conexión en 15 minutos
const VENTANA = 15 * 60 * 1000;

// ------------------------------------------------------------------ utilidades
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const err = (msg, status = 400, extra = {}) => json({ error: msg, ...extra }, status);
const ahora = () => new Date().toISOString();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const randHex = (n = 32) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const uid = () => Date.now().toString(36) + randHex(5);
const sha256 = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function hashPass(pass, saltB64) {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256);
  return { hash: b64(bits), salt: b64(salt) };
}
function igual(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const publico = (u) => ({
  id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol, email: u.email || '',
  vehiculos: JSON.parse(u.vehiculos || '[]'), activo: !!u.activo, creado: u.creado,
  dosPasos: !!u.totp_activo, debeCambiarPass: !!u.debe_cambiar_pass, ultimoIngreso: u.ultimo_ingreso || null,
});

function cookieSesion(token, maxAge) {
  return `cf_sesion=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
function leerCookie(req, nombre) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + nombre + '=([^;]+)'));
  return m ? m[1] : null;
}
const ipDe = (req) => req.headers.get('cf-connecting-ip') || '';
function dispositivoDe(req) {
  const ua = req.headers.get('user-agent') || '';
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Otro';
  const nav = /EdgA?\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  return `${nav} en ${so}`;
}

// ------------------------------------------------------------------ política de contraseñas (igual que OMNI)
const OBVIAS = ['12345678', '123456789', '1234567890', 'password', 'contrasena', 'contraseña', 'qwerty', 'asdfgh', '11111111', '00000000', 'abcdefgh', 'admin123', 'paraguay', 'flota123'];
function passDebil(p, usuario) {
  p = String(p || '');
  if (p.length < PASS_MIN) return `La contraseña debe tener al menos ${PASS_MIN} caracteres.`;
  const bajo = p.toLowerCase();
  if (/^(.)\1+$/.test(p)) return 'La contraseña no puede ser un mismo carácter repetido.';
  if (OBVIAS.some((o) => bajo.includes(o))) return 'Esa contraseña es demasiado común. Elegí una menos previsible.';
  if (usuario && usuario.length >= 4 && bajo.includes(String(usuario).toLowerCase())) return 'La contraseña no puede contener tu nombre de usuario.';
  return null;
}
const normUsuario = (u) => String(u || '').trim().toLowerCase();
const emailOk = (e) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e).trim());

// ------------------------------------------------------------------ segundo factor (TOTP, RFC 6238 — igual que OMNI)
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function totpSecret(bytes = 20) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  let bits = '', out = '';
  for (const x of b) bits += x.toString(2).padStart(8, '0');
  for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)];
  return out;
}
function base32ABytes(s) {
  let bits = '';
  for (const ch of s.toUpperCase().replace(/[^A-Z2-7]/g, '')) bits += B32.indexOf(ch).toString(2).padStart(5, '0');
  const out = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return out;
}
async function totpCodigo(secret, paso) {
  const msg = new Uint8Array(8);
  let n = paso;
  for (let i = 7; i >= 0; i--) { msg[i] = n & 0xff; n = Math.floor(n / 256); }
  const key = await crypto.subtle.importKey('raw', base32ABytes(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
  const off = mac[mac.length - 1] & 0x0f;
  const bin = ((mac[off] & 0x7f) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return String(bin % 1000000).padStart(6, '0');
}
async function totpValido(secret, codigo) {
  const c = String(codigo || '').replace(/\D/g, '');
  if (!secret || c.length !== 6) return false;
  const paso = Math.floor(Date.now() / 30000);
  for (const p of [paso, paso - 1, paso + 1]) if (igual(c, await totpCodigo(secret, p))) return true;
  return false;
}
const totpUri = (secret, usuario, emisor) =>
  `otpauth://totp/${encodeURIComponent(`${emisor}:${usuario}`)}?secret=${secret}&issuer=${encodeURIComponent(emisor)}&algorithm=SHA1&digits=6&period=30`;
function codigosRespaldo(n = 8) {
  return Array.from({ length: n }, () => {
    const s = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => B32[x % 32]).join('');
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  });
}
const normRespaldo = (c) => String(c || '').toUpperCase().replace(/[^A-Z2-7]/g, '');

// Valida un código de la app o uno de respaldo (que se consume al usarse).
async function segundoFactorOk(env, row, codigo) {
  if (await totpValido(row.totp_secret, codigo)) return 'app';
  const lista = JSON.parse(row.totp_respaldo || '[]');
  const h = await sha256(normRespaldo(codigo));
  const i = lista.indexOf(h);
  if (normRespaldo(codigo).length === 8 && i >= 0) {
    lista.splice(i, 1);
    await env.DB.prepare('UPDATE usuarios SET totp_respaldo = ? WHERE id = ?').bind(JSON.stringify(lista), row.id).run();
    return 'respaldo';
  }
  return null;
}

// ------------------------------------------------------------------ bloqueo por intentos (fuerza bruta)
async function bloqueado(env, claves) {
  const desde = Date.now() - VENTANA;
  for (const [clave, max] of claves) {
    const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM intentos WHERE clave = ? AND ts > ?').bind(clave, desde).first();
    if ((r?.n || 0) >= max) return true;
  }
  return false;
}
async function fallo(env, claves) {
  for (const [clave] of claves) await env.DB.prepare('INSERT INTO intentos (clave, ts) VALUES (?, ?)').bind(clave, Date.now()).run();
}
async function limpiarIntentos(env, clave) {
  await env.DB.prepare('DELETE FROM intentos WHERE clave = ? OR ts < ?').bind(clave, Date.now() - 3600000).run();
}
const MSJ_BLOQUEO = 'Demasiados intentos fallidos. Por seguridad, esperá 15 minutos y volvé a probar.';

// ------------------------------------------------------------------ registro de actividad
async function registrar(env, req, quien, accion, detalle = '') {
  try {
    await env.DB.prepare('INSERT INTO actividad (fecha, usuario, accion, detalle, ip) VALUES (?, ?, ?, ?, ?)')
      .bind(ahora(), quien || '', accion, String(detalle || '').slice(0, 300), ipDe(req)).run();
  } catch (e) { console.warn('actividad', e); }
}
function etiquetaDoc(col, d) {
  if (!d) return '';
  if (col === 'vehiculos') return `${d.marca || ''} ${d.modelo || ''} ${d.matricula || ''}`.trim();
  if (col === 'liquidaciones') return d.numero || d.id;
  if (col === 'conductores') return d.nombre || d.id;
  return d.id;
}
const NOMBRE_COL = { vehiculos: 'vehículo', conductores: 'conductor', liquidaciones: 'rendición', ajustes: 'ajustes' };

// ------------------------------------------------------------------ correo (Cloudflare Email Sending, igual que OMNI)
async function enviarCorreo(env, to, asunto, html) {
  if (!env.EMAIL?.send || !to) return false;
  const text = html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim();
  for (const from of [env.EMAIL_FROM || 'avisos@globocreativo.com', 'facturacion@globocreativo.com']) {
    try {
      await env.EMAIL.send({ to, from: { email: from, name: 'Control de Flota' }, subject: asunto, html, text });
      return true;
    } catch (e) { console.warn('correo', from, e?.message || e); }
  }
  return false;
}

// ------------------------------------------------------------------ sesiones
async function usuarioActual(req, env) {
  const token = leerCookie(req, 'cf_sesion');
  if (!token) return null;
  const row = await env.DB.prepare(
    'SELECT u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token = ? AND s.expira > ? AND u.activo = 1'
  ).bind(token, Date.now()).first();
  return row ? { ...publico(row), token, _row: row } : null;
}
async function crearSesion(env, req, usuarioId) {
  const token = randHex(32);
  await env.DB.prepare('INSERT INTO sesiones (token, usuario_id, expira, creado, dispositivo, ip) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(token, usuarioId, Date.now() + SESION_DIAS * 86400000, ahora(), dispositivoDe(req), ipDe(req)).run();
  await env.DB.prepare('UPDATE usuarios SET ultimo_ingreso = ? WHERE id = ?').bind(ahora(), usuarioId).run();
  await env.DB.prepare('DELETE FROM sesiones WHERE expira < ?').bind(Date.now()).run();
  await env.DB.prepare('DELETE FROM retos WHERE expira < ?').bind(Date.now()).run();
  return token;
}
const sesionOk = (token) => json({ ok: true }, 200, { 'set-cookie': cookieSesion(token, SESION_DIAS * 86400) });

async function leerAjustes(env) {
  const r = await env.DB.prepare("SELECT data FROM docs WHERE coleccion = 'ajustes' AND id = 'general'").first();
  return r ? JSON.parse(r.data) : {};
}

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
function puedeEscribir(u, col, previo) {
  if (u.rol === 'admin') return null;
  if (u.rol === 'propietario') return 'Tu usuario es de solo lectura.';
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
  const ip = ipDe(req);

  // --- estado / primer uso
  if (p[0] === 'estado' && m === 'GET') {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM usuarios').first();
    const u = await usuarioActual(req, env);
    let exigir2fa = false;
    if (u) exigir2fa = !!(await leerAjustes(env)).exigir2fa;
    return json({ setup: !n.n, usuario: u ? { ...u, token: undefined, _row: undefined } : null, exigir2fa });
  }
  if (p[0] === 'setup' && m === 'POST') {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM usuarios').first();
    if (n.n) return err('El sistema ya fue configurado.', 403);
    const b = await body();
    if (await bloqueado(env, [[`setup:${ip}`, MAX_FALLOS_USUARIO]])) return err(MSJ_BLOQUEO, 429);
    if (!env.SETUP_CODE || !igual(String(b.codigo || '').trim().toUpperCase(), env.SETUP_CODE)) {
      await fallo(env, [[`setup:${ip}`]]);
      return err('Código de configuración incorrecto.', 403);
    }
    const usuario = normUsuario(b.usuario);
    if (!usuario || !b.nombre) return err('Completá usuario y nombre.');
    if (!emailOk(b.email)) return err('El correo no es válido.');
    const e = passDebil(b.password, usuario); if (e) return err(e);
    const { hash, salt } = await hashPass(b.password);
    const id = uid();
    await env.DB.prepare('INSERT INTO usuarios (id, usuario, nombre, rol, vehiculos, pass_hash, pass_salt, activo, creado, email) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)')
      .bind(id, usuario, String(b.nombre).trim(), 'admin', '[]', hash, salt, ahora(), String(b.email || '').trim().toLowerCase() || null).run();
    await registrar(env, req, String(b.nombre).trim(), 'Configuración inicial', `Administrador @${usuario}`);
    return sesionOk(await crearSesion(env, req, id));
  }

  // --- ingreso (paso 1: usuario y contraseña)
  if (p[0] === 'login' && !p[1] && m === 'POST') {
    const b = await body();
    const usuario = normUsuario(b.usuario);
    const claves = [[`login:${usuario}`, MAX_FALLOS_USUARIO], [`ip:${ip}`, MAX_FALLOS_IP]];
    if (await bloqueado(env, claves)) return err(MSJ_BLOQUEO, 429);
    const row = await env.DB.prepare('SELECT * FROM usuarios WHERE usuario = ? OR (email = ? AND email IS NOT NULL)').bind(usuario, usuario).first();
    const { hash } = await hashPass(String(b.password || ''), row?.pass_salt || 'AAAAAAAAAAAAAAAAAAAAAA==');
    if (!row || !igual(hash, row.pass_hash)) {
      await fallo(env, claves);
      await registrar(env, req, usuario, 'Ingreso fallido', 'Usuario o contraseña incorrectos');
      return err('Usuario o contraseña incorrectos.', 401);
    }
    if (!row.activo) return err('Este usuario está desactivado. Hablá con el administrador.', 403);
    if (row.totp_activo) {
      const reto = randHex(24);
      await env.DB.prepare('INSERT INTO retos (token, usuario_id, tipo, expira) VALUES (?, ?, ?, ?)').bind(reto, row.id, '2fa', Date.now() + 5 * 60000).run();
      return json({ paso: 'dos-pasos', reto });
    }
    await limpiarIntentos(env, `login:${usuario}`);
    await registrar(env, req, row.nombre, 'Ingreso', dispositivoDe(req));
    return sesionOk(await crearSesion(env, req, row.id));
  }
  // --- ingreso (paso 2: código de la app autenticadora o de respaldo)
  if (p[0] === 'login' && p[1] === 'dos-pasos' && m === 'POST') {
    const b = await body();
    const reto = await env.DB.prepare("SELECT * FROM retos WHERE token = ? AND tipo = '2fa' AND expira > ?").bind(String(b.reto || ''), Date.now()).first();
    if (!reto) return err('El ingreso venció. Volvé a escribir tu usuario y contraseña.', 401, { reiniciar: true });
    const row = await env.DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(reto.usuario_id).first();
    const claves = [[`2fa:${row.id}`, MAX_FALLOS_USUARIO], [`ip:${ip}`, MAX_FALLOS_IP]];
    if (await bloqueado(env, claves)) return err(MSJ_BLOQUEO, 429);
    const tipo = await segundoFactorOk(env, row, b.codigo);
    if (!tipo) {
      await fallo(env, claves);
      await env.DB.prepare('UPDATE retos SET usos = usos + 1 WHERE token = ?').bind(reto.token).run();
      await registrar(env, req, row.nombre, 'Ingreso fallido', 'Código de verificación incorrecto');
      return err('El código no es correcto. Fijate que sea el de ahora en tu app autenticadora.', 401);
    }
    await env.DB.prepare('DELETE FROM retos WHERE token = ?').bind(reto.token).run();
    await limpiarIntentos(env, `login:${row.usuario}`);
    await registrar(env, req, row.nombre, 'Ingreso', `${dispositivoDe(req)} · con ${tipo === 'app' ? 'verificación en dos pasos' : 'código de respaldo'}`);
    return sesionOk(await crearSesion(env, req, row.id));
  }

  // --- recuperar contraseña por correo (dos pasos: pedir código → usarlo)
  if (p[0] === 'recuperar' && !p[1] && m === 'POST') {
    const b = await body();
    const dato = normUsuario(b.usuario);
    if (await bloqueado(env, [[`rec:${ip}`, MAX_FALLOS_USUARIO]])) return err(MSJ_BLOQUEO, 429);
    await fallo(env, [[`rec:${ip}`]]); // cuenta cada pedido: frena el abuso del correo
    const row = await env.DB.prepare('SELECT * FROM usuarios WHERE (usuario = ? OR email = ?) AND activo = 1').bind(dato, dato).first();
    if (row?.email) {
      const codigo = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
      await env.DB.prepare("DELETE FROM retos WHERE usuario_id = ? AND tipo = 'recuperar'").bind(row.id).run();
      await env.DB.prepare('INSERT INTO retos (token, usuario_id, tipo, codigo, expira) VALUES (?, ?, ?, ?, ?)')
        .bind(randHex(16), row.id, 'recuperar', await sha256(codigo + row.id), Date.now() + 15 * 60000).run();
      await enviarCorreo(env, row.email, `Tu código para recuperar el acceso: ${codigo}`,
        `<p>Hola ${row.nombre}:</p><p>Pediste recuperar el acceso a <b>Control de Flota</b> (usuario <b>${row.usuario}</b>).</p>
         <p style="font-size:28px;font-weight:800;letter-spacing:6px">${codigo}</p>
         <p>El código vence en 15 minutos. Si no fuiste vos, ignorá este correo: tu contraseña sigue igual.</p>`);
      await registrar(env, req, row.nombre, 'Recuperación pedida', `Código enviado a ${row.email.replace(/(^.).*(@.*$)/, '$1***$2')}`);
    }
    // Misma respuesta exista o no: no se revela qué usuarios hay.
    return json({ ok: true });
  }
  if (p[0] === 'recuperar' && p[1] === 'confirmar' && m === 'POST') {
    const b = await body();
    const dato = normUsuario(b.usuario);
    const row = await env.DB.prepare('SELECT * FROM usuarios WHERE (usuario = ? OR email = ?) AND activo = 1').bind(dato, dato).first();
    const claves = [[`recc:${dato}`, MAX_FALLOS_USUARIO], [`ip:${ip}`, MAX_FALLOS_IP]];
    if (await bloqueado(env, claves)) return err(MSJ_BLOQUEO, 429);
    const reto = row && await env.DB.prepare("SELECT * FROM retos WHERE usuario_id = ? AND tipo = 'recuperar' AND expira > ?").bind(row.id, Date.now()).first();
    const codigo = String(b.codigo || '').replace(/\D/g, '');
    if (!reto || !igual(await sha256(codigo + row.id), reto.codigo)) {
      await fallo(env, claves);
      return err('El código no es correcto o ya venció. Pedí uno nuevo.', 401);
    }
    const e = passDebil(b.nueva, row.usuario); if (e) return err(e);
    const n = await hashPass(b.nueva);
    await env.DB.prepare('UPDATE usuarios SET pass_hash = ?, pass_salt = ?, debe_cambiar_pass = 0 WHERE id = ?').bind(n.hash, n.salt, row.id).run();
    await env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(row.id).run();
    await env.DB.prepare('DELETE FROM retos WHERE token = ?').bind(reto.token).run();
    await registrar(env, req, row.nombre, 'Contraseña recuperada', 'Por correo');
    return json({ ok: true });
  }

  if (p[0] === 'logout' && m === 'POST') {
    const t = leerCookie(req, 'cf_sesion');
    if (t) await env.DB.prepare('DELETE FROM sesiones WHERE token = ?').bind(t).run();
    return json({ ok: true }, 200, { 'set-cookie': cookieSesion('', 0) });
  }

  // ================= de acá en adelante hay que estar logueado
  const u = await usuarioActual(req, env);
  if (!u) return err('Tenés que iniciar sesión.', 401);
  const row = u._row;

  // --- mi cuenta: contraseña, dos pasos, sesiones (siempre permitido)
  if (p[0] === 'password' && m === 'POST') {
    const b = await body();
    const { hash } = await hashPass(String(b.actual || ''), row.pass_salt);
    if (!igual(hash, row.pass_hash)) return err('La contraseña actual no es correcta.', 403);
    const e = passDebil(b.nueva, row.usuario); if (e) return err(e);
    if (b.nueva === b.actual) return err('La nueva contraseña tiene que ser distinta de la actual.');
    const n = await hashPass(b.nueva);
    await env.DB.prepare('UPDATE usuarios SET pass_hash = ?, pass_salt = ?, debe_cambiar_pass = 0 WHERE id = ?').bind(n.hash, n.salt, u.id).run();
    await env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ? AND token != ?').bind(u.id, u.token).run();
    await registrar(env, req, u.nombre, 'Cambio de contraseña');
    return json({ ok: true });
  }
  if (p[0] === 'perfil' && m === 'PUT') {
    const b = await body();
    if (!emailOk(b.email)) return err('El correo no es válido.');
    await env.DB.prepare('UPDATE usuarios SET email = ? WHERE id = ?').bind(String(b.email || '').trim().toLowerCase() || null, u.id).run();
    await registrar(env, req, u.nombre, 'Correo actualizado');
    return json({ ok: true });
  }
  if (p[0] === 'dos-pasos') {
    const b = m === 'POST' ? await body() : {};
    const passOk = async () => igual((await hashPass(String(b.password || ''), row.pass_salt)).hash, row.pass_hash);
    if (p[1] === 'iniciar' && m === 'POST') {
      if (!(await passOk())) return err('La contraseña no es correcta.', 403);
      const secret = totpSecret();
      await env.DB.prepare('UPDATE usuarios SET totp_pendiente = ? WHERE id = ?').bind(secret, u.id).run();
      const emisor = (await leerAjustes(env)).empresa || 'Control de Flota';
      return json({ secret, uri: totpUri(secret, u.usuario, `Flota ${emisor}`) });
    }
    if (p[1] === 'confirmar' && m === 'POST') {
      if (!row.totp_pendiente) return err('Primero iniciá la activación.');
      if (!(await totpValido(row.totp_pendiente, b.codigo))) return err('El código no coincide. Escribí el que muestra ahora la app (cambia cada 30 segundos).');
      const codigos = codigosRespaldo();
      const hashes = await Promise.all(codigos.map((c) => sha256(normRespaldo(c))));
      await env.DB.prepare('UPDATE usuarios SET totp_secret = totp_pendiente, totp_pendiente = NULL, totp_activo = 1, totp_respaldo = ? WHERE id = ?').bind(JSON.stringify(hashes), u.id).run();
      await registrar(env, req, u.nombre, 'Verificación en dos pasos activada');
      return json({ ok: true, codigos });
    }
    if (p[1] === 'respaldo' && m === 'POST') {
      if (!row.totp_activo) return err('La verificación en dos pasos no está activa.');
      if (!(await passOk())) return err('La contraseña no es correcta.', 403);
      const codigos = codigosRespaldo();
      const hashes = await Promise.all(codigos.map((c) => sha256(normRespaldo(c))));
      await env.DB.prepare('UPDATE usuarios SET totp_respaldo = ? WHERE id = ?').bind(JSON.stringify(hashes), u.id).run();
      await registrar(env, req, u.nombre, 'Códigos de respaldo regenerados');
      return json({ ok: true, codigos });
    }
    if (p[1] === 'desactivar' && m === 'POST') {
      if (!(await passOk())) return err('La contraseña no es correcta.', 403);
      if (!(await segundoFactorOk(env, row, b.codigo))) return err('El código de verificación no es correcto.', 403);
      if ((await leerAjustes(env)).exigir2fa) return err('El administrador exige la verificación en dos pasos para todos: no se puede desactivar.');
      await env.DB.prepare('UPDATE usuarios SET totp_activo = 0, totp_secret = NULL, totp_respaldo = NULL WHERE id = ?').bind(u.id).run();
      await registrar(env, req, u.nombre, 'Verificación en dos pasos desactivada');
      return json({ ok: true });
    }
    if (m === 'GET') return json({ activo: !!row.totp_activo, respaldoRestantes: JSON.parse(row.totp_respaldo || '[]').length });
  }
  if (p[0] === 'sesiones') {
    if (m === 'GET') {
      const { results } = await env.DB.prepare('SELECT token, creado, dispositivo, ip, expira FROM sesiones WHERE usuario_id = ? AND expira > ? ORDER BY creado DESC').bind(u.id, Date.now()).all();
      return json(results.map((s) => ({ actual: s.token === u.token, creado: s.creado, dispositivo: s.dispositivo || '—', ip: s.ip || '' })));
    }
    if (m === 'DELETE') {
      const r = await env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ? AND token != ?').bind(u.id, u.token).run();
      await registrar(env, req, u.nombre, 'Cerró sus otras sesiones', `${r.meta?.changes || 0} sesión(es)`);
      return json({ ok: true });
    }
  }

  // --- candados: contraseña provisoria y dos pasos obligatorio
  if (row.debe_cambiar_pass) return err('Tenés que cambiar la contraseña provisoria antes de seguir.', 403, { codigo: 'cambiar_pass' });
  if (!row.totp_activo && (await leerAjustes(env)).exigir2fa) return err('El administrador exige activar la verificación en dos pasos.', 403, { codigo: 'activar_2fa' });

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
      if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) return err('El usuario solo puede tener letras, números, punto, guion o guion bajo (3 a 30).');
      if (!['admin', 'operador', 'propietario'].includes(b.rol)) return err('Rol inválido.');
      if (!emailOk(b.email)) return err('El correo no es válido.');
      const e = passDebil(b.password, usuario); if (e) return err(e);
      const existe = await env.DB.prepare('SELECT 1 FROM usuarios WHERE usuario = ? OR (email = ? AND email IS NOT NULL)').bind(usuario, String(b.email || '').trim().toLowerCase() || '§').first();
      if (existe) return err('Ese usuario o correo ya está en uso.');
      const { hash, salt } = await hashPass(b.password);
      const id = uid();
      await env.DB.prepare('INSERT INTO usuarios (id, usuario, nombre, rol, vehiculos, pass_hash, pass_salt, activo, creado, email, debe_cambiar_pass) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)')
        .bind(id, usuario, String(b.nombre).trim(), b.rol, JSON.stringify(b.vehiculos || []), hash, salt, ahora(), String(b.email || '').trim().toLowerCase() || null, b.provisoria === false ? 0 : 1).run();
      await registrar(env, req, u.nombre, 'Usuario creado', `@${usuario} · ${b.rol}`);
      return json({ ok: true, id });
    }
    if (m === 'PUT' && p[1]) {
      const b = await body();
      const x = await env.DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(p[1]).first();
      if (!x) return err('Usuario no encontrado.', 404);
      if (p[1] === u.id && ((b.rol && b.rol !== 'admin') || b.activo === false)) return err('No podés quitarte el rol de administrador ni desactivarte a vos mismo.');
      const rol = b.rol || x.rol;
      if (!['admin', 'operador', 'propietario'].includes(rol)) return err('Rol inválido.');
      if (!emailOk(b.email)) return err('El correo no es válido.');
      const email = b.email === undefined ? x.email : String(b.email || '').trim().toLowerCase() || null;
      await env.DB.prepare('UPDATE usuarios SET nombre = ?, rol = ?, vehiculos = ?, activo = ?, email = ? WHERE id = ?')
        .bind(String(b.nombre ?? x.nombre).trim(), rol, JSON.stringify(b.vehiculos ?? JSON.parse(x.vehiculos)), b.activo === undefined ? x.activo : b.activo ? 1 : 0, email, p[1]).run();
      const cambios = [];
      if (b.password) {
        const e = passDebil(b.password, x.usuario); if (e) return err(e);
        const n = await hashPass(b.password);
        await env.DB.prepare('UPDATE usuarios SET pass_hash = ?, pass_salt = ?, debe_cambiar_pass = 1 WHERE id = ?').bind(n.hash, n.salt, p[1]).run();
        await env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(p[1]).run();
        cambios.push('contraseña provisoria nueva');
      }
      if (b.quitarDosPasos && p[1] !== u.id) {
        await env.DB.prepare('UPDATE usuarios SET totp_activo = 0, totp_secret = NULL, totp_respaldo = NULL, totp_pendiente = NULL WHERE id = ?').bind(p[1]).run();
        cambios.push('verificación en dos pasos reiniciada');
      }
      if (b.cerrarSesiones || b.activo === false) await env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(p[1]).run();
      if (b.activo === false && x.activo) cambios.push('desactivado');
      await registrar(env, req, u.nombre, 'Usuario editado', `@${x.usuario}${cambios.length ? ' · ' + cambios.join(', ') : ''}`);
      return json({ ok: true });
    }
    if (m === 'DELETE' && p[1]) {
      if (p[1] === u.id) return err('No podés eliminar tu propio usuario.');
      const x = await env.DB.prepare('SELECT usuario FROM usuarios WHERE id = ?').bind(p[1]).first();
      await env.DB.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(p[1]).run();
      await env.DB.prepare('DELETE FROM usuarios WHERE id = ?').bind(p[1]).run();
      await registrar(env, req, u.nombre, 'Usuario eliminado', x ? `@${x.usuario}` : p[1]);
      return json({ ok: true });
    }
  }

  // --- registro de actividad (solo admin)
  if (p[0] === 'actividad' && m === 'GET') {
    if (u.rol !== 'admin') return err('Solo el administrador ve la actividad.', 403);
    const lim = Math.min(500, parseInt(url.searchParams.get('n')) || 200);
    const { results } = await env.DB.prepare('SELECT fecha, usuario, accion, detalle, ip FROM actividad ORDER BY id DESC LIMIT ?').bind(lim).all();
    return json(results);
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
      const e = puedeEscribir(u, col, previo); if (e) return err(e, 403);
      const txt = JSON.stringify(nuevo);
      if (txt.length > 1800000) return err('El registro es demasiado grande.');
      await env.DB.prepare('INSERT INTO docs (coleccion, id, data, actualizado, actualizado_por) VALUES (?, ?, ?, ?, ?) ON CONFLICT (coleccion, id) DO UPDATE SET data = excluded.data, actualizado = excluded.actualizado, actualizado_por = excluded.actualizado_por')
        .bind(col, id, txt, ahora(), u.nombre).run();
      if (col !== 'ajustes' || JSON.stringify({ ...previo, ultimaNotificacion: 0 }) !== JSON.stringify({ ...nuevo, ultimaNotificacion: 0 }))
        await registrar(env, req, u.nombre, `${previo ? 'Modificó' : 'Creó'} ${NOMBRE_COL[col]}`, etiquetaDoc(col, nuevo));
      return json(nuevo);
    }
    if (m === 'DELETE' && id) {
      const previo = await leerDoc(env, col, id);
      const e = puedeBorrar(u, col, previo); if (e) return err(e, 403);
      await env.DB.prepare('DELETE FROM docs WHERE coleccion = ? AND id = ?').bind(col, id).run();
      await registrar(env, req, u.nombre, `Eliminó ${NOMBRE_COL[col]}`, etiquetaDoc(col, previo));
      return json({ ok: true });
    }
  }

  // --- fotos
  if (p[0] === 'fotos') {
    if (m === 'POST') {
      if (u.rol === 'propietario') return err('Tu usuario es de solo lectura.', 403);
      const b = await body();
      const mt = String(b.data || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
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
      return new Response(bytes, { headers: { 'content-type': r.tipo, 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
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
      await registrar(env, req, u.nombre, 'Descargó un respaldo');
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
      await registrar(env, req, u.nombre, 'Restauró un respaldo', b.exportado || '');
      return json({ ok: true });
    }
  }

  return err('Ruta no encontrada.', 404);
}

// ------------------------------------------------------------------ archivos estáticos
const SEGURIDAD = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
  'x-frame-options': 'DENY',
  'permissions-policy': 'geolocation=(), microphone=()',
  'strict-transport-security': 'max-age=31536000',
};
function estatico(url) {
  let path = url.pathname;
  if (!ASSETS[path]) path = '/index.html';
  const a = ASSETS[path];
  const bytes = Uint8Array.from(atob(a.b64), (c) => c.charCodeAt(0));
  const larga = path.startsWith('/img/');
  return new Response(bytes, { headers: { 'content-type': a.type, 'cache-control': larga ? 'public, max-age=86400' : 'no-cache', ...SEGURIDAD } });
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
