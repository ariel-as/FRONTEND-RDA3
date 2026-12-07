import { camposCliente, cuerpoCliente, errorCedula, esProtegido, nivelCliente, nombrePersona } from './clientes.logic';

describe('clientes.logic', () => {
  it('la cédula solo se pide al crear', () => {
    expect(camposCliente().map((c) => c.nombre)[0]).toBe('cedula');
    expect(camposCliente({ cedula: '1710034065', nombre: 'Ana' }).some((c) => c.nombre === 'cedula')).toBe(false);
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
