import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ReportesApi } from '../../../core/api/fase2.api';
import { PermisosService } from '../../../core/services/permisos.service';
import { Reportes } from './reportes';
import { errorRango, graficoDe, parametros, parametrosDe, rangoInicial, seccionesDe } from './reportes.logic';

describe('reportes.logic', () => {
  it('rango inicial de un mes, validación y parámetros', () => {
    expect(rangoInicial(new Date(2026, 2, 15, 12))).toEqual({ desde: '2026-02-15', hasta: '2026-03-15' });
    expect(errorRango('2026-03-02', '2026-03-01')).toContain('anterior');
    expect(errorRango('', '2026-03-01')).toBe('');
    expect(parametros('', '2026-01-01')).toEqual({ hasta: '2026-01-01' });
  });
  it('gráfico con la primera lista de etiqueta y número, escalado al máximo', () => {
    const g = graficoDe({ total: 3, porDia: [{ dia: 'Lunes', entradas: 10 }, { dia: 'Martes', entradas: 5 }] });
    expect(g?.barras).toEqual([{ texto: 'Lunes', valor: 10, pct: 100 }, { texto: 'Martes', valor: 5, pct: 50 }]);
    expect(graficoDe({ total: 1 })).toBeNull();
  });
  it('secciones: valores sueltos y tablas', () => {
    const s = seccionesDe({ total: 2, resumen: { activos: 1 }, filas: [{ a: 1, b: null }] });
    expect(s.lineas.length).toBe(2);
    expect(s.tablas[0].filas).toEqual([['1', '—']]);
  });
});

describe('reporte de inventario sin rango de fechas', () => {
  let api: { ver: jest.Mock; csv: jest.Mock };

  beforeEach(async () => {
    api = { ver: jest.fn(() => of({ data: { total: 1 } })), csv: jest.fn(() => of('a,b')) };
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ReportesApi, useValue: api },
        { provide: PermisosService, useValue: { puede: () => true } },
      ],
    }).compileComponents();
  });

  it('parametrosDe no envía desde/hasta para inventario', () => {
    expect(parametrosDe('inventario', '2026-01-01', '2026-02-01')).toEqual({});
    expect(parametrosDe('ventas', '2026-01-01', '2026-02-01')).toEqual({ desde: '2026-01-01', hasta: '2026-02-01' });
  });

  it('oculta el rango, muestra la nota y ver()/csv() no envían desde/hasta', async () => {
    const fixture = TestBed.createComponent(Reportes);
    const c = fixture.componentInstance as unknown as { elegir: (t: string) => void; ver: () => Promise<void>; csv: () => Promise<void> };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#reporte-desde')).not.toBeNull();

    c.elegir('inventario');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('#reporte-desde')).toBeNull();
    expect(el.querySelector('#reporte-hasta')).toBeNull();
    expect(el.querySelector('#reporte-sin-rango')?.textContent).toContain('Muestra el inventario actual');

    await c.ver();
    expect(api.ver).toHaveBeenCalledWith('inventario', {});

    const crear = (URL.createObjectURL = jest.fn(() => 'blob:x'));
    URL.revokeObjectURL = jest.fn();
    await c.csv();
    expect(crear).toHaveBeenCalled();
    expect(api.csv).toHaveBeenCalledWith('inventario', {});
  });
});
