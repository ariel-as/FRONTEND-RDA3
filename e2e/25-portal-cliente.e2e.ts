import { abrir, aceptarCookies, cerrarSesionCliente, expect, registrarClienteWeb, test } from './fixtures';

test('25) portal del cliente: ingreso, Mi cuenta, Mi rutina, Mis planes y salida', async ({ page }) => {
  const cuenta = await registrarClienteWeb(page);
  await aceptarCookies(page);
  await cerrarSesionCliente(page);

  await abrir(page, '/cliente/login');
  const login = page.locator('#panel-login');
  await login.locator('#correo').fill(cuenta.correo, { timeout: 90_000 });
  await login.locator('#contrasena').fill(cuenta.clave);
  await login.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/', { timeout: 60_000 });

  await abrir(page, '/cliente/mi-cuenta');
  for (const titulo of ['Mi perfil', 'Mis inscripciones', 'Mi rutina y mi semana', 'Mis notificaciones']) {
    await expect(page.getByRole('heading', { name: titulo, level: 2 })).toBeVisible({ timeout: 60_000 });
  }
  await expect(page.getByText(cuenta.correo).first()).toBeVisible();
  await expect(page.locator('section[aria-labelledby="titulo-mis-notificaciones"]')).not.toHaveAttribute('aria-busy', 'true', { timeout: 30_000 });
  await expect(page.locator('main .alert-danger')).toHaveCount(0);

  await abrir(page, '/cliente/mis-pedidos');
  await expect(page.getByRole('heading', { name: 'Mis planes', level: 2 })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('heading', { name: 'Pedidos de la tienda', level: 2 })).toBeVisible();
  await expect(page.locator('section[aria-labelledby="titulo-mis-planes"]')).not.toHaveAttribute('aria-busy', 'true', { timeout: 30_000 });
  await expect(page.locator('main .alert-danger')).toHaveCount(0);

  await cerrarSesionCliente(page);
});
