import { abrir, entrarAlPanel, expect, test } from './fixtures';

/** Cédulas de clientes con inscripción activa, sacadas de la respuesta de /admin/inscripciones. */
function cedulasDe(json: unknown): string[] {
  const raiz = json as { data?: unknown } | unknown[];
  const filas = (Array.isArray(raiz) ? raiz : Array.isArray((raiz as { data?: unknown }).data) ? (raiz as { data: unknown[] }).data : []) as Record<string, unknown>[];
  const hoy = new Date().toISOString().slice(0, 10);
  const out = new Set<string>();
  for (const f of filas) {
    if (f['estado'] && f['estado'] !== 'A') continue;
    if (f['fechaFin'] && String(f['fechaFin']).slice(0, 10) < hoy) continue;
    const t = f['titular'] as { clienteId?: unknown } | undefined;
    const c = String(t?.clienteId ?? f['clienteId'] ?? '');
    if (/^\d{10}$/.test(c)) out.add(c);
  }
  return [...out];
}

test('8) asignar rutina con plantilla a un cliente con plan vigente', async ({ page }) => {
  const candidatos: string[] = [];
  if (process.env['E2E_CLIENTE_CEDULA']) candidatos.push(process.env['E2E_CLIENTE_CEDULA']);
  const lista = page
    .waitForResponse((r) => r.request().method() === 'GET' && /\/admin\/inscripciones(\?|$)/.test(r.url()), { timeout: 150_000 })
    .catch(() => null);
  await entrarAlPanel(page, '/admin/inscripciones');
  const resp = await lista;
  if (resp?.ok()) candidatos.push(...cedulasDe(await resp.json().catch(() => null)));

  await abrir(page, '/admin/rutinas');
  const cedula = page.locator('#rutina-cedula');
  const asignar = page.getByRole('button', { name: 'Asignar rutina' });
  let elegido = '';
  for (const c of candidatos.slice(0, 15)) {
    await cedula.fill(c);
    const ficha = page.waitForResponse((r) => r.url().includes(`/admin/rutinas/cliente/${c}`), { timeout: 60_000 }).catch(() => null);
    await page.getByRole('button', { name: 'Consultar' }).click();
    await ficha;
    await expect(page.getByRole('button', { name: 'Consultar' })).toBeEnabled();
    await page.waitForTimeout(300);
    if (await asignar.isVisible()) {
      elegido = c;
      break;
    }
  }
  test.skip(!elegido, `Ningún cliente con plan vigente que incluya rutina y sin rutina vigente (probados ${candidatos.length})`);
  test.info().annotations.push({ type: 'cliente', description: `${elegido.slice(0, 3)}******${elegido.slice(-1)}` });

  await asignar.click();
  await expect(page.getByRole('heading', { name: 'Asignar rutina' })).toBeVisible();
  // La plantilla del nivel precarga al menos un ejercicio.
  const ejercicio = page.locator('input[list="lista-ejercicios-rutina"]').first();
  await expect(ejercicio).not.toHaveValue('', { timeout: 30_000 });
  await page.locator('form').getByRole('button', { name: 'Asignar rutina' }).click();
  await expect(page.getByText('Rutina asignada.')).toBeVisible({ timeout: 30_000 });
});
