import { abrir, dialogoNombrado, entrarAlPanel, expect, test, type Page } from './fixtures';

/** Cada sección carga (tabla o vacío) y el formulario de la primera fila abre y se cancela sin guardar. */
async function revisarSecciones(page: Page, titulos: string[]): Promise<void> {
  for (const titulo of titulos) {
    const seccion = page.locator('section', { has: page.getByRole('heading', { name: titulo, exact: true }) });
    const tabla = seccion.getByRole('table', { name: titulo });
    await expect(tabla.or(seccion.getByText('Sin registros')).first()).toBeVisible({ timeout: 60_000 });
    if (!(await tabla.isVisible())) continue;
    await tabla.locator('tbody tr').first().getByRole('button', { name: /^Editar/ }).click();
    const d = dialogoNombrado(page, /^Editar/);
    await expect(d).toBeVisible({ timeout: 30_000 });
    await expect(d).not.toContainText('{"');
    await d.getByRole('button', { name: 'Cancelar' }).click();
    await expect(d).toBeHidden();
  }
  await expect(page.locator('.alert-danger')).toHaveCount(0);
}

test('27) planes, clases y gimnasio: solo lectura, las listas cargan', async ({ page }) => {
  await entrarAlPanel(page, '/admin/membresias');
  await revisarSecciones(page, ['Planes', 'Servicios', 'Promociones']);

  await abrir(page, '/admin/clases');
  await revisarSecciones(page, ['Clases', 'Horarios']);

  await abrir(page, '/admin/gimnasio');
  await expect(page.getByRole('heading', { name: 'Datos generales' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('heading', { name: 'Horario de atención' })).toBeVisible();
  await expect(page.locator('section[aria-labelledby="titulo-datos-gimnasio"]')).not.toHaveAttribute('aria-busy', 'true', { timeout: 30_000 });
  await expect(page.locator('.alert-danger')).toHaveCount(0);
});
