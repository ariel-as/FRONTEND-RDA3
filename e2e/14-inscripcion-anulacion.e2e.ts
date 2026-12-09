import { accionFila, asegurarTurno, crearCliente, dialogoNombrado, entrarAlPanel, expect, filaPorId, filtrarInscripciones, inscribir, marca, test } from './fixtures';

test('14) inscripción cobrada por transferencia y anulada por el ADM', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  await asegurarTurno(page);
  const c = await crearCliente(page);
  // El listado oculta los pases diarios por defecto: se usa un plan más largo.
  const id = await inscribir(page, c.cedula, 'TR', /pase diario/i);

  const tabla = await filtrarInscripciones(page, c.cedula);
  const fila = filaPorId(tabla, id);
  await expect(fila).toBeVisible();

  await accionFila(fila, `Anular la inscripción ${id}`);
  const d = dialogoNombrado(page, `Anular la inscripción ${id}`);
  await expect(d).toBeVisible();
  await d.locator('#fd-motivo').fill(`E2E anulación ${marca()}`);
  await d.getByRole('button', { name: 'Anular inscripción' }).click();
  await expect(page.getByText('Inscripción anulada.')).toBeVisible({ timeout: 30_000 });
  await expect(fila.locator('app-insignia-estado')).toHaveText(/Anulada/);
});
