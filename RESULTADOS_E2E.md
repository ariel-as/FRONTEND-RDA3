# Resultados de las pruebas e2e (Playwright)

Fecha: 2026-12-07 · Navegador: Chromium (Playwright 1.65.2) · URL: `https://planeta-fitness-web.onrender.com` (por defecto).

## Cómo se corren

```bash
npx playwright install chromium   # una sola vez
# Credenciales solo por variables de entorno (nunca en el código):
E2E_ADMIN_CORREO=... E2E_ADMIN_CLAVE=... npm run e2e
# Opcionales: PLAYWRIGHT_BASE_URL=http://localhost:4200  E2E_CLIENTE_CEDULA=<cédula para el flujo 8>
```

- Carpeta `e2e/`, un archivo por flujo (`*.e2e.ts`), en serie (`workers: 1`) y en orden: el 05 abre el turno que usa el 06.
- Primera carga con espera de hasta 90 s (Render dormido); 180 s por prueba.
- No va en el CI (`ci.yml` sigue con lint, jest y build). Jest no recoge los `*.e2e.ts`.
- `e2e/fixtures.ts` tiene un vigía automático (flujo 9) que hace fallar **cualquier** prueba si hubo errores de CORS en consola, peticiones bloqueadas o respuestas HTTP 5xx.
- Si faltan las credenciales, los flujos con sesión se omiten.

## Resultado de la corrida final

| # | Flujo | Resultado |
|---|-------|-----------|
| 1 | El inicio carga planes y productos | ✅ Pasa |
| 2 | `/admin/productos` sin sesión lleva al login | ✅ Pasa |
| 3 | Login admin | ✅ Pasa |
| 4 | Crear un producto y desactivarlo | ❌ **Falla (app/servidor)** |
| 5 | Abrir turno si no hay uno abierto | ✅ Pasa |
| 6 | Venta de mostrador en efectivo | ✅ Pasa |
| 7 | Orden de compra: crear, autorizar y recibir con la tabla | ✅ Pasa |
| 8 | Asignar rutina con plantilla a cliente con plan vigente | ⏭️ Omitida en la corrida final (✅ pasó en la corrida anterior) |
| 9 | Sin errores de CORS ni 500 en consola | ✅ Pasa (y el vigía no marcó nada en ningún otro flujo) |

Total de la corrida final: 7 pasan, 1 falla, 1 omitida (1,2 min).

## Fallos anotados (no se corrigió la app)

### Flujo 4: crear producto
Con el formulario «Nuevo producto» llenado solo con lo obligatorio (nombre, primera categoría de la lista, precio sin IVA 1.50; el resto con sus valores por defecto), al pulsar «Crear producto» el servidor rechaza el alta y el formulario muestra:

> Los datos enviados no cumplen con el modelo de la base de datos.

El formulario no marca ningún campo en el cliente, así que el usuario no sabe qué corregir. Puede ser que el cuerpo que arma `cuerpoProducto` no cumpla lo que espera la API (p. ej. algún campo opcional enviado como `null`/vacío o el código autogenerado) o una validación del backend. No se llegó a desactivar el producto, porque la prueba se detiene antes. Hay que revisarlo en la app o en la API.

Aparte, durante la depuración se vio que el formulario se reinicia cuando llegan las categorías: lo escrito antes se borra («Nombre: Este campo es obligatorio»). La prueba ahora espera a que carguen antes de llenar, pero un usuario rápido también puede perder lo que escribió.

### Flujo 8: rutina (omitida en la corrida final)
En la corrida anterior el flujo pasó: el cliente quedó con la rutina asignada desde la plantilla («Rutina asignada.»). En la corrida final se omitió porque ningún cliente con inscripción activa cumplía las condiciones (plan vigente que incluya rutina y **sin** rutina vigente): el que había ya la tiene. No es un fallo de la app sino de los datos. Para repetirlo hace falta otro cliente en esas condiciones (se puede indicar con `E2E_CLIENTE_CEDULA`).

## Notas
- Las pruebas escriben datos reales en el despliegue: productos `E2E Producto <timestamp>`, ventas en efectivo, órdenes de compra recibidas (suben stock), un turno de caja abierto y una rutina asignada.
- Los informes (`playwright-report/`, `test-results/`) están en `.gitignore`; las trazas pueden contener el correo de acceso, así que no se suben.
