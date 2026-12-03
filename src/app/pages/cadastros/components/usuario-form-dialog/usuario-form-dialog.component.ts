import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, inject, model, output, signal, untracked } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';

import { Role, ROLE_LABEL, TODAS_ROLES } from '../../../../enums/role.enum';
import { UsuarioResumo } from '../../../../interfaces/auth.interface';
import { naoVazioValidator } from '../../../../utils/form-validators';
import { UsuarioService } from '../../services/usuario.service';

export const SENHA_MINIMO = 8;
export const SENHA_MAXIMO = 72;
export const SENHA_PADRAO = /^(?=.*\p{L})(?=.*\d).*$/u;

export const DESCRICAO_PERFIL: Record<Role, string> = {
  [Role.ADMIN]: 'Acesso total, inclusive cadastros, simulações, auditoria e usuários.',
  [Role.ANALISTA]: 'Cria e liquida lançamentos e cadastra contrapartes.',
  [Role.AUDITOR]: 'Somente leitura, com acesso à trilha de auditoria.',
};

@Component({
  selector: 'app-usuario-form-dialog',
  standalone: false,
  templateUrl: './usuario-form-dialog.component.html',
})
export class UsuarioFormDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly usuarioService = inject(UsuarioService);
  private readonly messageService = inject(MessageService);

  readonly visivel = model(false);
  readonly salvo = output<UsuarioResumo>();

  readonly salvando = signal(false);
  readonly senhaVisivel = signal(false);
  readonly emailEmUso = signal<string | null>(null);
  readonly senhaMinimo = SENHA_MINIMO;
  readonly senhaMaximo = SENHA_MAXIMO;
  readonly descricaoPerfil = DESCRICAO_PERFIL;
  readonly perfis = TODAS_ROLES.map((value) => ({ value, label: ROLE_LABEL[value] }));

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, naoVazioValidator(), Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(SENHA_MINIMO),
        Validators.maxLength(SENHA_MAXIMO),
        Validators.pattern(SENHA_PADRAO),
      ],
    ],
    role: [Role.ANALISTA, Validators.required],
  });

  constructor() {
    effect(() => {
      if (this.visivel()) untracked(() => this.aoAbrir());
    });
  }

  aoAbrir(): void {
    this.form.reset();
    this.salvando.set(false);
    this.senhaVisivel.set(false);
    this.emailEmUso.set(null);
  }

  salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.salvando.set(true);
    this.emailEmUso.set(null);
    const valor = this.form.getRawValue();
    this.usuarioService.criar({ ...valor, fullName: valor.fullName.trim(), email: valor.email.trim() }).subscribe({
      next: (usuario) => {
        this.messageService.add({ severity: 'success', summary: 'Usuário criado', detail: usuario.email });
        this.salvo.emit(usuario);
        this.visivel.set(false);
      },
      error: (erro: HttpErrorResponse) => {
        this.salvando.set(false);
        if ((erro.error as { error_code?: string } | null)?.error_code === 'DUPLICATE_USER_EMAIL') {
          this.emailEmUso.set(valor.email.trim().toLowerCase());
        }
      },
    });
  }
}
