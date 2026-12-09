import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ReportesApi } from '../../../core/api/fase2.api';
import { PermisosService } from '../../../core/services/permisos.service';
import { Reportes } from './reportes';
import { errorRango, graficoDe, graficoReporte, parametros, parametrosDe, presentarClientes, rangoInicial, seccionesDe } from './reportes.logic';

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

describe('reportes legibles', () => {
  const fila = (clienteId: string, nombre: string, plan: string, fechaFin: string, extra: Record<string, unknown> = {}) => ({ clienteId, nombre, plan, membresiaId: 'TRI', fechaInicio: '2026-01-01', fechaFin, esTitular: true, inscripcionId: 7, ...extra });
  const datos = {
    dias: 7,
    activos: [fila('1', 'Ana Paz', 'Trimestral', '2026-12-12'), fila('2', 'Luis Mora', 'Anual', '2027-06-01'), fila('9999999999', 'CONSUMIDOR FINAL', 'Anual', '2027-06-01'), fila('3', 'Pase Uno', 'Pase diario', '2026-12-10', { membresiaId: 'PDI' })],
    vencidos: [fila('4', 'Eva Rey', 'Mensual', '2026-11-01')],
  };

  it('clientes: tarjetas, barras semánticas y tabla sin ids ni excluidos', () => {
    const p = presentarClientes(datos, '2026-12-09');
    expect(p.tarjetas.map((t) => [t.etiqueta.split(' ')[0], t.valor, t.tono])).toEqual([['Activos', 1, 'success'], ['Por', 1, 'warning'], ['Vencidos', 1, 'danger']]);
    expect(p.grafico?.barras.map((b) => [b.valor, b.tono, !!b.icono])).toEqual([[1, 'success', true], [1, 'warning', true], [1, 'danger', true]]);
    const t = p.seccion.tablas[0];
    expect(t.columnas).toEqual(['Cliente', 'Plan', 'Inicio', 'Fin', 'Días restantes', 'Estado']);
    expect(t.filas.map((f) => [f[0], f[4], f[5]])).toEqual([['Ana Paz · 1', '3', 'Por vencer'], ['Eva Rey · 4', '—', 'Vencido'], ['Luis Mora · 2', '174', 'Activo']]);
    expect(JSON.stringify(t.filas)).not.toMatch(/CONSUMIDOR|Pase diario/);
  });

  it('las tablas ocultan ids y códigos y muestran Sí/No', () => {
    const s = seccionesDe({ cuadres: [{ id: 5, turnoId: 1, turno: 'Mañana', cerrado: true, diferencia: 1.5 }] });
    expect(s.tablas[0].columnas).toEqual(['Turno', 'Cerrado', 'Diferencia']);
    expect(s.tablas[0].filas).toEqual([['Mañana', 'Sí', '$1.50']]);
  });

  it('los gráficos usan montos o cantidades, nunca ids', () => {
    const g = graficoReporte('ganancia', { productos: [{ productoId: 'P1', nombre: 'Agua', ganancia: 5 }, { productoId: 'P2', nombre: 'Barra', ganancia: 10 }] });
    expect(g?.barras.map((b) => b.texto)).toEqual(['Agua', 'Barra']);
    expect(g?.dinero).toBe(true);
    expect(graficoDe([{ productoId: 'P1', clienteId: 'x', monto: 3 }])).toBeNull();
  });
});
