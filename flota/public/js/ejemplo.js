// Datos de muestra: la planilla de referencia (Hyundai Grand i10, 16 al 31 de octubre de 2026).
import { rangoDias, MANTENIMIENTO_ITEMS } from './util.js';

export function datosEjemplo() {
  const vehiculo = {
    id: 'ej-veh-142',
    ejemplo: true,
    foto: 'img/ejemplo-grand-i10.jpg',
    idInterno: '142',
    propietario: { nombre: 'Manuel Machuca', ci: '', telefono: '', cuenta: '' },
    marca: 'Hyundai',
    modelo: 'Grand i10',
    anio: '2018',
    color: 'Plata',
    matricula: 'XYZ 123 (ejemplo)',
    chasis: '',
    tarifaDiaria: 100000,
    kmActual: 153200,
    ultimoServiceKm: 150000,
    ultimoServiceFecha: '2026-10-10',
    intervaloServiceKm: 5000,
    seguro: { aseguradora: 'Aseguradora XYZ', poliza: '123456789', vencimiento: '2027-06-15' },
    gps: 'Operativo',
    activo: true,
    notas: 'Vehículo de ejemplo. Podés editarlo o borrarlo desde Ajustes.',
  };

  const conductor = { id: 'ej-cond-1', ejemplo: true, nombre: 'Juan Pérez', ci: '4.123.456', telefono: '', licencia: '' };

  const desde = '2026-10-16';
  const hasta = '2026-10-31';
  const dias = {};
  rangoDias(desde, hasta).forEach((d) => (dias[d] = true));

  const obs = {
    'Motor y transmisión': 'Sin novedades',
    'Frenos y suspensión': 'Sin novedades',
    'Neumáticos': 'Buen estado (70 % de vida útil)',
    'Aire acondicionado': 'Operativo',
    'Carrocería': 'Sin daños nuevos',
    'Interior y accesorios': 'En buen estado',
  };

  const liquidacion = {
    id: 'ej-liq-142',
    ejemplo: true,
    numero: 'LQ-2026-10-142',
    vehiculoId: vehiculo.id,
    desde,
    hasta,
    fechaEmision: '2026-11-02',
    estado: 'definitiva',
    dias,
    motivoNoRemunerados: '',
    tarifaDiaria: 100000,
    kmInicial: 150000,
    kmFinal: 153200,
    serviceRealizado: false,
    serviceKm: null,
    service: { ultimoKm: 150000, intervalo: 5000 },
    conductores: [{ conductorId: conductor.id, nombre: conductor.nombre, ci: conductor.ci, desde, hasta }],
    egresos: [],
    descuentos: [],
    mantenimiento: MANTENIMIENTO_ITEMS.map((c) => ({ concepto: c, estado: 'ok', obs: obs[c] })),
    seguroEstado: 'Vigente – Aseguradora XYZ',
    gpsEstado: 'Operativo (100 % del período)',
    incidentes: 'Ninguno',
    multas: 'Ninguna pendiente',
    observaciones:
      'El vehículo operó con normalidad durante todo el período.\nNo se registraron incidentes, multas ni reparaciones.\nPróximo service recomendado: a los 155.000 km.',
    adjuntos: { kmInicial: null, kmFinal: null, informeMant: null, transferencia: null },
    docsMarcados: { kmFotos: true, egresos: true, informeMant: true, transferencia: true },
    veh: {
      propietario: vehiculo.propietario.nombre,
      marca: vehiculo.marca,
      modelo: vehiculo.modelo,
      anio: vehiculo.anio,
      color: vehiculo.color,
      matricula: vehiculo.matricula,
      chasis: vehiculo.chasis,
      idInterno: vehiculo.idInterno,
      seguro: vehiculo.seguro,
    },
    creado: '2026-11-02T10:00:00.000Z',
    actualizado: '2026-11-02T10:00:00.000Z',
  };

  return { vehiculo, conductor, liquidacion };
}
