import { abrir, credenciales, crearUsuarioRec, desactivarUsuario, entrarAlPanel, entrarComo, expect, test, vigilar } from './fixtures';

test('29) permisos por rol: REC no ve Compras ni Usuarios y la URL directa lo bloquea', async ({ page, browser, vigia }) => {
  let correo = process.env['E2E_REC_CORREO'] ?? '';
  let clave = process.env['E2E_REC_CLAVE'] ?? '';
  let creada = false;
  if (!correo || !clave) {
    test.skip(!credenciales(), 'Sin E2E_REC_CORREO/E2E_REC_CLAVE ni credenciales de ADM para crear un REC');
    await entrarAlPanel(page, '/admin');
    const cuenta = await crearUsuarioRec(page);
    test.skip(!cuenta, 'Sin usuario REC: define E2E_REC_CORREO y E2E_REC_CLAVE');
    correo = cuenta?.correo ?? '';
    clave = cuenta?.clave ?? '';
    creada = true;
  }

  const contexto = await browser.newContext();
  const rec = await contexto.newPage();
  vigilar(rec, vigia);
  try {
    await entrarComo(rec, correo, clave);
    const menu = rec.getByRole('navigation', { name: 'Secciones del panel' });
    await expect(menu).toBeAttached({ timeout: 60_000 });
    await expect(menu.locator('a[href^="/admin/ventas"]').first()).toBeAttached();
    await expect(menu.locator('a[href^="/admin/compras"]')).toHaveCount(0);
    await expect(menu.locator('a[href^="/admin/usuarios"]')).toHaveCount(0);

    await abrir(rec, '/admin/compras');
    await expect(rec).toHaveURL((u) => u.pathname.replace(/\/$/, '') === '/admin', { timeout: 60_000 });
    await expect(rec.getByText('Tu cuenta no tiene acceso a esa pantalla.')).toBeVisible();
  } finally {
    await contexto.close();
    if (creada) await desactivarUsuario(page, correo);
  }
});
