import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { CajaApi } from '../../../core/api/fase2.api';
import { PermisosService } from '../../../core/services/permisos.service';
import { DialogoService } from '../../../shared/components/dialogo-confirmacion/dialogo.service';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { Caja } from './caja';
import { conceptoMovimiento, diferenciaEstimada, diferenciaTexto, montoMovimiento, movimientoNegativo, resumenCierreSemanal, resumenTurno } from './caja.logic';

const turno = { id: 5, turno: 'Mañana', fecha: '2026-12-06', saldoInicial: 20, totalIngresos: 30, totalTransf: 0, totalEgresos: 0, saldoFinal: 50, movimientos: [] };

describe('lógica de caja', () => {
  it('describe faltante, sobrante y sin diferencia', () => {
    expect(diferenciaTexto(0).tono).toBe('cero');
    expect(diferenciaTexto(-2.5).texto).toBe('Faltante de $2.50.');
    expect(diferenciaTexto(1).texto).toBe('Sobrante de $1.00.');
    expect(diferenciaEstimada(48, 50)).toBe(-2);
  });

  it('resume el cierre semanal con los totales de los cuadres', () => {
    const r = resumenCierreSemanal([{ totalIngresos: 10, totalTransf: 5, totalEgresos: 1 }, { totalIngresos: 2.5 }], '2026-12-01', '2026-12-06');
    expect(r[0]).toContain('2 cuadre(s)');
    expect(r[1]).toContain('Efectivo $12.50');
    expect(r[1]).toContain('transferencias $5.00');
  });
});

describe('devoluciones por transferencia', () => {
  it('el resumen muestra recibidas, devoluciones y netas', () => {
    const r = Object.fromEntries(resumenTurno({ totalTransf: 50.1, devolucionesTransf: 20.2 }));
    expect(r['Transferencias recibidas']).toBe(50.1);
    expect(r['Devoluciones por transferencia']).toBe(20.2);
    expect(r['Transferencias netas']).toBeCloseTo(29.9, 10);
    expect(r['Transferencias (aparte)']).toBeUndefined();
    expect(Object.fromEntries(resumenTurno({}))['Transferencias netas']).toBe(0);
  });

  it('devoluciones y egresos van en negativo; el concepto indica el método', () => {
    expect(montoMovimiento({ tipo: 'DEV', monto: 5 })).toBe('−$5.00');
    expect(montoMovimiento({ tipo: 'EGR', monto: 2.5 })).toBe('−$2.50');
    expect(montoMovimiento({ tipo: 'ING', monto: 10 })).toBe('$10.00');
    expect(movimientoNegativo({ tipo: 'ING' })).toBe(false);
    expect(conceptoMovimiento({ concepto: 'Pago anulado', metodoPago: 'TR' })).toBe('Pago anulado (Transferencia)');
    expect(conceptoMovimiento({ concepto: 'Agua', metodoPago: 'EF' })).toBe('Agua (Efectivo)');
  });
});

describe('pantalla de caja', () => {
  let fixture: ComponentFixture<Caja>;
  let componente: Caja;
  let api: { turnoAbierto: jest.Mock; turnos: jest.Mock; cierres: jest.Mock; cuadrar: jest.Mock; movimiento: jest.Mock; abrir: jest.Mock; cierre: jest.Mock };
  let formularios: FormularioDialogoService;

  beforeEach(async () => {
    api = {
      turnoAbierto: jest.fn(() => of(turno)),
      turnos: jest.fn(() => of({ data: [] })),
      cierres: jest.fn(() => of({ data: [] })),
      cuadrar: jest.fn(() => of({ data: { diferencia: 0 } })),
      movimiento: jest.fn(() => of({})),
      abrir: jest.fn(() => of({})),
      cierre: jest.fn(() => of({})),
    };
    await TestBed.configureTestingModule({
      imports: [Caja],
      providers: [
        { provide: CajaApi, useValue: api },
        { provide: AdminApi, useValue: { tablaOpciones: () => of([]) } },
        { provide: PermisosService, useValue: { puede: () => true, esAdm: () => true } },
        { provide: ActivatedRoute, useValue: { fragment: of(null) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Caja);
    componente = fixture.componentInstance;
    formularios = TestBed.inject(FormularioDialogoService);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('al cerrar el turno sin efectivo contado no envía nada', async () => {
    void (componente as unknown as { cerrarTurno(t: unknown): Promise<void> }).cerrarTurno(turno);
    expect(await formularios.enviar()).toBe(false);
    expect(api.cuadrar).not.toHaveBeenCalled();
    formularios.cancelar();
  });

  it('con el efectivo contado pide confirmación antes de cerrar', async () => {
    const dialogo = TestBed.inject(DialogoService);
    const cierre = (componente as unknown as { cerrarTurno(t: unknown): Promise<void> }).cerrarTurno(turno);
    formularios.solicitud()?.form.patchValue({ efectivoContado: 48 });
    expect(await formularios.enviar()).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(dialogo.solicitud()?.resumen?.join(' ')).toContain('Faltante de $2.00');
    expect(api.cuadrar).not.toHaveBeenCalled();
    dialogo.responder(true);
    await cierre;
    expect(api.cuadrar).toHaveBeenCalledWith(5, 48);
  });

  it('la devolución sin número de pago no envía', async () => {
    void (componente as unknown as { movimiento(t: string): Promise<void> }).movimiento('DEV');
    formularios.solicitud()?.form.patchValue({ concepto: 'Pago anulado', monto: 5 });
    expect(await formularios.enviar()).toBe(false);
    expect(api.movimiento).not.toHaveBeenCalled();
    formularios.solicitud()?.form.patchValue({ pagoId: 12 });
    expect(await formularios.enviar()).toBe(true);
    expect(api.movimiento).toHaveBeenCalledWith({ tipo: 'DEV', concepto: 'Pago anulado', monto: 5, pagoId: 12 });
  });

  it('pinta las tarjetas, la nota y la devolución en negativo con ícono', async () => {
    api.turnoAbierto.mockReturnValue(
      of({ ...turno, totalTransf: 40, devolucionesTransf: 15, movimientos: [{ fecha: '2026-12-06T10:00:00', tipo: 'DEV', metodoPago: 'TR', concepto: 'Pago 12 anulado', monto: 15 }] }),
    );
    await (componente as unknown as { pintarTurno(): Promise<void> }).pintarTurno();
    fixture.detectChanges();
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Transferencias recibidas');
    expect(texto).toContain('Devoluciones por transferencia');
    expect(texto).toContain('Transferencias netas');
    expect(texto).toContain('$25.00');
    expect(texto).toContain('Las devoluciones por transferencia no salen del efectivo; se devuelven por el banco.');
    expect(texto).toContain('Pago 12 anulado (Transferencia)');
    const peligro = (fixture.nativeElement as HTMLElement).querySelector('td .text-danger');
    expect(peligro?.textContent).toContain('−$15.00');
    expect(peligro?.querySelector('i.bi')).not.toBeNull();
  });

  it('el detalle de un cuadre muestra las devoluciones por transferencia', async () => {
    const cuadre = { ...turno, efectivoContado: 50, diferencia: 0, totalTransf: 30, devolucionesTransf: 10, movimientos: [{ tipo: 'EGR', metodoPago: 'EF', concepto: 'Limpieza', monto: 3 }] };
    api.turnos.mockReturnValue(of({ data: [cuadre] }));
    (componente as unknown as { ir(p: string): void }).ir('cuadres');
    await (componente as unknown as { cargarCuadres(): Promise<void> }).cargarCuadres();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const boton = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Ver detalle'));
    boton?.click();
    fixture.detectChanges();
    const detalle = el.querySelector('#detalle-cuadre');
    expect(detalle?.textContent).toContain('Devoluciones por transferencia');
    expect(detalle?.textContent).toContain('$20.00');
    expect(detalle?.textContent).toContain('Las devoluciones por transferencia no salen del efectivo');
    expect(detalle?.textContent).toContain('Limpieza (Efectivo)');
    expect(detalle?.querySelector('td .text-danger')?.textContent).toContain('−$3.00');
  });
});
