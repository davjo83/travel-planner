// Planilla de liquidación (vista para compartir / imprimir), basada en el modelo de referencia.
import { fmtGs, fmtNum, fmtKm, esc, fmtFecha, fmtPeriodo, calcular, estadoService, diasEntre } from './util.js';
import { icon } from './app.js';

export function planillaHTML(l, v, aj) {
  const c = calcular(l);
  const vh = l.veh || {};
  const veh = {
    propietario: vh.propietario ?? v?.propietario?.nombre,
    marca: vh.marca ?? v?.marca, modelo: vh.modelo ?? v?.modelo, anio: vh.anio ?? v?.anio, color: vh.color ?? v?.color,
    matricula: vh.matricula ?? v?.matricula, chasis: vh.chasis ?? v?.chasis, idInterno: vh.idInterno ?? v?.idInterno,
    seguro: vh.seguro || v?.seguro || {},
  };
  const svc = estadoService(
    { ultimoServiceKm: l.service?.ultimoKm ?? v?.ultimoServiceKm, intervaloServiceKm: l.service?.intervalo ?? v?.intervaloServiceKm },
    aj.umbralServiceKm,
    c.kmFin || c.kmIni
  );
  const fila = (k, val, cls = '') => `<tr class="${cls}"><th>${k}</th><td>${val}</td></tr>`;
  const estadoTxt = { ok: '✓ OK', obs: '! Revisar', mal: '✕ Falla' };
  const obsLineas = (l.observaciones || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const docs = l.docsMarcados || {};
  const adj = l.adjuntos || {};
  const docItem = (ok, txt) => `<li class="${ok ? 'ok' : 'no'}"><span class="ck">${ok ? '✓' : ''}</span>${txt}</li>`;
  const egrConFoto = (l.egresos || []).filter((e) => e.foto).length;

  return `<article class="planilla">
  <header class="pl-head">
    <div class="pl-brand">
      <div class="pl-logo">${esc(aj.empresa)}</div>
      <div class="pl-sub"><b>${esc(aj.subtitulo)}</b><span>${esc(aj.descripcion)}</span></div>
    </div>
    <div class="pl-title">${icon('car')}<div><b>Liquidación ${diasEntre(l.desde, l.hasta) <= 8 ? 'semanal' : diasEntre(l.desde, l.hasta) <= 16 ? 'quincenal' : ''} del vehículo</b><span>Rendición operativa y financiera</span></div></div>
  </header>
  <div class="pl-meta">
    <div>${icon('doc')}<span>Período de liquidación:</span> <b>${fmtPeriodo(l.desde, l.hasta)}</b></div>
    <div><span>Fecha de emisión:</span> <b>${fmtFecha(l.fechaEmision)}</b></div>
    <div><span>N.º de liquidación:</span> <b>${esc(l.numero || '—')}</b></div>
    <div class="pl-estado ${l.estado}">${l.estado === 'definitiva' ? '✓ Definitiva' : 'Borrador'}</div>
  </div>

  <div class="pl-grid">
    <section class="pl-box s1">
      <h4>${icon('car')} 1. Datos del vehículo y propietario</h4>
      <div class="pl-veh">
        <table class="pl-t">
          ${fila('Propietario', esc(veh.propietario || '—'))}
          ${fila('Vehículo', esc(`${veh.marca || ''} ${veh.modelo || ''}`))}
          ${fila('Año', esc(veh.anio || '—'))}
          ${fila('Color', esc(veh.color || '—'))}
          ${fila('Matrícula', esc(veh.matricula || '—'))}
          ${veh.chasis ? fila('Chasis', esc(veh.chasis)) : ''}
          ${fila('ID interno', esc(veh.idInterno || '—'))}
        </table>
        ${v?.foto ? `<img class="pl-foto" src="${esc(v.foto)}" alt="">` : ''}
      </div>
    </section>

    <section class="pl-box s2 verde">
      <h4>${icon('doc')} 2. Resumen financiero del período</h4>
      <table class="pl-t num">
        ${fila('Renta bruta (días remunerados)', fmtGs(c.rentaBruta))}
        ${fila('Egresos operativos del período', fmtGs(c.egresos))}
        ${fila('Descuentos / otros', fmtGs(c.descuentos))}
        ${fila('Total a transferir al propietario', fmtGs(c.total), 'total')}
      </table>
    </section>

    <section class="pl-box s3">
      <h4>${icon('doc')} 3. Detalle de días operativos</h4>
      <div class="pl-dias-wrap">
        <div class="pl-dias">${c.dias.map((d) => {
          const on = l.dias?.[d] !== false;
          return `<div class="${on ? 'on' : 'off'}"><b>${+d.slice(8)}</b><span>${on ? '✓' : '✕'}</span></div>`;
        }).join('')}</div>
        <div class="pl-dias-ley">
          <div><span class="dot on">✓</span> Día remunerado (${c.remunerados})</div>
          <div><span class="dot off">✕</span> Día no remunerado (${c.noRemunerados})</div>
          <div class="sep">Total de días del período: <b>${c.totalDias}</b></div>
          ${l.motivoNoRemunerados && c.noRemunerados ? `<div class="small">Motivo: ${esc(l.motivoNoRemunerados)}</div>` : ''}
        </div>
      </div>
    </section>

    <section class="pl-box s4">
      <h4>${icon('doc')} 4. Tarifa y cálculo</h4>
      <table class="pl-t num">
        ${fila('Tarifa diaria', fmtGs(c.tarifa))}
        ${fila('Días remunerados', c.remunerados)}
        ${fila('Días no remunerados', c.noRemunerados)}
        ${fila('Renta bruta', fmtGs(c.rentaBruta), 'strong')}
      </table>
    </section>

    <section class="pl-box s5 verde-suave">
      <h4>${icon('wrench')} 5. Control de kilometraje</h4>
      <div class="pl-km">
        <div><span>Kilometraje inicial</span><b>${fmtKm(c.kmIni)}</b></div>
        <div><span>Kilometraje final</span><b>${c.kmFin ? fmtKm(c.kmFin) : '—'}</b></div>
        <div><span>Recorrido del período</span><b>${fmtKm(c.recorrido)}</b></div>
        <div><span>Promedio diario</span><b>${fmtKm(c.promedio)}</b></div>
        <div><span>Ingreso por km</span><b>${fmtGs(c.ingresoKm)}</b></div>
      </div>
      ${svc.configurado ? `<div class="pl-svc ${svc.nivel}">
        <span>${icon('wrench')} Próximo service: <b>${fmtKm(svc.proximo)}</b></span>
        <span>Kilómetros restantes: <b>${svc.restantes >= 0 ? fmtKm(svc.restantes) : 'VENCIDO (' + fmtKm(-svc.restantes) + ')'}</b></span>
        <div class="bar"><i style="width:${svc.pct}%"></i><em>${Math.round(svc.pct)} %</em></div>
      </div>` : ''}
    </section>

    <section class="pl-box s6">
      <h4>${icon('user')} 6. Conductor(es) del período</h4>
      <table class="pl-tabla">
        <thead><tr><th>Conductor</th><th>C.I.</th><th>Desde</th><th>Hasta</th><th>Días</th></tr></thead>
        <tbody>${(l.conductores || []).length ? l.conductores.map((x) => `<tr><td>${esc(x.nombre || '—')}</td><td>${esc(x.ci || '—')}</td><td>${fmtFecha(x.desde)}</td><td>${fmtFecha(x.hasta)}</td><td>${diasEntre(x.desde, x.hasta)}</td></tr>`).join('') : '<tr><td colspan="5" class="center">—</td></tr>'}</tbody>
      </table>
    </section>

    <section class="pl-box s7">
      <h4>${icon('wrench')} 7. Mantenimiento y estado del vehículo</h4>
      <table class="pl-tabla mant">
        <thead><tr><th>Concepto</th><th>Estado</th><th>Observaciones</th></tr></thead>
        <tbody>${(l.mantenimiento || []).map((m) => `<tr><td><b>${esc(m.concepto)}</b></td><td class="est ${m.estado}">${estadoTxt[m.estado] || ''}</td><td>${esc(m.obs || '')}</td></tr>`).join('')}</tbody>
      </table>
    </section>

    <section class="pl-box s8 amarillo">
      <h4>${icon('shield')} 8. Seguro, GPS e incidentes</h4>
      <table class="pl-t">
        ${fila('Seguro', esc(l.seguroEstado || '—'))}
        ${fila('N.º de póliza', esc(veh.seguro?.poliza || '—'))}
        ${fila('Vencimiento', fmtFecha(veh.seguro?.vencimiento))}
        ${fila('GPS', esc(l.gpsEstado || '—'))}
        ${fila('Accidentes / incidentes', esc(l.incidentes || '—'))}
        ${fila('Multas / infracciones', esc(l.multas || '—'))}
      </table>
    </section>

    <section class="pl-box s9 rojo">
      <h4>${icon('doc')} 9. Egresos operativos del período</h4>
      <table class="pl-tabla">
        <thead><tr><th>Fecha</th><th>Concepto</th><th>Proveedor</th><th class="r">Importe (Gs.)</th></tr></thead>
        <tbody>${(l.egresos || []).length ? l.egresos.map((e) => `<tr><td>${fmtFecha(e.fecha)}</td><td>${esc(e.concepto || e.categoria)}<div class="tiny">${esc(e.categoria || '')}</div></td><td>${esc(e.proveedor || '—')}</td><td class="r">${fmtNum(e.importe)}</td></tr>`).join('') : '<tr><td>—</td><td class="small">Sin egresos registrados</td><td>—</td><td class="r">0</td></tr>'}</tbody>
      </table>
      ${(l.descuentos || []).length ? `<table class="pl-tabla"><thead><tr><th>Descuento / otros</th><th class="r">Importe (Gs.)</th></tr></thead><tbody>${l.descuentos.map((d) => `<tr><td>${esc(d.concepto)}</td><td class="r">${fmtNum(d.importe)}</td></tr>`).join('')}</tbody></table>` : ''}
      <div class="pl-total-rojo"><span>Total de egresos</span><b>${fmtGs(c.egresos)}</b></div>
    </section>

    <section class="pl-box s10">
      <h4>${icon('doc')} 10. Observaciones generales</h4>
      ${obsLineas.length ? `<ul class="pl-obs">${obsLineas.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>` : '<p class="small muted">Sin observaciones.</p>'}
    </section>

    <section class="pl-box s11">
      <h4>${icon('doc')} 11. Documentación adjunta</h4>
      <ul class="pl-docs">
        ${docItem(adj.kmInicial || adj.kmFinal || docs.kmFotos, 'Registro de kilometraje (foto inicial y final)')}
        ${docItem(egrConFoto || docs.egresos || !(l.egresos || []).length, 'Comprobantes de egresos (si corresponde)')}
        ${docItem(adj.informeMant || docs.informeMant, 'Informe de mantenimiento')}
        ${docItem(adj.transferencia || docs.transferencia, 'Comprobante de transferencia al propietario')}
      </ul>
    </section>

    <section class="pl-box s12">
      <h4>${icon('doc')} 12. Resumen del período</h4>
      <div class="pl-res">
        <div class="r1"><span>Total a transferir</span><b>${fmtGs(c.total)}</b></div>
        <div class="r2"><span>Días operativos</span><b>${c.remunerados} / ${c.totalDias}</b></div>
      </div>
    </section>
  </div>

  ${fotosAdjuntas(l)}
</article>`;
}

function fotosAdjuntas(l) {
  const a = l.adjuntos || {};
  const items = [
    [a.kmInicial, 'Km inicial'],
    [a.kmFinal, 'Km final'],
    [a.informeMant, 'Informe de mantenimiento'],
    [a.transferencia, 'Comprobante de transferencia'],
    ...(l.egresos || []).filter((e) => e.foto).map((e) => [e.foto, `Comprobante: ${e.concepto || e.categoria}`]),
  ].filter(([src]) => src);
  if (!items.length) return '';
  return `<section class="pl-anexo"><h4>Anexo · Fotos y comprobantes</h4><div class="pl-anexo-grid">${items
    .map(([src, t]) => `<figure><img src="${esc(src)}" alt=""><figcaption>${esc(t)}</figcaption></figure>`)
    .join('')}</div></section>`;
}

export function textoResumen(l, v, aj) {
  const c = calcular(l);
  const vh = l.veh || {};
  const L = [];
  L.push(`*${aj.empresa} – Liquidación ${l.numero || ''}*`);
  L.push(`Período: ${fmtPeriodo(l.desde, l.hasta)}`);
  L.push(`Vehículo: ${vh.marca || v?.marca || ''} ${vh.modelo || v?.modelo || ''} · ${vh.matricula || v?.matricula || ''}`);
  L.push(`Propietario: ${vh.propietario || v?.propietario?.nombre || ''}`);
  L.push('');
  L.push(`Días remunerados: ${c.remunerados}/${c.totalDias}`);
  L.push(`Tarifa diaria: ${fmtGs(c.tarifa)}`);
  L.push(`Renta bruta: ${fmtGs(c.rentaBruta)}`);
  if (c.egresos) {
    L.push(`Egresos: -${fmtGs(c.egresos)}`);
    (l.egresos || []).forEach((e) => L.push(`  • ${e.concepto || e.categoria}: ${fmtGs(e.importe)}`));
  }
  if (c.descuentos) L.push(`Descuentos: -${fmtGs(c.descuentos)}`);
  L.push(`*TOTAL A TRANSFERIR: ${fmtGs(c.total)}*`);
  L.push('');
  L.push(`Km: ${fmtNum(c.kmIni)} → ${c.kmFin ? fmtNum(c.kmFin) : '—'} (${fmtKm(c.recorrido)}, prom. ${fmtKm(c.promedio)}/día)`);
  const svc = estadoService({ ultimoServiceKm: l.service?.ultimoKm ?? v?.ultimoServiceKm, intervaloServiceKm: l.service?.intervalo ?? v?.intervaloServiceKm }, aj.umbralServiceKm, c.kmFin || c.kmIni);
  if (svc.configurado) L.push(`Próximo service: ${fmtKm(svc.proximo)} (faltan ${fmtKm(Math.max(0, svc.restantes))})`);
  if ((l.conductores || []).length) L.push(`Conductor(es): ${l.conductores.map((x) => x.nombre).join(', ')}`);
  const obs = (l.observaciones || '').trim();
  if (obs) L.push('', obs);
  return L.join('\n');
}
