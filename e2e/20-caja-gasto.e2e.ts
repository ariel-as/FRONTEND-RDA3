import { asegurarTurno, dialogoNombrado, entrarAlPanel, expect, marca, montoDe, saldoEsperado, test } from './fixtures';

test('20) caja: un gasto de $0.01 baja el efectivo esperado (sin cuadrar)', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  await asegurarTurno(page);
  const antes = await saldoEsperado(page);

  await page.getByRole('button', { name: 'Registrar gasto' }).click();
  const d = dialogoNombrado(page, 'Registrar gasto');
  await expect(d).toBeVisible();
  await d.locator('#fd-concepto').fill(`E2E gasto ${marca()}`);
  await d.locator('#fd-monto').fill('0.01');
  await d.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(page.getByText('Gasto registrado.')).toBeVisible({ timeout: 30_000 });

  const dd = page.locator('xpath=//dt[normalize-space()="Saldo esperado en caja"]/following-sibling::dd[1]');
  await expect.poll(async () => montoDe(await dd.innerText()), { timeout: 30_000 }).toBeCloseTo(antes - 0.01, 2);
});
