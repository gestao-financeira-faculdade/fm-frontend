import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize, timer } from 'rxjs';

import { AuthService } from '../../../../services/auth.service';
import { mensagemErro } from '../../../../utils/problem-detail.util';

const AVISO_SERVIDOR_LENTO_MS = 5000;

@Component({
  selector: 'app-login',
  standalone: false,
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  /** Query param preenchido pelo authGuard (bindToComponentInputs). */
  readonly returnUrl = input<string>();

  readonly carregando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly senhaVisivel = signal(false);
  readonly servidorDemorando = signal(false);

  readonly form = this.fb.nonNullable.group(
    {
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required],
    },
    { updateOn: 'submit' },
  );

  entrar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.carregando.set(true);
    this.erro.set(null);
    const aviso = timer(AVISO_SERVIDOR_LENTO_MS).subscribe(() => this.servidorDemorando.set(true));
    this.destroyRef.onDestroy(() => aviso.unsubscribe());

    this.auth
      .login(this.form.getRawValue())
      .pipe(
        finalize(() => {
          aviso.unsubscribe();
          this.servidorDemorando.set(false);
        }),
      )
      .subscribe({
        next: () => void this.router.navigateByUrl(this.returnUrl() || '/'),
        error: (e: HttpErrorResponse) => {
          this.carregando.set(false);
          this.erro.set(e.status === 401 ? 'E-mail ou senha incorretos, ou usuário inativo.' : mensagemErro(e));
        },
      });
  }
}
