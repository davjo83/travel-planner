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

## Novedades v3 (28-11-2026)
- **Menú fijo abajo** en todas las pantallas (Inicio · Vehículos · Rendiciones · Informes · Más). Solo se desplaza el contenido.
- **Informes**: filtros por período, vehículo, propietario y estado; totales, resumen por vehículo, egresos por categoría y descarga en **PDF** y **Excel**.
- **Cada rendición** se baja en **PDF** (planilla A4 horizontal) o **Excel**. En el celular abre el menú Compartir.
- **Fotos reales de los autos**: galería por vehículo (cámara o varias a la vez) y foto principal para la planilla.
- **Seguridad igual que OMNI**: verificación en dos pasos (app autenticadora + códigos de respaldo), bloqueo de 15 min tras 5 intentos fallidos, contraseñas de 10+ caracteres, contraseña provisoria obligatoria de cambiar, recuperación por correo, cierre de sesiones, exigir dos pasos a todos y registro de actividad.

## Usuarios y roles
- **Administrador:** todo, incluidos usuarios, ajustes y respaldos.
- **Operador/a:** carga vehículos, conductores y rendiciones. Una rendición *Definitiva* solo la modifica el administrador.
- **Propietario:** solo ve sus vehículos asignados y sus rendiciones (puede compartir o descargar el PDF).

El primer ingreso pide un **código de configuración** (variable `SETUP_CODE` del Worker) para crear el administrador.

## Datos
Todo se guarda en la nube (Cloudflare D1) y se comparte entre todos los celulares. Las fotos se comprimen
en el teléfono antes de subirlas. Desde **Ajustes → Descargar respaldo** el administrador baja una copia completa (con fotos).

## Publicar (Cloudflare Workers + D1)
```
cd flota
npx wrangler d1 create control-flota        # copiar el database_id en wrangler.toml
npm run db:migrate                          # crea las tablas (base nueva)
# base de la v1/v2: npx wrangler d1 execute control-flota --remote --file=server/migracion-002-seguridad.sql
npx wrangler secret put SETUP_CODE          # código para crear el administrador
npm run deploy                              # empaqueta public/ y publica
```

## Instalación en el celular
Abrir el link publicado y:
- **iPhone (Safari):** Compartir → *Agregar a inicio*.
- **Android (Chrome):** menú ⋮ → *Instalar app*.

## Probar en la compu
```
cd flota && npm run db:migrate:local && npx wrangler dev
```
