import { UltimaPeticion } from './ultima-peticion';

describe('UltimaPeticion', () => {
  it('solo la última petición sigue vigente', () => {
    const p = new UltimaPeticion();
    const sinFiltro = p.nueva();
    const filtrada = p.nueva();
    expect(sinFiltro()).toBe(false);
    expect(filtrada()).toBe(true);
  });

  it('una respuesta vieja que llega después no pisa a la nueva', async () => {
    const p = new UltimaPeticion();
    let filas: string[] = [];
    const listar = async (datos: string[], demora: number): Promise<void> => {
      const vigente = p.nueva();
      const r = await new Promise<string[]>((ok) => setTimeout(() => ok(datos), demora));
      if (vigente()) filas = r;
    };
    await Promise.all([listar(['Activa', 'Anulada'], 30), listar(['Activa'], 5)]);
    expect(filas).toEqual(['Activa']);
  });
});
