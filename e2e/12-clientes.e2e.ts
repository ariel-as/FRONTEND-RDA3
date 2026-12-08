import { accionFila, crearCliente, dialogoNombrado, entrarAlPanel, expect, telefonoE2E, test } from './fixtures';

test('12) clientes: crear, buscar por cédula, editar el teléfono y ver el historial', async ({ page }) => {
  await entrarAlPanel(page, '/admin/clientes');
  const c = await crearCliente(page);

  const tabla = page.getByRole('table', { name: 'Clientes registrados' });
  const busqueda = page.waitForResponse((r) => /clientes/.test(r.url()) && new URL(r.url()).searchParams.get('buscar') === c.cedula);
  await page.locator('#buscar-cliente').fill(c.cedula);
  await busqueda;
  const fila = tabla.getByRole('row').filter({ hasText: c.cedula });
  await expect(fila).toHaveCount(1);
  await expect(fila).toContainText(c.completo);

  const telefono = telefonoE2E();
  await accionFila(fila, `Editar ${c.completo}`);
  const edicion = dialogoNombrado(page, `Editar a ${c.completo}`);
  await expect(edicion).toBeVisible();
  await edicion.locator('#fd-telefono').fill(telefono);
  await edicion.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Cliente actualizado.')).toBeVisible({ timeout: 30_000 });
  await expect(fila).toContainText(telefono);

  await accionFila(fila, `Historial de ${c.completo}`);
  const historial = dialogoNombrado(page, `Historial de ${c.completo}`);
  await expect(historial).toBeVisible({ timeout: 30_000 });
  await expect(historial.getByRole('heading', { name: 'Cliente', exact: true })).toBeVisible();
  await expect(historial.getByRole('heading', { name: /\(\d+\)$/ }).first()).toBeVisible();
  await expect(historial).not.toContainText('{"');
  await historial.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(historial).toBeHidden();
});
