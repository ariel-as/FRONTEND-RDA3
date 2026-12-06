import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { CajaApi } from '../../../core/api/fase2.api';
import { PermisosService } from '../../../core/services/permisos.service';
import { DialogoService } from '../../../shared/components/dialogo-confirmacion/dialogo.service';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { Caja } from './caja';
import { diferenciaEstimada, diferenciaTexto, resumenCierreSemanal } from './caja.logic';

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
});
