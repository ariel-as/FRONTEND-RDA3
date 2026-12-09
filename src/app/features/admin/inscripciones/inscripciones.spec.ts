import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { ClientesApi, InscripcionesApi, MembresiasAdminApi } from '../../../core/api/fase2.api';
import { PermisosService } from '../../../core/services/permisos.service';
import { FacturaDialogoService } from '../../../shared/factura/factura-dialogo.service';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { Inscripciones } from './inscripciones';
import {
  cuerpoNuevaInscripcion,
  cuerpoRenovar,
  esPaseDiario,
  insigniaSuspension,
  limiteAcompanantes,
  precioConDescuento,
  precioPlan,
  promocionesVigentes,
  puedeAgregarAcompanante,
  requiereAutorizacion,
  sinPasesDiarios,
} from './inscripciones.logic';

const planes = [
  { id: 'M1', nombre: 'Mensual', precioConIva: 30, personas: 1 },
  { id: 'P2', nombre: 'Pareja', precio: 50, personas: 2 },
  { id: 'D1', nombre: 'Pase diario', precio: 3, personas: 1, duracion: 1, unidadDuracion: 'D' },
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
      { id: 1, fechaIni: '2026-01-01', fechaFin: '2026-12-31' },
      { id: 2, fechaIni: '2026-01-01', fechaFin: '2026-06-30' },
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

describe('renovar con promoción', () => {
  it('aplica el descuento de la promoción al precio', () => {
    expect(precioConDescuento(50, 20)).toBe(40);
    expect(precioConDescuento(33.33, 10)).toBe(30);
    expect(precioConDescuento(30, undefined)).toBe(30);
  });
  it('sabe si la promoción pide autorización', () => {
    const promos = [{ id: 1, requiereAutoriz: 'S' }, { id: 2, requiereAutoriz: 'N' }];
    expect(requiereAutorizacion(promos, '1')).toBe(true);
    expect(requiereAutorizacion(promos, '2')).toBe(false);
    expect(requiereAutorizacion(promos, '')).toBe(false);
  });
});

describe('acompañantes', () => {
  it('solo se agregan si el plan es de varias personas y hay cupo', () => {
    expect(puedeAgregarAcompanante({ membresiaId: 'M1', integrantes: [{}] }, planes)).toBe(false);
    expect(puedeAgregarAcompanante({ membresiaId: 'P2', integrantes: [{}] }, planes)).toBe(true);
    expect(puedeAgregarAcompanante({ membresiaId: 'P2', integrantes: [{}, {}] }, planes)).toBe(false);
    expect(puedeAgregarAcompanante({ membresiaId: 'P2', numIntegrantes: 2 }, planes)).toBe(false);
  });
});

describe('listado: pases diarios y suspensiones', () => {
  it('reconoce y oculta los pases diarios', () => {
    expect(esPaseDiario(planes[2])).toBe(true);
    expect(esPaseDiario({ duracion: 1, unidadDuracion: 'M' })).toBe(false);
    const filas = [{ id: 1, membresiaId: 'M1' }, { id: 2, membresiaId: 'D1' }, { id: 3, membresiaId: 'X', duracion: 1, unidadDuracion: 'D' }];
    expect(sinPasesDiarios(filas, planes).map((f) => f.id)).toEqual([1]);
  });
  it('muestra la suspensión programada o en curso', () => {
    const fila = { estado: 'A', suspensiones: [{ fechaInicio: '2026-12-20', fechaFin: '2026-12-31', estado: 'A' }] };
    expect(insigniaSuspension(fila, '2026-12-08')).toEqual({ texto: 'Suspensión programada 20/12–31/12', enCurso: false });
    expect(insigniaSuspension(fila, '2026-12-22')).toEqual({ texto: 'Suspendida', enCurso: true });
    expect(insigniaSuspension(fila, '2027-01-02')).toBeNull();
    expect(insigniaSuspension({ estado: 'A', suspensiones: [{ fechaInicio: '2026-12-20', fechaFin: '2026-12-31', estado: 'X' }] }, '2026-12-08')).toBeNull();
  });
});

describe('pantalla de inscripciones', () => {
  let fixture: ComponentFixture<Inscripciones>;
  let c: { acciones(i: unknown): { texto: string; principal?: boolean; ejecutar(): unknown }[]; cobrar(i: unknown): Promise<string | null>; renovar(i: unknown): Promise<string | null>; filasVisibles(): unknown[]; filas: { set(v: unknown[]): void }; ocultarDiarios: { set(v: boolean): void } };
  const tablas: Record<string, unknown[]> = {
    membresia_promocion: [{ membresiaId: 'P2', promocionId: 5 }],
    promocion: [{ id: 5, descripcion: 'Pareja feliz', porcentaje: 20, requiereAutoriz: 'S', fechaIni: '2020-01-01', fechaFin: '2099-12-31' }],
    empleado: [{ id: '1700000002', nombre: 'Ana', apellido: 'Adm' }],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Inscripciones],
      providers: [
        provideRouter([]),
        { provide: InscripcionesApi, useValue: { listar: () => of({ data: [] }), cobrar: jest.fn(() => of({})), detalle: jest.fn() } },
        { provide: ClientesApi, useValue: { listar: () => of({ data: [{ cedula: '1700000001', nombre: 'Luis', apellido: 'Paz' }, { cedula: '1700000009', nombre: 'Eva', apellido: 'Sol' }] }) } },
        { provide: MembresiasAdminApi, useValue: { listar: () => of({ data: planes }) } },
        { provide: AdminApi, useValue: { tablaFilas: jest.fn((t: string, p: Record<string, string> = {}) => of({ data: (tablas[t] ?? []).filter((f) => !p['membresiaId'] || (f as Record<string, unknown>)['membresiaId'] === p['membresiaId']) })) } },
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

  it('«Agregar acompañante» solo aparece con cupo en planes de varias personas', () => {
    const textos = (i: Record<string, unknown>): string[] => c.acciones({ id: 7, estado: 'A', ...i }).map((a) => a.texto);
    expect(textos({ membresiaId: 'M1' })).not.toContain('Agregar acompañante');
    expect(textos({ membresiaId: 'P2', integrantes: [{}] })).toContain('Agregar acompañante');
    expect(textos({ membresiaId: 'P2', integrantes: [{}, {}] })).not.toContain('Agregar acompañante');
  });

  it('«Ocultar pases diarios» está activo por defecto y se puede desactivar', () => {
    c.filas.set([{ id: 1, membresiaId: 'M1' }, { id: 2, membresiaId: 'D1' }]);
    expect(c.filasVisibles()).toHaveLength(1);
    c.ocultarDiarios.set(false);
    expect(c.filasVisibles()).toHaveLength(2);
  });

  it('renovar: lista promociones del plan, pide ADM solo si la promoción lo requiere y descuenta el total', async () => {
    const formularios = TestBed.inject(FormularioDialogoService);
    void c.renovar({ id: 7, estado: 'A', membresiaId: 'P2', titular: { clienteId: '1712345678' } });
    await new Promise((r) => setTimeout(r));
    const s = formularios.solicitud()!;
    const promo = s.campos.find((x) => x.nombre === 'promocionId')!;
    const adm = s.campos.find((x) => x.nombre === 'empAutorizaId')!;
    expect(promo.tipo).toBe('select');
    s.alCambiar?.({ membresiaId: 'P2' }, s.form);
    await new Promise((r) => setTimeout(r));
    expect(promo.opcionesDe?.({})).toEqual([{ valor: '5', texto: 'Pareja feliz (20 %)' }]);
    expect(adm.visibleSi?.({ membresiaId: 'P2', promocionId: '' })).toBe(false);
    expect(adm.visibleSi?.({ membresiaId: 'P2', promocionId: '5' })).toBe(true);
    s.alCambiar?.({ membresiaId: 'P2', promocionId: '5' }, s.form);
    await new Promise((r) => setTimeout(r));
    expect(adm.opcionesDe?.({})).toEqual([{ valor: '1700000002', texto: 'Ana Adm' }]);
    const total = s.pagos!.total as (v: Record<string, unknown>) => number;
    expect(total({ membresiaId: 'P2', promocionId: '5' })).toBe(40);
    expect(total({ membresiaId: 'P2' })).toBe(50);
    s.alCambiar?.({ membresiaId: 'M1', promocionId: '5' }, s.form);
    await new Promise((r) => setTimeout(r));
    expect(promo.opcionesDe?.({})).toEqual([]);
    formularios.cancelar();
  });

  describe('acciones de acompañantes', () => {
    const titular = { clienteId: '1712345678', nombre: 'Ana' };
    const duo = { id: 8, estado: 'A', membresiaId: 'P2', titular, integrantes: [{ clienteId: '1712345678', nombre: 'Ana', apellido: 'Ruiz', esTitular: 'S' }, { clienteId: '1700000001', nombre: 'Luis', apellido: 'Paz', esTitular: 'N' }] };
    const textos = (i: Record<string, unknown>): string[] => c.acciones(i).map((a) => a.texto);

    it('un plan individual no muestra ninguna acción de acompañante', () => {
      const t = textos({ id: 7, estado: 'A', membresiaId: 'M1', titular });
      expect(t).not.toContain('Agregar acompañante');
      expect(t).not.toContain('Quitar acompañante');
    });

    it('un plan Duo con 1 acompañante muestra «Quitar» con la lista y preseleccionado', async () => {
      const formularios = TestBed.inject(FormularioDialogoService);
      const quitar = c.acciones(duo).find((a) => a.texto === 'Quitar acompañante')!;
      expect(quitar).toBeDefined();
      void quitar.ejecutar();
      await new Promise((r) => setTimeout(r));
      const campo = formularios.solicitud()!.campos[0];
      expect(campo.tipo).toBe('select');
      expect(campo.opciones).toEqual([{ valor: '1700000001', texto: 'Luis Paz — 1700000001' }]);
      expect(formularios.solicitud()!.form.value).toEqual({ cedula: '1700000001' });
      formularios.cancelar();
    });

    it('sin cupo no muestra «Agregar»; sin acompañantes no muestra «Quitar»', () => {
      expect(textos(duo)).not.toContain('Agregar acompañante');
      const solo = textos({ ...duo, integrantes: [duo.integrantes[0]] });
      expect(solo).toContain('Agregar acompañante');
      expect(solo).not.toContain('Quitar acompañante');
    });

    it('«Agregar» usa el combobox de clientes sin los que ya son integrantes', async () => {
      const formularios = TestBed.inject(FormularioDialogoService);
      void c.acciones({ ...duo, integrantes: [duo.integrantes[0]] }).find((a) => a.texto === 'Agregar acompañante')!.ejecutar();
      await new Promise((r) => setTimeout(r));
      const campo = formularios.solicitud()!.campos[0];
      expect(campo.buscable).toBe(true);
      expect(campo.opcionesDe?.({}).map((o) => o.valor)).toEqual(['1700000001', '1700000009']);
      formularios.cancelar();
    });

    it('la acción principal es Cobrar, Renovar o Detalle, nunca la de acompañantes', () => {
      const principal = (i: Record<string, unknown>): string | undefined => c.acciones(i).find((a) => a.principal)?.texto;
      expect(principal({ ...duo, estado: 'P' })).toBe('Cobrar');
      expect(principal(duo)).toBe('Renovar');
      expect(principal({ ...duo, estado: 'S' })).toBe('Detalle');
    });
  });
});
