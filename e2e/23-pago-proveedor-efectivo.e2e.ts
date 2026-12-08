import { abrir, asegurarTurno, crearOrdenRecibida, dialogoNombrado, entrarAlPanel, expect, saldoEsperado, test } from './fixtures';

test('23) pago a proveedor en efectivo de $0.01: baja el efectivo en caja', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  await asegurarTurno(page);

  const pagar = page.getByRole('button', { name: /^Registrar pago de la orden \d+$/ }).first();
  const vacio = page.getByText('No hay cuentas por pagar 🎉');
  const cuentasPorPagar = async (): Promise<void> => {
    await abrir(page, '/admin/compras');
    await page.getByRole('tab', { name: 'Cuentas por pagar' }).click();
    await expect(pagar.or(vacio).first()).toBeVisible({ timeout: 60_000 });
  };
  await cuentasPorPagar();
  if (!(await pagar.isVisible())) {
    // Sin órdenes con saldo: se crea y recibe una propia.
    test.skip(!(await crearOrdenRecibida(page)), 'No hay órdenes con saldo ni proveedores con catálogo');
    await cuentasPorPagar();
  }

  const antes = await saldoEsperado(page);
  await cuentasPorPagar();
  const id = ((await pagar.getAttribute('aria-label')) ?? '').replace(/\D/g, '');
  await pagar.click();

  const d = dialogoNombrado(page, `Registrar pago · orden N.º ${id}`);
  await expect(d).toBeVisible();
  await d.getByLabel('Monto').fill('0.01');
  await d.getByRole('radio', { name: 'Efectivo' }).check();
  await expect(d.getByText('Efectivo disponible en caja:')).toBeVisible({ timeout: 30_000 });
  await d.getByRole('button', { name: 'Guardar pago' }).click();
  await dialogoNombrado(page, `Pago de la orden ${id}`).getByRole('button', { name: 'Registrar pago' }).click();
  await expect(page.getByText(`Pago de $0.01 registrado en la orden ${id}.`)).toBeVisible({ timeout: 30_000 });

  expect(await saldoEsperado(page)).toBeCloseTo(antes - 0.01, 2);
});
