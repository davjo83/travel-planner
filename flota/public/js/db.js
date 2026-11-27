// Acceso a los datos: todo se guarda en la nube (Cloudflare D1) y se comparte entre celulares.

async function req(method, path, body) {
  const opts = { method, headers: {}, credentials: 'same-origin' };
  if (body !== undefined) {
    opts.headers['content-type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  let r;
  try {
    r = await fetch('/api/' + path, opts);
  } catch {
    throw new Error('Sin conexión a internet. Revisá la conexión e intentá de nuevo.');
  }
  if (r.status === 401 && !/^(login|estado|password|recuperar|dos-pasos)/.test(path)) {
    window.dispatchEvent(new Event('sesion-vencida'));
  }
  const data = await r.json().catch(() => null);
  if (r.status === 403 && (data?.codigo === 'cambiar_pass' || data?.codigo === 'activar_2fa')) {
    window.dispatchEvent(new CustomEvent('candado', { detail: data.codigo }));
  }
  if (!r.ok && r.status !== 404) {
    const e = new Error(data?.error || `Error ${r.status}`);
    Object.assign(e, { status: r.status, datos: data });
    throw e;
  }
  if (r.status === 404) return null;
  return data;
}

export const api = {
  estado: () => req('GET', 'estado'),
  setup: (d) => req('POST', 'setup', d),
  login: (usuario, password) => req('POST', 'login', { usuario, password }),
  loginDosPasos: (reto, codigo) => req('POST', 'login/dos-pasos', { reto, codigo }),
  recuperar: (usuario) => req('POST', 'recuperar', { usuario }),
  recuperarConfirmar: (usuario, codigo, nueva) => req('POST', 'recuperar/confirmar', { usuario, codigo, nueva }),
  perfil: (d) => req('PUT', 'perfil', d),
  dosPasos: () => req('GET', 'dos-pasos'),
  dosPasosIniciar: (password) => req('POST', 'dos-pasos/iniciar', { password }),
  dosPasosConfirmar: (codigo) => req('POST', 'dos-pasos/confirmar', { codigo }),
  dosPasosRespaldo: (password) => req('POST', 'dos-pasos/respaldo', { password }),
  dosPasosDesactivar: (password, codigo) => req('POST', 'dos-pasos/desactivar', { password, codigo }),
  sesiones: () => req('GET', 'sesiones'),
  cerrarOtrasSesiones: () => req('DELETE', 'sesiones'),
  actividad: (n = 200) => req('GET', 'actividad?n=' + n),
  logout: () => req('POST', 'logout'),
  cambiarPassword: (actual, nueva) => req('POST', 'password', { actual, nueva }),
  usuarios: () => req('GET', 'usuarios'),
  crearUsuario: (d) => req('POST', 'usuarios', d),
  editarUsuario: (id, d) => req('PUT', 'usuarios/' + id, d),
  borrarUsuario: (id) => req('DELETE', 'usuarios/' + id),
  subirFoto: async (dataURL) => (await req('POST', 'fotos', { data: dataURL })).url,
};

export const db = {
  all: async (col) => (await req('GET', `docs/${col}`)) || [],
  get: (col, id) => req('GET', `docs/${col}/${encodeURIComponent(id)}`),
  put: (col, obj) => req('PUT', `docs/${col}/${encodeURIComponent(obj.id)}`, obj),
  del: (col, id) => req('DELETE', `docs/${col}/${encodeURIComponent(id)}`),
  exportAll: () => req('GET', 'respaldo'),
  importAll: (data) => {
    if (!data || data.app !== 'control-flota') throw new Error('El archivo no es un respaldo de Control de Flota.');
    return req('POST', 'respaldo', data);
  },
};

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
