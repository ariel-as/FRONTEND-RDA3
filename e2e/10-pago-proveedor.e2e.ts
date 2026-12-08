import { dialogo, entrarAlPanel, expect, test } from './fixtures';

test('10) registrar un pago a proveedor desde Cuentas por pagar', async ({ page }) => {
  await entrarAlPanel(page, '/admin/compras');
  await page.getByRole('tab', { name: 'Cuentas por pagar' }).click();

  const tabla = page.getByRole('table', { name: 'Cuentas por pagar' });
  const vacio = page.getByText('No hay cuentas por pagar 🎉');
  await expect(tabla.or(vacio).first()).toBeVisible({ timeout: 60_000 });

  const pagar = page.getByRole('button', { name: /^Registrar pago de la orden \d+$/ }).first();
  await expect(pagar.or(vacio).first()).toBeVisible({ timeout: 60_000 });
  if (!(await pagar.isVisible())) {
    await expect(vacio).toBeVisible();
    return;
  }

  const etiqueta = (await pagar.getAttribute('aria-label')) ?? '';
  const id = etiqueta.replace(/\D/g, '');
  await pagar.click();

  const d = dialogo(page);
  await expect(d.getByRole('heading', { name: `Registrar pago · orden N.º ${id}` })).toBeVisible();
  await d.getByLabel('Monto').fill('0.01');
  await d.getByRole('radio', { name: 'Transferencia' }).check();
  await d.getByRole('textbox', { name: /Referencia/ }).fill(`E2E-${Date.now()}`);
  await d.getByRole('button', { name: 'Guardar pago' }).click();
  await page.getByRole('dialog', { name: `Pago de la orden ${id}` }).getByRole('button', { name: 'Registrar pago' }).click();

  await expect(page.getByText(`Pago de $0.01 registrado en la orden ${id}.`)).toBeVisible({ timeout: 30_000 });
});
