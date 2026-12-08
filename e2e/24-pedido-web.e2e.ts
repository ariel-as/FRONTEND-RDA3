import { abrir, aceptarCookies, aparece, asegurarTurno, credenciales, dialogoNombrado, entrarAlPanel, expect, marca, omitirFactura, registrarClienteWeb, test, vigilar } from './fixtures';

test('24) pedido web por transferencia: el ADM lo verifica y entrega, el cliente ve el estado', async ({ page, browser, vigia }) => {
  test.skip(!credenciales(), 'Faltan E2E_ADMIN_CORREO y E2E_ADMIN_CLAVE');
  const cuenta = await registrarClienteWeb(page);
  await aceptarCookies(page);

  // Carrito → checkout por transferencia.
  const agregar = page.locator('#tienda').getByRole('button', { name: /^Agregar al carrito:/ }).first();
  await expect(agregar).toBeVisible({ timeout: 60_000 });
  await agregar.click();
  const irAPagar = page.getByRole('button', { name: 'Ir a pagar' });
  if (!(await aparece(irAPagar, 5_000))) await page.getByRole('button', { name: /^Carrito, / }).click();
  await irAPagar.click();
  await expect(page).toHaveURL(/\/checkout/, { timeout: 30_000 });
  await page.locator('#pago-tr').check();
  await page.locator('#refTransferencia').fill(`E2E-${marca()}`);
  await page.getByRole('button', { name: 'Confirmar pedido' }).click();
  await expect(page.getByText('Pedido confirmado')).toBeVisible({ timeout: 60_000 });

  // El ADM, en otra sesión, lleva el pedido hasta «Entregado».
  const contexto = await browser.newContext();
  const adm = await contexto.newPage();
  vigilar(adm, vigia);
  try {
    await entrarAlPanel(adm, '/admin');
    await asegurarTurno(adm);
    await abrir(adm, '/admin/pedidos');
    const fila = adm.getByRole('table', { name: 'Pedidos' }).getByRole('row').filter({ hasText: cuenta.correo });
    await expect(fila).toBeVisible({ timeout: 60_000 });
    const id = (await fila.locator('td').first().innerText()).trim();
    const insignia = fila.locator('app-insignia-estado');

    // El servidor nombra «Retirado» al pedido entregado.
    const entregado = /Entregado|Retirado/;
    for (let paso = 0; paso < 4 && !entregado.test(await insignia.innerText()); paso++) {
      const antes = await insignia.innerText();
      const reportar = fila.getByRole('button', { name: `Reportar pago del pedido número ${id}` });
      const convertir = fila.getByRole('button', { name: new RegExp(`convertir en venta el pedido número ${id}$`) });
      const entregar = fila.getByRole('button', { name: `Marcar entregado el pedido número ${id}` });
      await expect(reportar.or(convertir).or(entregar).first()).toBeVisible({ timeout: 30_000 });
      if (await reportar.isVisible()) {
        await reportar.click();
        await dialogoNombrado(adm, `Reportar pago del pedido ${id}`).getByRole('button', { name: 'Reportar pago' }).click();
      } else if (await convertir.isVisible()) {
        await convertir.click();
        await dialogoNombrado(adm, new RegExp(`convertir en venta el pedido ${id}$`)).getByRole('button', { name: /^(Verificar|Cobrar) y convertir$/ }).click();
        await omitirFactura(adm);
      } else {
        await entregar.click();
        await dialogoNombrado(adm, `Marcar entregado el pedido ${id}`).getByRole('button', { name: 'Marcar entregado' }).click();
      }
      await expect(insignia).not.toHaveText(antes, { timeout: 30_000 });
    }
    await expect(insignia).toHaveText(entregado);
  } finally {
    await contexto.close();
  }

  await abrir(page, '/cliente/mis-pedidos');
  await expect(page.locator('section[aria-labelledby="titulo-pedidos-tienda"]').getByText(/Entregado|Retirado/).first()).toBeVisible({ timeout: 60_000 });
});
