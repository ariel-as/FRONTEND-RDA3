import { abrir, entrarAlPanel, expect, test } from './fixtures';

/**
 * 9) Sin errores de CORS ni 500: el vigía de `fixtures.ts` revisa TODAS las pruebas.
 * Aquí, además, se recorren las pantallas usadas en los flujos para cubrir sus cargas iniciales.
 */
test('9) recorrido sin errores de CORS ni 5xx', async ({ page }) => {
  await abrir(page, '/');
  await expect(page.locator('#planes app-tarjeta-plan').first()).toBeVisible({ timeout: 90_000 });
  await entrarAlPanel(page);
  for (const ruta of ['/admin/productos', '/admin/caja', '/admin/ventas', '/admin/compras', '/admin/rutinas', '/admin/inscripciones']) {
    await abrir(page, ruta);
    await expect(page.locator('app-page-header h1, h1').first()).toBeVisible({ timeout: 60_000 });
    await page.waitForLoadState('networkidle').catch(() => undefined);
  }
});
