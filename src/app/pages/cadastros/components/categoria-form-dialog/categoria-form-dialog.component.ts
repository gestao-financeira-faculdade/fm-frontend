import { Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';

import { TIPO_CATEGORIA_OPCOES, TipoCategoria } from '../../../../enums/tipo-categoria.enum';
import { naoVazioValidator } from '../../../../utils/form-validators';
import { Categoria } from '../../interfaces/categoria.interface';
import { CategoriaService } from '../../services/categoria.service';

@Component({
  selector: 'app-categoria-form-dialog',
  standalone: false,
  templateUrl: './categoria-form-dialog.component.html',
})
export class CategoriaFormDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly categoriaService = inject(CategoriaService);
  private readonly messageService = inject(MessageService);

  readonly visivel = model(false);
  readonly categoria = input<Categoria | null>(null);
  readonly salvo = output<Categoria>();

  readonly edicao = computed(() => this.categoria() !== null);

  readonly salvando = signal(false);
  readonly tipos = TIPO_CATEGORIA_OPCOES;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, naoVazioValidator(), Validators.maxLength(100)]],
    categoryType: [TipoCategoria.PAYABLE, Validators.required],
    requiresAttachmentAlways: [false],
    fixedCost: [false],
  });

  constructor() {
    // Reseta ao abrir (e não no onShow, que roda após a animação e apagaria o que já foi digitado).
    effect(() => {
      if (this.visivel()) untracked(() => this.aoAbrir());
    });
  }

  aoAbrir(): void {
    this.form.reset();
    this.form.enable();
    const categoria = this.categoria();
    if (categoria) {
      this.form.patchValue(categoria);
      this.form.controls.categoryType.disable();
    }
    this.salvando.set(false);
  }

  salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.salvando.set(true);
    const existente = this.categoria();
    const valor = this.form.getRawValue();
    const requisicao = existente
      ? this.categoriaService.atualizar(existente.id, {
          name: valor.name.trim(),
          requiresAttachmentAlways: valor.requiresAttachmentAlways,
          fixedCost: valor.fixedCost,
        })
      : this.categoriaService.criar(valor);
    requisicao.subscribe({
      next: (categoria) => {
        const summary = existente ? 'Categoria atualizada' : 'Categoria criada';
        this.messageService.add({ severity: 'success', summary, detail: categoria.name });
        this.salvo.emit(categoria);
        this.visivel.set(false);
      },
      error: () => this.salvando.set(false),
    });
  }
}
