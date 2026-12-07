import { entrarAlPanel, expect, test } from './fixtures';

test('3) login del administrador', async ({ page }) => {
  await entrarAlPanel(page);
  await expect(page).toHaveURL(/\/admin\/?$/);
  await expect(page.getByRole('heading', { name: 'Acceso administrativo' })).toHaveCount(0);
  // La sesión queda en sessionStorage y el panel muestra su contenido.
  await expect(page.locator('main, [role="main"]').first()).toBeVisible();
});
