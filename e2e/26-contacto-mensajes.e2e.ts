import { abrir, accionFila, aceptarCookies, correoE2E, dialogoNombrado, entrarAlPanel, expect, letras, marca, telefonoE2E, test } from './fixtures';

test('26) formulario de contacto público y mensaje marcado como respondido por el ADM', async ({ page }) => {
  const ts = marca();
  const nombre = `Prueba ${letras(ts.slice(-8))}`;
  const mensaje = `E2E contacto ${ts}`;

  await abrir(page, '/');
  await aceptarCookies(page);
  await page.locator('#contacto-nombre').fill(nombre, { timeout: 90_000 });
  await page.locator('#contacto-correo').fill(correoE2E(ts));
  await page.locator('#contacto-telefono').fill(telefonoE2E());
  await page.locator('#contacto-mensaje').fill(mensaje);
  await page.getByRole('button', { name: 'Enviar mensaje' }).click();
  await expect(page.getByText('Mensaje enviado correctamente. Te responderemos pronto.')).toBeVisible({ timeout: 60_000 });

  await entrarAlPanel(page, '/admin/mensajes');
  const fila = page.getByRole('table', { name: 'Mensajes de contacto' }).getByRole('row').filter({ hasText: mensaje });
  await expect(fila).toBeVisible({ timeout: 60_000 });
  await accionFila(fila, `Marcar respondido el mensaje de ${nombre}`);
  await dialogoNombrado(page, 'Marcar respondido').getByRole('button', { name: 'Marcar respondido' }).click();
  await expect(page.getByText('Mensaje marcado como respondido.').first()).toBeVisible({ timeout: 30_000 });
  await expect(fila).toContainText('Respondido', { timeout: 30_000 });
});
