import { dialogo, entrarAlPanel, expect, test } from './fixtures';

test('4) crear un producto y desactivarlo', async ({ page }) => {
  await entrarAlPanel(page, '/admin/productos');
  const nombre = `E2E Producto ${Date.now()}`;

  await page.getByRole('button', { name: 'Nuevo producto' }).click();
  // El formulario se reinicia cuando llegan las categorías: se llena después.
  const categoria = page.locator('#categoriaId');
  await expect(categoria.locator('option').nth(1)).toBeAttached();
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await categoria.selectOption({ index: 1 });
  await page.locator('#nombre').fill(nombre);
  await page.locator('#precio').fill('1.50');
  await expect(page.locator('#nombre')).toHaveValue(nombre);
  await page.getByRole('button', { name: 'Crear producto' }).click();
  await expect(page.locator('#titulo-form')).toHaveCount(0);

  await page.getByPlaceholder('Buscar…').fill(nombre);
  const desactivar = page.getByRole('button', { name: new RegExp(`^Desactivar: producto ${nombre}`) });
  await expect(desactivar).toBeEnabled();
  await desactivar.click();
  await dialogo(page).getByRole('button', { name: 'Desactivar' }).click();
  await expect(desactivar).toBeDisabled();
  await expect(page.getByRole('row').filter({ hasText: nombre })).toContainText('Inactivo');
});
