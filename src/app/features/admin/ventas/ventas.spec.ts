import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { ClientesApi, VentasApi } from '../../../core/api/fase2.api';
import { ApiError } from '../../../core/models/api.models';
import { PermisosService } from '../../../core/services/permisos.service';
import { FacturaDialogoService } from '../../../shared/factura/factura-dialogo.service';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { CONSUMIDOR_FINAL, errorAlAgregar, leerCotizacion, leerErroresStock, puedeCobrar, stockDe } from './ventas.logic';
import { Ventas } from './ventas';

const proteina = { id: 'PF0001', nombre: 'Proteína', precioConIva: 28.75, stockVendible: 5 };
const linea = { producto: proteina, cantidad: 2, descuento: 0 };
const cot = { total: 57.5, iva: 7.5, subtotales: {} };

interface Interno {
  agregar(): void;
  cobrar(): Promise<void>;
  anular(id: string): Promise<string | null>;
  lineas: { set(l: unknown[]): void };
  cotizacion: { set(c: unknown): void };
  cotizando: { set(v: boolean): void };
  cliente: { setValue(v: string): void };
  cobrable(): boolean;
  error(): string;
}

describe('lógica de ventas', () => {
  it('sin cliente o sin productos no se puede cobrar', () => {
    expect(puedeCobrar(CONSUMIDOR_FINAL, [], cot, false)).toBe(false);
    expect(puedeCobrar('', [linea], cot, false)).toBe(false);
    expect(puedeCobrar(CONSUMIDOR_FINAL, [linea], null, false)).toBe(false);
    expect(puedeCobrar(CONSUMIDOR_FINAL, [linea], cot, true)).toBe(false);
    expect(puedeCobrar(CONSUMIDOR_FINAL, [linea], cot, false)).toBe(true);
  });

  it('respeta el stock vendible al agregar', () => {
    expect(stockDe({ stockVendible: 3 })).toBe(3);
    expect(stockDe({ disponible: false, stock: 9 })).toBe(0);
    expect(errorAlAgregar(undefined, 1, [])).toBe('Elige un producto.');
    expect(errorAlAgregar(proteina, 4, [linea])).toBe('Solo quedan 3 unidades disponibles de Proteína.');
    expect(errorAlAgregar(proteina, 3, [linea])).toBeNull();
  });

  it('lee la cotización del servidor y los errores de stock por producto', () => {
    const c = leerCotizacion({ data: { total: '57.50', valorIva: 7.5, items: [{ productoId: 'PF0001', totalConIva: 57.5 }] } }, [linea]);
    expect(c).toEqual({ total: 57.5, iva: 7.5, subtotales: { PF0001: 57.5 } });
    expect(leerErroresStock([{ campo: 'items[0].cantidad', mensaje: 'Stock insuficiente' }], 'Conflicto', [linea])).toEqual({ PF0001: 'Stock insuficiente' });
  });
});

describe('pantalla de ventas', () => {
  let fixture: ComponentFixture<Ventas>;
  let c: Interno;
  let api: { crear: jest.Mock; anular: jest.Mock; listar: jest.Mock; cotizar: jest.Mock; detalle: jest.Mock };
  let formularios: FormularioDialogoService;

  beforeEach(async () => {
    api = { crear: jest.fn(), anular: jest.fn(() => of({})), listar: jest.fn(() => of({ data: [] })), cotizar: jest.fn(() => of({ data: cot })), detalle: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [Ventas],
      providers: [
        provideRouter([]),
        { provide: VentasApi, useValue: api },
        { provide: ClientesApi, useValue: { listar: () => of({ data: [] }) } },
        { provide: AdminApi, useValue: { productos: () => of({ data: [proteina] }) } },
        { provide: PermisosService, useValue: { puede: () => true, esAdm: () => true } },
        { provide: FacturaDialogoService, useValue: { idsSinFactura: async () => new Set<string>(), ofrecer: async () => null } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Ventas);
    c = fixture.componentInstance as unknown as Interno;
    formularios = TestBed.inject(FormularioDialogoService);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('sin productos o sin cotización el botón Cobrar está bloqueado y no abre el cobro', async () => {
    expect(c.cobrable()).toBe(false);
    await c.cobrar();
    expect(formularios.solicitud()).toBeNull();
    c.lineas.set([linea]);
    c.cotizacion.set(cot);
    c.cotizando.set(false);
    c.cliente.setValue('');
    expect(c.cobrable()).toBe(false);
    c.cliente.setValue('1712345678');
    expect(c.cobrable()).toBe(true);
  });

  it('consumidor final por encima de $50 no se puede cobrar hasta elegir un cliente identificado', () => {
    c.lineas.set([linea]);
    c.cotizacion.set({ ...cot, total: 50.01 });
    c.cotizando.set(false);
    c.cliente.setValue(CONSUMIDOR_FINAL);
    expect(c.cobrable()).toBe(false);
    c.cotizacion.set({ ...cot, total: 50 });
    expect(c.cobrable()).toBe(true);
  });

  it('mientras cobra el botón queda ocupado y al terminar muestra el resultado', async () => {
    const respuesta = new Subject<unknown>();
    api.crear.mockReturnValue(respuesta);
    c.lineas.set([linea]);
    c.cotizacion.set(cot);
    c.cotizando.set(false);
    const cobro = c.cobrar();
    const envio = formularios.enviar();
    expect(formularios.ocupado()).toBe(true);
    expect(await Promise.race([envio, Promise.resolve('pendiente')])).toBe('pendiente');
    respuesta.next({ data: { id: 31, total: 57.5 } });
    respuesta.complete();
    expect(await envio).toBe(true);
    await cobro;
    expect(formularios.ocupado()).toBe(false);
    expect(api.crear).toHaveBeenCalledWith({ clienteId: CONSUMIDOR_FINAL, items: [{ productoId: 'PF0001', cantidad: 2 }], pagos: [] });
  });

  it('muestra el error del servidor y no cierra el cobro', async () => {
    api.crear.mockReturnValue(throwError(() => new ApiError({ status: 409, mensaje: 'Stock insuficiente de Proteína' })));
    c.lineas.set([linea]);
    c.cotizacion.set(cot);
    c.cotizando.set(false);
    void c.cobrar();
    expect(await formularios.enviar()).toBe(false);
    expect(formularios.errorGeneral()).toBe('Stock insuficiente de Proteína');
    expect(formularios.solicitud()).not.toBeNull();
    expect(formularios.ocupado()).toBe(false);
    formularios.cancelar();
  });

  it('anular una venta pide el motivo y explica la factura en el diálogo', async () => {
    void c.anular('12');
    const s = formularios.solicitud();
    expect(s?.mensaje).toContain('por anular en el SRI');
    expect(await formularios.enviar()).toBe(false);
    expect(api.anular).not.toHaveBeenCalled();
    s?.form.patchValue({ motivo: 'Error de digitación' });
    expect(await formularios.enviar()).toBe(true);
    expect(api.anular).toHaveBeenCalledWith('12', 'Error de digitación');
  });
});
