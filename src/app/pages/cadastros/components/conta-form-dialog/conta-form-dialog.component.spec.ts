import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';

import { TipoConta } from '../../enums/tipo-conta.enum';
import { ContaFormDialogComponent } from './conta-form-dialog.component';

describe('ContaFormDialogComponent em edição', () => {
  let fixture: ComponentFixture<ContaFormDialogComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [ContaFormDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), MessageService],
    }).overrideTemplate(ContaFormDialogComponent, '');
    fixture = TestBed.createComponent(ContaFormDialogComponent);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('altera só o nome com PATCH e trava tipo, saldo e moeda', () => {
    fixture.componentRef.setInput('conta', {
      id: 'c1',
      name: 'Caixa',
      accountType: TipoConta.PETTY_CASH,
      initialBalance: 100,
      currency: 'BRL',
      active: true,
    });
    const c = fixture.componentInstance;
    c.aoAbrir();

    expect(c.form.controls.accountType.disabled).toBe(true);
    expect(c.form.controls.initialBalance.disabled).toBe(true);
    expect(c.form.controls.currency.disabled).toBe(true);

    c.form.controls.name.setValue(' Caixa Matriz ');
    c.salvar();

    const req = http.expectOne('/api/v1/accounts/c1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ name: 'Caixa Matriz' });
    req.flush({});
  });

  it('sem conta informada, cria com POST', () => {
    const c = fixture.componentInstance;
    c.aoAbrir();
    c.form.patchValue({ name: 'Conta Nova' });
    c.salvar();

    const req = http.expectOne('/api/v1/accounts');
    expect(req.request.method).toBe('POST');
    req.flush({});
  });
});
