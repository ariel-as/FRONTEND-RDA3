# Resultados de las pruebas e2e (Playwright)

Fecha: 2026-12-07 · Navegador: Chromium (Playwright 1.65.2) · URL: `https://planeta-fitness-web.onrender.com` (por defecto).

## Cómo se corren

```bash
npx playwright install chromium   # una sola vez
# Credenciales solo por variables de entorno (nunca en el código):
E2E_ADMIN_CORREO=... E2E_ADMIN_CLAVE=... npm run e2e
# Opcional: PLAYWRIGHT_BASE_URL=http://localhost:4200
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
| 4 | Crear un producto y desactivarlo | ✅ Pasa |
| 5 | Abrir turno si no hay uno abierto | ✅ Pasa |
| 6 | Venta de mostrador en efectivo | ✅ Pasa |
| 7 | Orden de compra: crear, autorizar y recibir con la tabla | ✅ Pasa |
| 8 | Asignar rutina con plantilla a cliente con plan vigente | ✅ Pasa |
| 9 | Sin errores de CORS ni 500 en consola | ✅ Pasa (y el vigía no marcó nada en ningún otro flujo) |

Total de la corrida final: 9 pasan, 0 fallan, 0 omitidas (54 s).

## Correcciones desde la corrida anterior

### Flujo 4: crear producto (antes fallaba)
- Causa: `POST /productos` exige `stockMin` (en la base es `Int` obligatorio y el backend no pone valor por defecto al crear). Ahora `cuerpoProducto` y `cuerpoCatalogo` envían `stockMin: 0` cuando el campo está vacío (con prueba Jest).
- El formulario ya no se reinicia cuando llegan las categorías: solo un cambio de modo o de producto lo reinicia, así que no se pierde lo escrito.
- Ajustes de la prueba: tras crear, el formulario queda abierto y limpio con «Producto creado.» (antes esperaba que se cerrara); y como el listado se pagina en el servidor y la búsqueda solo filtra la página actual, la prueba recorre las páginas hasta encontrar el producto nuevo.

### Flujo 8: rutina (antes omitido por falta de datos)
Ahora prepara su propio cliente, sin `E2E_CLIENTE_CEDULA`: crea un cliente con una cédula válida generada (nivel Principiante), le registra y cobra en efectivo una inscripción de un plan activo que incluye rutina (se elige de `GET /admin/membresias`) y luego le asigna la rutina con la plantilla del nivel.

## Notas
- Las pruebas escriben datos reales en el despliegue: productos `E2E Producto <timestamp>`, ventas en efectivo, órdenes de compra recibidas (suben stock), un turno de caja abierto y, en cada corrida, un cliente nuevo («Prueba Etoe …») con una inscripción cobrada en efectivo y una rutina asignada.
- Los informes (`playwright-report/`, `test-results/`) están en `.gitignore`; las trazas pueden contener el correo de acceso, así que no se suben.
