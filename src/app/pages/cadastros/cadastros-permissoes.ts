import { Role, TODAS_ROLES } from '../../enums/role.enum';

export const CADASTROS_PERMISSOES = {
  visualizar: TODAS_ROLES,
  criarConta: [Role.ADMIN],
  criarCategoria: [Role.ADMIN],
  criarContraparte: [Role.ADMIN, Role.ANALISTA],
  gerenciarUsuarios: [Role.ADMIN],
} as const satisfies Record<string, readonly Role[]>;
