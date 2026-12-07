import { ejemploCampo, ponerEjemplo } from './ejemplos';

describe('ejemploCampo (placeholders con ejemplo real)', () => {
  it('reconoce los campos de la guía', () => {
    expect(ejemploCampo('fd-cedula')).toBe('Ej.: 1712345678');
    expect(ejemploCampo('ruc')).toBe('Ej.: 1790012345001');
    expect(ejemploCampo('telefono', 'tel')).toBe('Ej.: 0991234567');
    expect(ejemploCampo('correo', 'email')).toBe('Ej.: nombre@correo.com');
    expect(ejemploCampo('codigoProveedor')).toBe('Ej.: MON-473');
    expect(ejemploCampo('lote-0')).toBe('Ej.: L2408-B');
    expect(ejemploCampo('talla')).toBe('Ej.: XL');
    expect(ejemploCampo('precio', 'number')).toBe('Ej.: 12.50');
  });

  it('no pone ejemplo en fechas, casillas, búsquedas ni claves desconocidas', () => {
    expect(ejemploCampo('fechaCaducidad', 'date')).toBeNull();
    expect(ejemploCampo('pagaIva', 'checkbox')).toBeNull();
    expect(ejemploCampo('contrasena', 'password')).toBeNull();
    expect(ejemploCampo('xyz')).toBeNull();
    expect(ejemploCampo('')).toBeNull();
  });

  it('respeta el placeholder que ya tiene el campo', () => {
    const a = document.createElement('input');
    a.id = 'cedula';
    ponerEjemplo(a);
    expect(a.placeholder).toBe('Ej.: 1712345678');
    const b = document.createElement('input');
    b.id = 'cedula';
    b.placeholder = 'Otro';
    ponerEjemplo(b);
    expect(b.placeholder).toBe('Otro');
  });
});
