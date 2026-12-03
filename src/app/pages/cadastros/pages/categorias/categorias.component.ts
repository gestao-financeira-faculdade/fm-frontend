import { Component, inject, OnInit, signal } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';

import { TIPO_CATEGORIA_LABEL, TIPO_CATEGORIA_SEVERIDADE } from '../../../../enums/tipo-categoria.enum';
import { CADASTROS_PERMISSOES } from '../../cadastros-permissoes';
import { Categoria } from '../../interfaces/categoria.interface';
import { CategoriaService } from '../../services/categoria.service';

@Component({
  selector: 'app-categorias',
  standalone: false,
  templateUrl: './categorias.component.html',
})
export class CategoriasComponent implements OnInit {
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly categoriaService = inject(CategoriaService);

  readonly permissoes = CADASTROS_PERMISSOES;
  readonly tipoLabel: Record<string, string> = TIPO_CATEGORIA_LABEL;
  readonly tipoSeveridade: Record<string, 'danger' | 'success' | 'info'> = TIPO_CATEGORIA_SEVERIDADE;
  readonly categorias = signal<Categoria[]>([]);
  readonly carregando = signal(true);
  readonly dialogAberto = signal(false);
  readonly emEdicao = signal<Categoria | null>(null);

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.categoriaService.listar(true).subscribe({
      next: (categorias) => {
        this.categorias.set(categorias);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  novo(): void {
    this.emEdicao.set(null);
    this.dialogAberto.set(true);
  }

  editar(registro: Categoria): void {
    this.emEdicao.set(registro);
    this.dialogAberto.set(true);
  }

  alternarSituacao(registro: Categoria): void {
    if (registro.active === false) {
      this.categoriaService.atualizar(registro.id, { active: true }).subscribe(() => {
        this.messageService.add({ severity: 'success', summary: 'Cadastro reativado', detail: registro.name });
        this.carregar();
      });
      return;
    }
    this.confirmationService.confirm({
      header: 'Desativar categoria',
      message: `"${registro.name}" deixa de aparecer nas listas de seleção. Você pode reativar depois.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Desativar',
      rejectLabel: 'Voltar',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () =>
        this.categoriaService.desativar(registro.id).subscribe(() => {
          this.messageService.add({ severity: 'success', summary: 'Cadastro desativado', detail: registro.name });
          this.carregar();
        }),
    });
  }
}
