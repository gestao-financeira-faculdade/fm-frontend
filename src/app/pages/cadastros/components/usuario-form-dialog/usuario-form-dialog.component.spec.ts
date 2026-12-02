import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';

import { Role } from '../../../../enums/role.enum';
import { UsuarioFormDialogComponent } from './usuario-form-dialog.component';

describe('UsuarioFormDialogComponent', () => {
  let fixture: ComponentFixture<UsuarioFormDialogComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [UsuarioFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), MessageService],
    }).overrideTemplate(UsuarioFormDialogComponent, '');
    fixture = TestBed.createComponent(UsuarioFormDialogComponent);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('exige senha com 8 caracteres, letra e número, como o backend', () => {
    const senha = fixture.componentInstance.form.controls.password;
    senha.setValue('somenteletras');
    expect(senha.valid).toBe(false);
    senha.setValue('abc1');
    expect(senha.valid).toBe(false);
    senha.setValue('Ação2026');
    expect(senha.valid).toBe(true);
  });

  it('envia o usuário com o nome sem espaços nas pontas', () => {
    const c = fixture.componentInstance;
    c.form.setValue({ fullName: ' Maria Souza ', email: 'maria@empresa.com', password: 'Senha123', role: Role.AUDITOR });
    c.salvar();

    const req = http.expectOne('/api/v1/users');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      fullName: 'Maria Souza',
      email: 'maria@empresa.com',
      password: 'Senha123',
      role: Role.AUDITOR,
    });
    req.flush({ id: '1', fullName: 'Maria Souza', email: 'maria@empresa.com', role: 'AUDITOR', active: true });
  });

  it('marca o e-mail como já usado quando o backend responde DUPLICATE_USER_EMAIL', () => {
    const c = fixture.componentInstance;
    c.form.setValue({ fullName: 'Maria', email: 'Maria@Empresa.com', password: 'Senha123', role: Role.ANALISTA });
    c.salvar();

    http
      .expectOne('/api/v1/users')
      .flush({ error_code: 'DUPLICATE_USER_EMAIL' }, { status: 422, statusText: 'Unprocessable Entity' });

    expect(c.emailEmUso()).toBe('maria@empresa.com');
    expect(c.salvando()).toBe(false);
  });

  it('não chama a API com o formulário inválido', () => {
    fixture.componentInstance.salvar();
    http.expectNone('/api/v1/users');
    expect(fixture.componentInstance.form.touched).toBe(true);
  });
});
