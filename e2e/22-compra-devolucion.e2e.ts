import { abrir, accionFila, crearOrdenRecibida, dialogoNombrado, entrarAlPanel, expect, filaPorId, marca, montoDe, test } from './fixtures';

test('22) devolución parcial al proveedor: nota de crédito y baja el saldo por pagar', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  const id = await crearOrdenRecibida(page);
  test.skip(!id, 'Ningún proveedor tiene productos activos en su catálogo');
  const orden = id ?? '';

  // Columna «Saldo» (9.ª) de la orden recibida.
  const saldo = async (): Promise<number> => {
    await abrir(page, '/admin/compras');
    const celda = filaPorId(page.getByRole('table', { name: 'Órdenes de compra' }), orden).locator('td').nth(8);
    await expect(celda).toHaveText(/\d/, { timeout: 60_000 });
    return montoDe(await celda.innerText());
  };
  const antes = await saldo();
  expect(antes).toBeGreaterThan(0);

  const fila = filaPorId(page.getByRole('table', { name: 'Órdenes de compra' }), orden);
  await accionFila(fila, `Devolver al proveedor mercadería de la orden ${orden}`);
  const d = dialogoNombrado(page, `Devolver al proveedor (orden ${orden})`);
  await expect(d).toBeVisible({ timeout: 30_000 });
  await expect(d.locator('#fd-lote option').nth(1)).toBeAttached();
  await d.locator('#fd-lote').selectOption({ index: 1 });
  await d.locator('#fd-cantidad').fill('1');
  await d.locator('#fd-motivo').fill(`E2E devolución ${marca()}`);
  await d.getByRole('button', { name: 'Registrar devolución' }).click();

  const exito = page.getByText(/Devolución al proveedor registrada \(nota .+\)/).first();
  await expect(exito).toBeVisible({ timeout: 30_000 });
  const nota = /\(nota ([^)]+)\)/.exec(await exito.innerText())?.[1].trim() ?? '';
  expect(nota, 'Número de la nota de crédito del proveedor').not.toBe('');

  expect(await saldo()).toBeLessThan(antes);

  await abrir(page, '/admin/notas-credito');
  await expect(page.getByRole('table', { name: 'Notas de crédito' }).getByRole('row').filter({ hasText: nota }).first()).toBeVisible({ timeout: 60_000 });
});
