import { cuerpoGimnasio, cuerpoHorario, diaIncompleto, diasDe } from './gimnasio.logic';

describe('gimnasio.logic', () => {
  it('horario: lectura, validación y cuerpo', () => {
    const dias = diasDe([{ dia: 'Lunes a viernes', abierto: 'S', horaApertura: '06:00:00', horaCierre: '22:00' }, { dia: 'Domingo', abierto: 'N' }]);
    expect(dias[0]).toEqual({ dia: 'Lunes a viernes', abierto: true, apertura: '06:00', cierre: '22:00' });
    expect(diaIncompleto(dias)).toBe(-1);
    expect(diaIncompleto([{ ...dias[0], cierre: '05:00' }])).toBe(0);
    expect(cuerpoHorario(dias)[1]).toEqual({ dia: 'Domingo', abierto: 'N', horaApertura: null, horaCierre: null });
  });
  it('datos: números y sin vacíos', () => {
    expect(cuerpoGimnasio({ nombre: ' PF ', aforoMax: '50', porcentajeIva: '15', telefono: '' })).toEqual({ nombre: 'PF', aforoMax: 50, porcentajeIva: 15 });
  });
});
