import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { InscripcionesApi, MembresiasAdminApi } from '../../../core/api/fase2.api';
import { PermisosService } from '../../../core/services/permisos.service';
import { FacturaDialogoService } from '../../../shared/factura/factura-dialogo.service';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { Inscripciones } from './inscripciones';
import { cuerpoNuevaInscripcion, cuerpoRenovar, limiteAcompanantes, precioPlan, promocionesVigentes } from './inscripciones.logic';

const planes = [
  { id: 'M1', nombre: 'Mensual', precioConIva: 30, personas: 1 },
  { id: 'P2', nombre: 'Pareja', precio: 50, personas: 2 },
];

describe('lógica de inscripciones', () => {
  it('toma el precio y el límite de acompañantes del plan', () => {
    expect(precioPlan(planes, 'M1')).toBe(30);
    expect(precioPlan(planes, 'P2')).toBe(50);
    expect(limiteAcompanantes(planes, 'M1')).toBe(0);
    expect(limiteAcompanantes(planes, 'P2')).toBe(1);
  });

  it('solo ofrece promociones vigentes de ese plan', () => {
    const rel = [{ promocionId: 1 }, { promocionId: 2 }];
    const promos = [
      { id: 1, fechaInicio: '2026-01-01', fechaFin: '2026-12-31' },
      { id: 2, fechaInicio: '2026-01-01', fechaFin: '2026-06-30' },
      { id: 3 },
    ];
    expect(promocionesVigentes(rel, promos, '2026-12-06').map((p) => p['id'])).toEqual([1]);
    expect(promocionesVigentes([], promos, '2026-12-06')).toEqual([]);
  });

  it('arma los cuerpos con la misma forma de la referencia', () => {
    const pagos = [{ metodoPago: 'EF' as const, monto: 30 }];
    expect(cuerpoNuevaInscripcion({ clienteId: ' 1712345678 ', membresiaId: 'M1', fechaInicio: '', promocionId: '4', empAutorizaId: '' }, ['1700000001'], pagos)).toEqual({
      clienteId: '1712345678',
      membresiaId: 'M1',
      acompanantes: ['1700000001'],
      promocionId: 4,
      pagos,
    });
    expect(cuerpoRenovar({ membresiaId: 'M1', promocionId: undefined, empAutorizaId: '1700000002' }, pagos)).toEqual({ membresiaId: 'M1', empAutorizaId: '1700000002', pagos });
  });
});

describe('pantalla de inscripciones', () => {
  let fixture: ComponentFixture<Inscripciones>;
  let c: { acciones(i: unknown): { texto: string }[]; cobrar(i: unknown): Promise<string | null> };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Inscripciones],
      providers: [
        provideRouter([]),
        { provide: InscripcionesApi, useValue: { listar: () => of({ data: [] }), cobrar: jest.fn(() => of({})), detalle: jest.fn() } },
        { provide: MembresiasAdminApi, useValue: { listar: () => of({ data: planes }) } },
        { provide: PermisosService, useValue: { puede: () => true, esAdm: () => true } },
        { provide: FacturaDialogoService, useValue: { idsSinFactura: async () => new Set<string>(), ofrecer: async () => null } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Inscripciones);
    c = fixture.componentInstance as unknown as typeof c;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('la inscripción pendiente de pago muestra «Cobrar»; la activa no', () => {
    const textos = (estado: string): string[] => c.acciones({ id: 7, estado }).map((a) => a.texto);
    expect(textos('P')).toContain('Cobrar');
    expect(textos('A')).not.toContain('Cobrar');
    expect(textos('A')).toEqual(expect.arrayContaining(['Renovar', 'Suspender', 'Anular']));
    expect(textos('X')).toEqual(['Detalle']);
  });

  it('«Cobrar» abre el cobro con el total de la inscripción y el titular', async () => {
    const formularios = TestBed.inject(FormularioDialogoService);
    void c.cobrar({ id: 7, estado: 'P', total: 30, plan: 'Mensual', titular: { clienteId: '1712345678', nombre: 'Ana' } });
    const s = formularios.solicitud();
    expect(s?.pagos?.total).toBe(30);
    expect(s?.pagos?.cliente).toBe('1712345678');
    formularios.cancelar();
  });
});
