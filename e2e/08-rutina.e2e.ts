import { abrir, dialogo, entrarAlPanel, expect, test } from './fixtures';

/** Cédula ecuatoriana válida al azar (provincia 01-24, tercer dígito < 6 y dígito verificador). */
function cedulaValida(): string {
  const azar = (n: number) => Math.floor(Math.random() * n);
  const base = [String(1 + azar(24)).padStart(2, '0'), String(azar(6)), ...Array.from({ length: 6 }, () => String(azar(10)))].join('');
  const suma = [...base].reduce((s, d, i) => {
    const p = Number(d) * (i % 2 === 0 ? 2 : 1);
    return s + (p >= 10 ? p - 9 : p);
  }, 0);
  return base + String((10 - (suma % 10)) % 10);
}

/** Primer plan activo de una sola persona que incluye rutina (si no hay de una persona, cualquiera con rutina). */
function planConRutina(json: unknown): string {
  const raiz = json as { data?: unknown } | unknown[];
  const filas = (Array.isArray(raiz) ? raiz : Array.isArray((raiz as { data?: unknown }).data) ? (raiz as { data: unknown[] }).data : []) as Record<string, unknown>[];
  const conRutina = filas.filter((p) => (p['incluyeRutina'] === true || p['incluyeRutina'] === 'S') && (!p['estado'] || p['estado'] === 'A'));
  const individual = conRutina.find((p) => Number(p['personas'] ?? p['numPersonas'] ?? 1) <= 1);
  return String((individual ?? conRutina[0])?.['id'] ?? '');
}

test('8) asignar rutina con plantilla a un cliente con plan vigente', async ({ page }) => {
  // 1. Cliente nuevo con cédula válida generada y nivel Principiante (tiene plantilla).
  const cedula = cedulaValida();
  test.info().annotations.push({ type: 'cliente', description: `${cedula.slice(0, 3)}******${cedula.slice(-1)}` });
  await entrarAlPanel(page, '/admin/clientes');
  await page.getByRole('button', { name: 'Nuevo cliente' }).click();
  const d = dialogo(page);
  await d.locator('#fd-cedula').fill(cedula);
  await d.locator('#fd-nombre').fill('Prueba');
  // El apellido solo admite letras: el sello de tiempo se pasa a letras.
  await d.locator('#fd-apellido').fill(`Etoe ${[...String(Date.now()).slice(-6)].map((n) => 'abcdefghij'[Number(n)]).join('')}`);
  await d.locator('#fd-nivelId').selectOption('PRI');
  await d.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Cliente registrado.')).toBeVisible({ timeout: 30_000 });

  // 2. Inscripción en un plan que incluye rutina, cobrada en efectivo.
  const planes = page.waitForResponse((r) => r.request().method() === 'GET' && /\/admin\/membresias(\?|$)/.test(r.url()), { timeout: 90_000 });
  await abrir(page, '/admin/inscripciones');
  await page.getByRole('button', { name: 'Nueva inscripción' }).click();
  const plan = planConRutina(await (await planes).json().catch(() => null));
  test.skip(!plan, 'No hay ningún plan activo que incluya rutina');

  const titular = page.getByRole('combobox', { name: /Titular/ });
  await titular.fill(cedula);
  const opcion = page.getByRole('listbox').getByRole('option').filter({ hasText: /Prueba/ }).first();
  await expect(opcion).toBeVisible({ timeout: 30_000 });
  await opcion.click();
  await page.locator('#ni-membresiaId').selectOption(plan);
  await page.getByRole('radio', { name: 'Efectivo', exact: true }).check();
  await page.getByRole('button', { name: 'Confirmar y cobrar' }).click();

  // Tras el cobro se ofrece la factura: se deja para después.
  const factura = page.locator('dialog[open]').filter({ hasText: 'Generar factura' });
  const exito = page.getByText(/Inscripción \d* ?registrada y cobrada/);
  await expect(exito.or(factura).first()).toBeVisible({ timeout: 30_000 });
  if (await factura.isVisible()) await factura.getByRole('button', { name: 'Cancelar' }).click();
  await expect(exito).toBeVisible();

  // 3. Rutina desde la plantilla de su nivel.
  await abrir(page, '/admin/rutinas');
  await page.locator('#rutina-cedula').fill(cedula);
  await page.getByRole('button', { name: 'Consultar' }).click();
  const asignar = page.getByRole('button', { name: 'Asignar rutina' });
  await expect(asignar).toBeVisible({ timeout: 60_000 });
  await asignar.click();
  await expect(page.getByRole('heading', { name: 'Asignar rutina' })).toBeVisible();
  // La plantilla del nivel precarga al menos un ejercicio.
  const ejercicio = page.locator('input[list="lista-ejercicios-rutina"]').first();
  await expect(ejercicio).not.toHaveValue('', { timeout: 30_000 });
  await page.locator('form').getByRole('button', { name: 'Asignar rutina' }).click();
  await expect(page.getByText('Rutina asignada.')).toBeVisible({ timeout: 30_000 });
});
