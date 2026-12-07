import { fechaTabla } from './tabla-datos';

describe('fechaTabla (fechas cortas en las tablas)', () => {
  it('fecha sin hora → dd/mm/aaaa', () => {
    expect(fechaTabla('2026-03-09')).toEqual({ fecha: '09/03/2026', hora: '' });
    expect(fechaTabla('2026-03-09T00:00:00.000Z')).toEqual({ fecha: '09/03/2026', hora: '' });
  });

  it('fecha con hora local → hora aparte', () => {
    expect(fechaTabla('2026-03-09 14:05:00')).toEqual({ fecha: '09/03/2026', hora: '14:05' });
  });

  it('no toca lo que no es fecha', () => {
    expect(fechaTabla('PF0112')).toBeNull();
    expect(fechaTabla(12)).toBeNull();
    expect(fechaTabla('2026-03-09 texto')).toBeNull();
  });
});
