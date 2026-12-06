# RESULTADOS — BLOQUE A (base del proyecto + núcleo)

Estado general: **listo**. Lo que queda pendiente se marca con ⚠️ y su motivo; casi todo es de los bloques B, C y D.

Stack: Angular 22 (standalone, zoneless, TypeScript estricto, signals), Bootstrap 5.3 y `bootstrap-icons` por npm, Jest 30 con `jest-preset-angular`, ESLint con `angular-eslint`.

## Datos para crear el Render Static Site

| Campo | Valor |
|---|---|
| Build command | `npm ci && npm run build` |
| Publish directory | `dist/planeta-fitness-web/browser` |
| Regla de reescritura | `/*` → `/index.html` (Rewrite) |

La API de producción es `https://planeta-fitness-api.onrender.com/api/v1` (`src/environments/environment.ts`). El build de desarrollo usa `http://localhost:5050/api/v1` (`environment.development.ts`, con `fileReplacements`).

## Tabla de paridad

### A1 — Base

| Pantalla / pieza | Acción de la referencia | Endpoint | Componente o servicio Angular | Estado |
|---|---|---|---|---|
| Proyecto | App Angular con SCSS, rutas y componentes standalone | — | `ng new` (`app.ts`, `app.config.ts`) | ✅ |
| Pruebas | Jest en lugar de Vitest; `test` y `test:cov` | — | `jest.config.ts`, `setup-jest.ts` (entorno zoneless) | ✅ |
| Lint | `ng lint` y regla que prohíbe `bypassSecurityTrust*` | — | `eslint.config.js` (`no-restricted-syntax`) | ✅ |
| Estilos y tokens | Primitivo → semántico → componente; `$primary` amarillo; breakpoints md 768 y lg 1024 | — | `styles/_tokens.scss`, `styles.scss`, `styles/_base.scss` | ✅ |
| Temas | Claro y oscuro con `data-bs-theme`; inicial por `prefers-color-scheme`; se guarda | — | `TemaService`, script anti-parpadeo en `index.html` | ✅ |
| Preferencias del sistema | `prefers-contrast`, `forced-colors`, `prefers-reduced-motion`, foco visible | — | `styles/_base.scss` | ✅ |
| Imágenes y favicon | Copia de `assets/img/**` y del favicon | — | `public/img/**`, `public/favicon.svg` | ✅ |
| Estructura y entornos | `core`, `shared`, `layouts`, `features`; entornos con reemplazo | — | `src/app/**`, `src/environments/` | ✅ |
| Layout público | Logo al inicio, navegación, carrito con contador, tema, pie con datos del gimnasio, salto al contenido | — | `layouts/publico-layout` | ✅ |
| Layout del panel | Sidebar por áreas (offcanvas bajo 1024 px), barra superior, migas | — | `layouts/admin-layout` | ✅ |
| Rutas | Todas con `loadComponent`, pantalla provisional, 404 amigable | — | `app.routes.ts`, `PantallaProvisional`, `NoEncontrado` | ✅ |
| CI | Node LTS, `npm ci`, lint, test y build | — | `.github/workflows/ci.yml` | ✅ |

### A2 — Núcleo

| Pantalla / pieza | Acción de la referencia | Endpoint | Componente o servicio Angular | Estado |
|---|---|---|---|---|
| `config.js` | Timeouts 10 000 / 60 000 / 2 500 ms y `CUENTA_TRANSFERENCIA` | — | `core/config.ts` | ✅ |
| `config.js` | Constantes de URL (`API_BASE_URL`) | — | `environment*.ts` | ✅ |
| `funciones.model.js` | `FUNCIONES_SERVIDOR` y `funcionDisponible` | — | `core/config.ts` | ✅ |
| `storage.model.js` | Claves `pf_token`, `usuario`, `carrito`, `pf_tema`, `pf_servidor_listo`…; token vencido borra la sesión | — | `StorageService` | ✅ |
| `storage.model.js` | Cookies (`escribirCookie`, `leerCookie`) y `ultimaActualizacion` | — | `StorageService.registrarActualizacion` (usa `localStorage`) | ⚠️ El tema ahora va en `localStorage` como pide la guía y no en una cookie. El aviso de cookies y la fecha "Catálogo actualizado" se pasan en el bloque B. |
| `api.model.js` | Cliente con Bearer, timeouts, `ApiError` y mensajes | — | `ApiClient`, `auth`/`timeout`/`error` interceptors | ✅ |
| `api.model.js` | `requiereSesion` sin token falla con 401 sin llamar al servidor | — | `authInterceptor` + `REQUIERE_SESION` | ✅ |
| `api.model.js` | `api.bloquear()` | — | `ApiBloqueoService` + `authInterceptor` | ✅ (se usará desde las pantallas que se bloqueen) |
| `api.model.js` | 401 con sesión: borra sesión, evento de expiración | — | `errorInterceptor` → `SesionService.expirar()` (redirige a `/admin/login` o `/cliente/login` con `?volver=`) | ✅ |
| `api.model.js` | Aviso "despertando" a los 2,5 s y marca `pf_servidor_listo` | — | `timeoutInterceptor`, `AvisoServidorService` | ✅ |
| `admin.model.js` | 20 funciones de `adminModel` | `/admin/resumen`, `/admin/productos`, `/productos`, `/categorias`, `/pedidos`, `/admin/usuarios`, `/admin/tablas/**` | `AdminApi` | ✅ |
| `catalogo.model.js` | Productos, planes, clases, entrenadores, gimnasio, niveles, aliados, contacto | `/productos?limit=100`, `/membresias`, `/clases`, `/entrenadores`, `/gimnasio`, `/niveles`, `/aliados`, `/contacto` | `CatalogoApi` | ⚠️ Devuelve las listas crudas. La presentación (imágenes de `presentacion.model.js`, precio con IVA, `stockVendible`) y la copia sin conexión de IndexedDB van en el bloque B, con las pantallas que las usan. |
| `pedido.model.js` | `misPedidos`, `misInscripciones`, `cancelarPedido` y las llamadas de `confirmarCompra` | `/pedidos`, `/pedidos/mis-pedidos`, `/inscripciones`, `/inscripciones/mis-inscripciones`, `/pedidos/:id/cancelar` | `PedidoApi` | ⚠️ Solo las llamadas HTTP. `confirmarCompra`, `ajustarPorConflicto` y `numeroPedidoCliente` dependen del carrito y se pasan en el bloque B. |
| `carrito.model.js` | Contador del carrito | — | `CarritoService.cantidad` (signal) | ⚠️ Solo el contador. La lógica completa llega en el bloque B. |
| `notificaciones.model.js` | `listar` (normaliza `leida`, `noLeidas`) y `marcarLeida` | `/notificaciones`, `/notificaciones/:id/leida` | `NotificacionesApi` | ✅ |
| `fase2.model.js` | 18 objetos exportados: usuarios, gimnasio, caja, clientes, inscripciones, entradas, ventas, facturas, notas de crédito, inventario, compras, rutinas, aliados, mensajes, asistencia, reportes, membresías admin y planes | `/admin/**` y `/rutinas/mi-rutina` (misma URL, método y cuerpo) | `core/api/fase2.api.ts` (una clase por objeto); `turnoAbierto` en `CajaApi`; `consulta` y `lista` en `api-client.ts` y `api.models.ts` | ✅ |
| `sesion.model.js` | `usuarioActual`, `haySesion`, `codigosRol`, `tieneRol`, `iniciarSesion`, `registrarCliente`, `refrescarPerfil`, `cerrarSesion`, pendencias | `/auth/login`, `/auth/register`, `/auth/me` | `SesionService` (`usuario()` es un signal) + `SesionApi` | ✅ |
| `permisos.model.js` | `esAdm`, `puede` (grupo, concreto, comodines; ADM pasa) | — | `PermisosService` | ✅ |
| `menu.model.js` | 6 grupos, 23 entradas con los mismos textos y permisos, `INICIO_PANEL`, `menuVisible` | — | `MenuService` (rutas Angular) | ✅ |
| `identidad.js` / `gimnasio-publico.controller.js` | Nombre, dirección, correo y teléfono del gimnasio en el pie | `/gimnasio` | `IdentidadService` | ✅ (los colores de Tailwind se reemplazaron por los tokens) |
| Guards | Sesión de cliente, rol del panel y permiso por pantalla | — | `clienteGuard`, `panelGuard`, `permisoGuard` (con el comentario de que solo son interfaz) | ✅ |
| Errores | `ErrorHandler` global con registro JSON y mensaje amigable; el interceptor registra 5xx y errores de red | — | `core/error-handler.ts` | ✅ |
| `servidor.view.js` | Aviso "Conectando con el servidor" | — | `AvisoServidor` | ✅ |
| `campana.controller.js` / `campana.view.js` | Campana con contador, panel, "Marcar leída", Esc, clic fuera | `/notificaciones` | `Campana` (en los dos layouts) | ✅ |
| `combobox.controller.js` | Combobox accesible con buscador | — | `ComboboxBusqueda` (Reactive Forms) | ✅ |
| `dialogo.controller.js` | Confirmar con diálogo | — | `DialogoService` + `DialogoConfirmacion` (`<dialog>` nativo) | ⚠️ Solo la confirmación. Los diálogos con formulario se arman en los bloques C y D con `campo-formulario`. |
| `validacion.controller.js` | Cédula, teléfono, nombre, contraseña, coincidencia, mensajes y resumen de errores | — | `shared/validators.ts`, `CampoFormulario`, `ResumenErroresFormulario` | ⚠️ Los validadores son de Reactive Forms. No se pasan `construirValidador` ni los borradores de formulario (`activarBorrador`) porque trabajan sobre el DOM; los borradores se retoman en el bloque B si las pantallas los necesitan. |
| `insignia-estado` | Todos los estados de la referencia | — | `InsigniaEstado` + `shared/estados.ts` | ✅ (lotes D/A/B/C con los dos casos de C; compras, pedidos —panel y cliente—, ventas, facturas, notas de crédito, inscripciones, productos, mensajes, clases, planes, servicios y personal) |
| Componentes compartidos | `page-header`, `boton-accion`, `mensaje` + `MensajesService`, `tabla-datos`, `campo-formulario`, `estado-vacio`, `selector-tema`, `resumen-errores-formulario` | — | `shared/components/**` | ✅ |

Notas sobre la comparación con la referencia:

- Los permisos de las rutas del panel salen de `MenuService`; así hay una sola fuente, como en `menu.model.js`.
- "Cierres de caja" apunta a `/admin/caja` con el fragmento `#cierres`, igual que la referencia (`caja.html#cierres`).
- No se encontró ningún error de la referencia que corregir en este bloque.

## Pruebas agregadas (75 pruebas, 7 archivos)

- `app.spec.ts`: la app se crea con sus regiones globales.
- `app.routes.spec.ts`: las rutas incluyen `admin/productos` y `checkout`, las 22 pantallas del panel, las de cliente y el `**`; todas son lazy; los guards y los permisos de menú están aplicados.
- `core/interceptors/interceptors.spec.ts`:
  - el Bearer se agrega solo si hay token;
  - la ruta que exige sesión sin token falla con 401 sin salir a la red;
  - los mensajes de 401, 403, 404, 429, 500 y 503, el de red y el de timeout coinciden con la referencia;
  - el 401 con sesión borra la sesión y redirige a `/admin/login` o `/cliente/login` con `?volver=`;
  - el timeout es de 60 s la primera vez y de 10 s después;
  - el aviso de "despertando" sale a los 2,5 s y se marca `pf_servidor_listo`.
- `core/guards/guards.spec.ts`: sin sesión redirigen; sin permiso redirigen con el mensaje; con permiso (y ADM) dejan pasar.
- `core/services/servicios.spec.ts`:
  - `SesionService`: login guarda el token y el usuario, logout los borra, rechaza el rol equivocado, mensaje del servidor, `refrescarPerfil` y pendencias;
  - `PermisosService.puede`: ADM, grupo, concretos, comodines, lista y sin permisos del servidor;
  - `TemaService`: cambia, aplica y guarda;
  - `MenuService`: filtra por rol y tiene las 23 entradas.
- `shared/validators.spec.ts`: cédula, RUC, correo, teléfono, montos, enteros, fechas, coincidencia y mensajes.
- `shared/components/componentes.spec.ts`: `boton-accion` (estado de carga y sin doble envío), `page-header`, `mensaje`, `dialogo-confirmacion`, `insignia-estado` (todos los estados), `estado-vacio`, `aviso-servidor`, `selector-tema`, `tabla-datos` (paginación, orden, debounce de 300 ms, skeleton, vacío, tarjetas), `combobox-busqueda`, `campo-formulario` y `resumen-errores-formulario`.

## Resultado de calidad

- `npm run lint`: **0 errores**, 0 advertencias ("All files pass linting").
- `npm test -- --ci`: **7 suites, 75 pruebas, todas en verde**.
- `npm run build`: **sin errores ni advertencias**. Bundle inicial de 622 kB sin comprimir (117 kB transferidos). La mayor parte es el CSS de Bootstrap. Se subió el aviso de presupuesto a 750 kB (el error sigue en 1 MB).

## Pendiente para los siguientes bloques

- Bloque B: presentación del catálogo, copia sin conexión (IndexedDB), carrito completo, `confirmarCompra`, aviso de cookies y fecha de actualización, y los borradores de formulario si hacen falta.
- Bloques C y D: las pantallas reales de cada ruta provisional y los diálogos con formulario.
- Las pruebas de accesibilidad con axe o Lighthouse quedan para el bloque EXTRA.
