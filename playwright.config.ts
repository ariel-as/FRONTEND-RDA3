import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas e2e contra el despliegue (no van en el CI).
 * URL: PLAYWRIGHT_BASE_URL. Credenciales: E2E_ADMIN_CORREO y E2E_ADMIN_CLAVE (solo por variables de entorno).
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  // Un archivo por flujo, en serie y en orden (05 abre el turno que usa 06).
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // Render puede estar dormido: la primera carga tarda hasta 90 s.
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL: process.env['PLAYWRIGHT_BASE_URL'] || 'https://planeta-fitness-web.onrender.com',
    navigationTimeout: 90_000,
    actionTimeout: 30_000,
    locale: 'es-EC',
    timezoneId: 'America/Guayaquil',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
