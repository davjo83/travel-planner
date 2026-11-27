# Control de Flota

App para celular (iPhone y Android) para la gestión de flota: rendiciones semanales/quincenales,
liquidación al propietario, control de kilometraje y alertas de service.

## Qué hace
- **Vehículos** (los que quieras): foto, propietario, marca/modelo, año, color, matrícula, chasis, tarifa diaria, seguro y GPS.
- **Rendiciones / liquidaciones** con el mismo formato de la planilla modelo (12 secciones):
  días operativos (se toca un día para marcarlo no remunerado), tarifa y renta bruta, kilometraje
  (recorrido, promedio diario, ingreso por km), conductores con C.I. y fechas, egresos
  (cubiertas, gomería, reparaciones, service, prima/deducible del seguro…) con foto del comprobante,
  descuentos, checklist de mantenimiento, seguro/GPS/incidentes/multas, observaciones,
  documentación adjunta (fotos del tablero, informe, comprobante de transferencia) y
  **total a transferir al propietario**.
- **Service automático**: se carga el km del último service y cada cuántos km se hace; la app calcula
  el próximo y avisa (en Inicio y con notificación) cuando faltan menos de 1.000 km (configurable).
  También avisa el vencimiento del seguro.
- La rendición se **comparte por WhatsApp** (resumen) o se guarda como **PDF** (A4 horizontal, igual a la planilla).
- **Siguiente período**: arma la rendición nueva con el km final anterior, mismos conductores y fechas siguientes.
- Trae cargada la **planilla de muestra** (Hyundai Grand i10, LQ-2026-10-142); se borra desde Ajustes.

## Datos
Todo se guarda en el propio celular (funciona sin internet). Desde **Ajustes → Descargar respaldo**
se genera un archivo para guardar en Drive/WhatsApp o pasar a otro teléfono.

## Instalación en el celular
Publicar la carpeta `flota/` en cualquier hosting estático con HTTPS (Cloudflare Pages, Vercel, GitHub Pages…), abrir el link y:
- **iPhone (Safari):** Compartir → *Agregar a inicio*.
- **Android (Chrome):** menú ⋮ → *Instalar app*.

## Probar en la compu
```
cd flota && python3 -m http.server 8080
```
y abrir http://localhost:8080
