import { dialogoNombrado, entrarAlPanel, expect, test } from './fixtures';

test('33) tablas comodín: tres catálogos se filtran y abren su detalle (solo lectura)', async ({ page }) => {
  await entrarAlPanel(page, '/admin/tablas');
  const selector = page.locator('#selector-tabla');
  await expect(selector.locator('option').nth(1)).toBeAttached({ timeout: 60_000 });
  const opciones = (await selector.locator('option').evaluateAll((os) => os.map((o) => ({ valor: (o as HTMLOptionElement).value, texto: (o.textContent ?? '').trim() })))).filter((o) => o.valor);
  // Primero las de solo lectura (tienen «Ver detalle»).
  const candidatas = [...opciones.filter((o) => /solo lectura/.test(o.texto)), ...opciones.filter((o) => !/solo lectura/.test(o.texto))];

  const tabla = page.locator('app-tabla-datos table');
  const vacia = page.getByText('No hay registros');
  let revisadas = 0;
  for (const o of candidatas.slice(0, 12)) {
    if (revisadas === 3) break;
    await selector.selectOption(o.valor);
    await expect(tabla.or(vacia).first()).toBeVisible({ timeout: 60_000 });
    await expect(tabla.locator('.pf-skeleton')).toHaveCount(0, { timeout: 30_000 });
    if (!(await tabla.isVisible())) continue;

    // Filtro: el primer selector de filtro si lo hay; si no, la búsqueda por el texto de la primera celda.
    const filtro = page.locator('select[id^="filtro-"]').first();
    if (await filtro.isVisible() && (await filtro.locator('option').count()) > 1) {
      await filtro.selectOption({ index: 1 });
      await expect(tabla.or(vacia).first()).toBeVisible({ timeout: 30_000 });
      await page.getByRole('button', { name: 'Limpiar' }).click();
    } else {
      const texto = (await tabla.locator('tbody tr').first().locator('td').first().innerText()).trim().slice(0, 20);
      await page.getByPlaceholder('Buscar…').fill(texto);
      await expect(tabla.locator('tbody tr').first()).toBeVisible({ timeout: 30_000 });
      await page.getByPlaceholder('Buscar…').fill('');
    }
    await expect(tabla.locator('tbody tr').first()).toBeVisible({ timeout: 30_000 });

    const fila = tabla.locator('tbody tr').first();
    const ver = fila.getByRole('button', { name: /^Ver detalle/ });
    const editar = fila.getByRole('button', { name: /^Editar/ });
    // Tras «Limpiar» la tabla se vuelve a cargar: se espera a que la fila tenga su acción.
    await expect(tabla.locator('.pf-skeleton')).toHaveCount(0, { timeout: 30_000 });
    await expect(ver.or(editar).first()).toBeVisible({ timeout: 30_000 });
    if (await ver.isVisible()) {
      await ver.click();
      const d = dialogoNombrado(page, /^Detalle de/);
      await expect(d).toBeVisible({ timeout: 30_000 });
      await expect(d).not.toContainText('{"');
      await d.getByRole('button', { name: 'Cerrar', exact: true }).click();
      await expect(d).toBeHidden();
    } else {
      // Tabla editable: se abre el formulario y se cancela, sin guardar.
      await editar.click();
      const d = dialogoNombrado(page, /^Editar/);
      await expect(d).toBeVisible({ timeout: 30_000 });
      await d.getByRole('button', { name: 'Cancelar' }).click();
      await expect(d).toBeHidden();
    }
    revisadas++;
  }
  expect(revisadas, 'Tablas con registros revisadas').toBe(3);
});
