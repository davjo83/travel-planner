// Utilidades: formato, fechas, cálculos de la liquidación y del service.

export const fmtGs = (n) => 'Gs. ' + fmtNum(n);
export const fmtNum = (n) => {
  const v = Math.round(Number(n) || 0);
  const s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (v < 0 ? '-' : '') + s;
};
export const fmtKm = (n) => fmtNum(n) + ' km';
export const parseNum = (s) => {
  if (typeof s === 'number') return s;
  const clean = String(s || '').replace(/[^\d,-]/g, '').replace(',', '.');
  const n = parseFloat(clean);
  return isNaN(n) ? 0 : n;
};

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---- Fechas (se manejan como 'AAAA-MM-DD' para evitar problemas de zona horaria)
export const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromISO = (s) => {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const today = () => toISO(new Date());
export const addDays = (s, n) => {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const fmtFecha = (s) => {
  if (!s) return '—';
  const [y, m, d] = s.split('-');
  return `${d}/${m}/${y}`;
};
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const fmtPeriodo = (desde, hasta) => {
  if (!desde || !hasta) return '—';
  const a = fromISO(desde), b = fromISO(hasta);
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear())
    return `${a.getDate()} al ${b.getDate()} de ${MESES[b.getMonth()]} de ${b.getFullYear()}`;
  if (a.getFullYear() === b.getFullYear())
    return `${a.getDate()} de ${MESES[a.getMonth()]} al ${b.getDate()} de ${MESES[b.getMonth()]} de ${b.getFullYear()}`;
  return `${fmtFecha(desde)} al ${fmtFecha(hasta)}`;
};
export const rangoDias = (desde, hasta) => {
  const out = [];
  if (!desde || !hasta || desde > hasta) return out;
  let d = desde;
  let guard = 0;
  while (d <= hasta && guard++ < 400) {
    out.push(d);
    d = addDays(d, 1);
  }
  return out;
};
export const diasEntre = (desde, hasta) => rangoDias(desde, hasta).length;
export const diasHasta = (s) => Math.round((fromISO(s) - fromISO(today())) / 86400000);

// ---- Categorías de egresos
export const CATEGORIAS_EGRESO = [
  'Cubiertas / gomería',
  'Reparación',
  'Mantenimiento / service',
  'Seguro (prima / deducible)',
  'Repuestos',
  'Lavado',
  'Trámites / documentos',
  'Multas',
  'Otros',
];

export const MANTENIMIENTO_ITEMS = [
  'Motor y transmisión',
  'Frenos y suspensión',
  'Neumáticos',
  'Aire acondicionado',
  'Carrocería',
  'Interior y accesorios',
];

// ---- Cálculo de la liquidación
export function calcular(l) {
  const dias = rangoDias(l.desde, l.hasta);
  const estados = l.dias || {};
  const remunerados = dias.filter((d) => estados[d] !== false).length;
  const noRemunerados = dias.length - remunerados;
  const tarifa = Number(l.tarifaDiaria) || 0;
  const rentaBruta = remunerados * tarifa;
  const egresos = (l.egresos || []).reduce((a, e) => a + (Number(e.importe) || 0), 0);
  const descuentos = (l.descuentos || []).reduce((a, e) => a + (Number(e.importe) || 0), 0);
  const total = rentaBruta - egresos - descuentos;
  const kmIni = Number(l.kmInicial) || 0;
  const kmFin = Number(l.kmFinal) || 0;
  const recorrido = kmFin > kmIni ? kmFin - kmIni : 0;
  const promedio = dias.length ? recorrido / dias.length : 0;
  const ingresoKm = recorrido ? rentaBruta / recorrido : 0;
  return { dias, totalDias: dias.length, remunerados, noRemunerados, tarifa, rentaBruta, egresos, descuentos, total, kmIni, kmFin, recorrido, promedio, ingresoKm };
}

// ---- Service: próximo service y alerta
export function estadoService(v, umbral = 1000, kmOverride) {
  const intervalo = Number(v.intervaloServiceKm) || 0;
  const ultimo = Number(v.ultimoServiceKm) || 0;
  const actual = kmOverride != null ? Number(kmOverride) : Number(v.kmActual) || 0;
  if (!intervalo) return { configurado: false };
  const proximo = ultimo + intervalo;
  const restantes = proximo - actual;
  const pct = Math.max(0, Math.min(100, ((actual - ultimo) / intervalo) * 100));
  let nivel = 'ok';
  if (restantes <= 0) nivel = 'vencido';
  else if (restantes <= umbral) nivel = 'proximo';
  return { configurado: true, intervalo, ultimo, actual, proximo, restantes, pct, nivel };
}

export function estadoSeguro(v, dias = 30) {
  const venc = v.seguro?.vencimiento;
  if (!venc) return { nivel: 'sin', dias: null };
  const d = diasHasta(venc);
  return { nivel: d < 0 ? 'vencido' : d <= dias ? 'proximo' : 'ok', dias: d };
}

// ---- Fotos: se reducen antes de guardarlas para que no ocupen tanto lugar
export function comprimirImagen(file, max = 1280, calidad = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('No se pudo leer la imagen'));
      img.onload = () => {
        let { width: w, height: h } = img;
        const r = Math.min(1, max / Math.max(w, h));
        w = Math.round(w * r);
        h = Math.round(h * r);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', calidad));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
