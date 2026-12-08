import { readFile } from 'node:fs/promises';
import { entrarAlPanel, expect, test } from './fixtures';

test('30) reportes: cada tipo genera con el mes actual y el CSV no está vacío', async ({ page }) => {
  test.setTimeout(600_000);
  await entrarAlPanel(page, '/admin/reportes');
  const tipo = page.locator('#reporte-tipo');
  await expect(tipo.locator('option').first()).toBeAttached({ timeout: 60_000 });
  const tipos = await tipo.locator('option').evaluateAll((os) => os.map((o) => ({ valor: (o as HTMLOptionElement).value, texto: (o.textContent ?? '').trim() })));
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' });
  const inicioMes = `${hoy.slice(0, 8)}01`;

  const ver = page.getByRole('button', { name: 'Ver', exact: true });
  const csv = page.getByRole('button', { name: 'CSV', exact: true });
  const error = page.locator('app-mensaje .alert-danger');
  const sinDatos = page.getByRole('heading', { name: 'Sin datos' });
  const fallas: string[] = [];
  for (const t of tipos) {
    await tipo.selectOption(t.valor);
    if (await page.locator('#reporte-desde').isVisible()) {
      await page.locator('#reporte-desde').fill(inicioMes);
      await page.locator('#reporte-hasta').fill(hoy);
    }
    await ver.click();
    await expect.poll(async () => (await csv.isEnabled()) || (await error.isVisible()), { timeout: 60_000 }).toBe(true);
    if (await error.isVisible()) {
      fallas.push(`${t.texto}: ${await error.innerText()}`);
      continue;
    }
    const descarga = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), csv.click()]).then(([d]) => d, () => null);
    if (!descarga) {
      fallas.push(`${t.texto}: el CSV no se descargó`);
      continue;
    }
    const lineas = (await readFile(await descarga.path(), 'utf8')).split(/\r?\n/).filter((l) => l.trim());
    // Sin datos en el rango basta el encabezado; con datos, al menos una fila.
    const minimo = (await sinDatos.isVisible()) ? 1 : 2;
    if (lineas.length < minimo) fallas.push(`${t.texto}: CSV con ${lineas.length} línea(s), se esperaban al menos ${minimo}`);
  }
  expect(fallas, 'Reportes que fallaron').toEqual([]);
});
