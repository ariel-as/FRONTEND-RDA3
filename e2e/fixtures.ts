import { expect, test as base, type Page } from '@playwright/test';

/** Problemas de red/consola vistos durante la prueba (flujo 9: sin CORS ni 500). */
interface Vigia {
  problemas: string[];
}

/** `test` con un vigía automático: al final de cada prueba falla si hubo errores de CORS o respuestas 5xx. */
export const test = base.extend<{ vigia: Vigia }>({
  vigia: [
    async ({ page }, use) => {
      const vigia: Vigia = { problemas: [] };
      page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/CORS|Access-Control-Allow-Origin|blocked by CORS/i.test(t)) vigia.problemas.push(`CORS en consola: ${t}`);
        else if (/\b5\d\d\b/.test(t) && /status|server|servidor|Failed to load resource/i.test(t)) vigia.problemas.push(`Error 5xx en consola: ${t}`);
      });
      page.on('response', (r) => {
        if (r.status() >= 500) vigia.problemas.push(`HTTP ${r.status()} ${r.request().method()} ${r.url()}`);
      });
      page.on('requestfailed', (r) => {
        const f = r.failure()?.errorText ?? '';
        if (/CORS|net::ERR_FAILED/i.test(f) && r.resourceType() !== 'image') vigia.problemas.push(`Petición fallida (${f}) ${r.method()} ${r.url()}`);
      });
      await use(vigia);
      expect(vigia.problemas, 'Sin errores de CORS ni 5xx durante el flujo').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Credenciales solo por variables de entorno; si faltan, la prueba se omite. */
export function credenciales(): { correo: string; clave: string } | null {
  const correo = process.env['E2E_ADMIN_CORREO'];
  const clave = process.env['E2E_ADMIN_CLAVE'];
  return correo && clave ? { correo, clave } : null;
}

/** Abre una ruta esperando a Render dormido (hasta 90 s en la primera carga). */
export async function abrir(page: Page, ruta: string): Promise<void> {
  await page.goto(ruta, { timeout: 90_000, waitUntil: 'domcontentloaded' });
}

/** Inicia sesión en el panel (la sesión vive en sessionStorage, así que cada archivo entra de nuevo). */
export async function entrarAlPanel(page: Page, volver = '/admin'): Promise<void> {
  const c = credenciales();
  test.skip(!c, 'Faltan E2E_ADMIN_CORREO y E2E_ADMIN_CLAVE');
  await abrir(page, `/admin/login?volver=${encodeURIComponent(volver)}`);
  await page.locator('#correo').fill(c!.correo, { timeout: 90_000 });
  await page.locator('#contrasena').fill(c!.clave);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  // El backend también puede estar dormido: se espera hasta 90 s.
  await expect(page).toHaveURL((url) => url.pathname.replace(/\/$/, '') === volver.replace(/\/$/, ''), { timeout: 90_000 });
}

/** Diálogo modal abierto (formulario o confirmación). */
export const dialogo = (page: Page) => page.locator('dialog[open]').last();
