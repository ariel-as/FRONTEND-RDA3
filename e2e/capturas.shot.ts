import { test, type Browser, type Page } from '@playwright/test';
import { credenciales } from './fixtures';

const ANCHOS = [390, 1440] as const;
const TEMAS = ['dark', 'light'] as const;
const PANEL: [string, string][] = [
  ['dashboard', '/admin'],
  ['productos', '/admin/productos'],
  ['ventas', '/admin/ventas'],
  ['compras', '/admin/compras'],
  ['inventario', '/admin/inventario'],
  ['inscripciones', '/admin/inscripciones'],
];

async function esperar(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 90_000 }).catch(() => undefined);
  await page.waitForTimeout(800);
}

async function foto(page: Page, nombre: string, ancho: number, tema: string): Promise<void> {
  // Recorre la página para que carguen las imágenes diferidas (loading="lazy") antes de la captura completa.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(600);

  await page.screenshot({ path: `capturas/${nombre}-${ancho}-${tema === 'dark' ? 'oscuro' : 'claro'}.png`, fullPage: true });
}

async function contexto(browser: Browser, ancho: number, tema: (typeof TEMAS)[number]): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: ancho, height: ancho < 768 ? 844 : 900 }, colorScheme: tema });
  return ctx.newPage();
}

for (const ancho of ANCHOS) {
  for (const tema of TEMAS) {
    test(`capturas ${ancho}px ${tema}`, async ({ browser }) => {
      const page = await contexto(browser, ancho, tema);
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await esperar(page);
      await foto(page, 'inicio', ancho, tema);
      const sufijo = `${ancho}-${tema === 'dark' ? 'oscuro' : 'claro'}`;
      await page.screenshot({ path: `capturas/inicio-arriba-${sufijo}.png` });
      if (ancho < 1024) {
        await page.getByRole('button', { name: 'Abrir el menú' }).click();
        await page.waitForTimeout(400);
        await page.screenshot({ path: `capturas/menu-movil-${sufijo}.png` });
        await page.getByRole('button', { name: 'Cerrar el menú' }).click();
      }
      await page.goto('/checkout', { waitUntil: 'domcontentloaded' });
      await esperar(page);
      await foto(page, 'checkout', ancho, tema);
      await page.goto('/cliente/login', { waitUntil: 'domcontentloaded' });
      await esperar(page);
      await foto(page, 'login-cliente', ancho, tema);
      await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });
      await esperar(page);
      await foto(page, 'login-panel', ancho, tema);

      const c = credenciales();
      if (!c) return;
      await page.locator('#correo').fill(c.correo, { timeout: 90_000 });
      await page.locator('#contrasena').fill(c.clave);
      await page.getByRole('button', { name: 'Iniciar sesión' }).click();
      await page.waitForURL(/\/admin\/?$/, { timeout: 90_000 });
      for (const [nombre, ruta] of PANEL) {
        await page.goto(ruta, { waitUntil: 'domcontentloaded' });
        await esperar(page);
        await foto(page, nombre, ancho, tema);
      }
      // Compras: diálogo o panel de recepción de la primera orden que se pueda recibir.
      await page.goto('/admin/compras', { waitUntil: 'domcontentloaded' });
      await esperar(page);
      const recibir = page.getByRole('button', { name: /^Recibir mercadería de la orden/ }).first();
      if (await recibir.isVisible().catch(() => false)) {
        await recibir.click();
        await page.waitForTimeout(1200);
        await foto(page, 'compras-recepcion', ancho, tema);
      }
      await page.context().close();
    });
  }
}
