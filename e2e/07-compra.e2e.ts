import { dialogo, entrarAlPanel, expect, test } from './fixtures';

test('7) crear orden de compra, autorizarla y recibirla con la tabla', async ({ page }) => {
  await entrarAlPanel(page, '/admin/compras');
  await page.getByRole('button', { name: 'Nueva orden de compra' }).click();

  // Se busca un proveedor que tenga productos activos en su catálogo.
  const proveedor = page.getByRole('combobox', { name: 'Proveedor', exact: true });
  const catalogo = page.getByRole('combobox', { name: 'Agregar producto del catálogo' });
  await proveedor.click();
  const opciones = page.getByRole('listbox').getByRole('option');
  await expect(opciones.first()).toBeVisible({ timeout: 30_000 });
  const total = await opciones.count();
  let hallado = false;
  for (let i = 0; i < total && !hallado; i++) {
    if (i > 0) await proveedor.click();
    await page.getByRole('listbox').getByRole('option').nth(i).click();
    await expect(catalogo.or(page.getByText(/no tiene productos activos en su catálogo|No se pudo cargar el catálogo/)).first()).toBeVisible({ timeout: 30_000 });
    hallado = await catalogo.isVisible();
  }
  test.skip(!hallado, 'Ningún proveedor tiene productos activos en su catálogo');

  await catalogo.click();
  await page.getByRole('listbox').getByRole('option').first().click();
  await expect(page.getByRole('table', { name: 'Líneas de la orden' })).toBeVisible();

  const creada = page.waitForResponse((r) => r.request().method() === 'POST' && /\/admin\/compras\/?(\?.*)?$/.test(r.url()));
  await page.getByRole('button', { name: 'Crear orden' }).click();
  const resp = await creada;
  expect(resp.ok(), `POST /admin/compras respondió ${resp.status()}`).toBeTruthy();
  const cuerpo = (await resp.json().catch(() => ({}))) as { data?: { id?: unknown }; id?: unknown };
  let id = String(cuerpo.data?.id ?? cuerpo.id ?? '');
  await expect(page.getByText('Orden de compra creada.')).toBeVisible();

  if (!id) {
    // Respaldo: la orden pendiente con el número más alto de la lista.
    const nombres = await page.getByRole('button', { name: /^Autorizar la orden \d+$/ }).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? ''));
    id = String(Math.max(...nombres.map((n) => Number(n.replace(/\D/g, '')))));
  }

  const autorizar = page.getByRole('button', { name: `Autorizar la orden ${id}`, exact: true });
  await expect(autorizar, `La orden ${id} debe estar en la lista con «Autorizar»`).toBeVisible();
  await autorizar.click();
  await dialogo(page).getByRole('button', { name: 'Autorizar' }).click();

  const recibir = page.getByRole('button', { name: `Recibir mercadería de la orden ${id}`, exact: true });
  await expect(recibir).toBeVisible({ timeout: 30_000 });
  await recibir.click();

  const panel = page.locator('#panel-recepcion');
  await expect(panel.getByRole('heading', { name: `Recibir mercadería de la orden ${id}` })).toBeVisible();
  // Productos que caducan: fecha obligatoria a 6 meses.
  const futura = new Date(Date.now() + 180 * 86_400_000).toISOString().slice(0, 10);
  for (const f of await panel.locator('input[type="date"]').all()) await f.fill(futura);
  await panel.getByRole('textbox', { name: 'Observación' }).fill('Recepción e2e');
  await panel.getByRole('button', { name: 'Registrar recepción' }).click();
  await dialogo(page).getByRole('button', { name: 'Registrar recepción' }).click();
  await expect(page.getByText(`Recepción registrada en la orden ${id}.`)).toBeVisible({ timeout: 30_000 });
});
