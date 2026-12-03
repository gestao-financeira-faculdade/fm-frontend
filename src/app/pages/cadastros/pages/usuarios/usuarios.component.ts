import { Component, inject, OnInit, signal } from '@angular/core';

import { Role, ROLE_LABEL } from '../../../../enums/role.enum';
import { UsuarioResumo } from '../../../../interfaces/auth.interface';
import { UsuarioService } from '../../services/usuario.service';

const SEVERIDADE_PERFIL: Record<Role, 'danger' | 'info' | 'secondary'> = {
  [Role.ADMIN]: 'danger',
  [Role.ANALISTA]: 'info',
  [Role.AUDITOR]: 'secondary',
};

@Component({
  selector: 'app-usuarios',
  standalone: false,
  templateUrl: './usuarios.component.html',
})
export class UsuariosComponent implements OnInit {
  private readonly usuarioService = inject(UsuarioService);

  readonly perfilLabel: Record<string, string> = ROLE_LABEL;
  readonly perfilSeveridade: Record<string, 'danger' | 'info' | 'secondary'> = SEVERIDADE_PERFIL;
  readonly usuarios = signal<UsuarioResumo[]>([]);
  readonly carregando = signal(true);
  readonly dialogAberto = signal(false);

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.usuarioService.listar().subscribe({
      next: (usuarios) => {
        this.usuarios.set(usuarios);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }
}
