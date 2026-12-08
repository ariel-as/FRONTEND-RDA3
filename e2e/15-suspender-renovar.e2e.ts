import { accionFila, asegurarTurno, crearCliente, dialogoNombrado, entrarAlPanel, expect, filaPorId, filtrarInscripciones, inscribir, marca, test } from './fixtures';

const enDias = (n: number): string => new Date(Date.now() + n * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' });

test('15) renovar y registrar una suspensión futura de una inscripción', async ({ page }) => {
  await entrarAlPanel(page, '/admin');
  await asegurarTurno(page);
  const c = await crearCliente(page);
  // Un pase diario termina hoy: la suspensión debe empezar antes del fin de la membresía, así que se usa un plan más largo.
  const id = await inscribir(page, c.cedula, 'EF', /pase diario/i);
  const tabla = await filtrarInscripciones(page, c.cedula);
  const fila = filaPorId(tabla, id);
  await expect(fila).toBeVisible();

  // Renovación con el mismo plan, cobrada en efectivo.
  await accionFila(fila, `Renovar la inscripción ${id}`);
  const renovar = dialogoNombrado(page, `Renovar la inscripción ${id}`);
  await expect(renovar).toBeVisible();
  const pagos = renovar.getByRole('group', { name: 'Forma de pago' });
  await expect(pagos).toBeVisible({ timeout: 30_000 });
  await pagos.getByRole('radio', { name: 'Efectivo', exact: true }).check();
  await renovar.getByRole('button', { name: 'Confirmar y cobrar' }).click();
  await expect(page.getByText('Inscripción renovada.')).toBeVisible({ timeout: 30_000 });

  // Suspensión médica que empieza en 10 días.
  await expect(fila).toBeVisible();
  await accionFila(fila, `Suspender la inscripción ${id}`);
  const suspender = dialogoNombrado(page, `Suspender la inscripción ${id}`);
  await expect(suspender).toBeVisible();
  await suspender.locator('#fd-fechaInicio').fill(enDias(10));
  await suspender.locator('#fd-fechaFin').fill(enDias(17));
  await suspender.locator('#fd-motivo').fill(`E2E suspensión ${marca()}`);
  await suspender.locator('#fd-certificado').fill('E2E-CERT-001');
  await suspender.getByRole('button', { name: 'Suspender', exact: true }).click();
  await expect(page.getByText('Inscripción suspendida.')).toBeVisible({ timeout: 30_000 });
});
