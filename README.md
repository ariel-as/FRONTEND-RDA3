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
npm test        # pruebas unitarias con Jest
npm run lint    # ESLint
npm run build   # compilación de producción
npm run e2e     # pruebas de extremo a extremo con Playwright
```

Las pruebas e2e que entran al panel necesitan un usuario administrador, que se pasa por variables de entorno (nunca en el código):

```bash
# PowerShell
$env:E2E_ADMIN_CORREO = "correo-del-admin"
$env:E2E_ADMIN_CLAVE = "clave-del-admin"
npm run e2e

# bash
E2E_ADMIN_CORREO="correo-del-admin" E2E_ADMIN_CLAVE="clave-del-admin" npm run e2e
```

Por defecto corren contra el sitio publicado; con `PLAYWRIGHT_BASE_URL` se apuntan a otro servidor (por ejemplo `http://localhost:4200`). `npm run capturas` guarda en `capturas/` las pantallas principales a 390 y 1440 px en tema claro y oscuro.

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
