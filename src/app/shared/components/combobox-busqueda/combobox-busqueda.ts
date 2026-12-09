import { ChangeDetectionStrategy, Component, ElementRef, computed, forwardRef, input, output, signal, viewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface OpcionCombo {
  valor: string;
  texto: string;
  detalle?: string;
}

let contador = 0;

/**
 * combobox.controller.js: combobox accesible con buscador (patrón WAI-ARIA 1.2).
 * Funciona con Reactive Forms (ControlValueAccessor): el valor del control es el `valor` de la opción.
 * H6: el usuario elige de una lista en vez de escribir códigos.
 */
@Component({
  selector: 'app-combobox-busqueda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => ComboboxBusqueda), multi: true }],
  styles: `
    .lista { position: absolute; z-index: 1050; left: 0; right: 0; max-height: 15rem; overflow-y: auto; margin: .25rem 0 0; padding: 0; list-style: none; background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: .375rem; }
    .lista li { display: flex; justify-content: space-between; gap: 1rem; padding: .6rem .75rem; cursor: pointer; min-height: 44px; align-items: center; }
    .lista li[aria-selected='true'] { background: var(--color-accion-primaria); color: var(--color-texto-sobre-accion); }
    .lista li:hover:not([aria-selected='true']) { background: var(--color-superficie-2); }
    .lista .vacio { cursor: default; color: var(--color-texto-suave); }
  `,
  template: `
    <div class="position-relative">
      <label class="form-label" [attr.for]="idCampo()" [id]="id + '-etiqueta'">{{ etiqueta() }}</label>
      <div class="input-group" [class.pf-con-icono]="icono()">
        @if (icono()) {
          <i class="bi pf-icono-campo" [class]="'bi-' + icono()" aria-hidden="true"></i>
        }
        <input
          #entrada
          type="text"
          class="form-control"
          role="combobox"
          autocomplete="off"
          aria-autocomplete="list"
          [id]="idCampo()"
          [attr.aria-expanded]="abierto()"
          [attr.aria-controls]="id + '-lista'"
          [attr.aria-activedescendant]="activo() >= 0 ? id + '-op-' + activo() : null"
          [attr.aria-describedby]="ayuda() ? id + '-ayuda' : null"
          [attr.aria-required]="obligatorio() ? 'true' : null"
          [placeholder]="placeholder()"
          [value]="texto()"
          [disabled]="deshabilitado()"
          (input)="escribir($any($event.target).value)"
          (click)="abrir()"
          (keydown)="teclado($event)"
          (blur)="alSalir()"
        />
        <button type="button" class="btn btn-outline-secondary" tabindex="-1" aria-label="Mostrar la lista" [disabled]="deshabilitado()" (mousedown)="$event.preventDefault()" (click)="alternar()">
          <i class="bi bi-chevron-down" aria-hidden="true"></i>
        </button>
      </div>
      @if (abierto()) {
        <ul class="lista" role="listbox" [id]="id + '-lista'" [attr.aria-labelledby]="id + '-etiqueta'" (mousedown)="$event.preventDefault()">
          @for (o of visibles(); track o.valor; let i = $index) {
            <li role="option" [id]="id + '-op-' + i" [attr.aria-selected]="i === activo()" tabindex="-1" (click)="elegir(o)" (keydown.enter)="elegir(o)">
              <span>{{ o.texto }}</span>
              @if (o.detalle) {
                <span class="small text-nowrap">{{ o.detalle }}</span>
              }
            </li>
          } @empty {
            <li class="vacio" role="presentation">{{ opciones().length ? 'Sin coincidencias.' : textoVacio() || 'No hay opciones disponibles.' }}</li>
          }
        </ul>
      }
      @if (ayuda()) {
        <div class="form-text" [id]="id + '-ayuda'">{{ ayuda() }}</div>
      }
    </div>
  `,
})
export class ComboboxBusqueda implements ControlValueAccessor {
  protected readonly id = `pf-combo-${++contador}`;
  private readonly entrada = viewChild<ElementRef<HTMLInputElement>>('entrada');

  readonly etiqueta = input.required<string>();
  readonly opciones = input<OpcionCombo[]>([]);
  readonly placeholder = input('Escribe para buscar o abre la lista');
  readonly ayuda = input('');
  /** Ícono a la izquierda del campo (buscar, usuario, dinero). */
  readonly icono = input('');
  readonly obligatorio = input(false);
  /** Id propio del campo de texto (por defecto uno generado). */
  readonly idEntrada = input('');
  /** Texto de la lista cuando todavía no hay opciones. */
  readonly textoVacio = input('');
  protected readonly idCampo = computed(() => this.idEntrada() || `${this.id}-entrada`);
  readonly elegido = output<OpcionCombo | null>();
  /** Texto que escribe la persona (para pedir resultados al servidor cuando la lista es larga). */
  readonly busqueda = output<string>();
  /** Enter con la lista abierta y sin opción resaltada: entrega el texto escrito. */
  readonly enterLibre = output<string>();

  protected readonly valor = signal('');
  protected readonly texto = signal('');
  protected readonly abierto = signal(false);
  protected readonly activo = signal(-1);
  protected readonly deshabilitado = signal(false);

  protected readonly visibles = computed(() => {
    const todas = this.opciones();
    const q = this.texto().trim().toLowerCase();
    const elegida = todas.find((o) => o.valor === this.valor());
    if (!q || q === (elegida?.texto ?? '').toLowerCase()) return todas;
    return todas.filter((o) => `${o.texto} ${o.valor}`.toLowerCase().includes(q));
  });

  private alCambiar: (v: string) => void = () => undefined;
  private alTocar: () => void = () => undefined;

  writeValue(v: string | null): void {
    const valor = v ?? '';
    this.valor.set(valor);
    this.texto.set(this.opciones().find((o) => o.valor === valor)?.texto ?? '');
  }
  registerOnChange(fn: (v: string) => void): void {
    this.alCambiar = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.alTocar = fn;
  }
  setDisabledState(d: boolean): void {
    this.deshabilitado.set(d);
  }

  protected escribir(texto: string): void {
    this.texto.set(texto);
    this.valor.set('');
    this.alCambiar('');
    this.busqueda.emit(texto);
    this.abierto.set(true);
    this.activo.set(texto.trim() && this.visibles().length ? 0 : -1);
  }

  protected abrir(): void {
    if (!this.deshabilitado()) this.abierto.set(true);
  }
  protected cerrar(): void {
    this.abierto.set(false);
    this.activo.set(-1);
  }
  protected alternar(): void {
    if (this.abierto()) this.cerrar();
    else this.abrir();
    this.entrada()?.nativeElement.focus();
  }

  protected mover(paso: number): void {
    const n = this.visibles().length;
    if (!n) return;
    const a = this.activo();
    this.activo.set(a < 0 ? (paso > 0 ? 0 : n - 1) : (a + paso + n) % n);
  }

  protected elegir(o: OpcionCombo): void {
    this.valor.set(o.valor);
    this.texto.set(o.texto);
    this.alCambiar(o.valor);
    this.cerrar();
    this.elegido.emit(o);
    this.entrada()?.nativeElement.focus();
  }

  protected teclado(e: KeyboardEvent): void {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.abrir();
      this.mover(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.abrir();
      this.mover(-1);
    } else if (e.key === 'Enter' && this.abierto()) {
      e.preventDefault();
      const o = this.visibles()[this.activo()];
      if (o) this.elegir(o);
      else {
        this.cerrar();
        this.enterLibre.emit(this.texto());
      }
    } else if (e.key === 'Escape' && this.abierto()) {
      e.preventDefault();
      e.stopPropagation();
      this.cerrar();
    }
  }

  protected alSalir(): void {
    this.alTocar();
    setTimeout(() => this.cerrar(), 150);
  }

  /** Vacía la selección. */
  limpiar(): void {
    this.valor.set('');
    this.texto.set('');
    this.alCambiar('');
    this.cerrar();
    this.elegido.emit(null);
  }
}
