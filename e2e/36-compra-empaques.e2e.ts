import { abrir, accionFila, crearProductoE2E, dialogo, dialogoNombrado, entrarAlPanel, expect, filaPorId, marca, test } from './fixtures';

test('36) compra por empaque: catálogo con factor 12 y sueltas, 2 empaques + 3 y recibir 27', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  const nombre = await crearProductoE2E(page);

  // Catálogo de un proveedor sembrado: se agrega el producto de prueba y se configura el empaque.
  await abrir(page, '/admin/compras');
  await page.getByRole('tab', { name: 'Proveedores' }).click();
  const proveedores = page.getByRole('table', { name: 'Proveedores' });
  const proveedor = filaPorId(proveedores, '1793184527001'); // Importadora Andina de Suplementos
  // La fila ya pintada con sus acciones: la tabla terminó de cargar.
  await expect(proveedor.getByRole('button', { name: /^Más acciones/ })).toBeVisible({ timeout: 60_000 });
  await accionFila(proveedor, /^Productos que vende/);
  const seccion = page.locator('#catalogo-proveedor');
  const titulo = seccion.getByRole('heading', { name: /^Productos que vende/ });
  await expect(titulo).not.toHaveText(/Productos que vende \d+$/, { timeout: 30_000 });
  const proveedorNombre = (await titulo.innerText()).replace('Productos que vende', '').trim();

  const url = new URL(page.url());
  const rutaCatalogo = url.pathname + url.search;

  await seccion.getByRole('button', { name: 'Agregar producto' }).click();
  const alta = dialogoNombrado(page, /^Agregar producto al catálogo/);
  await alta.getByRole('combobox', { name: /^Producto/ }).fill(nombre);
  await page.getByRole('listbox').getByRole('option').filter({ hasText: nombre }).first().click();
  await alta.locator('#fd-costoUnit').fill('0.50');
  await alta.getByRole('button', { name: 'Agregar' }).click();
  await expect(seccion.getByText('Producto agregado al catálogo.')).toBeVisible({ timeout: 30_000 });

  const fila = seccion.getByRole('row').filter({ hasText: nombre });
  await expect(fila).toBeVisible({ timeout: 30_000 });
  // El menú «⋯» se cierra al desplazar la página: la fila se centra antes de abrirlo.
  await fila.evaluate((f) => f.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await accionFila(fila, `Editar ${nombre}`);
  const d = dialogoNombrado(page, `Editar ${nombre} en el catálogo`);
  await expect(d.locator('#fd-costoEmpaque')).toHaveCount(0);
  await d.locator('#fd-unidadesEmpaque').fill('12');
  await d.locator('#fd-nombreEmpaque').fill('Caja');
  await d.getByRole('switch', { name: 'Acepta unidades sueltas' }).or(d.getByRole('checkbox', { name: 'Acepta unidades sueltas' })).check();
  await expect(d.locator('#fd-costoEmpaque')).toHaveValue('6');
  const guardado = page.waitForResponse((r) => r.request().method() === 'PUT' && /\/admin\/proveedores\/[^/]+\/productos\//.test(r.url()));
  await d.getByRole('button', { name: 'Guardar' }).click();
  const put = await guardado;
  expect(put.ok(), `PUT del catálogo respondió ${put.status()}`).toBeTruthy();
  expect(put.request().postDataJSON()).toMatchObject({ unidadesEmpaque: 12, nombreEmpaque: 'Caja', permiteSueltas: 'S' });
  await expect(d).toBeHidden();

  // Orden de 2 cajas + 3 sueltas.
  await page.getByRole('tab', { name: 'Órdenes de compra' }).click();
  await page.getByRole('button', { name: 'Nueva orden de compra' }).click();
  await page.getByRole('combobox', { name: 'Proveedor', exact: true }).click();
  await page.getByRole('listbox').getByRole('option').filter({ hasText: proveedorNombre }).first().click();
  const catalogo = page.getByRole('combobox', { name: 'Agregar producto del catálogo' });
  await catalogo.fill(nombre);
  await page.getByRole('listbox').getByRole('option').filter({ hasText: nombre }).first().click();
  await page.getByRole('spinbutton', { name: `Cajas de ${nombre}` }).fill('2');
  await page.getByRole('spinbutton', { name: `Unidades sueltas de ${nombre}` }).fill('3');
  await expect(page.getByText('2 cajas + 3 sueltas = 27 unidades')).toBeVisible();

  const creada = page.waitForResponse((r) => r.request().method() === 'POST' && /\/admin\/compras\/?(\?.*)?$/.test(r.url()));
  await page.getByRole('button', { name: 'Crear orden' }).click();
  const resp = await creada;
  expect(resp.ok(), `POST /admin/compras respondió ${resp.status()}`).toBeTruthy();
  expect(resp.request().postDataJSON().items).toEqual([{ productoId: expect.any(String), cantidad: 27 }]);
  const cuerpo = (await resp.json()) as { data?: { id?: unknown }; id?: unknown };
  const id = String(cuerpo.data?.id ?? cuerpo.id ?? '');
  expect(id, 'Número de la orden creada').not.toBe('');

  await page.getByRole('button', { name: `Autorizar la orden ${id}`, exact: true }).click();
  await dialogo(page).getByRole('button', { name: 'Autorizar' }).click();
  await page.getByRole('button', { name: `Recibir mercadería de la orden ${id}`, exact: true }).click();
  const panel = page.locator('#panel-recepcion');
  await expect(panel.getByText('(2 cajas de 12 + 3 sueltas)').first()).toBeVisible({ timeout: 30_000 });
  await expect(panel.locator('#rec-cantidad-0')).toHaveValue('27');
  const futura = new Date(Date.now() + 180 * 86_400_000).toISOString().slice(0, 10);
  for (const f of await panel.locator('input[type="date"]').all()) await f.fill(futura);
  await panel.getByRole('textbox', { name: 'Observación' }).fill(`E2E empaques ${marca()}`);
  await panel.getByRole('button', { name: 'Registrar recepción' }).click();
  await dialogo(page).getByRole('button', { name: 'Registrar recepción' }).click();
  await expect(page.getByText(`Recepción registrada en la orden ${id}.`)).toBeVisible({ timeout: 30_000 });

  // El producto nuevo no tenía stock: queda en 27 (columna «Stock» del catálogo del proveedor).
  await abrir(page, rutaCatalogo);
  await expect(fila.locator('td').nth(4)).toHaveText(/^\s*27\s*$/, { timeout: 60_000 });
});
