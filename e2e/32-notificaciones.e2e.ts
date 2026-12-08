import { entrarAlPanel, expect, test } from './fixtures';

test('32) la campana abre, lista avisos y marca uno como leído', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  await page.locator('button[title="Notificaciones"]').first().click();
  const panel = page.locator('#campana-panel');
  await expect(panel.getByRole('heading', { name: 'Notificaciones' })).toBeVisible();
  await expect(panel.locator('ul')).not.toHaveAttribute('aria-busy', 'true', { timeout: 30_000 });
  await expect(panel.locator('li[data-leida]').first().or(panel.getByText('No tienes notificaciones.'))).toBeVisible({ timeout: 30_000 });

  const nuevas = panel.locator('li[data-leida="N"]');
  const total = await nuevas.count();
  if (!total) {
    test.info().annotations.push({ type: 'nota', description: 'No había avisos sin leer: no se probó «Marcar leída».' });
    return;
  }
  await nuevas.first().getByRole('button', { name: 'Marcar leída' }).click();
  await expect(panel.getByText('Notificación marcada como leída.')).toBeVisible({ timeout: 30_000 });
  await expect(nuevas).toHaveCount(total - 1);
});
