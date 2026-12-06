# RESULTADOS — BLOQUE B (sitio público y área del cliente)

Estado: **parcial**. Todo el código está hecho y pasa lint, pruebas y build, pero **no se hizo la verificación manual** (punto 7: comprar de punta a punta con el backend local y revisar 360/768/1280 px y los dos temas). Eso queda pendiente de una persona con navegador y backend.

## Tabla de paridad

| Pantalla | Acción de la referencia | Endpoint | Componente o servicio Angular | Estado |
|---|---|---|---|---|
| Inicio | Hero, `#planes` con "cómo elegir tu plan", `#tienda` por categoría, `#clases` y entrenadores, `#rutinas` (niveles, planes con rutina y servicios), `#nutricion`, `#contacto` con horarios | `/productos?limit=100`, `/membresias`, `/clases`, `/entrenadores`, `/niveles`, `/gimnasio` | `features/publico/inicio/inicio.ts`, `CatalogoService` | ✅ |
| Inicio | Mensaje de catálogo (copia sin conexión o error) y botón "Reintentar carga" | — | `Inicio.mensajeCatalogo`, plantilla `falla` | ✅ |
| Inicio | Alinear el ancla (`#tienda`…) después de cargar el catálogo | — | `ViewportScroller` en `Inicio.cargar` | ✅ |
| Inicio | Hero con mensaje dinámico (`#mensaje-dinamico`) | — | `Inicio.mensajeCatalogo` | ⚠️ En la referencia ningún controller escribe ese elemento; aquí muestra el aviso de copia sin conexión. |
| Inicio | Pase diario no aparece en la web | `/membresias` | Se muestra lo que devuelve la API, igual que hoy | ✅ |
| Tarjetas | `tarjetaProducto`: stockVendible, "Agotado/No disponible", IVA incluido, imagen `imagenUrl` (https) → imagen fija → `generico.svg` | — | `tarjeta-producto` | ✅ |
| Tarjetas | `tarjetaPlan`: precio mensual con IVA, plan para N personas, servicios incluidos (`beneficios`) | — | `tarjeta-plan` | ⚠️ La guía menciona "ahorro de los planes", pero `componentes.view.js` no lo calcula ni la API lo envía; no se inventó. |
| Tarjetas | `tarjetaClase`, `tarjetaEntrenador` (iniciales si no hay foto), `tarjetaServicio` | — | `tarjeta-clase`, `tarjeta-entrenador`, `tarjeta-servicio` | ✅ |
| Catálogo | Presentación (imágenes por id, descripciones de servicio) | — | `core/models/presentacion.ts` | ✅ |
| Catálogo | Caché de IndexedDB, mismos almacenes (`PlanetaFitnessDB` v3); error 0 o ≥500 usa la copia | — | `IndexedDbService`, `CatalogoService` | ✅ |
| Catálogo | `registrarActualizacion` y "Catálogo actualizado" en el pie | — | `StorageService`, `IdentidadService.refrescarActualizacion`, layout | ✅ |
| Contacto | Valida nombre, correo, teléfono (opcional) y mensaje; errores del servidor junto al campo | `POST /contacto` | `features/publico/inicio/contacto.ts` | ✅ |
| Contacto | Borrador del formulario en `sessionStorage` (`activarBorrador`) | — | — | ⚠️ No se pasó. |
| Carrito | Máx. 20 por producto, 1 por plan, tope por `stockVendible`, clave `carrito` | — | `CarritoService` | ✅ |
| Carrito | Panel lateral: `+`/`−`, quitar con confirmación, vaciar, subtotal, IVA, total, "Ir a pagar", Esc, foco atrapado y devuelto | — | `panel-carrito.ts` (clases `offcanvas` de Bootstrap) | ✅ |
| Carrito | Contador del header | — | `CarritoService.cantidad` (signal) | ✅ |
| Carrito | Modal de login dentro del carrito al pagar sin sesión | — | `CarritoService.irAPagar` | ⚠️ Se sustituyó por la pendencia + `/cliente/login?volver=/checkout`; el flujo y el resultado son los mismos. |
| Checkout | Resumen, datos del cliente de solo lectura, `refrescarPerfil`, 401 → login | `GET /auth/me` | `features/publico/checkout/checkout.ts` | ✅ |
| Checkout | `confirmarCompra`: pedido de productos + una inscripción por plan, 409 ajusta el carrito, errores parciales | `POST /pedidos`, `POST /inscripciones` | `PedidoService.confirmarCompra`, `ajustarPorConflicto` | ✅ |
| Checkout | Pendencia sin sesión: guarda, va al login y vuelve; se consume al confirmar | — | `CarritoService.irAPagar`, `SesionService.consumirPendencia` | ✅ |
| Checkout | Confirmación con número de pedido | `GET /pedidos/mis-pedidos` | `PedidoService.numeroPedidoCliente` | ✅ |
| Checkout | Efectivo al retirar o transferencia (referencia 4–30), datos de la cuenta con "Copiar"; solo planes → sin forma de pago y botón "Reservar plan y pagar en recepción" | — | `cuenta-transferencia.ts` | ✅ |
| Login | Iniciar sesión; usuario del panel recibe el mismo mensaje | `POST /auth/login` | `features/cliente/login/login.ts` | ✅ |
| Login | Registro con cédula, teléfono, nombre, contraseña y coincidencia; niveles de la API; errores 400 junto al campo | `POST /auth/register`, `/niveles` | `login.ts`, `aplicarErroresServidor` | ✅ |
| Login | Ojo de contraseña, `autocomplete`, `inputmode`, aviso "sesión expiró" | — | `ver-contrasena.ts` | ✅ |
| Login | Vuelve a `?volver=` (solo rutas internas) o al checkout si hay pendencia | — | `destinoSeguro` | ✅ (el parámetro heredado `?origen=` no se usa: las rutas nuevas usan `?volver=`) |
| Mi cuenta | Perfil, planes, rutina vigente con semana por día, imprimir/PDF, notificaciones con "Marcar leída" | `/inscripciones/mis-inscripciones`, `/rutinas/mi-rutina`, `/notificaciones` | `features/cliente/mi-cuenta/mi-cuenta.ts` | ✅ |
| Mi cuenta / Mis pedidos | Cuenta del personal → enlace al panel sin llamar a la API; 403 "vinculada" → mensaje de recepción | — | `aviso-personal.ts`, `textoDeCarga` | ✅ |
| Mis pedidos | Pedidos paginados (10) con número propio, estado, pago y detalle; "Cancelar pedido" con confirmación solo en estado P; planes | `/pedidos/mis-pedidos`, `PATCH /pedidos/:id/cancelar`, `/inscripciones/mis-inscripciones` | `features/cliente/mis-pedidos/mis-pedidos.ts` | ✅ |
| Nutrición | Nutricionista aliado y formulario de solicitud (mensaje `[Nutrición] Motivo: …`, máx. 400) | `/aliados`, `POST /contacto` | `features/cliente/nutricion/nutricion.ts` | ✅ |
| Comunes | Aviso de cookies (cookie `pf_aviso_cookies`, 180 días) | — | `aviso-cookies.ts`, `StorageService.escribirCookie` | ✅ |
| Comunes | Cierre de sesión, estado de sesión y campana en el header, tema, datos del gimnasio en el pie | `/gimnasio` | `publico-layout`, `IdentidadService` (una sola llamada a `/gimnasio`) | ✅ |

## Pruebas agregadas (30 nuevas; total 99)

- `carrito.service.spec.ts`: tope de 20, plan 1, tope por stock, producto sin stock, totales e IVA, `cambiar` a 0, clave y recarga; **checkout**: sin sesión guarda la pendencia y redirige, con sesión va directo, vacío no navega.
- `catalogo.service.spec.ts`: presenta y guarda la copia, usa la caché sin conexión, sin caché devuelve error, 4xx no usa la caché.
- `tarjetas.spec.ts`: `tarjeta-producto` sin stock deshabilita "Agregar", con stock emite, respaldo de imagen.
- `contacto.spec.ts`: inválido no envía; válido envía el cuerpo correcto y limpia.
- `cliente.spec.ts`: `destinoSeguro`, días de la rutina y `ajustarPorConflicto`.

## Calidad

- `npm run lint`: todos los archivos pasan (0 errores).
- `npm test -- --ci`: 12 suites, 99 pruebas, todo en verde.
- `npm run build`: sin errores ni avisos de presupuesto; carga inicial 122 kB transferidos.

## Pendiente

- Verificación manual con backend local (compra de producto y de plan con y sin sesión previa, "Mis pedidos", 360/768/1280 px y dos temas).
- Borrador del formulario de contacto y "ahorro" de planes (ver ⚠️).
