import { dialogo, entrarAlPanel, expect, test } from './fixtures';

test('5) abrir turno de caja si no hay uno abierto', async ({ page }) => {
  await entrarAlPanel(page, '/admin/caja');
  const abrirTurno = page.getByRole('button', { name: 'Abrir turno' });
  const cerrarTurno = page.getByRole('button', { name: 'Cerrar turno' });
  await expect(abrirTurno.or(cerrarTurno).first()).toBeVisible({ timeout: 60_000 });

  if (await cerrarTurno.isVisible()) {
    test.info().annotations.push({ type: 'nota', description: 'Ya había un turno abierto; no se abrió otro.' });
    return;
  }
  await abrirTurno.click();
  const d = dialogo(page);
  await expect(d.getByRole('heading', { name: 'Abrir turno de caja' })).toBeVisible();
  await d.locator('select').first().selectOption({ index: 1 });
  await d.locator('input[type="number"]').first().fill('20');
  await d.getByRole('button', { name: 'Abrir turno' }).click();
  await expect(cerrarTurno).toBeVisible({ timeout: 30_000 });
});
