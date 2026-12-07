import { abrir, expect, test } from './fixtures';

test('1) el inicio carga planes y productos', async ({ page }) => {
  await abrir(page, '/');
  const planes = page.locator('#planes');
  const tienda = page.locator('#tienda');
  await expect(planes.getByRole('heading', { name: 'Planes' })).toBeVisible({ timeout: 90_000 });
  // La API puede tardar en despertar: se espera a las tarjetas hasta 90 s.
  await expect(planes.locator('app-tarjeta-plan').first()).toBeVisible({ timeout: 90_000 });
  await expect(tienda.locator('app-tarjeta-producto').first()).toBeVisible({ timeout: 90_000 });
  expect(await planes.locator('app-tarjeta-plan').count()).toBeGreaterThan(0);
  expect(await tienda.locator('app-tarjeta-producto').count()).toBeGreaterThan(0);
});
