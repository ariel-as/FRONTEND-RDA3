import { expect, test as base, type Locator, type Page } from '@playwright/test';

/** Problemas de red/consola vistos durante la prueba (flujo 9: sin CORS ni 500). */
export interface Vigia {
  problemas: string[];
}

/** Engancha el vigía a una página (también a las que abre la prueba en otro contexto). */
export function vigilar(page: Page, vigia: Vigia): void {
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/CORS|Access-Control-Allow-Origin|blocked by CORS/i.test(t)) vigia.problemas.push(`CORS en consola: ${t}`);
    else if (/\b5\d\d\b/.test(t) && /status|server|servidor|Failed to load resource/i.test(t)) vigia.problemas.push(`Error 5xx en consola: ${t}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 500) vigia.problemas.push(`HTTP ${r.status()} ${r.request().method()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => {
    const f = r.failure()?.errorText ?? '';
    if (/CORS|net::ERR_FAILED/i.test(f) && r.resourceType() !== 'image') vigia.problemas.push(`Petición fallida (${f}) ${r.method()} ${r.url()}`);
  });
}

/** `test` con un vigía automático: al final de cada prueba falla si hubo errores de CORS o respuestas 5xx. */
export const test = base.extend<{ vigia: Vigia }>({
  vigia: [
    async ({ page }, use) => {
      const vigia: Vigia = { problemas: [] };
      vigilar(page, vigia);
      await use(vigia);
      expect(vigia.problemas, 'Sin errores de CORS ni 5xx durante el flujo').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
export type { Locator, Page };

/** Credenciales solo por variables de entorno; si faltan, la prueba se omite. */
export function credenciales(): { correo: string; clave: string } | null {
  const correo = process.env['E2E_ADMIN_CORREO'];
  const clave = process.env['E2E_ADMIN_CLAVE'];
  return correo && clave ? { correo, clave } : null;
}

/** Abre una ruta esperando a Render dormido (hasta 90 s en la primera carga). */
export async function abrir(page: Page, ruta: string): Promise<void> {
  await page.goto(ruta, { timeout: 90_000, waitUntil: 'domcontentloaded' });
}

/** Inicia sesión en el panel (la sesión vive en sessionStorage, así que cada archivo entra de nuevo). */
export async function entrarAlPanel(page: Page, volver = '/admin'): Promise<void> {
  const c = credenciales();
  test.skip(!c, 'Faltan E2E_ADMIN_CORREO y E2E_ADMIN_CLAVE');
  await abrir(page, `/admin/login?volver=${encodeURIComponent(volver)}`);
  await page.locator('#correo').fill(c!.correo, { timeout: 90_000 });
  await page.locator('#contrasena').fill(c!.clave);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  // El backend también puede estar dormido: se espera hasta 90 s.
  await expect(page).toHaveURL((url) => url.pathname.replace(/\/$/, '') === volver.replace(/\/$/, ''), { timeout: 90_000 });
}

/** Diálogo modal abierto (formulario o confirmación). */
export const dialogo = (page: Page) => page.locator('dialog[open]').last();

// ---------------------------------------------------------------------------
// Helpers de los flujos 12 a 34: cada archivo crea lo que necesita.
// ---------------------------------------------------------------------------

/** Diálogo abierto localizado por su título (nunca por posición). */
export const dialogoNombrado = (page: Page, nombre: string | RegExp) => page.getByRole('dialog', { name: nombre });

/** Marca de tiempo única de la prueba. */
export const marca = (): string => String(Date.now());

/** Los nombres solo admiten letras: la marca de tiempo se escribe con letras (0→a … 9→j). */
export const letras = (texto: string): string => texto.replace(/\d/g, (d) => 'abcdefghij'[Number(d)]);

/** Cédula ecuatoriana válida (provincia 01-24, tercer dígito < 6 y dígito verificador). */
export function cedulaValida(): string {
  const azar = (n: number): number => Math.floor(Math.random() * n);
  let base = String(1 + azar(24)).padStart(2, '0') + String(azar(6));
  while (base.length < 9) base += String(azar(10));
  const coef = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  const suma = coef.reduce((s, c, i) => {
    const p = Number(base[i]) * c;
    return s + (p >= 10 ? p - 9 : p);
  }, 0);
  return base + String((10 - (suma % 10)) % 10);
}

/** Correo de prueba reconocible. */
export const correoE2E = (ts = marca()): string => `e2e+${ts}@planetafitness.test`;

/** Teléfono celular válido (09 + 8 dígitos). */
export const telefonoE2E = (): string => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

/** «$1,234.56» o «$1.234,56» → número. */
export function montoDe(texto: string): number {
  const limpio = texto.replace(/[^\d.,-]/g, '');
  const normal = /,\d{1,2}$/.test(limpio) ? limpio.replace(/\./g, '').replace(',', '.') : limpio.replace(/,/g, '');
  return Number(normal);
}

/** Espera un elemento sin fallar: devuelve si apareció. */
export const aparece = (l: Locator, timeout = 15_000): Promise<boolean> => l.waitFor({ state: 'visible', timeout }).then(
  () => true,
  () => false,
);

/** Inicia sesión en el panel con otras credenciales (por ejemplo, un usuario REC). */
export async function entrarComo(page: Page, correo: string, clave: string, volver = '/admin'): Promise<void> {
  await abrir(page, `/admin/login?volver=${encodeURIComponent(volver)}`);
  await page.locator('#correo').fill(correo, { timeout: 90_000 });
  await page.locator('#contrasena').fill(clave);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL((url) => url.pathname.replace(/\/$/, '') === volver.replace(/\/$/, ''), { timeout: 90_000 });
}

/** Fila de una tabla cuya primera celda es exactamente `id`. */
export const filaPorId = (tabla: Locator, id: string): Locator =>
  tabla.locator('tbody tr').filter({ has: tabla.page().locator('td:first-child', { hasText: new RegExp(`^\\s*${id}\\s*$`) }) });

/** Ejecuta una acción de fila: botón principal visible o, si no, desde el menú «⋯». */
export async function accionFila(fila: Locator, nombre: string | RegExp): Promise<void> {
  // El botón «⋯» se llama «Más acciones (<acción>)»: no cuenta como el botón directo.
  const directo = fila.getByRole('button', { name: nombre }).and(fila.locator('button:not([aria-haspopup])'));
  if (await directo.isVisible().catch(() => false)) {
    await directo.click();
    return;
  }
  await fila.getByRole('button', { name: /^Más acciones/ }).click();
  await fila.locator('ul.menu-fila').getByRole('button', { name: nombre }).click();
}

/** El backend rechaza una salida antes de un minuto desde la entrada: espera lo que falte desde `desde` (ms). */
export async function esperarMinutoDesde(page: Page, desde: number): Promise<void> {
  const falta = desde + 62_000 - Date.now();
  if (falta > 0) await page.waitForTimeout(falta);
}

/** Cierra el aviso de cookies del sitio público si está a la vista. */
export async function aceptarCookies(page: Page): Promise<void> {
  const entendido = page.getByRole('button', { name: 'Entendido' });
  if (await aparece(entendido, 5_000)) await entendido.click();
}

/** Cierra el ofrecimiento de factura si aparece (tras un cobro). */
export async function omitirFactura(page: Page): Promise<void> {
  const oferta = dialogoNombrado(page, 'Generar factura');
  if (await aparece(oferta, 10_000)) await oferta.getByRole('button', { name: 'Cancelar' }).click();
  await expect(oferta).toBeHidden();
}

export interface ClienteE2E {
  /** Letras únicas del cliente (van en el nombre y el apellido). */
  clave: string;
  cedula: string;
  nombre: string;
  apellido: string;
  completo: string;
  correo: string;
  telefono: string;
}

/** Crea un cliente en el panel (requiere sesión de ADM o REC). Reintenta si la cédula al azar ya existe. */
export async function crearCliente(page: Page): Promise<ClienteE2E> {
  await abrir(page, '/admin/clientes');
  const ts = marca();
  const clave = letras(ts.slice(-8));
  const c: ClienteE2E = { clave, cedula: cedulaValida(), nombre: `Prueba ${clave}`, apellido: 'Ee Auto', completo: '', correo: correoE2E(ts), telefono: telefonoE2E() };
  c.completo = `${c.nombre} ${c.apellido}`;
  await page.getByRole('button', { name: 'Nuevo cliente' }).click();
  const d = dialogoNombrado(page, 'Nuevo cliente');
  await expect(d).toBeVisible();
  await d.locator('#fd-nombre').fill(c.nombre);
  await d.locator('#fd-apellido').fill(c.apellido);
  await d.locator('#fd-telefono').fill(c.telefono);
  await d.locator('#fd-correo').fill(c.correo);
  const exito = page.getByText('Cliente registrado.');
  for (let intento = 0; intento < 3; intento++) {
    if (intento > 0) c.cedula = cedulaValida();
    await d.locator('#fd-cedula').fill(c.cedula);
    await d.getByRole('button', { name: 'Guardar' }).click();
    await expect(exito.or(d.getByRole('alert')).first()).toBeVisible({ timeout: 30_000 });
    if (await exito.isVisible()) return c;
  }
  throw new Error(`No se pudo crear el cliente E2E: ${await d.getByRole('alert').first().innerText()}`);
}

/** Abre el turno de caja si no hay uno abierto hoy (no cierra ni cuadra nada). */
export async function asegurarTurno(page: Page): Promise<void> {
  await abrir(page, '/admin/caja');
  const abrirTurno = page.getByRole('button', { name: 'Abrir turno' });
  const cerrarTurno = page.getByRole('button', { name: 'Cerrar turno' });
  await expect(abrirTurno.or(cerrarTurno).first()).toBeVisible({ timeout: 60_000 });
  if (await cerrarTurno.isVisible()) return;
  await abrirTurno.click();
  const d = dialogoNombrado(page, 'Abrir turno de caja');
  await expect(d).toBeVisible();
  await expect(d.locator('#fd-turnoId option').nth(1)).toBeAttached();
  await d.locator('#fd-turnoId').selectOption({ index: 1 });
  await d.locator('#fd-saldoInicial').fill('20');
  await d.getByRole('button', { name: 'Abrir turno' }).click();
  await expect(cerrarTurno).toBeVisible({ timeout: 30_000 });
}

/** «Saldo esperado en caja» del turno abierto (abre Caja). */
export async function saldoEsperado(page: Page): Promise<number> {
  await abrir(page, '/admin/caja');
  const dd = page.locator('xpath=//dt[normalize-space()="Saldo esperado en caja"]/following-sibling::dd[1]');
  await expect(dd).toBeVisible({ timeout: 60_000 });
  return montoDe(await dd.innerText());
}

/** Crea un producto E2E activo (como el flujo 4) y devuelve su nombre. */
export async function crearProductoE2E(page: Page): Promise<string> {
  await abrir(page, '/admin/productos');
  const nombre = `E2E Producto ${marca()}`;
  await page.getByRole('button', { name: 'Nuevo producto' }).click();
  const categoria = page.locator('#categoriaId');
  await expect(categoria.locator('option').nth(1)).toBeAttached({ timeout: 60_000 });
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await categoria.selectOption({ index: 1 });
  await page.locator('#nombre').fill(nombre);
  await page.locator('#precio').fill('0.50');
  await expect(page.locator('#nombre')).toHaveValue(nombre);
  await page.getByRole('button', { name: 'Crear producto' }).click();
  await expect(page.getByText('Producto creado.').first()).toBeVisible({ timeout: 30_000 });
  return nombre;
}

/** Inscribe al cliente en el plan activo más barato que el servidor acepte; devuelve el número de la inscripción. */
export async function inscribir(page: Page, cedula: string, metodo: 'EF' | 'TR' = 'EF', excluir?: RegExp): Promise<string> {
  await abrir(page, '/admin/inscripciones');
  await page.getByRole('button', { name: 'Nueva inscripción' }).click();
  const seccion = page.locator('section', { has: page.getByRole('heading', { name: 'Nueva inscripción en el local' }) });
  await expect(seccion).toBeVisible();

  const titular = seccion.getByRole('combobox', { name: /^Titular/ });
  await titular.fill(cedula);
  const opcion = page.getByRole('listbox').getByRole('option').filter({ hasText: cedula });
  await expect(opcion.first()).toBeVisible({ timeout: 30_000 });
  await opcion.first().click();

  const plan = seccion.locator('#ni-membresiaId');
  await expect(plan.locator('option').nth(1)).toBeAttached({ timeout: 30_000 });
  const planes = (await plan.locator('option').evaluateAll((os) => os.map((o) => ({ valor: (o as HTMLOptionElement).value, texto: o.textContent ?? '' }))))
    .filter((o) => o.valor && !(excluir && excluir.test(o.texto)))
    .map((o) => ({ ...o, precio: montoDe(/\(([^)]*)\)\s*$/.exec(o.texto)?.[1] ?? '999999') }))
    .sort((a, b) => a.precio - b.precio);

  const exito = page.getByText(/Inscripción \d+ registrada y cobrada/);
  const error = seccion.locator('.alert-danger');
  for (const p of planes.slice(0, 6)) {
    await plan.selectOption(p.valor);
    const pagos = seccion.getByRole('group', { name: 'Forma de pago' });
    await expect(pagos).toBeVisible();
    if (metodo === 'TR') {
      await pagos.getByRole('radio', { name: 'Transferencia', exact: true }).check();
      await pagos.getByLabel(/Referencia de la transferencia/).fill(`E2E-${marca()}`);
    } else {
      await pagos.getByRole('radio', { name: 'Efectivo', exact: true }).check();
    }
    await seccion.getByRole('button', { name: 'Confirmar y cobrar' }).click();
    await expect(exito.or(error).first()).toBeVisible({ timeout: 30_000 });
    if (await exito.isVisible()) {
      const id = /Inscripción (\d+)/.exec(await exito.innerText())?.[1] ?? '';
      await omitirFactura(page);
      return id;
    }
  }
  throw new Error(`Ningún plan aceptó la inscripción: ${await error.innerText().catch(() => '')}`);
}

/** Filtra el listado de inscripciones por la cédula del titular. */
export async function filtrarInscripciones(page: Page, cedula: string): Promise<Locator> {
  const tabla = page.getByRole('table', { name: 'Inscripciones' });
  const respuesta = page.waitForResponse((r) => /inscripciones/.test(r.url()) && new URL(r.url()).searchParams.get('clienteId') === cedula);
  await page.locator('#filtro-inscripcion-cliente').fill(cedula);
  await respuesta;
  await expect(tabla).toBeVisible();
  return tabla;
}

/** Venta de mostrador con factura; devuelve el número de la venta. */
export async function venderConFactura(page: Page, op: { cedula?: string; cantidad?: number; metodo?: 'EF' | 'TR' } = {}): Promise<string> {
  const cantidad = op.cantidad ?? 1;
  await abrir(page, '/admin/ventas');
  await expect(page.getByRole('heading', { name: 'Nueva venta' })).toBeVisible({ timeout: 60_000 });
  if (op.cedula) {
    const cliente = page.getByRole('combobox', { name: 'Cliente', exact: true });
    await cliente.fill(op.cedula);
    const opcion = page.getByRole('listbox').getByRole('option').filter({ hasText: op.cedula });
    await expect(opcion.first()).toBeVisible({ timeout: 30_000 });
    await opcion.first().click();
  }
  const producto = page.getByRole('combobox', { name: 'Producto', exact: true });
  await producto.click();
  const conStock = page.getByRole('listbox').getByRole('option').filter({ hasText: cantidad > 1 ? /Stock ([2-9]|\d{2,})\b/ : /Stock [1-9]/ }).first();
  await expect(conStock).toBeVisible({ timeout: 30_000 });
  await conStock.click();
  await page.locator('#venta-cantidad').fill(String(cantidad));
  await page.getByRole('button', { name: 'Agregar' }).click();

  const cobrar = page.getByRole('button', { name: 'Cobrar', exact: true });
  await expect(cobrar).toBeEnabled({ timeout: 30_000 });
  await cobrar.click();
  const d = dialogoNombrado(page, 'Cobrar venta');
  await expect(d).toBeVisible();
  if (op.metodo === 'TR') {
    await d.getByRole('radio', { name: 'Transferencia', exact: true }).check();
    await d.getByLabel(/Referencia de la transferencia/).fill(`E2E-${marca()}`);
  } else {
    await d.getByRole('radio', { name: 'Efectivo', exact: true }).check();
  }
  await d.getByRole('button', { name: 'Cobrar', exact: true }).click();

  const oferta = dialogoNombrado(page, 'Generar factura');
  await expect(oferta).toBeVisible({ timeout: 30_000 });
  const ventaId = /Venta (\d+) registrada/.exec(await page.getByText(/Venta \d+ registrada por/).innerText())?.[1] ?? '';
  await oferta.getByRole('button', { name: 'Generar factura' }).click();
  const vista = dialogoNombrado(page, /^Factura/);
  await expect(vista).toBeVisible({ timeout: 30_000 });
  await vista.getByRole('button', { name: 'Cerrar' }).click();
  await expect(page.getByText(/Venta \d+ registrada por .*Factura generada/)).toBeVisible({ timeout: 30_000 });
  expect(ventaId, 'Número de la venta en el mensaje de éxito').not.toBe('');
  return ventaId;
}

/** Orden de compra creada, autorizada y recibida por la prueba (como el flujo 7, con 2 unidades). Devuelve su número o null. */
export async function crearOrdenRecibida(page: Page): Promise<string | null> {
  await abrir(page, '/admin/compras');
  await page.getByRole('button', { name: 'Nueva orden de compra' }).click();
  const proveedor = page.getByRole('combobox', { name: 'Proveedor', exact: true });
  const catalogo = page.getByRole('combobox', { name: 'Agregar producto del catálogo' });
  await proveedor.click();
  const opciones = page.getByRole('listbox').getByRole('option');
  await expect(opciones.first()).toBeVisible({ timeout: 30_000 });
  const total = await opciones.count();
  let hallado = false;
  for (let i = 0; i < total && !hallado; i++) {
    if (i > 0) await proveedor.click();
    await page.getByRole('listbox').getByRole('option').nth(i).click();
    await expect(catalogo.or(page.getByText(/no tiene productos activos en su catálogo|No se pudo cargar el catálogo/)).first()).toBeVisible({ timeout: 30_000 });
    hallado = await catalogo.isVisible();
  }
  if (!hallado) return null;

  await catalogo.click();
  await page.getByRole('listbox').getByRole('option').first().click();
  await expect(page.getByRole('table', { name: 'Líneas de la orden' })).toBeVisible();
  await page.locator('#orden-cantidad-0').fill('2');

  const creada = page.waitForResponse((r) => r.request().method() === 'POST' && /\/admin\/compras\/?(\?.*)?$/.test(r.url()));
  await page.getByRole('button', { name: 'Crear orden' }).click();
  const resp = await creada;
  expect(resp.ok(), `POST /admin/compras respondió ${resp.status()}`).toBeTruthy();
  const cuerpo = (await resp.json().catch(() => ({}))) as { data?: { id?: unknown }; id?: unknown };
  let id = String(cuerpo.data?.id ?? cuerpo.id ?? '');
  await expect(page.getByText('Orden de compra creada.')).toBeVisible();
  if (!id) {
    const nombres = await page.getByRole('button', { name: /^Autorizar la orden \d+$/ }).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? ''));
    id = String(Math.max(...nombres.map((n) => Number(n.replace(/\D/g, '')))));
  }

  await page.getByRole('button', { name: `Autorizar la orden ${id}`, exact: true }).click();
  await dialogoNombrado(page, `Autorizar la orden ${id}`).getByRole('button', { name: 'Autorizar' }).click();
  const recibir = page.getByRole('button', { name: `Recibir mercadería de la orden ${id}`, exact: true });
  await expect(recibir).toBeVisible({ timeout: 30_000 });
  await recibir.click();
  const panel = page.locator('#panel-recepcion');
  await expect(panel.getByRole('heading', { name: `Recibir mercadería de la orden ${id}` })).toBeVisible();
  const futura = new Date(Date.now() + 180 * 86_400_000).toISOString().slice(0, 10);
  for (const f of await panel.locator('input[type="date"]').all()) await f.fill(futura);
  await panel.getByRole('textbox', { name: 'Observación' }).fill(`E2E recepción ${marca()}`);
  await panel.getByRole('button', { name: 'Registrar recepción' }).click();
  await dialogoNombrado(page, `Recibir mercadería de la orden ${id}`).getByRole('button', { name: 'Registrar recepción' }).click();
  await expect(page.getByText(`Recepción registrada en la orden ${id}.`)).toBeVisible({ timeout: 30_000 });
  return id;
}

export interface CuentaWeb {
  correo: string;
  clave: string;
  cedula: string;
  nombre: string;
}

/** Crea una cuenta de cliente desde el sitio público (/cliente/login) y deja la sesión abierta. */
export async function registrarClienteWeb(page: Page): Promise<CuentaWeb> {
  const ts = marca();
  const cuenta: CuentaWeb = { correo: correoE2E(ts), clave: `E2e${ts}`, cedula: cedulaValida(), nombre: 'Prueba' };
  await abrir(page, '/cliente/login');
  const registro = page.locator('#registro');
  await registro.locator('#nombre-registro').fill(cuenta.nombre, { timeout: 90_000 });
  await registro.locator('#apellido-registro').fill(`Ee ${letras(ts.slice(-8))}`);
  await registro.locator('#telefono-registro').fill(telefonoE2E());
  await registro.locator('#correo-registro').fill(cuenta.correo);
  await expect(registro.locator('#nivel option').nth(1)).toBeAttached({ timeout: 60_000 });
  await registro.locator('#nivel').selectOption({ index: 1 });
  await registro.locator('#contrasena-registro').fill(cuenta.clave);
  await registro.locator('#confirmar').fill(cuenta.clave);
  for (let intento = 0; intento < 3; intento++) {
    if (intento > 0) cuenta.cedula = cedulaValida();
    await registro.locator('#cedula-registro').fill(cuenta.cedula);
    await registro.getByRole('button', { name: 'Crear cuenta' }).click();
    const error = registro.locator('.alert-danger, [role="alert"]').first();
    const resultado = await Promise.race([
      page.waitForURL((u) => u.pathname === '/', { timeout: 60_000 }).then(() => 'ok', () => 'nada'),
      error.waitFor({ state: 'visible', timeout: 60_000 }).then(() => 'error', () => 'nada'),
    ]);
    if (resultado === 'ok') return cuenta;
  }
  throw new Error('No se pudo crear la cuenta web E2E.');
}

/** Cierra la sesión del cliente desde el menú «Mi cuenta» del sitio público (escritorio). */
export async function cerrarSesionCliente(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Mi cuenta' }).click();
  await page.locator('#menu-cuenta').getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByRole('link', { name: 'Ingresar' }).first()).toBeVisible({ timeout: 30_000 });
}

/** Crea una cuenta REC para un empleado activo que aún no tenga cuenta. Devuelve las credenciales o null. */
export async function crearUsuarioRec(page: Page): Promise<{ correo: string; clave: string } | null> {
  await abrir(page, '/admin/usuarios');
  const ts = marca();
  const cuenta = { correo: correoE2E(ts), clave: `E2e${ts}` };
  await page.getByRole('button', { name: 'Nueva cuenta' }).click();
  const d = dialogoNombrado(page, 'Nueva cuenta del personal');
  await expect(d).toBeVisible({ timeout: 30_000 });
  await d.locator('#fd-login').fill(cuenta.correo);
  await d.locator('#fd-contrasena').fill(cuenta.clave);
  await d.locator('#fd-confirmacion').fill(cuenta.clave);
  await d.getByRole('checkbox', { name: 'Recepcionista' }).check();
  const empleado = d.getByRole('combobox', { name: /^Empleado/ });
  await empleado.click();
  const opciones = page.getByRole('listbox').getByRole('option');
  if (!(await aparece(opciones.first()))) return null;
  const total = Math.min(await opciones.count(), 10);
  const exito = page.getByText('Cuenta del personal creada.');
  for (let i = 0; i < total; i++) {
    if (i > 0) await empleado.click();
    await page.getByRole('listbox').getByRole('option').nth(i).click();
    await d.getByRole('button', { name: 'Guardar' }).click();
    await expect(exito.or(d.locator('.alert-danger')).first()).toBeVisible({ timeout: 30_000 });
    if (await exito.isVisible()) return cuenta;
  }
  await d.getByRole('button', { name: 'Cancelar' }).click();
  return null;
}

/** Desactiva una cuenta del personal creada por la prueba. */
export async function desactivarUsuario(page: Page, correo: string): Promise<void> {
  await abrir(page, '/admin/usuarios');
  const tabla = page.getByRole('table', { name: 'Cuentas del personal' });
  const fila = tabla.getByRole('row').filter({ hasText: correo });
  const siguiente = page.getByRole('navigation', { name: 'Paginación' }).getByRole('button', { name: 'Siguiente' });
  await expect(tabla).toBeVisible({ timeout: 60_000 });
  for (let i = 0; i < 20 && !(await aparece(fila, 5_000)); i++) {
    if (!(await siguiente.isVisible()) || !(await siguiente.isEnabled())) break;
    await siguiente.click();
  }
  await accionFila(fila, `Desactivar ${correo}`);
  await dialogoNombrado(page, 'Desactivar cuenta').getByRole('button', { name: 'Desactivar' }).click();
  await expect(fila).toContainText('Inactiva', { timeout: 30_000 });
}
