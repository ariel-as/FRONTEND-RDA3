import { abrir, asegurarTurno, entrarAlPanel, expect, test, venderConFactura } from './fixtures';

test('18) venta de mostrador por transferencia con factura que aparece en Facturas', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  await asegurarTurno(page);
  const ventaId = await venderConFactura(page, { metodo: 'TR' });

  await abrir(page, '/admin/facturas');
  await page.getByRole('tab', { name: 'Facturas', exact: true }).click();
  const tabla = page.getByRole('table', { name: 'Facturas' });
  await expect(tabla).toBeVisible({ timeout: 60_000 });
  await expect(tabla.getByRole('row').filter({ hasText: new RegExp(`Venta ${ventaId}(?!\\d)`) })).toBeVisible({ timeout: 30_000 });
});
