# Resultados — Diseño 3 (ajustes visuales finales)

Solo diseño: no se cambió la lógica de negocio ni el contrato con la API. Se usan los mismos tokens y los dos temas.

## A. Correcciones puntuales
| # | Pedido | Hecho | Estado |
|---|---|---|---|
| 1 | Hero a todo el ancho | `.pf-hero` de borde a borde (sin esquinas), foto con `object-fit: cover`, 80vh en escritorio (72svh en móvil), capa degradada, texto centrado y la cápsula flotando encima | ✅ |
| 2 | Ir al sitio / Ir al panel | Panel: "Ir al sitio" (casa) en la barra superior y en el sidebar, lleva a `/` sin cerrar sesión, para cualquier rol. Sitio: el menú del personal muestra "Ir al panel" (escritorio y móvil) | ✅ |
| 3 | "Elegir plan" no destacado | Clase `pf-btn-contorno`: texto `--color-texto` y borde `--color-borde` de 2 px (≥ 3:1 en los dos temas), relleno amarillo al pasar el puntero | ✅ |
| 4 | Ojo nativo de la contraseña | `::-ms-reveal` y `::-ms-clear` ocultos para todos los `input[type=password]` | ✅ |
| 5 | Errores solo tras tocar o enviar | `campo-formulario` y `formulario-dialogo` muestran el error solo con `touched` (enviar marca todo como tocado). El autocompletado ya no los dispara al cargar | ✅ |
| 6 | "Contraseña *" fuera de la tarjeta | Causa: el `legend` flota (reboot de Bootstrap) y `app-campo-formulario` era en línea. Ahora es bloque con `clear: both`. Verificado en captura | ✅ |
| 7 | Navegación que se traba | Enlaces sin transición; al hacer clic la sección queda activa al instante y el scroll-spy se pausa hasta `scrollend` (respaldo de 1,5 s). Desplazamiento suave solo sin `prefers-reduced-motion` (reboot de Bootstrap y regla global) | ✅ |
| 8 | Ayudas duplicadas | Contacto: el ejemplo va en el placeholder (`Ej.: María Pérez`, `nombre@correo.com`, `0991234567`) y la ayuda ya no lo repite | ✅ |

## B. Pantallas de acceso
- `/cliente/login`: logo, título y subtítulo centrados; "Iniciar sesión" y "Crear cuenta" lado a lado en escritorio con el mismo alto; en móvil, pestañas "Ingresar / Crear cuenta" (con `#registro` se abre la de crear cuenta); registro en secciones "Tus datos" y "Tu contraseña"; botones a todo el ancho. ✅
- `/admin/login`: dividido; a la izquierda la foto del gimnasio con capa oscura, el logo y el lema; a la derecha el formulario. En móvil solo el formulario con el logo. Botón a todo el ancho y "Volver al sitio" con ícono. ✅

## C. Sitio público
- Encabezados uniformes (`pf-encabezado`): antetítulo en mayúsculas (amarillo en oscuro, ámbar oscuro en claro, nunca amarillo sobre claro), título grande, descripción breve y línea de acento. Secciones con el mismo relleno (`pf-seccion`), sin el hueco antes del pie. ✅
- Tarjetas de producto: imagen 1:1 con zoom leve, categoría y "Quedan N"/"Agotado" sobre la imagen, descripción a 2 líneas, tallas en chips (si el producto trae `tallas`/`talla`), precio grande con "IVA incluido" al lado, "Agregar" con ícono, sombra sutil. ✅
- Rutinas: tarjeta por nivel con ícono, color de acento (además de la insignia de texto "Nivel 1/2/3"), lista con viñetas; los planes con rutina pasan a chips con el botón "Ver planes". ✅
- Servicios: ícono sobre la imagen, capa al pasar el puntero y "Ver más" a su sección. ✅
- Contacto: 2 columnas en escritorio (tarjeta con dirección, teléfono `tel:`, correo `mailto:` y horario con íconos; formulario a la derecha); "Enviar mensaje" a todo el ancho en móvil. ✅
- Pie: siempre de la familia oscura (`data-bs-theme="dark"`, fondo `#121212`), línea superior de acento, mismo ancho que las secciones, columnas con íconos, enlaces sin subrayado (subrayado al pasar), logo más grande con el lema, © y "Catálogo actualizado" en la franja inferior en gris tenue. ✅
- Extra: los botones `btn-outline-secondary` ("Ingresar", "Reintentar carga", "Solicitar información") tenían aspecto de deshabilitados; ahora usan texto y borde del tema.

## Pruebas agregadas
- `tarjetas.spec.ts`: tallas en chips (con y sin tallas) y `destinoServicio` (ícono y sección de cada servicio).

## Verificación
- `npm run lint`: All files pass linting.
- `npm test -- --ci`: 44 suites, 241 pruebas en verde.
- `npm run build`: sin errores. Aviso de presupuesto ya existente: bundle inicial 765.13 kB frente a 750 kB (límite de error 1 MB).
- `npm run capturas` (local, build de producción en el puerto 4300) a 390 y 1440 px en los dos temas: inicio, login del cliente y del panel. Revisión y una ronda de correcciones (etiqueta de contraseña, columnas del pie que cortaban el correo, contorno secundario tenue). Desde `localhost` la API de Render rechaza el origen (CORS), así que las tarjetas con datos no se vieron en local; las capturas del panel no se tomaron por lo mismo.
- `npm run e2e`: ver abajo.
- Después de publicar en Render: `npm run capturas` contra producción, 4 de 4 (incluye panel y tarjetas con datos reales: planes, tienda con categoría sobre la imagen, rutinas por nivel con chips de planes, servicios con ícono y "Ver más", contacto en 2 columnas y pie integrado).
- `npm run e2e` contra Render: 9 de 9 en verde, sin cambios en las pruebas.
