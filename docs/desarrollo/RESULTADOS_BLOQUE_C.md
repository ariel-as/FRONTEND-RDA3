# RESULTADOS — BLOQUE C (panel base: el CRUD de la defensa)

Estado: **listo**. Lint, pruebas y build pasan. No se hizo la verificación manual contra el backend local (iniciar sesión en `/admin/login`, crear, editar y desactivar un producto, y recorrer Tablas en 360, 768 y 1280 px con los dos temas); queda pendiente de una persona con navegador y backend.

## Tabla de paridad

| Pantalla | Acción de la referencia | Endpoint | Componente o servicio Angular | Estado |
|---|---|---|---|---|
| Piezas | `formulario({ titulo, mensaje, campos, alConfirmar, exito })` con la misma forma de `campos` (nombre, etiqueta, tipo, requerido, opciones, min, max, maxlength, patrón, ayuda) | — | `FormularioDialogoService` + `app-formulario-dialogo` (Reactive Form, resumen de errores, botón con carga, error del servidor junto al campo) | ✅ |
| Piezas | `verDetalle` | el que se pase | `DetalleDialogoService` + `app-detalle-dialogo` | ✅ |
| Piezas | `enlazarBoton` y botones por fila según permiso, con confirmación en los peligrosos | — | `app-acciones-fila` (`AccionFila`) | ✅ |
| Piezas | «Más acciones» cuando hay más de dos botones por fila | — | — | ⚠️ No se pasó: los botones van en una fila que se ajusta; ninguna acción se pierde. |
| Login del panel | `iniciarSesion` con rol `admin`, mensajes iguales, refrescar permisos, `?volver=`, aviso de sesión expirada, quien ya tiene sesión va al dashboard | `POST /auth/login`, `GET /auth/me` | `features/admin/login/login-admin.ts` (`destinoPanel`) | ✅ |
| Login del panel | `autocomplete` y ojo para la contraseña | — | `username`, `current-password`, `app-ver-contrasena` | ✅ |
| Dashboard | Indicadores por rol (REC, CON, ENT) con su permiso | `/admin/entradas`… `/admin/aforo`, caja, pedidos, inscripciones, facturas, rutinas | `DashboardService.valorIndicador`, `INDICADORES_ROL` | ✅ |
| Dashboard | Resumen (productos, bajo stock, pedidos, clientes, planes web, mensajes) solo con `resumen:ver` | `GET /admin/resumen` | `Dashboard.tarjetas` | ✅ |
| Dashboard | Alertas de inventario (por caducar, caducados, sin stock) y aviso en texto | `GET /admin/inventario/alertas` | `normalizarAlertas`, `textoAlertas` | ✅ |
| Dashboard | Pedidos recientes (solo con `pedidos:leer`) | `GET /pedidos?limit=5` | `Dashboard` | ✅ |
| Dashboard | Marcar entrada y salida del empleado | `POST /admin/personal/asistencia/entrada` y `/salida` | `DashboardService.marcar` | ✅ |
| Dashboard | Accesos directos por grupo del menú | — | sección «Todas tus pantallas» con `MenuService.visible()` | ✅ |
| Dashboard | **Mejora IHC:** accesos rápidos por rol (REC: venta, cobrar inscripción, registrar entrada; CON: facturas, reportes, cierres; ADM: todo) | — | `MenuService.accesosRapidos()` + `PermisosService` | ✅ |
| Productos | Listar: imagen, código, nombre, categoría, precio, stock y `stockVendible`, caducidad, estado como insignia | `GET /admin/productos?page&limit&orden=caducidad&estado` | `features/admin/productos/productos.ts` (`app-tabla-datos` en modo servidor) | ✅ |
| Productos | Filtros (Todos, Por caducar, Caducados, A la venta, Pendiente, Inactivo), orden (caducidad o nombre), paginación, búsqueda | igual | `filtrarPorCaducidad`, `ordenarProductos` | ⚠️ La búsqueda filtra la página cargada (la referencia no tenía búsqueda; la API no ofrece parámetro de texto). |
| Productos | Crear: código opcional (se genera solo), unidad, contenido, talla, precio sin IVA, grava IVA, vender en web, stock inicial, costo, caducidad del lote, stock mínimo, días de alerta, descripción, imagen por URL con vista previa | `POST /productos` | `ProductoFormulario`, `cuerpoProducto` | ✅ |
| Productos | Editar precarga todos los valores reales; con «Caduca» y stock que sube exige la fecha del lote | `GET /admin/productos/:id`, `PUT /productos/:id` | `Productos.editar`, `faltaFechaCaducidad` | ✅ |
| Productos | Eliminar = desactivar, con confirmación «Dejará de mostrarse en la tienda» (eliminación lógica, anotada en el comentario) | `DELETE /productos/:id` | `Productos.acciones`, `AdminApi.desactivarProducto` | ✅ |
| Productos | Modo `?nuevoDeProveedor=ID`: sin precio de venta ni stock, con costo pactado, código del proveedor y cantidad mínima; aviso y enlace «Volver al catálogo del proveedor» | `POST /admin/proveedores/:id/productos/nuevo` | `ProductoFormulario` (modo `proveedor`), `cuerpoCatalogo` | ✅ |
| Productos | **Corrección:** el stock mínimo ya no es obligatorio en el modo proveedor (el backend lo acepta vacío) | — | `crearFormProducto` | ✅ |
| Productos | Categorías y unidades de medida; si falla, aviso junto al campo y unidad por defecto | `GET /categorias`, `GET /admin/tablas/unidad_medida/opciones` | `Productos.cargarCatalogos` | ✅ |
| Proveedores del producto | Listar y asignar con casillas | `GET` y `PUT /admin/productos/:id/proveedores`, `GET /admin/tablas/proveedor/opciones` | `ProveedoresProducto` (usa `FormularioDialogoService`, tipo `checkboxes`) | ✅ |
| Tablas | Lista de tablas por grupo y su modo (CRUD o solo lectura) | `GET /admin/tablas` | `Tablas`, `normalizarTablas` | ✅ |
| Tablas | Lista paginada con filtros (por columnas con valores fijos o referencias) | `GET /admin/tablas/:tabla?page&limit&campo=valor` | `Tablas.listar` | ⚠️ Los filtros son nuevos (IHC); la referencia de Tablas no tenía. Máximo 4. |
| Tablas | Formulario dinámico desde la meta: tipos, requeridos, longitudes, `opciones` como select, `patron` (cédula o RUC) | `GET /admin/tablas/:tabla/meta` | `camposDesdeMeta`, `cuerpoDesdeValores` | ✅ |
| Tablas | Crear y editar (código y campos calculados de solo lectura al editar; vacío opcional = `null`) | `POST` y `PUT /admin/tablas/:tabla[/:id]` | `Tablas.formulario` | ✅ |
| Tablas | Eliminar con `DELETE` real y confirmación, solo en tablas CRUD y solo ADM; en solo lectura, «Ver detalle» | `DELETE /admin/tablas/:tabla/:id`, `GET …/:id` | `Tablas.acciones`, `DetalleDialogoService` | ✅ |
| Tablas | Referencias a otras tablas como select (con buscador si hay más de 8); no se piden las que el rol no puede leer | `GET /admin/tablas/:tabla/opciones` | `camposDesdeMeta`, `PERMISO_TABLA` | ✅ |
| Tablas | `?tabla=<nombre>` abre esa tabla directamente | — | `Tablas.iniciar` (también `data.tabla` de la ruta) | ✅ |
| Tablas | Relaciones con casillas (`config.relaciones`) | — | — | ⚠️ La referencia de Tablas no las usa (solo pantallas específicas de los bloques D). |
| Menú | Comodín: cada opción sin pantalla migrada apunta a `/admin/tablas?tabla=<tabla>` con el mismo texto y permiso | — | `EntradaMenu.tabla`, `MenuService.enlace`, rutas del panel | ✅ |
| Menú | Tablas usadas: `clase`, `membresia`, `empleado`, `profesional_aliado`, `mensaje_contacto`, `gimnasio`, `rutina`, `usuario`, `factura`, `notificacion`, `asistencia_cliente`, `cuadre_turno`, `venta`, `inscripcion`, `pedido`, `lote_producto`, `orden_compra` | — | `MENU_ADMIN` | ✅ |
| Menú | Además `cliente` (Clientes) y `nota_credito` (Notas de crédito), que la guía no lista; si el backend no las tiene, la pantalla muestra el error de la API | — | `MENU_ADMIN` | ⚠️ Sin verificar contra el backend. |
| Menú | Reportes | — | pantalla provisional | ⚠️ No hay tabla que lo sustituya; queda «Pantalla en migración» hasta el bloque que lo migre. |

## Pruebas Jest agregadas (34)

- `formulario-dialogo.service.spec.ts` (7): campos requeridos, `min`, patrón con su mensaje, valores (número, vacío, casilla), éxito, error del servidor con detalles junto al campo, error general y cancelar.
- `productos.spec.ts` (9): código opcional al crear, precio obligatorio, modo proveedor sin precio ni stock y con stock mínimo opcional, imagen al editar, fecha de caducidad del lote, estado del stock, orden y filtros del listado, y **desactivar pide confirmación y solo llama a la API al confirmar**.
- `tablas.spec.ts` (8): `opciones` genera un select, referencias como select, patrón de la meta, cuerpo al editar y al crear, permiso de escritura, celdas con nombre de referencia, y **`?tabla=` abre la tabla indicada**.
- `accesos-rapidos.spec.ts` (10): accesos rápidos respetan los permisos y el rol, el menú apunta a Tablas, miga de pan, `destinoPanel` y alertas del dashboard.

## Calidad

- `npm run lint`: 0 errores.
- `npm test -- --ci`: 16 suites, 133 pruebas, todas en verde.
- `npm run build`: sin errores ni avisos.
