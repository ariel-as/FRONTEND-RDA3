# RESULTADOS — EXTRA

Estado: **pantallas completas; cierre mínimo pendiente**. Todas las pantallas del panel están migradas y ninguna opción del menú abre ya `/admin/tablas` como comodín. Lint, pruebas (216) y build pasan. Ninguna pantalla se probó contra el backend local.

## Migradas (cada una con su commit y push)

| Pantalla | Acción de la referencia | Endpoint | Componente | Estado |
|---|---|---|---|---|
| Entradas y aforo | Registrar entrada por cédula (validación de cédula, plan vigente, clases de hoy, mismos mensajes) | `GET /admin/clientes/:cedula/acceso`, `POST /admin/entradas` | `features/admin/entradas` | ✅ |
| Entradas y aforo | Salida; personas adentro; aforo con barra y texto (refresco cada 60 s) | `PATCH /admin/entradas/:id/salida`, `GET /admin/entradas?abiertas=S`, `GET /admin/aforo` | `Entradas` | ✅ |
| Entradas y aforo | Pase diario (cédula opcional, EF/TR, referencia solo en TR) y factura | `POST /admin/entradas/pase-diario`, `POST /admin/facturas` | `Entradas.paseDiario` + `FacturaDialogoService` | ⚠️ El comprobante imprimible propio del pase se sustituye por la factura |
| Facturas | Pendientes de facturar, Facturas (filtro de estado, paginación) y Por anular en el SRI | `GET /admin/facturas/pendientes`, `/admin/facturas`, `/por-anular` | `features/admin/facturas` | ✅ |
| Facturas | Detalle imprimible | `GET /admin/facturas/:id` | `FacturaDialogoService.mostrar` (ya existía) | ✅ |
| Facturas | Corregir datos del SRI; marcar anulada con confirmación; «Generar factura» juntando venta e inscripción | `PATCH /admin/facturas/:id/sri`, `PATCH .../anular`, `POST /admin/facturas` | `Facturas` | ✅ |
| Notas de crédito | Lista (número, fecha, tipo, tercero, origen, total, saldo, estado), filtros tipo y estado, paginación | `GET /admin/notas-credito` | `features/admin/notas-credito` | ✅ |
| Notas de crédito | Detalle | `GET /admin/notas-credito/:id` | `DetalleDialogoService` | ⚠️ Detalle genérico, no la hoja imprimible de la referencia |
| Notas de crédito | Anular (motivo ≥ 5, solo emitidas sin uso) | `PATCH /admin/notas-credito/:id/anular` | `NotasCredito.acciones` | ✅ |
| Notas de crédito | Crear desde una factura: elegir líneas y cantidades (tope por lo ya devuelto) y destino | `POST /admin/ventas/:id/devoluciones` | `NotasCredito.devolverVenta` | ✅ |
| Ventas | «Registrar devolución» desde la lista de ventas | — | — | ⚠️ Sin enlazar: se crea desde Notas de crédito |
| Mensajes | Lista, filtro de estado, enlaces de correo y teléfono, marcar respondido con confirmación | `GET /admin/mensajes`, `PATCH .../respondido` | `features/admin/mensajes` | ✅ |
| Notificaciones | Lista paginada con contador de nuevas y marcar leída | `GET /notificaciones`, `PATCH /notificaciones/:id/leida` | `features/admin/notificaciones` | ⚠️ La campana recarga al abrirse; no comparte estado en vivo con esta pantalla |
| Usuarios | Listar; crear (empleado, contraseña repetida, roles); editar correo; restablecer contraseña; roles (mínimo uno; el ADM no se quita el suyo); activar o desactivar con confirmación | `GET/PUT /admin/usuarios`, `POST /admin/usuarios`, `PATCH /admin/usuarios/:id/estado` | `features/admin/usuarios` | ✅ |
| Rutinas | Ficha por cédula (10 dígitos), plan vigente, «incluye rutina», motivo cuando no se puede asignar | `GET /admin/rutinas/cliente/:cedula` | `features/admin/rutinas` | ✅ |
| Rutinas | **Asignar rutina** con la **plantilla precargada** del nivel; cambiar de nivel pide confirmación si ya se editó | `GET /admin/rutinas/plantillas?nivelId=`, `POST /admin/rutinas` | `Rutinas.abrirEditor` | ✅ |
| Rutinas | Editor de días y ejercicios (agregar, quitar, subir, bajar; reps o segundos; sugerencias de ejercicios), formato del backend con enteros, mismas reglas y errores en su campo (también los del servidor, traducidos con `ubicarCampo`) | `GET /admin/rutinas/ejercicios`, `PUT /admin/rutinas/:id` | `rutinas.logic` + `Rutinas` | ✅ |
| Rutinas | Mis clientes con rutina (estado vigente / por vencer / vencida), Ver, Editar solo propias (ENT) o todas (ADM), imprimir y enviar por correo | `GET /admin/rutinas?mias=S`, `GET /admin/rutinas/:id` | `Rutinas.ver` | ⚠️ El editor es un panel en la página, no un diálogo modal |
| Clases | Clases (servicio interno, instructor, lugar, cupo máximo, estado) con sus horarios por casillas; Horarios; Horarios por clase; crear, editar, eliminar con confirmación | `/admin/tablas/clase`, `/horario`, `/clase_horario` (GET, POST, PUT, DELETE) | `features/admin/clases` + `shared/pantalla-tabla` | ⚠️ Se usa el contrato de la referencia (`DELETE /admin/tablas/clase/:id`), no `DELETE /admin/clases/:id`; la referencia no tiene asistencia a clases |
| Reportes | 8 reportes filtrados por permiso, rango (por defecto el último mes), resultado en lista y tablas | `GET /admin/reportes/:tipo` | `features/admin/reportes` | ✅ |
| Reportes | Gráfico de barras con etiqueta y valor en texto (un solo color, nunca solo color) y CSV con token | `GET /admin/reportes/:tipo?formato=csv` | `Reportes.csv` | ✅ |
| Clientes | Lista con búsqueda (debounce 300 ms) y estado, contacto oculto para ENT, ?cedula= y ?estado= desde Entradas y el dashboard | `GET /admin/clientes` | `features/admin/clientes` | ✅ |
| Clientes | Crear (cédula con dígito verificador, teléfono 09…), editar, historial (inscripciones, pedidos…), activar/desactivar con confirmación; CONSUMIDOR FINAL protegido | `POST`, `PUT /admin/clientes/:cedula`, `GET .../historial` | `Clientes` | ⚠️ Historial en el detalle genérico |
| Planes y promociones | Planes (precio con IVA en la tabla, duración/unidad o ingresos según el tipo), servicios incluidos (solo internos) y promociones del plan; Servicios; Promociones con sus planes | `GET /admin/membresias`, `/admin/tablas/membresia`, `/servicio`, `/promocion`, `/membresia_servicio`, `/membresia_promocion` | `features/admin/membresias` | ✅ |
| Personal y asistencia | Reporte de asistencia (rango, cédula), registrar entrada/salida propia o de un empleado, **corregir** horas y observación | `GET /admin/personal/asistencia`, `POST .../entrada`, `.../salida`, `PATCH /admin/personal/asistencia/:id` | `features/admin/personal` | ✅ (`corregir` agregado a `AsistenciaApi`: existe en el backend, no en la referencia) |
| Personal y asistencia | Empleados (desactivar en lugar de eliminar, usuario en solo lectura), Cargos y Turnos; ocultos sin permiso `empleados` | `/admin/tablas/empleado`, `/cargo`, `/turno` | `Personal` | ✅ |
| Aliados | Comisiones por periodo (filtros desde, hasta, cédula) y «Cobrar comisión» (referencia obligatoria y visible solo en transferencia) | `GET /admin/aliados/comisiones`, `POST /admin/aliados/:cedula/comisiones` | `features/admin/aliados` | ✅ |
| Aliados | Profesionales aliados (escritura con `aliados:editar`) | `/admin/tablas/profesional_aliado` | `Aliados` | ✅ |
| Datos del gimnasio | Datos generales (RUC, aforo, IVA, establecimiento y punto de emisión) y horario de atención con validación por día; solo lectura sin `gimnasio:editar` | `GET/PUT /admin/gimnasio`, `GET/PUT /admin/gimnasio/horario` | `features/admin/gimnasio` | ✅ Al guardar se refresca `IdentidadService` (pie) |

El menú y los accesos rápidos dejan de apuntar a Tablas en todas ellas; «Notas de crédito» ya no usa la pantalla provisional.

## Pruebas Jest agregadas
`entradas.spec.ts`, `facturas.spec.ts`, `notas-credito.spec.ts`, `mensajes.spec.ts`, `usuarios.spec.ts` (aforo, referencia de transferencia, estados y orígenes de factura, devolución con tope y cuerpo, enlaces seguros, reglas de roles y contraseñas).
`rutinas.spec.ts` (lectura de formatos viejos, detalle con enteros, validación por campo, rutas del servidor, ficha y permisos, estado), `clases.spec.ts` (tabla configurable: relaciones, clave compuesta, ajuste de campos, cambio de estado), `reportes.spec.ts`, `clientes.spec.ts`, `membresias.spec.ts`, `personal.spec.ts`, `aliados.spec.ts`, `gimnasio.spec.ts`; `accesos-rapidos.spec.ts` actualizado (ninguna opción sin pantalla).

## Componentes compartidos nuevos
- `shared/pantalla-tabla`: equivalente a `iniciarPantalla` (columnas, etiquetas, defaults, valores fijos, formato de celda, relaciones con casillas, filas propias, campos condicionales, desactivar en lugar de eliminar).
- `FormularioDialogoService`: campos con `visibleSi` (ocultos = deshabilitados y no se envían).
- `IdentidadService.refrescar()` y `CatalogoService.olvidarGimnasio()` (olvidarDatosGimnasio).

## Pendiente
- Cierre mínimo (sección 3): prueba de humo en Playwright contra Render, Lighthouse móvil y tabla heurística H1–H10. Requieren navegador y la URL desplegada; no se hicieron.

## Calidad
- `npm run lint`: 0 errores. `npm test -- --ci`: 37 suites, 216 pruebas en verde. `npm run build`: sin errores.
