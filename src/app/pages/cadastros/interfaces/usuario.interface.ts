import { Role } from '../../../enums/role.enum';

export interface UsuarioRequest {
  fullName: string;
  email: string;
  password: string;
  role: Role;
}
