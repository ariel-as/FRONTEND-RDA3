# RESULTADOS — BLOQUE D2 (inventario y compras)

Estado: **listo**. Lint, pruebas y build pasan. **No se hizo la verificación manual contra el backend local** (sección 4 del bloque): queda pendiente de una persona con navegador y backend, en este orden: crear un producto nuevo desde el proveedor → orden con 2 líneas → autorizar → recibir en parte y luego el resto → ver lotes y kárdex → dar de baja un lote caducado.

## Menú
- «Lotes y kárdex» (`/admin/inventario`) y «Compras» (`/admin/compras`) dejan de apuntar a Tablas y usan su ruta real.

## Tabla de paridad

| Pantalla | Acción de la referencia | Endpoint | Componente o servicio Angular | Estado |
|---|---|---|---|---|
| Inventario | Lotes con filtros (tipo, producto, categoría, estado, caducidad FEFO, por caducar, con stock) | `GET /admin/inventario/lotes` | `features/admin/inventario` (pestaña Lotes) | ✅ |
| Inventario | Estado del lote como insignia (D, A, B, C pendiente, C dado de baja) | — | `InsigniaEstado` tipo `lote` (textos «Caducado – pendiente de baja» / «Caducado – dado de baja») | ✅ **Corrección:** el filtro tiene opciones separadas para los dos casos de C (`OPCIONES_ESTADO_LOTE`; al servidor se envía `C` y se separa por unidades) |
| Inventario | Bloquear / desbloquear con confirmación | `PATCH /admin/inventario/lotes/:id/bloqueo` | `accionesLote` | ✅ |
| Inventario | Dar de baja por caducidad (solo ADM, observación, resumen) | `POST /admin/inventario/lotes/:id/baja` | `accionBaja` | ✅ |
| Inventario | Kárdex por producto con tipo de movimiento (nombre legible) y costos solo con permiso | `GET /admin/inventario/kardex/:productoId` | pestaña Kárdex | ⚠️ El filtro por tipo (COM, VEN, ANV, AJP, AJN, CAD, DCL, DPR) se aplica en el cliente sobre los 100 movimientos cargados: el contrato no define un parámetro de tipo |
| Inventario | «Ver kárdex» desde un lote o alerta: filtra, abre la pestaña, scroll y foco en el título | — | `verKardex` (respeta `prefers-reduced-motion`) | ✅ |
| Inventario | Ajuste positivo/negativo: motivo obligatorio, caducidad si entra lote de producto FEFO; ayuda «no es para registrar compras» | `POST /admin/inventario/ajustes` | `ajustar`, `errorAjuste`, `cuerpoAjuste` | ⚠️ La fecha y el costo se muestran siempre (el diálogo genérico no oculta campos según el producto); la validación solo los exige cuando corresponde |
| Inventario | Recibir mercadería sin orden | `POST /admin/inventario/entradas` | `recibir`, `cuerpoEntrada` | ✅ |
| Inventario | Alertas: por caducar, caducados con unidades, sin stock o mínimo, con acciones | `GET /admin/inventario/alertas` | pestaña Alertas | ✅ |
| Inventario | Stock por producto ordenado por caducidad o nombre | `GET /admin/productos`, `GET .../lotes?conStock=S` | pestaña Stock por producto | ✅ |
| Compras | Proveedores: listar, crear, editar (cédula/RUC `^\d{10}(\d{3})?$`, estado como select) | `GET/POST/PUT /admin/tablas/proveedor` | pestaña Proveedores (`camposDesdeMeta` + reglas) | ⚠️ La referencia también ofrecía eliminar desde el panel genérico; aquí no se expone (el catálogo se desactiva) |
| Compras | Catálogo del proveedor: costo pactado, código, mínimo y stock | `GET /admin/proveedores/:id/productos` | `CatalogoProveedor` (subpantalla, `?catalogo=ID`) | ✅ |
| Compras | Agregar (select con búsqueda), editar, desactivar, quitar | `PUT` / `DELETE /admin/proveedores/:id/productos/:productoId` | `CatalogoProveedor.acciones` | ✅ |
| Compras | «Crear producto nuevo» desde el proveedor | — | enlace a `/admin/productos?nuevoDeProveedor=ID` | ✅ |
| Compras | Crear orden: proveedor, líneas del catálogo (costo de solo lectura), cantidad mínima, quitar, total; error 409 junto a su línea | `POST /admin/compras` | `Compras.crearOrden`, `compras.logic` | ✅ |
| Compras | Estados como insignia; Autorizar (solo ADM, confirmación con resumen) | `PATCH /admin/compras/:id/autorizar` | `accionesOrden` | ✅ |
| Compras | Anular con motivo (pendiente o autorizada) | `PATCH /admin/compras/:id/anular` | `ComprasApi.anular(id, motivo)` | ⚠️ La referencia anulaba sin cuerpo; ahora se envía `{ motivo }` como pide el bloque. Si el backend lo rechazara, quitar el motivo del cuerpo |
| Compras | **Recepción en tabla** (corrige el área de texto): pedido, recibido, pendiente, cantidad (máx. pendiente), costo, lote del fabricante, caducidad solo en productos que caducan y obligatoria; líneas en 0 no se envían; error del servidor en la fila; confirmación con resumen | `POST /admin/compras/:id/recepciones` | panel de recepción de `Compras` | ✅ (qué productos caducan se toma de `controlaCaducidad` del catálogo de productos, hasta 100) |
| Compras | Devolución a proveedor (DPR) con nota de crédito | `POST /admin/compras/:id/devoluciones` | `Compras.devolver` (`NotasCreditoApi.devolverCompra`) | ✅ (un select «producto y lote» en vez de dos selects encadenados) |
| Compras | «Cerrar orden» | — | — | ⚠️ La referencia no tiene esa acción; no se agregó |
| Compras | Detalle de la orden | `GET /admin/compras/:id` | `DetalleDialogoService` | ✅ |

## Pruebas Jest agregadas (13)
- `inventario.logic.spec.ts`: insignia con los dos casos de C; filtro de estado separado; baja solo en caducados con unidades; nombres del kárdex; ajuste sin motivo no envía; caducidad del ajuste positivo FEFO; cuerpos del contrato.
- `compras.logic.spec.ts`: pendiente por defecto; cantidad no pasa del pendiente; caducidad obligatoria solo si caduca; líneas en 0 no se envían y el cuerpo coincide; orden sin líneas no guarda; costo desde el catálogo y mínimo; cuerpo del catálogo.
- Se actualizaron los textos de lote en `componentes.spec.ts` y `accesos-rapidos.spec.ts`.

## Calidad
- `npm run lint`: 0 errores.
- `npm test -- --ci`: 24 suites, 176 pruebas en verde.
- `npm run build`: sin errores.
