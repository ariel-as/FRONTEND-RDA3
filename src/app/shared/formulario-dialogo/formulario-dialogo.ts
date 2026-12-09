import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BotonAccion } from '../components/boton-accion/boton-accion';
import { CampoFormulario } from '../components/campo-formulario/campo-formulario';
import { ComboboxBusqueda } from '../components/combobox-busqueda/combobox-busqueda';
import { ResumenErroresFormulario } from '../components/resumen-errores-formulario/resumen-errores-formulario';
import { Pagos } from '../pagos/pagos';
import { CampoDialogo, FormularioDialogoService, SolicitudFormulario, Valores, valoresDe } from './formulario-dialogo.service';

/**
 * Diálogo accesible de formulario: `<dialog>` con `showModal()` (foco atrapado, Esc cierra, foco devuelto),
 * resumen de errores, botón con estado de carga y mensaje del servidor. Se coloca una sola vez en `app.ts`.
 */
@Component({
  selector: 'app-formulario-dialogo',
  imports: [ReactiveFormsModule, NgTemplateOutlet, CampoFormulario, ComboboxBusqueda, ResumenErroresFormulario, BotonAccion, Pagos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    dialog { background: var(--color-superficie); color: var(--color-texto); max-width: min(40rem, calc(100vw - 2rem)); width: 100%; max-height: calc(100dvh - 2rem); }
    dialog::backdrop { background: rgb(0 0 0 / 0.6); }
    dialog.fd-ancho { max-width: min(52rem, calc(100vw - 2rem)); }
    /* La etiqueta del buscador mide igual que la de los demás campos (como inline quedaba más abajo). */
    .fd-cuerpo ::ng-deep app-combobox-busqueda .form-label { display: block; margin-bottom: 0.25rem; }
    /* Formularios largos: 2 columnas en escritorio y 1 en móvil; grupos y textos largos a todo el ancho. */
    @media (min-width: 768px) {
      .fd-dos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 1rem; align-items: start; }
      .fd-dos > fieldset, .fd-dos > app-campo-formulario:has(textarea) { grid-column: 1 / -1; }
      /* El interruptor baja lo que mide la etiqueta vecina para quedar a la altura del control. */
      .fd-dos > .form-check { margin-top: var(--pf-etiqueta-espacio); }
    }
  `,
  template: `
    @if (servicio.solicitud(); as s) {
      <dialog #dialogo class="fd" [class.fd-ancho]="s.campos.length > 5" role="dialog" aria-modal="true" aria-labelledby="fd-titulo" [attr.aria-describedby]="s.mensaje ? 'fd-mensaje' : null" (cancel)="$event.preventDefault(); servicio.cancelar()">
        <header class="fd-encabezado">
          <span class="fd-icono" [class.fd-icono-peligro]="s.peligro" aria-hidden="true"><i class="bi" [class]="s.peligro ? 'bi-exclamation-triangle' : 'bi-pencil-square'"></i></span>
          <h2 id="fd-titulo">{{ s.titulo }}</h2>
        </header>
        <form class="fd-formulario" [formGroup]="s.form" (ngSubmit)="servicio.enviar()" novalidate [attr.aria-busy]="servicio.ocupado() ? 'true' : null">
          <div class="fd-cuerpo">
          @if (s.mensaje) {
            <p id="fd-mensaje">{{ s.mensaje }}</p>
          }
          <app-resumen-errores-formulario [form]="s.form" [intentos]="servicio.intentos()" [etiquetas]="etiquetas(s.campos)" [ids]="ids(s.campos)" />
          <ng-template #campo let-c>
            @switch (c.tipo ?? 'text') {
              @case ('checkbox') {
                <div class="form-check form-switch pf-interruptor mb-3">
                  <input class="form-check-input" type="checkbox" role="switch" [id]="id(c)" [formControlName]="c.nombre" />
                  <label class="form-check-label" [for]="id(c)">{{ c.etiqueta }}</label>
                  @if (c.ayuda) {
                    <div class="form-text">{{ c.ayuda }}</div>
                  }
                </div>
              }
              @case ('interruptor') {
                <div class="form-check form-switch pf-interruptor mb-3">
                  <input class="form-check-input" type="checkbox" role="switch" [id]="id(c)" [checked]="s.form.controls[c.nombre].value === (c.valorSi ?? 'S')" [disabled]="!!c.soloLectura" (change)="encender(s.form, c, $event)" [attr.aria-describedby]="c.ayuda ? id(c) + '-ayuda' : null" />
                  <label class="form-check-label" [for]="id(c)">{{ c.etiqueta }}</label>
                  @if (c.ayuda) {
                    <div class="form-text" [id]="id(c) + '-ayuda'">{{ c.ayuda }}</div>
                  }
                </div>
              }
              @case ('checkboxes') {
                <fieldset class="mb-3" [id]="id(c)" tabindex="-1">
                  <legend class="fs-6">{{ c.etiqueta }}@if (c.requerido) { <span aria-hidden="true"> *</span> }</legend>
                  @for (o of c.opciones ?? []; track o.valor) {
                    <div class="form-check">
                      <input class="form-check-input" type="checkbox" [id]="id(c) + '-' + $index" [checked]="marcada(s.form, c, o.valor)" (change)="alternar(s.form, c, o.valor, $event)" />
                      <label class="form-check-label" [for]="id(c) + '-' + $index">{{ o.texto }}</label>
                    </div>
                  } @empty {
                    <p class="text-body-secondary">No hay opciones registradas.</p>
                  }
                  @if (c.ayuda) {
                    <div class="form-text">{{ c.ayuda }}</div>
                  }
                </fieldset>
              }
              @case ('select') {
                @if (c.buscable) {
                  <div class="mb-3" [id]="id(c)">
                    <app-combobox-busqueda [etiqueta]="c.etiqueta + (c.requerido ? ' *' : '')" [opciones]="opciones(c)" [formControlName]="c.nombre" [ayuda]="c.ayuda ?? ''" [obligatorio]="!!c.requerido" />
                    @if (error(s.form, c); as m) {
                      <div class="small text-danger fw-semibold"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ m }}</div>
                    }
                  </div>
                } @else {
                  <app-campo-formulario [etiqueta]="c.etiqueta" [idCampo]="id(c)" [obligatorio]="!!c.requerido" [control]="s.form.controls[c.nombre]" [ayuda]="c.ayuda ?? ''" [info]="c.info ?? ''">
                    <select class="form-select" [id]="id(c)" [formControlName]="c.nombre">
                      <option value="">{{ c.requerido ? 'Selecciona una opción' : 'Sin asignar' }}</option>
                      @for (o of opciones(c); track o.valor) {
                        <option [value]="o.valor">{{ o.texto }}</option>
                      }
                    </select>
                  </app-campo-formulario>
                }
              }
              @case ('textarea') {
                <app-campo-formulario [etiqueta]="c.etiqueta" [idCampo]="id(c)" [obligatorio]="!!c.requerido" [control]="s.form.controls[c.nombre]" [ayuda]="c.ayuda ?? ''" [info]="c.info ?? ''">
                  <textarea class="form-control" rows="3" [id]="id(c)" [formControlName]="c.nombre" [attr.maxlength]="c.maxlength ?? null" [readonly]="!!c.soloLectura"></textarea>
                </app-campo-formulario>
              }
              @default {
                <app-campo-formulario [etiqueta]="c.etiqueta" [idCampo]="id(c)" [obligatorio]="!!c.requerido" [control]="s.form.controls[c.nombre]" [ayuda]="c.ayuda ?? ''" [info]="c.info ?? ''">
                  @if (c.prefijo || c.sufijo) {
                    <div class="input-group">
                      @if (c.prefijo) { <span class="input-group-text" aria-hidden="true">{{ c.prefijo }}</span> }
                      <input
                        class="form-control"
                        [id]="id(c)"
                        [type]="c.tipo ?? 'text'"
                        [formControlName]="c.nombre"
                        [attr.min]="c.min ?? null"
                        [attr.max]="c.maxFecha ?? c.max ?? null"
                        [attr.placeholder]="c.placeholder ?? null"
                        [attr.step]="c.tipo === 'number' ? (c.paso ?? 'any') : null"
                        [attr.maxlength]="c.maxlength ?? null"
                        [attr.inputmode]="c.inputmode ?? (c.tipo === 'number' ? 'decimal' : null)"
                        [attr.autocomplete]="c.tipo === 'password' ? 'new-password' : 'off'"
                        [readonly]="!!c.soloLectura"
                      />
                      @if (c.sufijo) { <span class="input-group-text" aria-hidden="true">{{ c.sufijo }}</span> }
                    </div>
                  } @else {
                    <input
                      class="form-control"
                      [id]="id(c)"
                      [type]="c.tipo ?? 'text'"
                      [formControlName]="c.nombre"
                      [attr.min]="c.min ?? null"
                      [attr.max]="c.maxFecha ?? c.max ?? null"
                      [attr.placeholder]="c.placeholder ?? null"
                      [attr.step]="c.tipo === 'number' ? (c.paso ?? 'any') : null"
                      [attr.maxlength]="c.maxlength ?? null"
                      [attr.inputmode]="c.inputmode ?? (c.tipo === 'number' ? 'decimal' : null)"
                      [attr.autocomplete]="c.tipo === 'password' ? 'new-password' : 'off'"
                      [readonly]="!!c.soloLectura"
                    />
                  }
                </app-campo-formulario>
              }
            }
          </ng-template>
          @for (g of secciones(s.campos); track $index) {
            @if (g.titulo) {
              <fieldset class="fd-seccion">
                <legend class="fs-6">@if (g.icono) { <i class="bi" [class]="'bi-' + g.icono" aria-hidden="true"></i> }{{ g.titulo }}</legend>
                <div [class.fd-dos]="s.campos.length > 3">
                  @for (c of g.campos; track c.nombre) {
                    @if (visible(c)) { <ng-container [ngTemplateOutlet]="campo" [ngTemplateOutletContext]="{ $implicit: c }" /> }
                  }
                </div>
              </fieldset>
            } @else {
              <div [class.fd-dos]="s.campos.length > 3">
                @for (c of g.campos; track c.nombre) {
                  @if (visible(c)) { <ng-container [ngTemplateOutlet]="campo" [ngTemplateOutletContext]="{ $implicit: c }" /> }
                }
              </div>
            }
          }
          @if (s.pagos; as p) {
            @if (p.visibleSi ? p.visibleSi(valores()) : true) {
              @if (p.nota?.(valores()); as nota) {
                <p class="small mb-2">{{ nota }}</p>
              }
              @defer {
                <app-pagos [registrar]="true" [total]="totalPagos(s)" [clienteId]="clientePagos(s)" />
              } @placeholder {
                <p class="small text-body-secondary">Cargando la forma de pago…</p>
              }
            }
          }
          @if (servicio.errorGeneral(); as texto) {
            <div class="alert alert-danger" role="alert" tabindex="-1">
              <i class="bi bi-exclamation-octagon-fill" aria-hidden="true"></i> {{ texto }}
            </div>
          }
          </div>
          <div class="fd-pie">
            <button type="button" class="btn btn-outline-secondary" [disabled]="servicio.ocupado()" (click)="servicio.cancelar()">Cancelar</button>

            <app-boton-accion type="submit" [tipo]="s.peligro ? 'peligro' : 'primario'" [icono]="s.peligro ? '' : 'check-lg'" [cargando]="servicio.ocupado()" textoCargando="Procesando…">{{ s.textoConfirmar || 'Guardar' }}</app-boton-accion>
          </div>
        </form>
      </dialog>
    }
  `,
})
export class FormularioDialogo {
  protected readonly servicio = inject(FormularioDialogoService);
  private readonly doc = inject(DOCUMENT);
  private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogo');
  /** Valores actuales del formulario (para el total y el cliente del bloque de pagos). */
  protected readonly valores = signal<Valores>({});
  protected visible(c: CampoDialogo): boolean {
    return c.visibleSi ? c.visibleSi(this.valores()) : true;
  }
  protected opciones(c: CampoDialogo): { valor: string; texto: string }[] {
    return c.opcionesDe ? c.opcionesDe(this.valores()) : (c.opciones ?? []);
  }
  private previo: Element | null = null;

  constructor() {
    effect((onCleanup) => {
      const s = this.servicio.solicitud();
      if (!s) return;
      // Los campos ocultos por `visibleSi` se deshabilitan: no se validan ni se envían.
      const leer = (): void => {
        const v = valoresDe(s.campos, s.form);
        for (const c of s.campos) {
          if (!c.visibleSi) continue;
          const ctl = s.form.get(c.nombre);
          const ver = c.visibleSi(v);
          if (ver && ctl?.disabled) ctl.enable({ emitEvent: false });
          if (!ver && ctl?.enabled) ctl.disable({ emitEvent: false });
        }
        this.valores.set(v);
        s.alCambiar?.(v, s.form);
      };
      leer();
      const sub = s.form.valueChanges.subscribe(leer);
      onCleanup(() => sub.unsubscribe());
    });
    effect((onCleanup) => {
      const el = this.dialogo()?.nativeElement;
      if (!el) return;
      this.previo = this.doc.activeElement;
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
      onCleanup(() => {
        if (this.previo instanceof HTMLElement) this.previo.focus();
        this.previo = null;
      });
    });
  }

  protected totalPagos(s: SolicitudFormulario): number {
    const t = s.pagos?.total;
    return typeof t === 'function' ? t(this.valores()) : (t ?? 0);
  }
  protected clientePagos(s: SolicitudFormulario): string {
    const c = s.pagos?.cliente;
    return (typeof c === 'function' ? c(this.valores()) : (c ?? '')).trim();
  }

  /** Campos agrupados por `seccion` en el orden en que aparece cada sección; sin secciones, un solo grupo. */
  protected secciones(campos: CampoDialogo[]): { titulo: string; icono: string; campos: CampoDialogo[] }[] {
    const usar = campos.length > 3 && campos.some((c) => c.seccion);
    if (!usar) return [{ titulo: '', icono: '', campos }];
    const mapa = new Map<string, { titulo: string; icono: string; campos: CampoDialogo[] }>();
    for (const c of campos) {
      const clave = c.seccion ?? '';
      if (!mapa.has(clave)) mapa.set(clave, { titulo: clave, icono: c.iconoSeccion ?? '', campos: [] });
      mapa.get(clave)!.campos.push(c);
    }
    return [...mapa.values()];
  }

  protected encender(form: FormGroup, c: CampoDialogo, evento: Event): void {
    const control = form.controls[c.nombre];
    control.setValue((evento.target as HTMLInputElement).checked ? (c.valorSi ?? 'S') : (c.valorNo ?? 'N'));
    control.markAsDirty();
  }

  protected id(c: CampoDialogo): string {
    return `fd-${c.nombre}`;
  }
  protected etiquetas(campos: CampoDialogo[]): Record<string, string> {
    return Object.fromEntries(campos.map((c) => [c.nombre, c.etiqueta]));
  }
  protected ids(campos: CampoDialogo[]): Record<string, string> {
    return Object.fromEntries(campos.map((c) => [c.nombre, this.id(c)]));
  }
  protected error(form: FormGroup, c: CampoDialogo): string {
    const control = form.controls[c.nombre];
    if (!control?.invalid || !control.touched) return '';
    return typeof control.errors?.['servidor'] === 'string' ? control.errors['servidor'] : 'Este campo es obligatorio.';
  }
  protected marcada(form: FormGroup, c: CampoDialogo, valor: string): boolean {
    const v = form.controls[c.nombre].value;
    return Array.isArray(v) && v.includes(valor);
  }
  protected alternar(form: FormGroup, c: CampoDialogo, valor: string, evento: Event): void {
    const control = form.controls[c.nombre];
    const actual: string[] = Array.isArray(control.value) ? control.value : [];
    const marcado = (evento.target as HTMLInputElement).checked;
    control.setValue(marcado ? [...actual.filter((x) => x !== valor), valor] : actual.filter((x) => x !== valor));
    control.markAsDirty();
  }
}
