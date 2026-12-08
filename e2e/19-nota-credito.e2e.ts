import { abrir, asegurarTurno, crearCliente, dialogoNombrado, entrarAlPanel, expect, marca, montoDe, test, venderConFactura } from './fixtures';

test('19) devolución parcial de una venta facturada: nota de crédito emitida con saldo', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  await asegurarTurno(page);
  const c = await crearCliente(page);
  const ventaId = await venderConFactura(page, { cedula: c.cedula, cantidad: 2, metodo: 'TR' });

  await abrir(page, '/admin/notas-credito');
  await page.getByRole('button', { name: 'Nueva nota desde una factura' }).click();
  const eleccion = dialogoNombrado(page, 'Nueva nota de crédito');
  await expect(eleccion).toBeVisible({ timeout: 30_000 });
  const factura = eleccion.getByRole('combobox', { name: /^Factura/ });
  await factura.fill(`venta ${ventaId} `);
  await page.getByRole('listbox').getByRole('option').filter({ hasText: new RegExp(`venta ${ventaId} ·`) }).first().click();
  await eleccion.getByRole('button', { name: 'Continuar' }).click();

  const devolucion = dialogoNombrado(page, `Registrar devolución de la venta ${ventaId}`);
  await expect(devolucion).toBeVisible({ timeout: 30_000 });
  await devolucion.locator('#fd-cantidad-0').fill('1');
  await devolucion.locator('#fd-motivo').fill(`E2E devolución parcial ${marca()}`);
  await devolucion.getByRole('button', { name: 'Emitir nota de crédito' }).click();

  const exito = page.getByText(/Nota de crédito .+ emitida por/);
  await expect(exito).toBeVisible({ timeout: 30_000 });
  const numero = /Nota de crédito (.+) emitida por/.exec(await exito.innerText())?.[1].trim() ?? '';
  expect(numero).not.toBe('');

  const fila = page.getByRole('table', { name: 'Notas de crédito' }).getByRole('row').filter({ hasText: numero });
  await expect(fila).toBeVisible({ timeout: 30_000 });
  await expect(fila.locator('app-insignia-estado')).toHaveText(/Emitida/);
  // Columna «Saldo» (7.ª): saldo a favor del cliente.
  expect(montoDe(await fila.locator('td').nth(6).innerText())).toBeGreaterThan(0);
});
