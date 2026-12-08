# Resultados — Diseño 2 (DISENO_2.md)

Fecha: 2026-12-07. Solo diseño y usabilidad: no cambió ninguna URL, método, parámetro ni cuerpo enviado a la API, ni la lógica de negocio.

## 1. Errores conocidos del RDA 2

| # | Error | Estado o corrección |
|---|---|---|
| 1 | Tarjetas de planes aplastadas | Corregido. Planes, entrenadores y servicios usan `row-cols-1 row-cols-md-2 row-cols-lg-3` (1 / 2 / 3 columnas). Productos usan `row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-4`: con el contenedor de 1200 px ninguna tarjeta baja de ~280 px |
| 2 | Categorías de la tienda como texto suelto | Corregido. Cada categoría tiene un encabezado en banda con ícono propio, nombre en mayúsculas, cantidad de productos y borde izquierdo amarillo. Hay 3,5 rem entre categorías y 1,5 rem entre productos. Arriba va una barra de chips («Todas», una por categoría) fija bajo la cabecera, que filtra, marca el chip activo con `aria-pressed` y se recuerda en la sesión |
| 3 | Cabecera desalineada | Corregido. La cápsula mide lo mismo que el contenido del `.container` en cada punto de ruptura (516 / 696 / 960 / 1176 px), y el contenedor ya no crece a 1400 px. El logo, el menú y los botones van centrados en vertical con alto mínimo de 44 px |
| 4 | Selects blancos sobre fondo oscuro | Corregido. `form-control` y `form-select` (y sus `option`) usan la superficie y el texto del tema. En oscuro la flecha del select es clara y lleva `color-scheme: dark`. El foco es amarillo (borde + halo), además del contorno global |
| 5 | Tipografía inconsistente | Corregido. Los títulos de sección del panel (`h2.h5`, `h2.h6` y los `h2` dentro de tarjetas o secciones) comparten tamaño 1.1 rem y peso 600 en todas las pantallas, «Cierre semanal» incluido |
| 6 | Botones duplicados «Volver» y «Cerrar» | ✅ Los diálogos de detalle y factura tienen un solo «Cerrar» (Esc también cierra). Los formularios tienen solo «Cancelar». Los «Volver» que quedan son enlaces de navegación fuera de diálogos |
| 7 | «Procesando» infinito | ✅ Lo cubre `timeoutInterceptor`: 60 s en la primera petición y 10 s en las demás. El error vuelve al botón con un mensaje y lo deja en su estado normal |
| 8 | Precios confusos | ✅ La tienda, el carrito, el checkout y la venta de mostrador muestran el precio con IVA (`precioConIva`). El checkout ahora agrega «Precios con IVA incluido.» bajo el total |
| 9 | Imágenes de distinta altura | ✅ Todas en 4:3 con `object-fit: cover`. Los productos caían a `generico.svg`, y ahora la tarjeta de plan también lo hace si la foto falla |
| 10 | Datos del gimnasio en el pie | Corregido. El pie de todas las páginas públicas tiene columnas: gimnasio, secciones, **horario** (nuevo, del API o con valores por defecto), accesos y contacto |
| 11 | Estados con letras sueltas | ✅ `insignia-estado` muestra siempre el nombre del estado. El lote C tiene dos textos: «Caducado – pendiente de baja» o el de sin unidades |
| 12 | Foco tras un error | ✅ El resumen de errores pone el foco en el primer campo con error |
| 13 | Amarillo como texto en tema claro | ✅ En tema claro, los enlaces y los avisos usan ámbar oscuro (`#7a4e00`). El amarillo solo aparece como relleno con texto `#121212` (botón primario, chip activo, cinta «Más elegido», ícono de categoría) |

## 2. Mejoras

- **Hero:** la foto va a opacidad completa bajo una capa oscura degradada (55 % → 88 %), así que el texto se lee siempre.
- **Secciones alternas:** Tienda, Rutinas y Contacto llevan una banda de superficie de ancho completo que se alterna con el fondo.
- **Planes:**
  - el plan recomendado lleva borde amarillo, la cinta «Más elegido» y el único botón primario. El recomendado es el que el servidor marque o, si no marca ninguno, el del medio por precio;
  - los demás planes tienen el botón con contorno;
  - el precio va grande (2,5 rem) y los beneficios con ícono ✓.
- **Productos:** la categoría va como etiqueta pequeña y aparece «Quedan N» cuando el stock es de 5 o menos. El botón «Agregar» ocupa todo el ancho.
- **Pie:** organizado en columnas.
- **Checkout:**
  - pasos visibles Carrito → Datos y pago → Confirmación, con `aria-current="step"` y ✓ en los completados;
  - en escritorio, el resumen queda fijo (sticky) a la derecha;
  - totales alineados con cifras tabulares.
- **Toasts:** arriba a la derecha, con borde lateral de color, ícono y sombra. Éxito en verde y error en rojo. La entrada dura 180 ms y respeta `prefers-reduced-motion`.
- **Formularios largos:**
  - en el producto, las secciones (`fieldset` + `legend`) tienen título uniforme y la barra Cancelar/Guardar queda fija abajo;
  - los diálogos de formulario con más de 6 campos (cliente, plan y otros) pasan a 2 columnas en escritorio y 1 en móvil, con los grupos y los textareas a todo el ancho y las acciones fijas abajo.
- **Microinteracciones:**
  - transiciones de 150–180 ms en botones, enlaces, tarjetas y campos;
  - las tarjetas de plan y de producto se elevan al pasar el puntero, salvo con `prefers-reduced-motion`.
- **Estados vacíos y skeletons:** ✅ ya tenían ícono, mensaje y acción, y skeleton en tablas y catálogo.
- ✅ **Gráfico de ventas de la semana en el dashboard** (solo con `reportes:todos`): usa `GET /admin/reportes/ventas?desde&hasta` (mismo `ReportesApi.ver` y formato `data.porDia` que Reportes) y suma local y web por día. Cada barra horizontal lleva el día escrito, el monto y la cantidad de ventas, así que no depende solo del color. Muestra skeleton al cargar, estado vacío con acción si no hay ventas y mensaje si hay error. Prueba: `dashboard/ventas-semana.spec.ts`.

## 3. Capturas
- `npm run capturas` (`playwright.capturas.config.ts` + `e2e/capturas.shot.ts`) usa `PLAYWRIGHT_BASE_URL` (por defecto Render) y las credenciales `E2E_ADMIN_*`.
- Toma capturas a 390 px y 1440 px, en tema oscuro y claro, de:
  - inicio;
  - checkout;
  - login del panel;
  - dashboard;
  - productos;
  - ventas;
  - compras y su recepción;
  - inventario;
  - inscripciones.
- Las guarda en `capturas/`, que está en `.gitignore`.

## Pruebas Jest agregadas
- `features/publico/tienda/categorias.spec.ts`: `iconoCategoria`, `anclaCategoria`, `textoStockBajo` y `planRecomendado`.

## Calidad
- `npm run lint`: All files pass linting.
- `npm test -- --ci`: 235 pruebas en verde (43 suites).
- `npm run build`: sin errores. Aviso de presupuesto: bundle inicial de 762.64 kB frente a 750 kB (el límite de error es 1 MB).

### Revisión de las capturas (2 rondas) y correcciones
- **Ronda 1:** en la captura de página completa, las imágenes diferidas salían en blanco. Ahora el script recorre la página antes de capturar.
- **Ronda 1:** en tema claro, los botones `btn-outline-primary` («Proveedores», «Generar factura», «Filtrar», «Ir a pedidos») tenían texto amarillo sobre blanco, lo que incumplía el punto 13. Ahora usan texto y borde en ámbar oscuro, y al pasar el puntero se rellenan de amarillo con texto oscuro.
- **Ronda 1:** en móvil, la barra superior del panel se apilaba en 3 filas. Ahora el nombre del usuario se oculta bajo 768 px y «Cerrar sesión» queda solo como ícono (con su texto accesible): ocupa una sola fila.
- **Ronda 1:** los accesos rápidos del dashboard tenían anchos desiguales. Ahora van en una rejilla `auto-fill` (2 columnas iguales en móvil), y la tercera alerta de inventario ocupa todo el ancho.
- **Ronda 2:** el dashboard a 390 px queda con la barra en una fila, los accesos parejos y los botones de contorno legibles.

## e2e contra Render (después del despliegue)
9 de 9 pasan (1.1 min). No hizo falta ajustar ningún selector.
