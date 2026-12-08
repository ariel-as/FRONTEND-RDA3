# Resultados — Mejora visual (DISENO.md)

Fecha: 2026-12-07. Solo diseño y usabilidad: no cambió ninguna URL, método, parámetro ni cuerpo enviado a la API, ni la lógica de negocio.

## Cambios por pantalla

| Sección | Pantalla o componente | Cambio | Estado |
|---|---|---|---|
| 1 | Sitio público (`publico-layout`) | La cabecera es una cápsula flotante sticky a 12 px del borde, con radio grande, fondo semitransparente con `backdrop-filter: blur` y sombra. Se compacta al bajar y respeta `prefers-reduced-motion`. Tiene scroll-spy que marca la sección visible con `aria-current`. En móvil muestra logo + carrito + menú, y el menú se abre como offcanvas (`role="dialog"`, Esc, foco devuelto, 44 px) | ✅ |
| 2 | Panel (`admin-layout`) | Los grupos del sidebar son acordeones (`button` con `aria-expanded`/`aria-controls` y flecha que gira). Por defecto solo está abierto el grupo de la ruta actual y lo que abre o cierra el usuario se guarda en `localStorage` (`pf_menu_grupos`). En escritorio se colapsa a solo íconos con `title` y `aria-label` (`pf_menu_colapsado`). La opción activa va en amarillo con `aria-current="page"` | ✅ |
| 3 | `tabla-datos` (todas las tablas) | Cabecera sticky con fondo de superficie, filas con más aire, hover sutil y separadores finos. Montos con `tabular-nums`. Fechas en `dd/mm/aaaa` con la hora en gris en la misma celda. Los textos de más de 40 caracteres se cortan con elipsis y llevan `title` | ✅ |
| 3 | `acciones-fila` (todas las filas) | La acción principal va como botón (con ícono) y el resto en un menú «⋯» con íconos, navegable con flechas y Esc. Las peligrosas van al final y en rojo | ✅ |
| 3 | `insignia-estado` | Mismo tamaño en todas las insignias (alto fijo, ancho mínimo), redondeadas, con ícono y fondo tenue | ✅ |
| 3 | Productos | La API no acepta un parámetro de búsqueda (la referencia solo usa `page`, `limit`, `orden` y `estado`), así que la tabla avisa «Buscando en esta página.» | ✅ |
| 4 | Todos los formularios | `EjemplosService` pone un placeholder «Ej.: …» con un ejemplo real (cédula, RUC, teléfono, correo, código del proveedor, lote, contenido, talla, montos, cantidades, etc.) a los campos que no lo tienen, también en los diálogos. La etiqueta se mantiene | ✅ |
| 4 | `campo-formulario` y `formulario-dialogo` | Nueva entrada `info` que pone un ícono ⓘ con tooltip (`app-ayuda-info`): aparece al pasar el puntero y al enfocar, se cierra con Esc y queda enlazado con `aria-describedby` | ✅ |
| 4 | Formulario de producto | Placeholders propios (código `Ej.: PF0112 (déjalo vacío y se genera solo)`, etc.) y ⓘ en Código, Grava IVA, Código del proveedor y Días de alerta | ✅ |
| 5 | Compras: recepción | El costo pactado se muestra como texto de solo lectura. La columna se llama «Lote del fabricante (opcional)», con placeholder `Ej.: L2408-B` y ⓘ. Bajo la tabla: «El número de lote interno se asigna solo y es consecutivo» | ⚠️ `costoUnit` se sigue enviando con el valor pactado (sin editar): la orden del usuario prohíbe cambiar el contrato con la API y la referencia lo envía |
| 6 | Global (`_base.scss`) | Tarjetas con radio de 12 px, borde sutil y sombra leve. Botones con el mismo radio y el ícono a la izquierda. Pestañas con indicador inferior amarillo, sin cajas | ✅ |
| 6 | `page-header` | Título más grande, descripción en gris y migas arriba | ✅ |
| 6 | Dashboard | Las tarjetas de indicadores llevan ícono y número grande con cifras tabulares. Los accesos rápidos son botones-tarjeta (contorno secundario, para dejar un solo primario) | ✅ |
| 6 | Sitio público | Tarjetas de planes, productos y clases a la misma altura, con imagen 4:3 y `object-fit: cover` y el botón al final. Más espacio entre secciones | ✅ |

Contraste: el amarillo solo se usa como relleno con texto oscuro (`#121212`). El tooltip usa el texto del tema sobre el fondo del tema, y la insignia usa texto del cuerpo sobre un tinte del 10 %. Así se cumple en los dos temas.

## Pruebas Jest agregadas
- `core/services/menu-grupos.spec.ts`: `grupoAbierto`.
- `shared/acciones-fila/acciones-fila.spec.ts`: `repartirAcciones` e `iconoAccion`.
- `shared/components/tabla-datos/fecha-tabla.spec.ts`: `fechaTabla`.
- `shared/ejemplos.spec.ts`: `ejemploCampo` y `ponerEjemplo`.
- `features/admin/dashboard/icono-indicador.spec.ts`: `iconoIndicador`.

## Calidad
- `npm run lint`: All files pass linting.
- `npm test -- --ci`: 231 pruebas en verde.
- `npm run build`: sin errores. Aviso: el bundle inicial supera el presupuesto de advertencia (757.87 kB frente a 750 kB; el límite de error es 1 MB).

## e2e contra Render (`https://planeta-fitness-web.onrender.com`, después del despliegue)
9 de 9 pasan (1.7 min): inicio, guardia, login, producto, turno, venta, compra, rutina y consola sin CORS ni 5xx.

Ajuste de selector: en el flujo 4, «Desactivar» pasó al menú «⋯» de la fila. La prueba ahora abre «Más acciones» antes de pulsar el botón y antes de comprobar que quedó deshabilitado. La app no se tocó para eso.
