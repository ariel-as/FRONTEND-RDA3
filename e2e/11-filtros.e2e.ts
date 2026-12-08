import { entrarAlPanel, expect, test } from './fixtures';

test('11) los filtros se aplican solos y sin recargar la página', async ({ page }) => {
  await entrarAlPanel(page, '/admin/inscripciones');

  const tabla = page.getByRole('table', { name: 'Inscripciones' });
  const vacio = page.getByText('No hay inscripciones');
  await expect(tabla.or(vacio).first()).toBeVisible({ timeout: 60_000 });

  const url = page.url();
  const estado = page.getByLabel('Estado', { exact: true });
  const respuesta = page.waitForResponse((r) => /inscripciones/.test(r.url()) && new URL(r.url()).searchParams.get('estado') === 'A');
  await estado.selectOption({ label: 'Activa' });
  await respuesta;

  // No recargó: misma URL y el select conserva la opción elegida.
  expect(page.url()).toBe(url);
  await expect(estado).toHaveValue('A');

  await expect(tabla.or(vacio).first()).toBeVisible();
  // Todas las filas visibles muestran la insignia «Activa».
  const insignias = tabla.locator('tbody tr app-insignia-estado');
  await expect(insignias.filter({ hasNotText: 'Activa' })).toHaveCount(0);
  await expect(tabla.locator('tbody tr')).toHaveCount(await insignias.count());

  await page.getByRole('button', { name: 'Limpiar' }).click();
  await expect(estado).toHaveValue('');
  await expect(estado.locator('option:checked')).toHaveText('Todos');
  expect(page.url()).toBe(url);
});
