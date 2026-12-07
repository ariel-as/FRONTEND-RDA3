# RESULTADOS — EXTRA

Estado: **parcial**. Se migraron 6 de las pantallas del bloque 1 y Usuarios; el resto del panel y el cierre mínimo quedan pendientes. Lint, pruebas (190) y build pasan. Ninguna pantalla se probó contra el backend local.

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

El menú y los accesos rápidos dejan de apuntar a Tablas en todas ellas; «Notas de crédito» ya no usa la pantalla provisional.

## Pruebas Jest agregadas
`entradas.spec.ts`, `facturas.spec.ts`, `notas-credito.spec.ts`, `mensajes.spec.ts`, `usuarios.spec.ts` (aforo, referencia de transferencia, estados y orígenes de factura, devolución con tope y cuerpo, enlaces seguros, reglas de roles y contraseñas).

## Pendiente
- Pantallas sin migrar (siguen abriendo su tabla en `/admin/tablas`, con CRUD genérico): Clases, Rutinas (plantillas, asignar rutina), Clientes, Planes y promociones, Personal y asistencia, Aliados y comisiones, Datos del gimnasio (refrescar `IdentidadService`), Reportes (CSV y gráficos).
- Cierre mínimo (sección 3): prueba de humo en Playwright contra Render, Lighthouse móvil y tabla heurística H1–H10. Requieren navegador y la URL desplegada; no se hicieron.

## Calidad
- `npm run lint`: 0 errores. `npm test -- --ci`: 29 suites, 190 pruebas en verde. `npm run build`: sin errores.
