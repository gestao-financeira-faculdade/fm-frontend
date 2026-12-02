import { Directive, DoCheck, ElementRef, inject, Renderer2 } from '@angular/core';
import { NgControl } from '@angular/forms';

const NIVEIS_ATE_O_CONTAINER = 3;

/**
 * Liga o campo à sua mensagem de erro: aria-invalid, aria-describedby apontando para o
 * small.campo-erro do mesmo container e a classe campo-invalido, que pinta a borda.
 * Em componentes do PrimeNG o alvo é o input interno, renderizado depois do host.
 */
@Directive({ selector: '[formControlName],[formControl]', standalone: false })
export class CampoAcessivelDirective implements DoCheck {
  private readonly ngControl = inject(NgControl, { self: true });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private ultimoEstado: string | null = null;
  private descricaoOriginal: string | null | undefined;

  ngDoCheck(): void {
    this.atualizar(true);
  }

  private atualizar(revisarAposRender: boolean): void {
    const control = this.ngControl.control;
    if (!control) return;
    const invalido = control.invalid && control.touched;
    const alvo = this.alvo();
    const erro = invalido && alvo ? this.mensagemDeErro(alvo) : null;
    if (invalido && !erro && revisarAposRender) queueMicrotask(() => this.atualizar(false));
    const estado = `${invalido}|${alvo?.id ?? ''}|${erro?.id ?? ''}`;
    if (estado === this.ultimoEstado) return;
    this.ultimoEstado = estado;

    if (invalido) {
      this.renderer.addClass(this.host, 'campo-invalido');
    } else {
      this.renderer.removeClass(this.host, 'campo-invalido');
    }
    if (!alvo) return;
    if (this.descricaoOriginal === undefined) this.descricaoOriginal = alvo.getAttribute('aria-describedby');
    if (invalido) {
      this.renderer.setAttribute(alvo, 'aria-invalid', 'true');
    } else {
      this.renderer.removeAttribute(alvo, 'aria-invalid');
    }
    const descricao = [this.descricaoOriginal, erro?.id].filter(Boolean).join(' ');
    if (descricao) {
      this.renderer.setAttribute(alvo, 'aria-describedby', descricao);
    } else {
      this.renderer.removeAttribute(alvo, 'aria-describedby');
    }
  }

  private alvo(): HTMLElement | null {
    if (this.host.matches('input, textarea, select')) return this.host;
    return this.host.querySelector<HTMLElement>('input:not([type=hidden]), textarea, [role=combobox]');
  }

  private mensagemDeErro(alvo: HTMLElement): HTMLElement | null {
    let container = this.host.parentElement;
    for (let nivel = 0; container && nivel < NIVEIS_ATE_O_CONTAINER; nivel++) {
      const erro = container.querySelector<HTMLElement>(':scope > .campo-erro');
      if (erro) {
        if (!erro.id && alvo.id) this.renderer.setAttribute(erro, 'id', `${alvo.id}-erro`);
        return erro.id ? erro : null;
      }
      container = container.parentElement;
    }
    return null;
  }
}
