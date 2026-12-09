import { camposCliente, cuerpoCliente, errorCedula, esProtegido, nivelCliente, nombrePersona } from './clientes.logic';
import { construirGrupo, valoresDe } from '../../../shared/formulario-dialogo/formulario-dialogo.service';

describe('clientes.logic', () => {
  it('la cédula solo se pide al crear', () => {
    expect(camposCliente().map((c) => c.nombre)[0]).toBe('cedula');
    expect(camposCliente({ cedula: '1710034065', nombre: 'Ana' }).some((c) => c.nombre === 'cedula')).toBe(false);
  });
  it('editar envía los 4 datos adicionales con los valores actuales', () => {
    const extra = { ruc: '1710034065001', direccion: 'Av. Amazonas N34-120', sector: 'La Carolina', fechaNacimiento: '1995-04-20' };
    const campos = camposCliente({ cedula: '1710034065', nombre: 'Ana', apellido: 'Paz', ...extra, fechaNacimiento: '1995-04-20T00:00:00.000Z' });
    const form = construirGrupo(campos);
    expect(form.valid).toBe(true);
    expect(cuerpoCliente(valoresDe(campos, form))).toMatchObject(extra);
  });
  it('crear funciona sin los datos adicionales (van como null)', () => {
    const campos = camposCliente();
    const form = construirGrupo(campos);
    form.patchValue({ cedula: '1710034065', nombre: 'Ana', apellido: 'Paz' });
    expect(form.valid).toBe(true);
    expect(cuerpoCliente(valoresDe(campos, form))).toMatchObject({ ruc: null, direccion: null, sector: null, fechaNacimiento: null });
  });
  it('valida el dígito verificador', () => {
    expect(errorCedula({ cedula: '1710034065' })).toBeNull();
    expect(errorCedula({ cedula: '1710034066' })).toBeTruthy();
    expect(errorCedula({ nombre: 'x' })).toBeNull();
  });
  it('consumidor final protegido, nivel y nombre', () => {
    expect(esProtegido({ cedula: '9999999999' })).toBe(true);
    expect(nivelCliente({ cedula: '9999999999' })).toBe('No aplica');
    expect(nivelCliente({ cedula: '1', nivelId: 'INT' })).toBe('Intermedio');
    expect(nombrePersona({ nombre: 'Ana', apellido: 'Paz' })).toBe('Ana Paz');
  });
  it('cuerpo sin vacíos y recortado', () => {
    expect(cuerpoCliente({ nombre: ' Ana ', telefono: '', nivelId: 'PRI' })).toEqual({ nombre: 'Ana', nivelId: 'PRI' });
  });
});
