import { entrarAlPanel, expect, test, type Locator, type Page } from './fixtures';

test.use({ viewport: { width: 1280, height: 800 } });

/** El botón empieza y mide lo mismo que el campo de al lado (±2 px), haya o no ayuda debajo. */
async function alineados(boton: Locator, campo: Locator, pantalla: string): Promise<void> {
  await expect(boton).toBeVisible({ timeout: 60_000 });
  await expect(campo).toBeVisible();
  const b = await boton.boundingBox();
  const c = await campo.boundingBox();
  expect(b, `${pantalla}: caja del botón`).not.toBeNull();
  expect(c, `${pantalla}: caja del campo`).not.toBeNull();
  expect(Math.abs(b!.y - c!.y), `${pantalla}: mismo borde superior`).toBeLessThanOrEqual(2);
  expect(Math.abs(b!.height - c!.height), `${pantalla}: misma altura`).toBeLessThanOrEqual(2);
  expect(b!.height, `${pantalla}: 44 px mínimo`).toBeGreaterThanOrEqual(43);
}

async function irA(page: Page, ruta: string): Promise<void> {
  await page.goto(ruta, { waitUntil: 'domcontentloaded' });
}

test('35) los botones quedan a la altura de los campos vecinos', async ({ page }) => {
  await entrarAlPanel(page, '/admin/productos');

  // Productos → Proveedores del producto: combobox con ayuda + «Asignar proveedores».
  const seccion = page.locator('app-proveedores-producto');
  await seccion.scrollIntoViewIfNeeded({ timeout: 60_000 });
  await alineados(seccion.getByRole('button', { name: 'Asignar proveedores' }), seccion.getByRole('combobox', { name: 'Producto' }), 'Proveedores del producto');

  // Inscripciones: cédula del cliente + «Limpiar».
  await irA(page, '/admin/inscripciones');
  await alineados(page.getByRole('button', { name: 'Limpiar' }), page.getByLabel('Cédula del cliente', { exact: true }), 'Inscripciones');

  // Compras: estado de las órdenes + «Limpiar».
  await irA(page, '/admin/compras');
  await alineados(page.getByRole('button', { name: 'Limpiar' }), page.locator('#ordenes-estado'), 'Compras');

  // Caja → Cuadres: fecha «Desde» + «Limpiar».
  await irA(page, '/admin/caja');
  await page.getByRole('tab', { name: 'Cuadres' }).click({ timeout: 60_000 });
  await alineados(page.getByRole('button', { name: 'Limpiar' }), page.locator('#cuadres-desde'), 'Caja');
});
