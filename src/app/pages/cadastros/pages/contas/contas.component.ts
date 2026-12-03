import { Component, inject, OnInit, signal } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';

import { CADASTROS_PERMISSOES } from '../../cadastros-permissoes';
import { TIPO_CONTA_LABEL } from '../../enums/tipo-conta.enum';
import { ContaFinanceira } from '../../interfaces/conta.interface';
import { ContaService } from '../../services/conta.service';

@Component({
  selector: 'app-contas',
  standalone: false,
  templateUrl: './contas.component.html',
})
export class ContasComponent implements OnInit {
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly contaService = inject(ContaService);

  readonly permissoes = CADASTROS_PERMISSOES;
  readonly tipoLabel = TIPO_CONTA_LABEL;
  readonly contas = signal<ContaFinanceira[]>([]);
  readonly carregando = signal(true);
  readonly dialogAberto = signal(false);
  readonly emEdicao = signal<ContaFinanceira | null>(null);

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.contaService.listar(true).subscribe({
      next: (contas) => {
        this.contas.set(contas);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  novo(): void {
    this.emEdicao.set(null);
    this.dialogAberto.set(true);
  }

  editar(registro: ContaFinanceira): void {
    this.emEdicao.set(registro);
    this.dialogAberto.set(true);
  }

  alternarSituacao(registro: ContaFinanceira): void {
    if (registro.active === false) {
      this.contaService.atualizar(registro.id, { active: true }).subscribe(() => {
        this.messageService.add({ severity: 'success', summary: 'Cadastro reativado', detail: registro.name });
        this.carregar();
      });
      return;
    }
    this.confirmationService.confirm({
      header: 'Desativar conta',
      message: `"${registro.name}" deixa de aparecer nas listas de seleção. Você pode reativar depois.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Desativar',
      rejectLabel: 'Voltar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () =>
        this.contaService.desativar(registro.id).subscribe(() => {
          this.messageService.add({ severity: 'success', summary: 'Cadastro desativado', detail: registro.name });
          this.carregar();
        }),
    });
  }
}
