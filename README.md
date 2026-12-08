# Planeta Fitness · Frontend web

Planeta Fitness es el sistema web de un gimnasio. Tiene tres áreas:

- **Sitio público**: inicio, planes, clases, entrenadores, tienda con carrito y checkout.
- **Área del cliente**: inicio de sesión y registro, mi cuenta (planes, rutina, notificaciones), mis pedidos y nutrición.
- **Panel de administración** (por roles: administrador, recepción, entrenador y contabilidad): dashboard, clientes, inscripciones, entradas, caja, ventas, facturas, notas de crédito, productos, inventario, compras, pedidos, rutinas, aliados, mensajes, reportes, personal, usuarios, gimnasio y tablas genéricas.

| | |
|---|---|
| Sitio publicado | https://planeta-fitness-web.onrender.com |
| API (producción) | https://planeta-fitness-api.onrender.com/api/v1 |
| Repositorio del backend | https://github.com/ariel-as/BACKEND-DE-PRUEBA |

## Compras

- **Órdenes de compra**: se crean, se autorizan y se reciben con la tabla de ítems; las devoluciones parciales al proveedor generan una nota de crédito y bajan el saldo pendiente.
- **Cuentas por pagar**: lista las compras recibidas con saldo pendiente por proveedor.
- **Pagos a proveedores**: desde Cuentas por pagar se registra el pago (efectivo o transferencia). Un pago en efectivo sale de la caja y baja el efectivo esperado del turno abierto.

## Interfaz del panel

- **Diálogo de detalle legible**: el detalle de cada registro se muestra en un diálogo organizado por secciones, con los datos en pares etiqueta/valor y las listas (ítems, pagos, movimientos) en tablas.
- **Filtros que se aplican solos**: los filtros y la búsqueda de las tablas se aplican al escribir o al cambiar una opción, sin botón de "Buscar" ni recarga de la página.

## Tecnologías

- **Angular 22** con componentes *standalone*, señales y detección de cambios `OnPush`.
- **Bootstrap 5** y Bootstrap Icons, con un tema claro y uno oscuro (tokens en `src/styles/_tokens.scss`).
- **Jest** (jest-preset-angular) para las pruebas unitarias.
- **ESLint** (angular-eslint, con reglas de accesibilidad en las plantillas).
- **Playwright** para las pruebas de extremo a extremo y las capturas de revisión visual.

## Estructura de carpetas

```
src/
├── app/
│   ├── core/
│   │   ├── api/            Clientes HTTP de la API (un servicio por área, sin lógica de pantalla)
│   │   ├── interceptors/   auth (token JWT), error (sesión vencida y errores) y timeout
│   │   ├── guards/         Acceso por sesión y por rol a /admin y /cliente
│   │   ├── models/         Tipos de la API y del dominio
│   │   └── services/       Sesión, permisos, carrito, tema, menú, caché de catálogos…
│   ├── shared/             Componentes reutilizables: tabla de datos, insignia de estado,
│   │                       formulario y detalle en diálogo, pagos, factura, validadores…
│   ├── layouts/            Plantilla del sitio público y del panel (barra lateral y superior)
│   └── features/
│       ├── publico/        Inicio, tienda, carrito y checkout
│       ├── cliente/        Login, mi cuenta, mis pedidos y nutrición
│       └── admin/          Una carpeta por pantalla del panel (componente + lógica pura + pruebas)
├── environments/           URL de la API para desarrollo y producción
└── styles/                 Tokens de diseño y estilos base
e2e/                        Pruebas de Playwright y script de capturas
```

## Seguridad en el frontend

- **JWT por interceptor**: el token se guarda en `sessionStorage` y el interceptor `auth` lo agrega solo a las peticiones que piden sesión. Un 401 con sesión la cierra y lleva al login de su área.
- **Guards** en las rutas: sin sesión no se entra a `/admin` ni a `/cliente`, y cada pantalla del panel exige su permiso según el rol.
- **Sin `innerHTML`**: todo el contenido se pinta con la interpolación de Angular, que escapa el texto. No se usa `bypassSecurityTrust…`.
- La interfaz oculta lo que el rol no puede hacer, pero la autorización real la valida siempre el backend.
- No hay contraseñas ni secretos en el código: las credenciales de las pruebas e2e se pasan por variables de entorno.

## Cómo correrlo

Requisitos: Node.js 22 o superior y npm.

```bash
npm ci          # instala las dependencias exactas de package-lock.json
npm start       # servidor de desarrollo en http://localhost:4200
```

`npm start` usa `src/environments/environment.development.ts`, que apunta al backend local (`http://localhost:5050/api/v1`). Para usar la API publicada, cambia `apiUrl` en ese archivo o compila en producción, que usa `src/environments/environment.ts`.

## Pruebas

```bash
npm test            # pruebas unitarias con Jest (285 pruebas en 49 archivos)
npm run lint        # ESLint
npm run build       # compilación de producción
npm run e2e         # las 35 pruebas de extremo a extremo con Playwright
npm run e2e:rapido  # solo los flujos 1 a 11 (la batería corta)
```

### Pruebas e2e (35 flujos)

| Módulo | Flujos |
|---|---|
| Sitio público y acceso | 1) el inicio carga planes y productos · 2) `/admin/productos` sin sesión lleva al login · 3) login del administrador · 26) formulario de contacto y mensaje marcado como respondido |
| Productos e inventario | 4) crear un producto y desactivarlo · 21) ajuste de inventario, stock, kárdex y lotes |
| Caja | 5) abrir turno si no hay uno abierto · 20) un gasto baja el efectivo esperado |
| Ventas y facturación | 6) venta de mostrador en efectivo · 18) venta por transferencia con factura · 19) devolución parcial con nota de crédito |
| Compras y proveedores | 7) orden de compra: crear, autorizar y recibir · 10) pago a proveedor desde Cuentas por pagar · 22) devolución parcial al proveedor · 23) pago a proveedor en efectivo que baja la caja |
| Clientes e inscripciones | 12) crear, buscar por cédula, editar y ver historial · 13) inscripción local en efectivo · 14) inscripción por transferencia anulada · 15) renovar y suspender · 16) entradas: ingreso, aforo, salida y aviso sin plan · 17) pase diario |
| Rutinas y portal del cliente | 8) asignar rutina con plantilla · 25) portal del cliente: Mi cuenta, Mi rutina, Mis planes y salida |
| Pedidos web | 24) pedido por transferencia: el ADM lo verifica y entrega, el cliente ve el estado |
| Personal, usuarios y permisos | 28) alta y desactivación de una cuenta REC · 29) REC no ve Compras ni Usuarios y la URL directa lo bloquea |
| Catálogos y reportes | 27) planes, clases y gimnasio (solo lectura) · 30) cada reporte genera y su CSV no está vacío · 31) aliados: cobro de comisión · 33) tablas comodín: filtran y abren su detalle |
| Interfaz | 9) recorrido sin errores de CORS ni 5xx · 11) los filtros se aplican solos · 32) notificaciones · 34) responsive a 390×844 · 35) botones alineados con los campos vecinos |

Además, cada prueba falla si durante el flujo aparece un error de CORS o una respuesta 5xx.

### Cómo correrlas

Las credenciales se pasan solo por variables de entorno (nunca en el código). `E2E_ADMIN_CORREO` y `E2E_ADMIN_CLAVE` son las del administrador; sin ellas se omiten las pruebas que entran al panel. `E2E_REC_CORREO` y `E2E_REC_CLAVE` son opcionales: un usuario de recepción para el flujo 29 (si faltan, la prueba crea uno con la cuenta del administrador).

```bash
# PowerShell
$env:E2E_ADMIN_CORREO = "correo-del-admin"
$env:E2E_ADMIN_CLAVE = "clave-del-admin"
$env:E2E_REC_CORREO = "correo-de-recepcion"   # opcional
$env:E2E_REC_CLAVE = "clave-de-recepcion"     # opcional
npm run e2e          # o: npm run e2e:rapido

# bash
E2E_ADMIN_CORREO="correo-del-admin" E2E_ADMIN_CLAVE="clave-del-admin" npm run e2e
```

Por defecto corren contra el sitio publicado (https://planeta-fitness-web.onrender.com); con `PLAYWRIGHT_BASE_URL` se apuntan a otro servidor (por ejemplo `http://localhost:4200`). `npm run capturas` guarda en `capturas/` las pantallas principales a 390 y 1440 px en tema claro y oscuro.

> **Datos de prueba:** los flujos crean datos reales (clientes, usuarios, productos, movimientos pequeños de $0.01) identificados con correos `e2e+<marca de tiempo>@planetafitness.test` y nombres E2E, para reconocerlos y limpiarlos.
>
> **No compartas `test-results/`** (ni `playwright-report/`): las trazas y capturas de las pruebas guardan las credenciales escritas en el login. Ambas carpetas están en `.gitignore`.

## Despliegue en Render

El sitio se publica como **Static Site** en Render:

| Ajuste | Valor |
|---|---|
| Build command | `npm ci && npm run build` |
| Publish directory | `dist/planeta-fitness-web/browser` |
| Regla de reescritura | origen `/*` → destino `/index.html` (acción *Rewrite*) |

La regla de reescritura hace que las rutas de Angular (por ejemplo `/admin/productos`) funcionen al recargar la página o al abrir un enlace directo.

## Autores

- Lenin Caiza
- Ariel Chango
