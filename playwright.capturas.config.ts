import { defineConfig } from '@playwright/test';

/** Capturas de revisión visual (npm run capturas): 390 y 1440 px, tema oscuro y claro. Se guardan en capturas/. */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'capturas.shot.ts',
  workers: 1,
  retries: 0,
  timeout: 600_000,
  reporter: [['list']],
  outputDir: 'test-results/capturas',
  use: {
    baseURL: process.env['PLAYWRIGHT_BASE_URL'] || 'https://planeta-fitness-web.onrender.com',
    navigationTimeout: 90_000,
    actionTimeout: 30_000,
    locale: 'es-EC',
    timezoneId: 'America/Guayaquil',
  },
});
