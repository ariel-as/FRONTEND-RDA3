import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ComprasApi } from '../../../core/api/fase2.api';
import { proveedoresHttp } from '../../../core/testing/ayudas';
import { CacheCatalogos } from '../../../core/services/cache-catalogos.service';
import { CLAVES, StorageService } from '../../../core/services/storage.service';
import { ValoresPago, cuerpoPago, erroresPago, fechaCorta, seccionPagos, totalesCxp, vistaPago } from './pagos-proveedor.logic';

const tr: ValoresPago = { monto: '50', metodoPago: 'TR', referencia: 'TRF-1', observacion: '' };

describe('pagos-proveedor.logic', () => {
  it('insignia de pago: N, P, C y sin recepción', () => {
    expect(vistaPago({ estadoPago: 'N' })).toMatchObject({ texto: 'Por pagar', variante: 'advertencia' });
    expect(vistaPago({ estadoPago: 'P' })).toMatchObject({ texto: 'Pagada en parte', variante: 'info' });
    expect(vistaPago({ estadoPago: 'C' })).toMatchObject({ texto: 'Pagada', variante: 'exito' });
    expect(vistaPago({ estadoPago: null })).toBeNull();
  });

  it('transferencia sin referencia da error', () => {
    expect(erroresPago({ ...tr, referencia: ' ' }, 100, null).referencia).toBe('Escribe la referencia de la transferencia.');
    expect(erroresPago(tr, 100, null)).toEqual({});
  });

  it('el monto no puede superar el saldo ni ser cero', () => {
    expect(erroresPago({ ...tr, monto: '100.01' }, 100, null).monto).toContain('saldo pendiente');
    expect(erroresPago({ ...tr, monto: '100.00' }, 100, null).monto).toBeUndefined();
    expect(erroresPago({ ...tr, monto: '0' }, 100, null).monto).toBe('El monto debe ser mayor que cero.');
    expect(erroresPago({ ...tr, monto: '' }, 100, null).monto).toBe('Escribe el monto a pagar.');
  });

  it('acepta el monto numérico que entrega el input type="number"', () => {
    expect(erroresPago({ ...tr, monto: 0.01 }, 100, null)).toEqual({});
    expect(erroresPago({ ...tr, monto: 100 }, 100, null)).toEqual({});
    expect(erroresPago({ ...tr, monto: 100.01 }, 100, null).monto).toContain('saldo pendiente');
    expect(erroresPago({ ...tr, monto: null }, 100, null).monto).toBe('Escribe el monto a pagar.');
    expect(cuerpoPago({ ...tr, monto: 0.01 })).toEqual({ monto: 0.01, metodoPago: 'TR', referencia: 'TRF-1' });
    expect(cuerpoPago({ ...tr, monto: 100 })).toMatchObject({ monto: 100 });
  });

  it('en efectivo el monto no puede superar lo que hay en caja', () => {
    const ef: ValoresPago = { ...tr, metodoPago: 'EF', referencia: '' };
    expect(erroresPago({ ...ef, monto: '30' }, 100, 20).monto).toBe('En caja solo hay $20.00 en efectivo.');
    expect(erroresPago({ ...ef, monto: '20' }, 100, 20)).toEqual({});
  });

  it('cuerpo exacto del pago', () => {
    expect(cuerpoPago({ ...tr, observacion: ' ok ' })).toEqual({ monto: 50, metodoPago: 'TR', referencia: 'TRF-1', observacion: 'ok' });
    expect(cuerpoPago({ ...tr, metodoPago: 'EF' })).toEqual({ monto: 50, metodoPago: 'EF' });
  });

  it('totales de cuentas por pagar', () => {
    const t = totalesCxp([
      { saldo: 10.1, vencida: true },
      { saldo: 20.2, vencida: false },
      { saldo: 0, vencida: true },
    ]);
    expect(t).toEqual({ total: 30.3, vencido: 10.1, pendientes: 2 });
  });

  it('fecha corta y sección de pagos', () => {
    expect(fechaCorta('2026-12-10')).toBe('10/12/2026');
    expect(fechaCorta(null)).toBe('—');
    const s = seccionPagos({ pagos: [{ fecha: '2026-12-01', monto: 5, metodoPago: 'TR', referencia: 'X1', empleado: 'Ana' }], resumen: { valorRecibido: 10, notasCredito: 0, totalPagado: 5, saldo: 5, fechaVencPago: '2026-12-31' } });
    expect(s['saldo']).toBe('$5.00');
    expect(s['fechaLimite']).toBe('31/12/2026');
    expect(String(s['pagosRegistrados'])).toContain('$5.00 · transferencia · X1 · Ana');
  });
});

describe('ComprasApi pagos', () => {
  let api: ComprasApi;
  let http: HttpTestingController;
  const url = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...proveedoresHttp()] });
    api = TestBed.inject(ComprasApi);
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(StorageService).escribirSesion(CLAVES.sesionToken, 'token-abc');
  });
  afterEach(() => http.verify());

  it('lee los pagos de una orden', async () => {
    const p = firstValueFrom(api.pagos(7));
    const req = http.expectOne(`${url}/admin/compras/7/pagos`);
    expect(req.request.method).toBe('GET');
    req.flush({ data: { ordenCompraId: 7, pagos: [] } });
    await p;
  });

  it('registra un pago con el cuerpo exacto e invalida la caché', async () => {
    const cache = TestBed.inject(CacheCatalogos);
    const invalidar = jest.spyOn(cache, 'invalidar');
    const p = firstValueFrom(api.registrarPago(7, { monto: 1, metodoPago: 'TR', referencia: 'R' }));
    const req = http.expectOne(`${url}/admin/compras/7/pagos`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ monto: 1, metodoPago: 'TR', referencia: 'R' });
    req.flush({ data: { pago: {} } }, { status: 201, statusText: 'Created' });
    await p;
    expect(invalidar).toHaveBeenCalledWith('compra');
  });

  it('lista las cuentas por pagar con filtros', async () => {
    const p = firstValueFrom(api.cuentasPorPagar({ proveedorId: 3, vencidas: 'S', page: 1, limit: 100 }));
    const req = http.expectOne((r) => r.url.startsWith(`${url}/admin/cuentas-por-pagar`));
    expect(req.request.urlWithParams).toContain('vencidas=S');
    expect(req.request.urlWithParams).toContain('limit=100');
    req.flush({ data: [] });
    await p;
  });
});
