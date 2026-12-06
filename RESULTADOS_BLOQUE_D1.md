# RESULTADOS — BLOQUE D1 (operación diaria: caja, ventas, inscripciones, pedidos)

Estado: **listo**, con una excepción de alcance anotada abajo (devolución de venta → EXTRA). Lint, pruebas y build pasan. **No se hizo la verificación manual contra el backend local** (sección 8 del bloque); queda pendiente de una persona con navegador y backend, en este orden: abrir turno → venta en efectivo → venta con nota de crédito → anular una venta → cobrar una inscripción web → cerrar turno.

## Menú
- Caja, Cierres de caja (`/admin/caja#cierres`), Inscripciones, Pedidos web y Ventas en mostrador dejan de apuntar a Tablas y usan su ruta real (también sus accesos rápidos).
- **Notas de crédito** ya no apunta a Tablas (el backend no tiene la tabla `nota_credito`): queda en pantalla provisional hasta EXTRA.

## Tabla de paridad

| Pantalla | Acción de la referencia | Endpoint | Componente o servicio Angular | Estado |
|---|---|---|---|---|
| Pagos | Total del servidor; efectivo, transferencia (referencia 4–30 + datos de la cuenta con «Copiar») o ambos; estado «cuadra / falta / sobra» | — | `shared/pagos` (`Pagos`, `pagos.logic.ts`) | ✅ |
| Pagos | Nota de crédito: carga las notas con saldo del cliente, monto = menor entre saldo y total, el resto en EF/TR; si cubre todo no pide efectivo | `GET /admin/clientes/:cedula/notas-credito?conSaldo=S` | `Pagos` + `NotasCreditoApi.delCliente` (solo con `facturas:leer`) | ✅ |
| Pagos | Devuelve `[{ metodoPago, monto, referencia?, notaCreditoId? }]`; si el servidor responde «total: X» toma ese total y lo explica | — | `armarPagos`, `ajustarDesdeError`; `PagoCobro` tipado | ✅ |
| Pagos | Se usa en ventas, inscripciones y pedidos | — | bloque `pagos` de `FormularioDialogoService` (diálogo) y `<app-pagos>` en la nueva inscripción | ✅ |
| Caja | Turno actual y totales; sin turno ofrece «Abrir turno» | `GET /admin/caja/turnos` + `/turnos/actual` | `features/admin/caja` (`CajaApi.turnoAbierto`) | ✅ |
| Caja | Abrir turno (turno + saldo inicial) | `POST /admin/caja/turnos`, `GET /admin/tablas/turno/opciones` | `Caja.abrirTurno` | ✅ |
| Caja | Gasto (EGR) | `POST /admin/caja/movimientos` | `Caja.movimiento('EGR')` | ✅ |
| Caja | Devolución (DEV) | `POST /admin/caja/movimientos` | `Caja.movimiento('DEV')` | ✅ **Corrección:** el número de pago es obligatorio; ayuda «Solo para pagos anulados sin devolución registrada» |
| Caja | Cerrar turno: efectivo contado → diferencia (faltante/sobrante) → confirmación con resumen | `PATCH /admin/caja/turnos/:id/cuadre` | `Caja.cerrarTurno` + `DialogoService` | ✅ |
| Caja | Cuadres por rango de fechas (semana actual por defecto) | `GET /admin/caja/turnos` | pestaña «Cuadres» | ✅ |
| Caja | Cierres semanales y **cierre semanal** con resumen y confirmación; ancla `#cierres` | `GET/POST /admin/caja/cierres` | pestaña «Cierres semanales» (`caja:cierre`; el fragmento `#cierres` la abre) | ✅ |
| Ventas | Cliente con combobox (búsqueda en vivo, 300 ms) y CONSUMIDOR FINAL por defecto | `GET /admin/clientes?buscar&limit` | `ComboboxBusqueda` (nueva salida `busqueda`) | ✅ (la referencia pedía la cédula escrita; ahora se elige) |
| Ventas | Productos con combobox, cantidad con tope de stock vendible, descuento, quitar | `GET /admin/productos?estado=A&limit=100` | `features/admin/ventas` | ⚠️ La lista de productos carga hasta 100 (igual que la referencia) |
| Ventas | Cotización en el servidor (subtotales, IVA, total con IVA incluido), errores de stock 409 por línea | `POST /admin/ventas/cotizacion` | `cotizar`, `leerCotizacion`, `leerErroresStock` | ✅ |
| Ventas | Cobrar con pagos; botón «Procesando…» y sin espera infinita (interceptor de timeout) | `POST /admin/ventas` | `Ventas.cobrar` | ✅ |
| Ventas | Confirmación con número de venta y factura | `POST /admin/facturas` | `FacturaDialogoService.ofrecer` | ✅ |
| Ventas | Lista con filtros (desde, hasta, canal) y paginación | `GET /admin/ventas` | `TablaDatos` en modo servidor | ✅ |
| Ventas | Detalle; «Generar factura» solo si falta | `GET /admin/ventas/:id`, `GET /admin/facturas/pendientes` | `acciones()` | ✅ |
| Ventas | Anular con motivo obligatorio (`ventas:anular`), explica que la factura pasa a «por anular en el SRI» | `PATCH /admin/ventas/:id/anular` | `Ventas.anular` | ✅ |
| Ventas | «Registrar devolución» de una venta (nota de crédito) | `POST /admin/ventas/:id/devoluciones` | — | ⚠️ No se pasó: depende de Notas de crédito, que va en EXTRA (`NotasCreditoApi.devolverVenta` ya existe) |
| Inscripciones | Lista con filtros (estado, canal, cédula), «Web pendientes de cobro», paginación; entrenador sin montos | `GET /admin/inscripciones` | `features/admin/inscripciones` | ✅ |
| Inscripciones | Crear: titular y acompañantes con combobox (límite según el plan), promociones vigentes, ADM que autoriza, fecha de inicio y cobro | `POST /admin/inscripciones` | `InscripcionNueva` | ✅ |
| Inscripciones | Pase diario sin cédula | — | — | ⚠️ En la referencia vive en Entradas (`/admin/entradas/pase-diario`), no en esta pantalla; va con ese bloque |
| Inscripciones | **«Cobrar»** en las pendientes (web) con pagos, y factura | `POST /admin/inscripciones/:id/cobrar` | `Inscripciones.cobrar` | ✅ |
| Inscripciones | Agregar y quitar acompañante | `POST` / `DELETE /admin/inscripciones/:id/integrantes` | acciones de fila | ✅ |
| Inscripciones | Renovar (plan, promoción, autoriza, pagos con total estimado) | `POST …/renovar` | `Inscripciones.renovar` | ✅ |
| Inscripciones | Suspender, anular suspensión, anular (motivo) | `POST …/suspensiones`, `PATCH /admin/suspensiones/:id/anular`, `PATCH …/anular` | acciones de fila | ✅ |
| Inscripciones | Detalle con un solo botón «Cerrar» (se corrige el «Volver»/«Cerrar» duplicado) | `GET /admin/inscripciones/:id` | `DetalleDialogoService` | ✅ |
| Pedidos web | Listar por estado, «Por verificar», `?estado=` en la URL, paginación | `GET /pedidos` | `features/admin/pedidos` | ✅ |
| Pedidos web | Detalle | `GET /pedidos/:id` | acción «Detalle» | ✅ |
| Pedidos web | Reportar pago (comprobante 4–30) | `PATCH /pedidos/:id/estado` (R) | `Pedidos.reportarPago` | ✅ |
| Pedidos web | Cobrar y convertir (efectivo, con pagos) / verificar y convertir (transferencia) y ofrecer factura | `PATCH /pedidos/:id/estado` (C) | `Pedidos.convertir` | ✅ |
| Pedidos web | Marcar entregado y cancelar, con confirmación y mismos permisos (`pedidos:gestionar`) | `PATCH /pedidos/:id/estado` (E, X) | acciones con `confirmar` | ✅ |
| Factura | Diálogo con número, estado, clave de acceso, cliente, líneas, subtotal, IVA, total e «Imprimir» (imprime solo la factura) | `GET /admin/facturas/:id`, `GET /admin/gimnasio` | `FacturaDialogoService` + `app-factura-dialogo` | ✅ |

## Cambios fuera de las pantallas
- `FormularioDialogoService` acepta `pagos` (total fijo o según el formulario, cliente, visibilidad) y `alConfirmar(valores, pagos)`.
- `ComboboxBusqueda` tiene la salida `busqueda` (texto escrito) para consultar al servidor.
- `<app-pagos>` se carga bajo demanda (`@defer`) y el diálogo de factura también, para no pasar el presupuesto de la carga inicial (747 kB sin comprimir, 146 kB transferidos).

## Pruebas Jest agregadas (29)
- **Pagos (6):** la nota cubre todo y no pide efectivo; la nota parcial pide el resto; el pago mixto suma el total y exige referencia; referencias y montos inválidos; total que indica el servidor.
- **Factura (3):** número, líneas de venta e inscripción, pendientes sin factura.
- **Caja (5):** diferencia y resumen semanal; cerrar sin efectivo contado no envía; cerrar con efectivo pide confirmación antes de enviar; la devolución sin número de pago no envía.
- **Ventas (7):** sin cliente, productos o cotización no cobra; stock; cotización y errores 409; el botón queda ocupado mientras cobra; muestra el error del servidor; anular pide motivo y explica la factura.
- **Inscripciones (5):** precio y límite del plan, promociones vigentes, cuerpos; la pendiente muestra «Cobrar» y la activa no; «Cobrar» abre el cobro con el total y el titular.
- **Pedidos (3):** acciones por estado y permiso, venta creada, unidades.
- Se actualizó `accesos-rapidos.spec.ts` (ahora solo Notas de crédito y Reportes siguen sin pantalla).

## Calidad
- `npm run lint`: 0 errores.
- `npm test -- --ci`: 22 suites, 162 pruebas, todas en verde.
- `npm run build`: sin errores ni avisos; carga inicial 747.86 kB (146.5 kB transferidos).
