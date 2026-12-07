import { abrir, expect, test } from './fixtures';

test('2) /admin/productos sin sesión lleva al login', async ({ page }) => {
  await abrir(page, '/admin/productos');
  await expect(page).toHaveURL(/\/admin\/login/, { timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Acceso administrativo' })).toBeVisible();
});
