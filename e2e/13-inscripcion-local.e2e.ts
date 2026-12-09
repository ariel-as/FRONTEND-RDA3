import { accionFila, asegurarTurno, crearCliente, dialogoNombrado, entrarAlPanel, expect, filaPorId, filtrarInscripciones, inscribir, test } from './fixtures';

test('13) inscripción local pagada en efectivo: Activa en el listado y detalle legible', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  await asegurarTurno(page);
  const c = await crearCliente(page);
  // El listado oculta los pases diarios por defecto: se usa un plan más largo.
  const id = await inscribir(page, c.cedula, 'EF', /pase diario/i);

  const tabla = await filtrarInscripciones(page, c.cedula);
  const fila = filaPorId(tabla, id);
  await expect(fila).toBeVisible();
  await expect(fila.locator('app-insignia-estado')).toHaveText(/Activa/);

  await accionFila(fila, `Detalle de la inscripción ${id}`);
  const detalle = dialogoNombrado(page, `Inscripción ${id}`);
  await expect(detalle).toBeVisible({ timeout: 30_000 });
  await expect(detalle.getByRole('heading', { level: 3 }).first()).toBeVisible();
  await expect(detalle).not.toContainText('{"');
  await expect(detalle).not.toContainText('[object Object]');
  await detalle.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(detalle).toBeHidden();
});
