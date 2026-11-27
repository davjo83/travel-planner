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
  if (r.status === 401 && !path.startsWith('login') && !path.startsWith('estado') && !path.startsWith('password')) {
    window.dispatchEvent(new Event('sesion-vencida'));
  }
  const data = await r.json().catch(() => null);
  if (!r.ok && r.status !== 404) throw new Error(data?.error || `Error ${r.status}`);
  if (r.status === 404) return null;
  return data;
}

export const api = {
  estado: () => req('GET', 'estado'),
  setup: (d) => req('POST', 'setup', d),
  login: (usuario, password) => req('POST', 'login', { usuario, password }),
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
