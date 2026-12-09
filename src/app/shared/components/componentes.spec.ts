import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { AvisoServidorService } from '../../core/services/aviso-servidor.service';
import { MensajesService } from '../../core/services/mensajes.service';
import { TemaService } from '../../core/services/tema.service';
import { proveedoresHttp } from '../../core/testing/ayudas';
import { estadoDeFactura, resolverEstado } from '../estados';
import { AvisoServidor } from './aviso-servidor/aviso-servidor';
import { BotonAccion } from './boton-accion/boton-accion';
import { CampoFormulario } from './campo-formulario/campo-formulario';
import { ComboboxBusqueda, OpcionCombo } from './combobox-busqueda/combobox-busqueda';
import { DialogoConfirmacion } from './dialogo-confirmacion/dialogo-confirmacion';
import { DialogoService } from './dialogo-confirmacion/dialogo.service';
import { EstadoVacio } from './estado-vacio/estado-vacio';
import { InsigniaEstado } from './insignia-estado/insignia-estado';
import { Mensaje } from './mensaje/mensaje';
import { PageHeader } from './page-header/page-header';
import { ResumenErroresFormulario } from './resumen-errores-formulario/resumen-errores-formulario';
import { SelectorTema } from './selector-tema/selector-tema';
import { ColumnaTabla, TablaDatos } from './tabla-datos/tabla-datos';

function crear<T>(tipo: new () => T, entradas: Record<string, unknown> = {}): ComponentFixture<T> {
  const fixture = TestBed.createComponent(tipo);
  Object.entries(entradas).forEach(([k, v]) => fixture.componentRef.setInput(k, v));
  fixture.detectChanges();
  return fixture;
}
const html = (f: ComponentFixture<unknown>) => f.nativeElement as HTMLElement;

describe('componentes compartidos', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [...proveedoresHttp(), provideRouter([])] });
  });

  describe('boton-accion', () => {
    it('muestra el estado de carga: spinner, texto y deshabilitado (sin doble envío)', () => {
      const f = crear(BotonAccion);
      const emitido = jest.fn();
      f.componentInstance.pulsado.subscribe(emitido);
      const boton = html(f).querySelector('button') as HTMLButtonElement;
      boton.click();
      expect(emitido).toHaveBeenCalledTimes(1);

      f.componentRef.setInput('cargando', true);
      f.componentRef.setInput('textoCargando', 'Cobrando…');
      f.detectChanges();
      expect(boton.disabled).toBe(true);
      expect(boton.getAttribute('aria-busy')).toBe('true');
      expect(boton.textContent).toContain('Cobrando…');
      expect(boton.querySelector('.spinner-border')).not.toBeNull();
      boton.click();
      expect(emitido).toHaveBeenCalledTimes(1);
    });
    it('el tipo peligro va en rojo con contorno y el primario en amarillo', () => {
      const f = crear(BotonAccion, { tipo: 'peligro' });
      expect(html(f).querySelector('button')?.className).toContain('btn-outline-danger');
      f.componentRef.setInput('tipo', 'primario');
      f.detectChanges();
      expect(html(f).querySelector('button')?.className).toContain('btn-primary');
    });
  });

  it('page-header muestra título y migas con la última como página actual', () => {
    const f = crear(PageHeader, { titulo: 'Productos', migas: [{ texto: 'Panel', ruta: '/admin' }, { texto: 'Productos' }] });
    expect(html(f).querySelector('h1')?.textContent).toContain('Productos');
    expect(html(f).querySelector('[aria-current="page"]')?.textContent).toContain('Productos');
    expect(html(f).querySelectorAll('a')).toHaveLength(1);
  });

  describe('mensaje', () => {
    it('el error usa role=alert y el éxito role=status', () => {
      const f = crear(Mensaje, { tipo: 'error', texto: 'Falló' });
      expect(html(f).querySelector('[role="alert"]')?.textContent).toContain('Falló');
      f.componentRef.setInput('tipo', 'exito');
      f.detectChanges();
      expect(html(f).querySelector('[role="status"]')).not.toBeNull();
    });
    it('en modo global muestra la cola de MensajesService y permite cerrar', () => {
      const f = crear(Mensaje, { global: true });
      TestBed.inject(MensajesService).error('Sin conexión');
      f.detectChanges();
      expect(html(f).textContent).toContain('Sin conexión');
      (html(f).querySelector('button.btn-close') as HTMLButtonElement).click();
      f.detectChanges();
      expect(html(f).textContent).not.toContain('Sin conexión');
    });
  });

  describe('dialogo-confirmacion', () => {
    it('devuelve true al confirmar y false al cancelar', async () => {
      const f = crear(DialogoConfirmacion);
      const servicio = TestBed.inject(DialogoService);

      const si = servicio.confirmar({ titulo: 'Anular venta', mensaje: '¿Seguro?', resumen: ['Venta 12'], peligro: true, textoConfirmar: 'Anular' });
      f.detectChanges();
      const dialogo = html(f).querySelector('dialog') as HTMLDialogElement;
      expect(dialogo.getAttribute('aria-modal')).toBe('true');
      expect(dialogo.getAttribute('aria-labelledby')).toBe('dialogo-titulo');
      expect(html(f).textContent).toContain('Venta 12');
      (html(f).querySelectorAll('button')[1] as HTMLButtonElement).click();
      expect(await si).toBe(true);

      const no = servicio.confirmar({ titulo: 'Otra' });
      f.detectChanges();
      (html(f).querySelectorAll('button')[0] as HTMLButtonElement).click();
      expect(await no).toBe(false);
      f.detectChanges();
      expect(html(f).querySelector('dialog')).toBeNull();
    });
  });

  describe('insignia-estado', () => {
    it('traduce el código a texto con ícono', () => {
      const f = crear(InsigniaEstado, { tipo: 'pedido', codigo: 'R' });
      expect(html(f).textContent).toContain('Pago reportado, por verificar');
      expect(html(f).querySelector('i')?.className).toContain('bi-info-circle-fill');
    });
    it('cubre los lotes D/A/B/C y los dos casos de C', () => {
      expect(resolverEstado('lote', 'D').texto).toBe('Disponible');
      expect(resolverEstado('lote', 'A').texto).toBe('Agotado');
      expect(resolverEstado('lote', 'B').texto).toBe('Bloqueado');
      expect(resolverEstado('lote', 'C', { cantidadDisponible: 4 }).texto).toBe('Caducado – pendiente de baja');
      expect(resolverEstado('lote', 'C', { cantidadDisponible: 0 }).texto).toBe('Caducado – dado de baja');
    });
    it('cubre órdenes, pedidos, ventas, facturas, notas de crédito e inscripciones', () => {
      expect(resolverEstado('compra', 'M').texto).toBe('Recibida parcialmente');
      expect(resolverEstado('pedido', 'E').texto).toBe('Entregado');
      expect(resolverEstado('venta', 'X').variante).toBe('error');
      expect(resolverEstado('nota', 'U').texto).toBe('Usada');
      expect(resolverEstado('inscripcion', 'V').texto).toBe('Vencida o sin ingresos');
      expect(estadoDeFactura({ estado: 'A' }).texto).toBe('Anulada');
      expect(estadoDeFactura({ numeroSri: '001-001-1' }).texto).toBe('Emitida');
      expect(estadoDeFactura({}).texto).toBe('Pendiente de número');
      expect(estadoDeFactura({ estadoNombre: 'Autorizada' }).texto).toBe('Autorizada');
    });
    it('un código desconocido se muestra neutro, no se rompe', () => {
      expect(resolverEstado('venta', 'Z')).toEqual({ texto: 'Z', variante: 'neutro', icono: 'dash-circle-fill' });
    });
  });

  it('estado-vacio explica qué hacer', () => {
    const f = crear(EstadoVacio, { titulo: 'Sin pedidos', mensaje: 'Aún no hay compras.' });
    expect(html(f).textContent).toContain('Sin pedidos');
    expect(html(f).textContent).toContain('Aún no hay compras.');
  });

  it('aviso-servidor se anuncia cuando el servidor despierta', () => {
    const f = crear(AvisoServidor);
    const aviso = TestBed.inject(AvisoServidorService);
    expect(html(f).querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    aviso.despertando();
    f.detectChanges();
    expect(html(f).textContent).toContain('Conectando con el servidor');
    aviso.listo();
    f.detectChanges();
    expect(html(f).textContent).not.toContain('Conectando');
  });

  it('selector-tema alterna y guarda el tema', () => {
    const f = crear(SelectorTema);
    const tema = TestBed.inject(TemaService);
    tema.establecer('claro');
    f.detectChanges();
    (html(f).querySelector('button') as HTMLButtonElement).click();
    f.detectChanges();
    expect(tema.tema()).toBe('oscuro');
    expect(html(f).querySelector('button')?.getAttribute('aria-pressed')).toBe('true');
  });

  describe('tabla-datos', () => {
    interface Fila {
      id: number;
      nombre: string;
      precio: number;
    }
    const columnas: ColumnaTabla<Fila>[] = [
      { clave: 'nombre', titulo: 'Nombre', ordenable: true },
      { clave: 'precio', titulo: 'Precio', ordenable: true, valor: (f) => f.precio },
    ];
    const filas: Fila[] = Array.from({ length: 25 }, (_, i) => ({ id: i, nombre: `Producto ${String(i).padStart(2, '0')}`, precio: 25 - i }));
    const celdas = (f: ComponentFixture<unknown>) => [...html(f).querySelectorAll('tbody tr td:first-child')].map((td) => td.textContent?.trim());

    it('pagina, ordena y filtra con debounce de 300 ms', () => {
      jest.useFakeTimers();
      const f = crear<TablaDatos<Fila>>(TablaDatos, { columnas, filas, tamPagina: 10 });
      expect(celdas(f)).toHaveLength(10);
      expect(html(f).textContent).toContain('Página 1 de 3');

      (html(f).querySelectorAll('nav button')[1] as HTMLButtonElement).click();
      f.detectChanges();
      expect(celdas(f)[0]).toBe('Producto 10');

      (html(f).querySelectorAll('th button')[1] as HTMLButtonElement).click();
      f.detectChanges();
      expect(html(f).querySelectorAll('th')[1].getAttribute('aria-sort')).toBe('ascending');

      const entrada = html(f).querySelector('input[type="search"]') as HTMLInputElement;
      entrada.value = 'producto 07';
      entrada.dispatchEvent(new Event('input'));
      jest.advanceTimersByTime(299);
      f.detectChanges();
      expect(celdas(f)).toHaveLength(10); // todavía no filtra
      jest.advanceTimersByTime(2);
      f.detectChanges();
      expect(celdas(f)).toEqual(['Producto 07']);
      jest.useRealTimers();
    });

    it('muestra skeleton al cargar y el estado vacío cuando no hay datos', () => {
      const f = crear<TablaDatos<Fila>>(TablaDatos, { columnas, filas: [], cargando: true });
      expect(html(f).querySelectorAll('.pf-skeleton').length).toBeGreaterThan(0);
      f.componentRef.setInput('cargando', false);
      f.detectChanges();
      expect(html(f).textContent).toContain('No hay resultados');
    });

    it('en móvil dibuja tarjetas con los mismos datos', () => {
      const f = crear<TablaDatos<Fila>>(TablaDatos, { columnas, filas: filas.slice(0, 2) });
      expect(html(f).querySelectorAll('article')).toHaveLength(2);
    });
  });

  describe('combobox-busqueda', () => {
    const opciones: OpcionCombo[] = [
      { valor: 'PF1', texto: 'Whey Protein', detalle: '$30' },
      { valor: 'PF2', texto: 'Creatina' },
    ];
    @Component({
      imports: [ComboboxBusqueda, ReactiveFormsModule],
      template: `<app-combobox-busqueda etiqueta="Producto" [opciones]="opciones" [formControl]="control" />`,
    })
    class Anfitrion {
      opciones = opciones;
      control = new FormControl('');
    }

    it('filtra al escribir, elige con teclado y escribe el valor (no el texto) en el formulario', () => {
      const f = TestBed.createComponent(Anfitrion);
      f.detectChanges();
      const entrada = html(f).querySelector('input[role="combobox"]') as HTMLInputElement;
      entrada.value = 'crea';
      entrada.dispatchEvent(new Event('input'));
      f.detectChanges();
      expect(entrada.getAttribute('aria-expanded')).toBe('true');
      expect(html(f).querySelectorAll('[role="option"]')).toHaveLength(1);
      entrada.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      f.detectChanges();
      expect(f.componentInstance.control.value).toBe('PF2');
      expect(entrada.value).toBe('Creatina');
    });

    it('Escape cierra la lista y muestra "sin coincidencias"', () => {
      const f = TestBed.createComponent(Anfitrion);
      f.detectChanges();
      const entrada = html(f).querySelector('input[role="combobox"]') as HTMLInputElement;
      entrada.value = 'zzz';
      entrada.dispatchEvent(new Event('input'));
      f.detectChanges();
      expect(html(f).textContent).toContain('Sin coincidencias.');
      entrada.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      f.detectChanges();
      expect(entrada.getAttribute('aria-expanded')).toBe('false');
    });

    @Component({
      imports: [ComboboxBusqueda],
      template: `<app-combobox-busqueda etiqueta="Cédula" idEntrada="cedula-x" textoVacio="Escribe al menos 3 letras." [opciones]="opciones" (enterLibre)="libre = $event" />`,
    })
    class AnfitrionLibre {
      opciones: OpcionCombo[] = [];
      libre = '';
    }

    it('usa el id dado, avisa sin opciones y Enter sin opción entrega el texto escrito', () => {
      const f = TestBed.createComponent(AnfitrionLibre);
      f.detectChanges();
      const entrada = html(f).querySelector('#cedula-x') as HTMLInputElement;
      expect(html(f).querySelector('label')?.getAttribute('for')).toBe('cedula-x');
      entrada.value = '1712345678';
      entrada.dispatchEvent(new Event('input'));
      f.detectChanges();
      expect(html(f).textContent).toContain('Escribe al menos 3 letras.');
      entrada.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      f.detectChanges();
      expect(f.componentInstance.libre).toBe('1712345678');
      expect(entrada.getAttribute('aria-expanded')).toBe('false');
    });
  });

  describe('campo-formulario y resumen-errores-formulario', () => {
    @Component({
      imports: [CampoFormulario, ResumenErroresFormulario, ReactiveFormsModule],
      template: `
        <app-resumen-errores-formulario [form]="form" [etiquetas]="{ cedula: 'Cédula' }" [intentos]="intentos()" />
        <app-campo-formulario etiqueta="Cédula" idCampo="campo-cedula" ayuda="10 dígitos" [obligatorio]="true" [control]="form.controls.cedula">
          <input id="campo-cedula" class="form-control" [formControl]="form.controls.cedula" />
        </app-campo-formulario>
      `,
    })
    class Anfitrion {
      form = new FormGroup({ cedula: new FormControl('', Validators.required) });
      intentos = signal(0);
    }

    it('conecta aria-invalid y aria-describedby y muestra el error junto al campo', () => {
      const f = TestBed.createComponent(Anfitrion);
      f.detectChanges();
      const input = html(f).querySelector('input') as HTMLInputElement;
      expect(input.getAttribute('aria-required')).toBe('true');
      expect(input.getAttribute('aria-invalid')).toBeNull();

      f.componentInstance.form.controls.cedula.markAsTouched();
      f.detectChanges();
      f.detectChanges();
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(input.getAttribute('aria-describedby')).toBe('campo-cedula-ayuda campo-cedula-error');
      expect(html(f).querySelector('#campo-cedula-error')?.textContent).toContain('obligatorio');
    });

    it('al enviar con errores, el resumen enlaza al campo y el foco va al primero', async () => {
      const f = TestBed.createComponent(Anfitrion);
      document.body.appendChild(html(f));
      f.detectChanges();
      f.componentInstance.intentos.set(1);
      f.detectChanges();
      await Promise.resolve();
      const enlace = html(f).querySelector('[role="alert"] a') as HTMLAnchorElement;
      expect(enlace.getAttribute('href')).toBe('#campo-cedula');
      expect(enlace.textContent).toContain('Cédula');
      expect(document.activeElement?.id).toBe('campo-cedula');
      html(f).remove();
    });
  });
});
