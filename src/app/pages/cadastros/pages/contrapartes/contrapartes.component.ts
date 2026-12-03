import { Component, inject, OnInit, signal } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';

import { CADASTROS_PERMISSOES } from '../../cadastros-permissoes';
import { TIPO_CONTRAPARTE_LABEL } from '../../enums/tipo-contraparte.enum';
import { Contraparte } from '../../interfaces/contraparte.interface';
import { ContraparteService } from '../../services/contraparte.service';

@Component({
  selector: 'app-contrapartes',
  standalone: false,
  templateUrl: './contrapartes.component.html',
})
export class ContrapartesComponent implements OnInit {
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly contraparteService = inject(ContraparteService);

  readonly permissoes = CADASTROS_PERMISSOES;
  readonly tipoLabel = TIPO_CONTRAPARTE_LABEL;
  readonly contrapartes = signal<Contraparte[]>([]);
  readonly carregando = signal(true);
  readonly dialogAberto = signal(false);
  readonly emEdicao = signal<Contraparte | null>(null);

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.contraparteService.listar(true).subscribe({
      next: (lista) => {
        this.contrapartes.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  novo(): void {
    this.emEdicao.set(null);
    this.dialogAberto.set(true);
  }

  editar(registro: Contraparte): void {
    this.emEdicao.set(registro);
    this.dialogAberto.set(true);
  }

  alternarSituacao(registro: Contraparte): void {
    if (registro.active === false) {
      this.contraparteService.atualizar(registro.id, { active: true }).subscribe(() => {
        this.messageService.add({ severity: 'success', summary: 'Cadastro reativado', detail: registro.legalName });
        this.carregar();
      });
      return;
    }
    this.confirmationService.confirm({
      header: 'Desativar contraparte',
      message: `"${registro.legalName}" deixa de aparecer nas listas de seleção. Você pode reativar depois.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Desativar',
      rejectLabel: 'Voltar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () =>
        this.contraparteService.desativar(registro.id).subscribe(() => {
          this.messageService.add({ severity: 'success', summary: 'Cadastro desativado', detail: registro.legalName });
          this.carregar();
        }),
    });
  }
}
