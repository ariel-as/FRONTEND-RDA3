import { dialogo, entrarAlPanel, expect, test } from './fixtures';

test('6) venta de mostrador en efectivo', async ({ page }) => {
  await entrarAlPanel(page, '/admin/ventas');
  await expect(page.getByRole('heading', { name: 'Nueva venta' })).toBeVisible();

  const producto = page.getByRole('combobox', { name: 'Producto', exact: true });
  await producto.click();
  const conStock = page.getByRole('listbox').getByRole('option').filter({ hasText: /Stock \d+/ }).first();
  await expect(conStock).toBeVisible({ timeout: 30_000 });
  await conStock.click();
  await page.getByRole('button', { name: 'Agregar' }).click();

  const cobrar = page.getByRole('button', { name: 'Cobrar' });
  await expect(cobrar).toBeEnabled({ timeout: 30_000 });
  await cobrar.click();
  const d = dialogo(page);
  await expect(d.getByRole('heading', { name: 'Cobrar venta' })).toBeVisible();
  // Efectivo es el método por defecto; se marca por si acaso.
  await d.getByRole('radio', { name: 'Efectivo', exact: true }).check();
  await d.getByRole('button', { name: 'Cobrar' }).click();

  // Tras el cobro se ofrece la factura: se deja para después.
  const factura = page.locator('dialog[open]').filter({ hasText: 'Generar factura' });
  const exito = page.getByText(/Venta \d+ registrada por/);
  await expect(exito.or(factura).first()).toBeVisible({ timeout: 30_000 });
  if (await factura.isVisible()) await factura.getByRole('button', { name: 'Cancelar' }).click();
  await expect(exito).toBeVisible();
});
