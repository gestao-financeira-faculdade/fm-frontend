import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { CampoAcessivelDirective } from './campo-acessivel.directive';
import { FocoPrimeiroInvalidoDirective } from './foco-primeiro-invalido.directive';

@Component({
  standalone: false,
  template: `
    <form [formGroup]="form">
      <div>
        <label for="nome">Nome</label>
        <input id="nome" formControlName="nome" />
        @if (form.controls.nome.touched && form.controls.nome.invalid) {
          <small class="campo-erro">Informe o nome.</small>
        }
      </div>
    </form>
  `,
})
class FormularioDeTesteComponent {
  readonly form = new FormGroup({ nome: new FormControl('', Validators.required) });
}

describe('acessibilidade dos campos de formulário', () => {
  let fixture: ComponentFixture<FormularioDeTesteComponent>;
  let input: HTMLInputElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      declarations: [FormularioDeTesteComponent, CampoAcessivelDirective, FocoPrimeiroInvalidoDirective],
    });
    fixture = TestBed.createComponent(FormularioDeTesteComponent);
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('#nome');
  });

  it('não marca o campo antes da interação', () => {
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(input.classList).not.toContain('campo-invalido');
  });

  it('liga o campo inválido à mensagem de erro e leva o foco a ele após o envio', async () => {
    document.body.appendChild(fixture.nativeElement);
    jest.useFakeTimers();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.addEventListener('submit', () => fixture.componentInstance.form.markAllAsTouched(), { capture: true });
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    await Promise.resolve();
    jest.runAllTimers();
    jest.useRealTimers();

    const erro = fixture.nativeElement.querySelector('.campo-erro') as HTMLElement;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(erro.id).toBe('nome-erro');
    expect(input.getAttribute('aria-describedby')).toBe('nome-erro');
    expect(input.classList).toContain('campo-invalido');
    expect(document.activeElement).toBe(input);
    fixture.nativeElement.remove();
  });

  it('remove a marcação quando o campo é corrigido', () => {
    fixture.componentInstance.form.markAllAsTouched();
    fixture.detectChanges();
    fixture.componentInstance.form.controls.nome.setValue('Maria');
    fixture.detectChanges();

    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(input.getAttribute('aria-describedby')).toBeNull();
  });
});
