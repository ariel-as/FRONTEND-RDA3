import { abrir, crearUsuarioRec, desactivarUsuario, entrarAlPanel, expect, test } from './fixtures';

test('28) personal y usuarios: listas, alta de una cuenta REC E2E y su desactivación', async ({ page }) => {
  await entrarAlPanel(page, '/admin/personal');
  await expect(page.getByRole('heading', { name: 'Asistencia del personal' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('table', { name: 'Empleados' }).or(page.getByText('Sin registros')).first()).toBeVisible({ timeout: 60_000 });

  await abrir(page, '/admin/usuarios');
  await expect(page.getByRole('table', { name: 'Cuentas del personal' })).toBeVisible({ timeout: 60_000 });

  const cuenta = await crearUsuarioRec(page);
  test.skip(!cuenta, 'Ningún empleado activo sin cuenta: no se pudo crear el usuario REC');
  await desactivarUsuario(page, cuenta?.correo ?? '');
});
