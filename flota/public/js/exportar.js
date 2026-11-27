// Descargas: PDF de la planilla, PDF/Excel de informes y de cada rendición.
// Las librerías se cargan solo cuando se usan (no pesan al abrir la app).
import { calcular, fmtFecha, fmtGs, fmtPeriodo, today } from './util.js';

const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
const LIBS = {
  jspdf: CDN + 'jspdf/2.5.1/jspdf.umd.min.js',
  autotable: CDN + 'jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js',
  html2canvas: CDN + 'html2canvas/1.4.1/html2canvas.min.js',
  xlsx: CDN + 'xlsx/0.18.5/xlsx.full.min.js',
  qr: CDN + 'qrcode-generator/1.4.4/qrcode.min.js',
};
const cargadas = {};
export function cargarLib(n) {
  return (cargadas[n] ||= new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = LIBS[n];
    s.onload = ok;
    s.onerror = () => { delete cargadas[n]; mal(new Error('No se pudo cargar la herramienta de descarga. Revisá la conexión.')); };
    document.head.appendChild(s);
  }));
}

// En el celular se usa el menú «Compartir» (guardar en Archivos, WhatsApp, Drive…):
// es lo único que anda bien en el iPhone con la app instalada. En la compu, descarga directa.
export async function guardarArchivo(blob, nombre) {
  const file = new File([blob], nombre, { type: blob.type });
  const tactil = matchMedia('(pointer: coarse)').matches;
  if (tactil && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: nombre }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const limpio = (s) => String(s || '').replace(/[^\w\-. ]+/g, '').replace(/\s+/g, '_').slice(0, 60);

// ------------------------------------------------------------------ PDF de la planilla (igual a la hoja A4 horizontal)
export async function pdfPlanilla(htmlPlanilla, nombre) {
  await Promise.all([cargarLib('jspdf'), cargarLib('html2canvas')]);
  const caja = document.createElement('div');
  caja.className = 'modo-hoja';
  caja.innerHTML = htmlPlanilla;
  document.body.appendChild(caja);
  try {
    await Promise.all([...caja.querySelectorAll('img')].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
    const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const W = 297, H = 210, M = 8, ancho = W - M * 2, alto = H - M * 2;
    // Hoja principal y anexo de fotos van en páginas separadas
    const partes = [caja.querySelector('.planilla')];
    const anexo = caja.querySelector('.pl-anexo');
    if (anexo) { anexo.remove(); const b = document.createElement('div'); b.className = 'planilla'; b.appendChild(anexo); caja.appendChild(b); partes.push(b); }
    let primera = true;
    for (const el of partes) {
      const canvas = await window.html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 1120 });
      let mmPorPx = ancho / canvas.width;
      // Si se pasa un poco del alto, se achica para que entre en UNA hoja (como al imprimir)
      if (canvas.height * mmPorPx > alto && canvas.height * mmPorPx < alto * 1.7) {
        mmPorPx = alto / canvas.height;
        const w = canvas.width * mmPorPx;
        if (!primera) pdf.addPage();
        primera = false;
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', M + (ancho - w) / 2, M, w, alto);
        continue;
      }
      const pxPorPagina = Math.floor(alto / mmPorPx);
      for (let y = 0; y < canvas.height; y += pxPorPagina) {
        const h = Math.min(pxPorPagina, canvas.height - y);
        const c = document.createElement('canvas');
        c.width = canvas.width; c.height = h;
        c.getContext('2d').drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
        if (!primera) pdf.addPage();
        primera = false;
        pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', M, M, ancho, h * mmPorPx);
      }
    }
    await guardarArchivo(pdf.output('blob'), `${limpio(nombre)}.pdf`);
  } finally {
    caja.remove();
  }
}

// ------------------------------------------------------------------ filas comunes para informes
export function filasRendiciones(lista, vmap) {
  return lista.map((l) => {
    const c = calcular(l);
    const v = vmap[l.vehiculoId] || {};
    const vh = l.veh || {};
    return {
      numero: l.numero || '',
      vehiculo: `${vh.marca ?? v.marca ?? ''} ${vh.modelo ?? v.modelo ?? ''}`.trim(),
      matricula: vh.matricula ?? v.matricula ?? '',
      propietario: vh.propietario ?? v.propietario?.nombre ?? '',
      desde: l.desde, hasta: l.hasta,
      dias: c.remunerados, totalDias: c.totalDias,
      tarifa: c.tarifa, renta: c.rentaBruta, egresos: c.egresos, descuentos: c.descuentos, total: c.total,
      kmIni: c.kmIni, kmFin: c.kmFin, recorrido: c.recorrido,
      conductores: (l.conductores || []).map((x) => x.nombre).filter(Boolean).join(', '),
      estado: l.estado === 'definitiva' ? 'Definitiva' : 'Borrador',
      l,
    };
  });
}
const sumar = (fs, k) => fs.reduce((a, f) => a + (Number(f[k]) || 0), 0);

// ------------------------------------------------------------------ Excel
const xlsxFecha = (s) => (s ? fmtFecha(s) : '');
function hoja(XLSX, filas, anchos) {
  const ws = XLSX.utils.aoa_to_sheet(filas);
  ws['!cols'] = anchos.map((w) => ({ wch: w }));
  return ws;
}

export async function excelInforme({ titulo, subtitulo, filas }) {
  await cargarLib('xlsx');
  const XLSX = window.XLSX;
  const wb = XLSX.utils.book_new();
  const cab = ['N.º', 'Vehículo', 'Matrícula', 'Propietario', 'Desde', 'Hasta', 'Días op.', 'Días período', 'Tarifa diaria', 'Renta bruta', 'Egresos', 'Descuentos', 'Total a transferir', 'Km inicial', 'Km final', 'Km recorridos', 'Conductor(es)', 'Estado'];
  const datos = filas.map((f) => [f.numero, f.vehiculo, f.matricula, f.propietario, xlsxFecha(f.desde), xlsxFecha(f.hasta), f.dias, f.totalDias, f.tarifa, f.renta, f.egresos, f.descuentos, f.total, f.kmIni, f.kmFin || '', f.recorrido, f.conductores, f.estado]);
  const tot = ['TOTAL', '', '', '', '', '', sumar(filas, 'dias'), sumar(filas, 'totalDias'), '', sumar(filas, 'renta'), sumar(filas, 'egresos'), sumar(filas, 'descuentos'), sumar(filas, 'total'), '', '', sumar(filas, 'recorrido'), '', ''];
  XLSX.utils.book_append_sheet(wb, hoja(XLSX, [[titulo], [subtitulo], [], cab, ...datos, tot], [16, 22, 12, 22, 11, 11, 8, 8, 13, 14, 13, 12, 16, 11, 11, 11, 26, 11]), 'Rendiciones');

  // Por vehículo
  const porVeh = {};
  for (const f of filas) {
    const k = f.l.vehiculoId;
    const x = (porVeh[k] ||= { vehiculo: f.vehiculo, matricula: f.matricula, propietario: f.propietario, n: 0, dias: 0, renta: 0, egresos: 0, descuentos: 0, total: 0, recorrido: 0 });
    x.n++; x.dias += f.dias; x.renta += f.renta; x.egresos += f.egresos; x.descuentos += f.descuentos; x.total += f.total; x.recorrido += f.recorrido;
  }
  const pv = Object.values(porVeh);
  XLSX.utils.book_append_sheet(wb, hoja(XLSX, [
    ['Vehículo', 'Matrícula', 'Propietario', 'Rendiciones', 'Días operativos', 'Renta bruta', 'Egresos', 'Descuentos', 'Total transferido', 'Km recorridos'],
    ...pv.map((x) => [x.vehiculo, x.matricula, x.propietario, x.n, x.dias, x.renta, x.egresos, x.descuentos, x.total, x.recorrido]),
    ['TOTAL', '', '', sumar(pv, 'n'), sumar(pv, 'dias'), sumar(pv, 'renta'), sumar(pv, 'egresos'), sumar(pv, 'descuentos'), sumar(pv, 'total'), sumar(pv, 'recorrido')],
  ], [22, 12, 22, 11, 14, 14, 13, 12, 16, 13]), 'Por vehículo');

  // Detalle de egresos
  const egr = [];
  for (const f of filas) for (const e of f.l.egresos || []) egr.push([f.numero, f.vehiculo, f.matricula, xlsxFecha(e.fecha), e.categoria || '', e.concepto || '', e.proveedor || '', Number(e.importe) || 0, e.foto ? 'Sí' : 'No']);
  for (const f of filas) for (const d of f.l.descuentos || []) egr.push([f.numero, f.vehiculo, f.matricula, '', 'Descuento', d.concepto || '', '', Number(d.importe) || 0, '']);
  XLSX.utils.book_append_sheet(wb, hoja(XLSX, [
    ['N.º rendición', 'Vehículo', 'Matrícula', 'Fecha', 'Categoría', 'Concepto', 'Proveedor', 'Importe', 'Comprobante'],
    ...egr, ['TOTAL', '', '', '', '', '', '', egr.reduce((a, r) => a + r[7], 0), ''],
  ], [16, 22, 12, 11, 22, 30, 18, 13, 12]), 'Egresos');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  await guardarArchivo(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${limpio(titulo)}.xlsx`);
}

export async function excelRendicion(l, v, aj) {
  await cargarLib('xlsx');
  const XLSX = window.XLSX;
  const c = calcular(l);
  const vh = l.veh || {};
  const r = [
    [`${aj.empresa} — Liquidación del vehículo`], [`N.º ${l.numero || ''}`, '', 'Estado', l.estado === 'definitiva' ? 'Definitiva' : 'Borrador'],
    ['Período', fmtPeriodo(l.desde, l.hasta), 'Emisión', fmtFecha(l.fechaEmision)], [],
    ['DATOS DEL VEHÍCULO'],
    ['Propietario', vh.propietario ?? v?.propietario?.nombre ?? ''], ['Vehículo', `${vh.marca ?? v?.marca ?? ''} ${vh.modelo ?? v?.modelo ?? ''}`],
    ['Año', vh.anio ?? v?.anio ?? ''], ['Color', vh.color ?? v?.color ?? ''], ['Matrícula', vh.matricula ?? v?.matricula ?? ''], ['ID interno', vh.idInterno ?? v?.idInterno ?? ''], [],
    ['RESUMEN FINANCIERO'],
    ['Tarifa diaria', c.tarifa], ['Días remunerados', c.remunerados], ['Días no remunerados', c.noRemunerados],
    ['Renta bruta', c.rentaBruta], ['Egresos operativos', -c.egresos], ['Descuentos / otros', -c.descuentos], ['TOTAL A TRANSFERIR AL PROPIETARIO', c.total], [],
    ['KILOMETRAJE'], ['Km inicial', c.kmIni], ['Km final', c.kmFin || ''], ['Recorrido', c.recorrido], ['Promedio diario', Math.round(c.promedio)], ['Ingreso por km', Math.round(c.ingresoKm)], [],
    ['DÍAS'], ['Fecha', 'Estado'], ...c.dias.map((d) => [fmtFecha(d), l.dias?.[d] === false ? 'No remunerado' : 'Remunerado']), [],
    ['CONDUCTORES'], ['Nombre', 'C.I.', 'Desde', 'Hasta'], ...(l.conductores || []).map((x) => [x.nombre, x.ci, fmtFecha(x.desde), fmtFecha(x.hasta)]), [],
    ['EGRESOS'], ['Fecha', 'Categoría', 'Concepto', 'Proveedor', 'Importe'], ...(l.egresos || []).map((e) => [fmtFecha(e.fecha), e.categoria, e.concepto, e.proveedor, Number(e.importe) || 0]), [],
    ['DESCUENTOS'], ['Concepto', 'Importe'], ...(l.descuentos || []).map((d) => [d.concepto, Number(d.importe) || 0]), [],
    ['MANTENIMIENTO'], ['Concepto', 'Estado', 'Observaciones'], ...(l.mantenimiento || []).map((m) => [m.concepto, { ok: 'OK', obs: 'Revisar', mal: 'Falla' }[m.estado] || m.estado, m.obs]), [],
    ['SEGURO / GPS / INCIDENTES'], ['Seguro', l.seguroEstado || ''], ['GPS', l.gpsEstado || ''], ['Incidentes', l.incidentes || ''], ['Multas', l.multas || ''], [],
    ['OBSERVACIONES'], ...(l.observaciones || '').split('\n').filter(Boolean).map((o) => [o]),
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, hoja(XLSX, r, [34, 26, 26, 20, 14]), 'Liquidación');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  await guardarArchivo(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${limpio(l.numero || 'rendicion')}.xlsx`);
}

// ------------------------------------------------------------------ PDF del informe (tabla)
export async function pdfInforme({ titulo, subtitulo, empresa, filas }) {
  await cargarLib('jspdf');
  await cargarLib('autotable');
  const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const azul = [15, 42, 79];
  pdf.setFillColor(...azul); pdf.rect(0, 0, 297, 22, 'F');
  pdf.setTextColor(255); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(15);
  pdf.text(empresa || 'Control de Flota', 10, 10);
  pdf.setFontSize(10); pdf.setFont('helvetica', 'normal');
  pdf.text(titulo, 10, 16.5);
  pdf.text(`Emitido el ${fmtFecha(today())}`, 287, 16.5, { align: 'right' });
  pdf.setTextColor(40); pdf.setFontSize(9);
  pdf.text(subtitulo, 10, 28);

  const n = (x) => fmtGs(x).replace('Gs. ', '');
  const tot = { renta: sumar(filas, 'renta'), egresos: sumar(filas, 'egresos'), descuentos: sumar(filas, 'descuentos'), total: sumar(filas, 'total'), recorrido: sumar(filas, 'recorrido'), dias: sumar(filas, 'dias') };
  // Cuadros de totales
  const cajas = [['Rendiciones', String(filas.length)], ['Días operativos', String(tot.dias)], ['Renta bruta', 'Gs. ' + n(tot.renta)], ['Egresos + desc.', 'Gs. ' + n(tot.egresos + tot.descuentos)], ['Total transferido', 'Gs. ' + n(tot.total)]];
  cajas.forEach(([t, v], i) => {
    const x = 10 + i * 55.4;
    pdf.setFillColor(i === 4 ? 230 : 232, i === 4 ? 246 : 240, i === 4 ? 236 : 251);
    pdf.roundedRect(x, 31, 52, 15, 2, 2, 'F');
    pdf.setFontSize(7.5); pdf.setTextColor(100); pdf.text(t.toUpperCase(), x + 3, 36);
    pdf.setFontSize(11); pdf.setTextColor(i === 4 ? 20 : 15, i === 4 ? 101 : 42, i === 4 ? 58 : 79); pdf.setFont('helvetica', 'bold'); pdf.text(v, x + 3, 42.5); pdf.setFont('helvetica', 'normal');
  });

  pdf.autoTable({
    startY: 50,
    head: [['N.º', 'Vehículo', 'Matrícula', 'Propietario', 'Período', 'Días', 'Renta bruta', 'Egresos', 'Desc.', 'A transferir', 'Km', 'Estado']],
    body: filas.map((f) => [f.numero, f.vehiculo, f.matricula, f.propietario, `${fmtFecha(f.desde)} – ${fmtFecha(f.hasta)}`, `${f.dias}/${f.totalDias}`, n(f.renta), n(f.egresos), n(f.descuentos), n(f.total), n(f.recorrido), f.estado]),
    foot: [['TOTAL', '', '', '', '', String(tot.dias), n(tot.renta), n(tot.egresos), n(sumar(filas, 'descuentos')), n(tot.total), n(tot.recorrido), '']],
    styles: { fontSize: 7.5, cellPadding: 1.6 },
    headStyles: { fillColor: azul, textColor: 255 },
    footStyles: { fillColor: [230, 246, 236], textColor: [20, 101, 58], fontStyle: 'bold' },
    columnStyles: { 5: { halign: 'center' }, 6: { halign: 'right' }, 7: { halign: 'right' }, 8: { halign: 'right' }, 9: { halign: 'right', fontStyle: 'bold' }, 10: { halign: 'right' } },
    alternateRowStyles: { fillColor: [247, 249, 252] },
    margin: { left: 10, right: 10 },
    didDrawPage: () => {
      pdf.setFontSize(7); pdf.setTextColor(150);
      pdf.text(`Página ${pdf.internal.getNumberOfPages()}`, 287, 205, { align: 'right' });
    },
  });

  // Egresos detallados
  const egr = [];
  for (const f of filas) for (const e of f.l.egresos || []) egr.push([f.numero, `${f.vehiculo} ${f.matricula}`, fmtFecha(e.fecha), e.categoria || '', e.concepto || '', e.proveedor || '', n(e.importe)]);
  if (egr.length) {
    pdf.autoTable({
      head: [['N.º', 'Vehículo', 'Fecha', 'Categoría', 'Concepto', 'Proveedor', 'Importe']],
      body: egr,
      foot: [['TOTAL EGRESOS', '', '', '', '', '', n(egr.reduce((a, r) => a + (Number(String(r[6]).replace(/\./g, '')) || 0), 0))]],
      styles: { fontSize: 7.5, cellPadding: 1.6 },
      headStyles: { fillColor: [214, 69, 69], textColor: 255 },
      footStyles: { fillColor: [253, 234, 234], textColor: [140, 29, 29], fontStyle: 'bold' },
      columnStyles: { 6: { halign: 'right' } },
      margin: { left: 10, right: 10 },
    });
  }
  await guardarArchivo(pdf.output('blob'), `${limpio(titulo)}.pdf`);
}
