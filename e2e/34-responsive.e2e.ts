import { abrir, aceptarCookies, dialogoNombrado, entrarAlPanel, expect, test, type Page } from './fixtures';

test.use({ viewport: { width: 390, height: 844 } });

const sinScrollHorizontal = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), { message: 'Sin scroll horizontal', timeout: 15_000 }).toBe(true);

test('34) responsive 390×844: inicio, login, panel con offcanvas, tarjetas y diálogo', async ({ page }) => {
  await abrir(page, '/');
  await expect(page.locator('#tienda')).toBeAttached({ timeout: 90_000 });
  await aceptarCookies(page);
  await sinScrollHorizontal(page);

  await abrir(page, '/cliente/login');
  await expect(page.locator('#correo')).toBeVisible({ timeout: 90_000 });
  await sinScrollHorizontal(page);

  await entrarAlPanel(page, '/admin');
  await sinScrollHorizontal(page);
  await page.getByRole('button', { name: 'Abrir el menú del panel' }).click();
  await expect(page.locator('#menu-panel')).toHaveClass(/\bshow\b/);
  await expect(page.getByRole('navigation', { name: 'Secciones del panel' })).toBeVisible();
  await sinScrollHorizontal(page);
  await page.getByRole('button', { name: 'Cerrar el menú' }).click();
  await expect(page.locator('#menu-panel')).not.toHaveClass(/\bshow\b/);

  // Tabla en modo tarjetas.
  await abrir(page, '/admin/clientes');
  const tarjeta = page.locator('app-tabla-datos article').first();
  await expect(tarjeta).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('app-tabla-datos table')).toBeHidden();
  await sinScrollHorizontal(page);

  // Diálogo: historial del primer cliente.
  await tarjeta.getByRole('button', { name: /^Historial de/ }).click();
  const d = dialogoNombrado(page, /^Historial de/);
  await expect(d).toBeVisible({ timeout: 30_000 });
  await sinScrollHorizontal(page);
  await d.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(d).toBeHidden();
});
