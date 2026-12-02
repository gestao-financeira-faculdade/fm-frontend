import { DestroyRef, Directive, ElementRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroupDirective } from '@angular/forms';

/** Depois de um envio com o formulário inválido, leva o foco ao primeiro campo com erro. */
@Directive({ selector: 'form[formGroup]', standalone: false })
export class FocoPrimeiroInvalidoDirective implements OnInit {
  private readonly formGroupDirective = inject(FormGroupDirective);
  private readonly elemento = inject<ElementRef<HTMLFormElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.formGroupDirective.ngSubmit.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.formGroupDirective.form.invalid) {
        setTimeout(() => this.elemento.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      }
    });
  }
}
