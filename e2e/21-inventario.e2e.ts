import { abrir, crearProductoE2E, dialogoNombrado, entrarAlPanel, expect, marca, test } from './fixtures';

test('21) inventario: ajuste pequeño del producto E2E, stock, kárdex y lotes', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  const nombre = await crearProductoE2E(page);
  const observacion = `E2E ajuste ${marca()}`;

  await abrir(page, '/admin/inventario');
  const stockTabla = page.getByRole('table', { name: 'Productos del inventario' });
  const filaStock = stockTabla.getByRole('row').filter({ hasText: nombre });
  const verStock = async (): Promise<void> => {
    await page.getByRole('tab', { name: 'Stock por producto' }).click();
    await expect(stockTabla).toBeVisible({ timeout: 60_000 });
    await page.locator('#panel-productos').getByPlaceholder('Buscar…').fill(nombre);
  };
  await verStock();
  await expect(filaStock.locator('td').nth(3)).toHaveText(/Sin stock/, { timeout: 30_000 });

  await page.getByRole('button', { name: 'Ajuste de inventario' }).click();
  const d = dialogoNombrado(page, 'Ajuste de inventario');
  await expect(d).toBeVisible();
  await d.getByRole('combobox', { name: /^Producto/ }).fill(nombre);
  await page.getByRole('listbox').getByRole('option').filter({ hasText: nombre }).first().click();
  await d.locator('#fd-cantidad').fill('1');
  await d.locator('#fd-fechaCaducidad').fill(new Date(Date.now() + 180 * 86_400_000).toISOString().slice(0, 10));
  await d.locator('#fd-costoUnit').fill('0.01');
  await d.locator('#fd-observacion').fill(observacion);
  await d.getByRole('button', { name: 'Registrar ajuste' }).click();
  await expect(page.getByText('Ajuste registrado.')).toBeVisible({ timeout: 30_000 });

  // El stock pasa de «Sin stock» a 1.
  await abrir(page, '/admin/inventario');
  await verStock();
  await expect(filaStock.locator('td').nth(3)).toHaveText(/^\s*1\b/, { timeout: 30_000 });

  // Kárdex del producto con el movimiento del ajuste.
  await page.getByRole('tab', { name: 'Kárdex' }).click();
  await page.locator('#panel-kardex').getByRole('combobox', { name: /^Producto/ }).fill(nombre);
  await page.getByRole('listbox').getByRole('option').filter({ hasText: nombre }).first().click();
  await expect(page.getByRole('table', { name: 'Kárdex del producto' }).getByRole('row').filter({ hasText: observacion })).toBeVisible({ timeout: 30_000 });

  // Lotes del producto.
  await page.getByRole('tab', { name: 'Lotes' }).click();
  const opcion = page.locator('#lotes-producto option').filter({ hasText: nombre });
  await page.locator('#lotes-producto').selectOption((await opcion.getAttribute('value')) ?? '');
  await page.locator('#panel-lotes').getByRole('button', { name: 'Filtrar' }).click();
  await expect(page.getByRole('table', { name: 'Lotes de productos' }).getByRole('row').filter({ hasText: nombre }).first()).toBeVisible({ timeout: 30_000 });
});
