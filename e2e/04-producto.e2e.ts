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
  // Al crear, el formulario queda abierto y limpio con el aviso «Producto creado.».
  await expect(page.getByText('Producto creado.').first()).toBeVisible({ timeout: 30_000 });

  await page.getByPlaceholder('Buscar…').fill(nombre);
  // «Desactivar» está en el menú «⋯» de la fila (columna de acciones compacta).
  const fila = page.getByRole('row').filter({ hasText: nombre });
  const mas = fila.getByRole('button', { name: /^Más acciones/ });
  const desactivar = page.getByRole('button', { name: new RegExp(`^Desactivar: producto ${nombre}`) });
  // El listado se pagina en el servidor y la búsqueda filtra la página actual: se recorren las páginas.
  const siguiente = page.getByRole('navigation', { name: 'Paginación' }).getByRole('button', { name: 'Siguiente' });
  for (let i = 0; i < 20; i++) {
    if (await mas.isVisible().catch(() => false)) break;
    await page.waitForTimeout(1_000);
    if (await mas.isVisible().catch(() => false)) break;
    if (!(await siguiente.isVisible()) || !(await siguiente.isEnabled())) break;
    await siguiente.click();
  }
  await mas.click();
  await expect(desactivar).toBeEnabled();
  await desactivar.click();
  await dialogo(page).getByRole('button', { name: 'Desactivar' }).click();
  await expect(fila).toContainText('Inactivo');
  await mas.click();
  await expect(desactivar).toBeDisabled();
});
