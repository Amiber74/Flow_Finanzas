import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomBytes } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import * as request from 'supertest';
import { AppModule } from './app.module';
import { setupApplication } from './app.setup';
import { JsonStorageService } from './common/persistence/json-storage.service';

describe('Finanzas Flow E2E & Security Audit', () => {
  let app: INestApplication;
  let tempDataDir: string;
  let authToken = '';
  const originalEnv = { ...process.env };

  const authed = () => {
    const http = app.getHttpServer();
    return {
      get: (url: string) =>
        request(http).get(url).set('Authorization', `Bearer ${authToken}`),
      post: (url: string) =>
        request(http).post(url).set('Authorization', `Bearer ${authToken}`),
      patch: (url: string) =>
        request(http).patch(url).set('Authorization', `Bearer ${authToken}`),
      delete: (url: string) =>
        request(http).delete(url).set('Authorization', `Bearer ${authToken}`),
    };
  };

  beforeAll(async () => {
    tempDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'finanzas-flow-e2e-'));
    process.env.JSON_DB_PATH = tempDataDir;
    process.env.DB_DRIVER = 'json';
    process.env.SWAGGER_ENABLED = 'true';
    process.env.CORS_ORIGIN = '*';
    process.env.ENCRYPTION_KEY = randomBytes(32).toString('hex');
    process.env.AUTH_ADMIN_USERNAME = 'admin';
    process.env.AUTH_ADMIN_INITIAL_PASSWORD = 'TempInitPass123!';
    process.env.AUTH_TOKEN_TTL_HOURS = '12';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    const configService = app.get(ConfigService);
    setupApplication(app, configService);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    process.env = originalEnv;
    if (tempDataDir) {
      await fs.rm(tempDataDir, { recursive: true, force: true });
    }
  });

  it('exposes complete OpenAPI Swagger specification at /api/docs-json', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    expect(res.body.info.title).toBe('Finanzas Flow API');
    expect(res.body.paths['/api/auth/login']).toBeDefined();
    expect(res.body.paths['/api/auth/change-password']).toBeDefined();
    expect(res.body.paths['/api/dashboard']).toBeDefined();
    expect(res.body.paths['/api/accounts/exchange']).toBeDefined();
    expect(res.body.paths['/api/categories']).toBeDefined();
    expect(res.body.paths['/api/credit-cards/projection']).toBeDefined();
    expect(res.body.paths['/api/pay-cycles/{id}/close']).toBeDefined();
    expect(res.body.paths['/api/transactions/daily-expense']).toBeDefined();
  });

  it('enforces authentication on protected routes, validates login, change-password revoking old session, and encrypts user credentials at rest', async () => {
    const http = app.getHttpServer();

    await request(http).get('/health').expect(200);
    const statusRes = await request(http).get('/api/auth/status').expect(200);
    expect(statusRes.body).toEqual({ authEnabled: true, initialized: true });

    await request(http).get('/api/dashboard').expect(401);
    await request(http).get('/api/accounts').expect(401);

    await request(http)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'WrongPassword!' })
      .expect(401);

    const loginRes = await request(http)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'TempInitPass123!' })
      .expect(200);

    const initialToken = loginRes.body.accessToken as string;
    expect(initialToken).toBeTruthy();
    expect(loginRes.body.user.username).toBe('admin');
    expect(loginRes.body.user.mustChangePassword).toBe(true);

    const newPassword = 'NuevaClaveFuerte2026!';
    const changeRes = await request(http)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${initialToken}`)
      .send({
        currentPassword: 'TempInitPass123!',
        newPassword,
      })
      .expect(200);

    authToken = changeRes.body.accessToken as string;
    expect(authToken).toBeTruthy();
    expect(authToken).not.toBe(initialToken);
    expect(changeRes.body.user.mustChangePassword).toBe(false);

    // Previous session token must be revoked immediately
    await request(http)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${initialToken}`)
      .expect(401);

    const meRes = await request(http)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);
    expect(meRes.body.username).toBe('admin');
    expect(meRes.body.mustChangePassword).toBe(false);

    const rawUsers = await fs.readFile(
      path.join(tempDataDir, 'users.json'),
      'utf-8',
    );
    expect(rawUsers).toContain('scrypt:v1:');
    expect(rawUsers).toContain('enc:v1:');
    expect(rawUsers).not.toContain('TempInitPass123!');
    expect(rawUsers).not.toContain(newPassword);
    expect(rawUsers).not.toContain('"admin"');
  });

  it('validates card closing day cutoff, year transition in installments, full core loop, currency exchange, cycle close ROLLOVER vs SWEEP_TO_SAVINGS, and encryption at rest', async () => {
    const http = authed();

    // 1. Create Accounts (ARS + USD, Operating + Savings) with sensitive CBU/Alias
    const bancoArsRes = await http
      .post('/api/accounts')
      .send({
        name: 'Banco Principal',
        type: 'BANK',
        currency: 'ARS',
        balance: 50000,
        identifier: '0000003100012345678901',
      })
      .expect(201);
    const bancoArsId = bancoArsRes.body.id;
    expect(bancoArsRes.body.maskedIdentifier).toMatch(/•+8901$/);
    expect(bancoArsRes.body.identifier).toBeUndefined();
    expect(bancoArsRes.body.identifierBlindIndex).toBeUndefined();

    const ahorroArsRes = await http
      .post('/api/accounts')
      .send({
        name: 'Caja Ahorro ARS',
        type: 'SAVINGS',
        currency: 'ARS',
        balance: 0,
      })
      .expect(201);
    const ahorroArsId = ahorroArsRes.body.id;

    const efectivoUsdRes = await http
      .post('/api/accounts')
      .send({
        name: 'Efectivo USD',
        type: 'CASH',
        currency: 'USD',
        balance: 100,
      })
      .expect(201);
    const efectivoUsdId = efectivoUsdRes.body.id;

    const ahorroUsdRes = await http
      .post('/api/accounts')
      .send({
        name: 'Ahorro USD',
        type: 'SAVINGS',
        currency: 'USD',
        balance: 0,
      })
      .expect(201);
    const ahorroUsdId = ahorroUsdRes.body.id;

    // 2. Reject Mass Assignment (unknown properties)
    await http
      .post('/api/accounts')
      .send({
        name: 'Hacker Account',
        type: 'BANK',
        currency: 'ARS',
        isActive: false,
      })
      .expect(400);

    // 3. Create Credit Card (closingDay = 24, dueDay = 5)
    const cardRes = await http
      .post('/api/credit-cards')
      .send({
        name: 'Visa Principal',
        brand: 'VISA',
        lastFourDigits: '4512',
        closingDay: 24,
        dueDay: 5,
      })
      .expect(201);
    const cardId = cardRes.body.id;
    expect(cardRes.body.maskedCard).toBe('••••4512');
    expect(cardRes.body.lastFourDigits).toBeUndefined();

    // 4. Test closing day cutoff (23 -> current month, 25 -> next month)
    const prev23 = await http
      .get(`/api/credit-cards/${cardId}/preview-billing?purchaseDate=2026-11-23`)
      .expect(200);
    expect(prev23.body.effectiveFirstBillingPeriod).toBe('2026-11');

    const prev25 = await http
      .get(`/api/credit-cards/${cardId}/preview-billing?purchaseDate=2026-11-25`)
      .expect(200);
    expect(prev25.body.effectiveFirstBillingPeriod).toBe('2026-12');

    // 5. Test 6-installment purchase starting 2026-10 -> projects 4/6, 5/6, 6/6 in Jan/Feb/Mar 2027
    await http
      .post('/api/installments')
      .send({
        creditCardId: cardId,
        planType: 'INSTALLMENTS',
        description: 'Zapatillas Running',
        category: 'Indumentaria',
        currency: 'ARS',
        purchaseDate: '2026-10-15',
        totalAmount: 180000,
        totalInstallments: 6,
      })
      .expect(201);

    // Also add USD subscription on card
    await http
      .post('/api/installments')
      .send({
        creditCardId: cardId,
        planType: 'SUBSCRIPTION',
        description: 'Cloud AI Pro',
        category: 'Suscripciones',
        currency: 'USD',
        purchaseDate: '2026-10-05',
        installmentAmount: 20,
        totalInstallments: 1,
      })
      .expect(201);

    // Check Jan/Feb/Mar/Apr 2027 summary & projection timeline
    const jan2027 = await http
      .get('/api/credit-cards/summary/2027-01')
      .expect(200);
    expect(jan2027.body.totalArs).toBe(30000);
    expect(jan2027.body.totalUsd).toBe(20);
    expect(jan2027.body.cards[0].itemsArs[0].label).toBe('4/6');
    expect(jan2027.body.cards[0].itemsArs[0].remainingInstallments).toBe(2);

    const feb2027 = await http
      .get('/api/credit-cards/summary/2027-02')
      .expect(200);
    expect(feb2027.body.cards[0].itemsArs[0].label).toBe('5/6');

    const mar2027 = await http
      .get('/api/credit-cards/summary/2027-03')
      .expect(200);
    expect(mar2027.body.cards[0].itemsArs[0].label).toBe('6/6');
    expect(mar2027.body.cards[0].itemsArs[0].remainingInstallments).toBe(0);

    const apr2027 = await http
      .get('/api/credit-cards/summary/2027-04')
      .expect(200);
    expect(apr2027.body.totalArs).toBe(0);

    const projectionRes = await http
      .get('/api/credit-cards/projection?fromPeriod=2026-10&months=7')
      .expect(200);
    const projByPeriod = new Map<string, { totalArs: number; totalUsd: number }>(
      projectionRes.body.timeline.map(
        (m: { period: string; totalArs: number; totalUsd: number }) => [
          m.period,
          m,
        ],
      ),
    );
    expect(projByPeriod.get('2027-01')?.totalArs).toBe(30000);
    expect(projByPeriod.get('2027-01')?.totalUsd).toBe(20);
    expect(projByPeriod.get('2027-02')?.totalArs).toBe(30000);
    expect(projByPeriod.get('2027-03')?.totalArs).toBe(30000);
    expect(projByPeriod.get('2027-04')?.totalArs).toBe(0);

    // 6. Recurring expenses & Savings rule
    const alquilerTpl = await http
      .post('/api/recurring-expenses')
      .send({
        description: 'Alquiler',
        category: 'Vivienda',
        currency: 'ARS',
        estimatedAmount: 300000,
        dueDay: 10,
      })
      .expect(201);

    await http
      .post('/api/recurring-expenses')
      .send({
        description: 'Luz',
        category: 'Servicios',
        currency: 'ARS',
        estimatedAmount: 25000,
        dueDay: 15,
      })
      .expect(201);

    const ruleRes = await http
      .post('/api/savings/rules')
      .send({
        name: 'Fondo Emergencia',
        currency: 'ARS',
        mode: 'PERCENTAGE',
        value: 20,
        sourceAccountId: bancoArsId,
        targetSavingsAccountId: ahorroArsId,
      })
      .expect(201);

    // 7. Open PayCycle 2026-12 with 1,000,000 ARS salary
    const cycleRes = await http
      .post('/api/pay-cycles')
      .send({
        period: '2026-12',
        startDate: '2026-12-01',
        salaryAmountArs: 1000000,
        salaryAccountIdArs: bancoArsId,
      })
      .expect(201);

    const cycleId = cycleRes.body.cycle.id;
    expect(cycleRes.body.cycle.initialRolloverArs).toBe(50000);
    expect(cycleRes.body.cycle.initialRolloverUsd).toBe(100);
    expect(cycleRes.body.obligations).toHaveLength(2);
    expect(cycleRes.body.obligations[0].description).toBe('Alquiler');

    // Verify Idempotency on PATCH & sync-obligations, then add new template and sync missing only
    await http
      .patch(`/api/pay-cycles/${cycleId}`)
      .send({ salaryAmountArs: 1000000 })
      .expect(200);

    await http
      .post(`/api/pay-cycles/${cycleId}/sync-obligations`)
      .send({})
      .expect(201);

    const afterFirstSync = await http
      .get(`/api/pay-cycles/${cycleId}`)
      .expect(200);
    expect(afterFirstSync.body.obligations).toHaveLength(2);

    const internetTpl = await http
      .post('/api/recurring-expenses')
      .send({
        description: 'Internet',
        category: 'Servicios',
        currency: 'ARS',
        estimatedAmount: 15000,
        dueDay: 20,
      })
      .expect(201);

    await http
      .post(`/api/pay-cycles/${cycleId}/sync-obligations`)
      .send({})
      .expect(201);

    const afterSecondSync = await http
      .get(`/api/pay-cycles/${cycleId}`)
      .expect(200);
    expect(afterSecondSync.body.obligations).toHaveLength(3);

    // 8. Pay Yourself First: Separate 200,000 ARS into savings
    await http
      .post('/api/savings/allocate')
      .send({
        savingsRuleId: ruleRes.body.id,
        payCycleId: cycleId,
        sourceAccountId: bancoArsId,
        targetSavingsAccountId: ahorroArsId,
        amount: 200000,
        executedAt: '2026-12-01',
      })
      .expect(201);

    // 9. Pay Luz with real amount 30,000 (vs 25,000 estimated)
    const luzOb = afterSecondSync.body.obligations.find(
      (o: { description: string }) => o.description === 'Luz',
    );
    await http
      .patch(`/api/pay-cycles/${cycleId}/obligations/${luzOb.id}/pay`)
      .send({
        accountId: bancoArsId,
        paidAmount: 30000,
        paidAt: '2026-12-12',
      })
      .expect(200);

    // 10. Daily expense on account (5,000 ARS) + Daily expense on credit card 1/1 (10,000 ARS on 2026-12-10 -> enters 2026-12)
    await http
      .post('/api/transactions/daily-expense')
      .send({
        amount: 5000,
        currency: 'ARS',
        category: 'Supermercado',
        paymentMethod: 'ACCOUNT',
        accountId: bancoArsId,
        occurredAt: '2026-12-08',
      })
      .expect(201);

    const cardDaily = await http
      .post('/api/transactions/daily-expense')
      .send({
        amount: 10000,
        currency: 'ARS',
        category: 'Salidas',
        paymentMethod: 'CREDIT_CARD',
        creditCardId: cardId,
        occurredAt: '2026-12-10',
      })
      .expect(201);
    expect(cardDaily.body.firstBillingPeriod).toBe('2026-12');

    // 11. Currency Exchange: 120,000 ARS -> 100 USD (rate 1200)
    await http
      .post('/api/accounts/exchange')
      .send({
        sourceAccountId: bancoArsId,
        targetAccountId: efectivoUsdId,
        sourceAmount: 120000,
        exchangeRate: 1200,
        occurredAt: '2026-12-14',
      })
      .expect(201);

    // Check Dashboard Master Formula
    const dashRes = await http.get('/api/dashboard').expect(200);
    const ars = dashRes.body.currencies.ARS;
    const usd = dashRes.body.currencies.USD;

    expect(ars.totalPhysicalBalance).toBe(895000);
    expect(ars.spendingAccountsBalance).toBe(695000);
    expect(ars.savingsAccountsBalance).toBe(200000);
    expect(ars.realFreeBalance).toBe(340000);
    expect(ars.formula.salaryCollected).toBe(1000000);
    expect(ars.formula.extraIncome).toBe(0);
    expect(ars.formula.dailyCashDebitExpenses).toBe(5000);
    expect(ars.formula.netExchangeAdjustment).toBe(-120000);

    expect(usd.totalPhysicalBalance).toBe(200);
    expect(usd.realFreeBalance).toBe(180);
    expect(usd.formula.extraIncome).toBe(0);
    expect(usd.formula.netExchangeAdjustment).toBe(100);

    // 12. Pay Alquiler (300,000) & Internet (15,000) and card statements
    const alquilerOb = dashRes.body.obligations.find(
      (o: { recurringExpenseId: string | null }) =>
        o.recurringExpenseId === alquilerTpl.body.id,
    );
    const internetOb = dashRes.body.obligations.find(
      (o: { recurringExpenseId: string | null }) =>
        o.recurringExpenseId === internetTpl.body.id,
    );
    await http
      .patch(`/api/pay-cycles/${cycleId}/obligations/${alquilerOb.id}/pay`)
      .send({
        accountId: bancoArsId,
        paidAmount: 300000,
        paidAt: '2026-12-15',
      })
      .expect(200);

    await http
      .patch(`/api/pay-cycles/${cycleId}/obligations/${internetOb.id}/pay`)
      .send({
        accountId: bancoArsId,
        paidAmount: 15000,
        paidAt: '2026-12-16',
      })
      .expect(200);

    // Pay card statements for 2026-12
    await http
      .post(`/api/credit-cards/${cardId}/pay-statement`)
      .send({
        period: '2026-12',
        currency: 'ARS',
        accountId: bancoArsId,
        paidAt: '2026-12-28',
      })
      .expect(201);

    await http
      .post(`/api/credit-cards/${cardId}/pay-statement`)
      .send({
        period: '2026-12',
        currency: 'USD',
        accountId: efectivoUsdId,
        paidAt: '2026-12-28',
      })
      .expect(201);

    // Verify dashboard after paying statements
    const dashAfterCardPay = await http.get('/api/dashboard').expect(200);
    expect(dashAfterCardPay.body.currencies.ARS.totalPhysicalBalance).toBe(540000);
    expect(dashAfterCardPay.body.currencies.ARS.realFreeBalance).toBe(340000);
    expect(dashAfterCardPay.body.currencies.USD.totalPhysicalBalance).toBe(180);
    expect(dashAfterCardPay.body.currencies.USD.realFreeBalance).toBe(180);

    // 13. Close Cycle Path 1: ROLLOVER
    const closeRollover = await http
      .post(`/api/pay-cycles/${cycleId}/close`)
      .send({
        closeAction: 'ROLLOVER',
        closedAt: '2026-12-31',
      })
      .expect(201);
    expect(closeRollover.body.closeAction).toBe('ROLLOVER');
    expect(closeRollover.body.closingRolloverArs).toBe(340000);
    expect(closeRollover.body.closingRolloverUsd).toBe(180);

    const cycle202701 = await http
      .post('/api/pay-cycles')
      .send({
        period: '2027-01',
        startDate: '2027-01-01',
        salaryAmountArs: 1000000,
        salaryAccountIdArs: bancoArsId,
      })
      .expect(201);
    expect(cycle202701.body.cycle.initialRolloverArs).toBe(340000);
    expect(cycle202701.body.cycle.initialRolloverUsd).toBe(180);

    // 14. Test Cycle Close Path 2: SWEEP_TO_SAVINGS -> next cycle starts at 0 rollover
    const closeSweep = await http
      .post(`/api/pay-cycles/${cycle202701.body.cycle.id}/close`)
      .send({
        closeAction: 'SWEEP_TO_SAVINGS',
        sweepTargetAccountIdArs: ahorroArsId,
        sweepTargetAccountIdUsd: ahorroUsdId,
        closedAt: '2027-01-31',
      })
      .expect(201);
    expect(closeSweep.body.closeAction).toBe('SWEEP_TO_SAVINGS');
    expect(closeSweep.body.sweptToSavingsArs).toBe(1340000);
    expect(closeSweep.body.sweptToSavingsUsd).toBe(180);

    const cycle202702 = await http
      .post('/api/pay-cycles')
      .send({
        period: '2027-02',
        startDate: '2027-02-01',
        salaryAmountArs: 1000000,
        salaryAccountIdArs: bancoArsId,
      })
      .expect(201);
    expect(cycle202702.body.cycle.initialRolloverArs).toBe(0);
    expect(cycle202702.body.cycle.initialRolloverUsd).toBe(0);

    // 14B. Cross-Currency Savings / Dolarización (ARS -> USD SAVINGS account)
    const dashBeforeUsdSave = await http.get('/api/dashboard').expect(200);

    const usdRuleRes = await http
      .post('/api/savings/rules')
      .send({
        name: 'Inversiones USD',
        currency: 'ARS',
        mode: 'FIXED',
        value: 240000,
        sourceAccountId: bancoArsId,
        targetSavingsAccountId: ahorroUsdId,
      })
      .expect(201);
    expect(usdRuleRes.body.targetCurrency).toBe('USD');

    const dashWithUsdRule = await http.get('/api/dashboard').expect(200);
    const usdRuleStatus = dashWithUsdRule.body.savingsRulesStatus.find(
      (r: { id: string }) => r.id === usdRuleRes.body.id,
    );
    expect(usdRuleStatus.targetCurrency).toBe('USD');
    expect(usdRuleStatus.requiresExchange).toBe(true);
    expect(usdRuleStatus.targetAccountName).toBe('Ahorro USD');
    expect(usdRuleStatus.suggestedAmount).toBe(240000);

    await http
      .post('/api/savings/allocate')
      .send({
        savingsRuleId: usdRuleRes.body.id,
        payCycleId: cycle202702.body.cycle.id,
        sourceAccountId: bancoArsId,
        targetSavingsAccountId: ahorroUsdId,
        amount: 240000,
      })
      .expect(400);

    const allocUsdRes = await http
      .post('/api/savings/allocate')
      .send({
        savingsRuleId: usdRuleRes.body.id,
        payCycleId: cycle202702.body.cycle.id,
        sourceAccountId: bancoArsId,
        targetSavingsAccountId: ahorroUsdId,
        amount: 240000,
        exchangeRate: 1200,
        executedAt: '2027-02-02',
      })
      .expect(201);
    expect(allocUsdRes.body.currency).toBe('ARS');
    expect(allocUsdRes.body.targetCurrency).toBe('USD');
    expect(allocUsdRes.body.amount).toBe(240000);
    expect(allocUsdRes.body.targetAmount).toBe(200);
    expect(allocUsdRes.body.exchangeRate).toBe(1200);
    expect(allocUsdRes.body.exchangeGroupId).toBeTruthy();

    const dashAfterUsdSave = await http.get('/api/dashboard').expect(200);
    expect(dashAfterUsdSave.body.currencies.ARS.spendingAccountsBalance).toBe(
      760000,
    );
    expect(dashAfterUsdSave.body.currencies.ARS.realFreeBalance).toBe(
      dashBeforeUsdSave.body.currencies.ARS.realFreeBalance - 240000,
    );
    expect(dashAfterUsdSave.body.currencies.ARS.formula.savingsSeparated).toBe(
      240000,
    );
    expect(dashAfterUsdSave.body.currencies.ARS.formula.extraIncome).toBe(0);
    expect(
      dashAfterUsdSave.body.currencies.ARS.formula.dailyCashDebitExpenses,
    ).toBe(0);

    expect(dashAfterUsdSave.body.currencies.USD.savingsAccountsBalance).toBe(
      380,
    );
    expect(dashAfterUsdSave.body.currencies.USD.totalPhysicalBalance).toBe(380);
    expect(dashAfterUsdSave.body.currencies.USD.realFreeBalance).toBe(
      dashBeforeUsdSave.body.currencies.USD.realFreeBalance,
    );
    expect(dashAfterUsdSave.body.currencies.USD.formula.extraIncome).toBe(0);
    expect(
      dashAfterUsdSave.body.currencies.USD.formula.netExchangeAdjustment,
    ).toBe(0);

    const usdRuleAfter = dashAfterUsdSave.body.savingsRulesStatus.find(
      (r: { id: string }) => r.id === usdRuleRes.body.id,
    );
    expect(usdRuleAfter.isCompleted).toBe(true);
    expect(usdRuleAfter.allocatedTargetAmountInCycle).toBe(200);

    const rawAllocations = await fs.readFile(
      path.join(tempDataDir, 'savings-allocations.json'),
      'utf-8',
    );
    expect(rawAllocations).not.toContain('240000');
    expect(rawAllocations).not.toContain('1200');
    expect(rawAllocations).toContain('enc:v1:');

    // 14C. Categories Module
    const expCats = await http
      .get('/api/categories?scope=EXPENSE')
      .expect(200);
    const expCatNames = expCats.body.map((c: { name: string }) => c.name);
    expect(expCatNames).toContain('Supermercado');
    expect(expCatNames).toContain('Vivienda');
    expect(expCatNames).toContain('Servicios');

    const incCats = await http
      .get('/api/categories?scope=INCOME')
      .expect(200);
    expect(incCats.body.map((c: { name: string }) => c.name)).toContain(
      'Ingreso Extra',
    );

    const customCat = await http
      .post('/api/categories')
      .send({ name: 'Mascotas', scope: 'EXPENSE', color: 'teal' })
      .expect(201);

    await http
      .post('/api/categories')
      .send({ name: 'mascotas', scope: 'EXPENSE' })
      .expect(409);

    const renamedCat = await http
      .patch(`/api/categories/${customCat.body.id}`)
      .send({ name: 'Veterinaria' })
      .expect(200);
    expect(renamedCat.body.name).toBe('Veterinaria');

    await http
      .delete(`/api/categories/${customCat.body.id}`)
      .expect(200);

    const expCatsAfter = await http
      .get('/api/categories?scope=EXPENSE')
      .expect(200);
    expect(
      expCatsAfter.body.map((c: { name: string }) => c.name),
    ).not.toContain('Veterinaria');

    // 14D. Advisor Module: overview, local advisory chat, encrypted persistence & clear
    const advisorOverview = await http
      .get('/api/advisor/overview')
      .expect(200);
    expect(advisorOverview.body.healthScore).toBeGreaterThanOrEqual(0);
    expect(advisorOverview.body.healthScore).toBeLessThanOrEqual(100);
    expect(advisorOverview.body.tips.length).toBeGreaterThan(0);
    expect(advisorOverview.body.suggestedPrompts.length).toBeGreaterThan(0);

    const advisorChatRes = await http
      .post('/api/advisor/chat')
      .send({
        message: '¿Puedo comprar una notebook de $600.000 en 6 cuotas?',
      })
      .expect(200);
    expect(advisorChatRes.body.mode).toBe('LOCAL_ENGINE');
    expect(advisorChatRes.body.userMessage.role).toBe('user');
    expect(advisorChatRes.body.assistantMessage.role).toBe('assistant');
    expect(advisorChatRes.body.assistantMessage.content).toContain('6 cuotas');

    // 15. Security Audit: verify JSON files at rest have AES-256-GCM enc:v1:
    const rawAccounts = await fs.readFile(
      path.join(tempDataDir, 'accounts.json'),
      'utf-8',
    );
    expect(rawAccounts).not.toContain('0000003100012345678901');
    expect(rawAccounts).not.toContain('1540000');
    expect(rawAccounts).toContain('enc:v1:');

    const parsedAccounts = JSON.parse(rawAccounts) as Array<{
      id: string;
      balance: string;
    }>;
    const zeroAcc1 = await http
      .post('/api/accounts')
      .send({ name: 'Zero 1', type: 'CASH', currency: 'ARS', balance: 0 })
      .expect(201);
    const zeroAcc2 = await http
      .post('/api/accounts')
      .send({ name: 'Zero 2', type: 'CASH', currency: 'ARS', balance: 0 })
      .expect(201);
    const reloadedAccounts = JSON.parse(
      await fs.readFile(path.join(tempDataDir, 'accounts.json'), 'utf-8'),
    ) as Array<{ id: string; balance: string }>;
    const encZero1 = reloadedAccounts.find((a) => a.id === zeroAcc1.body.id)!.balance;
    const encZero2 = reloadedAccounts.find((a) => a.id === zeroAcc2.body.id)!.balance;
    expect(encZero1.startsWith('enc:v1:')).toBe(true);
    expect(encZero2.startsWith('enc:v1:')).toBe(true);
    expect(encZero1).not.toBe(encZero2);

    const rawCards = await fs.readFile(
      path.join(tempDataDir, 'credit-cards.json'),
      'utf-8',
    );
    expect(rawCards).not.toContain('"4512"');
    expect(rawCards).toContain('enc:v1:');

    const rawCycles = await fs.readFile(
      path.join(tempDataDir, 'pay-cycles.json'),
      'utf-8',
    );
    expect(rawCycles).not.toContain('1000000');
    expect(rawCycles).toContain('enc:v1:');

    const rawAdvisorMessages = await fs.readFile(
      path.join(tempDataDir, 'advisor-messages.json'),
      'utf-8',
    );
    expect(rawAdvisorMessages).not.toContain('notebook de $600.000');
    expect(rawAdvisorMessages).toContain('enc:v1:');

    const clearAdvisorRes = await http
      .delete('/api/advisor/messages')
      .expect(200);
    expect(clearAdvisorRes.body.clearedCount).toBeGreaterThanOrEqual(2);

    const overviewAfterClear = await http
      .get('/api/advisor/overview')
      .expect(200);
    expect(overviewAfterClear.body.messages).toHaveLength(0);

    // 16. Verify deterministic fail-closed on ciphertext tampering
    const originalBalanceCipher = parsedAccounts[0].balance;
    const lastChar = originalBalanceCipher.slice(-1);
    parsedAccounts[0].balance =
      originalBalanceCipher.slice(0, -1) + (lastChar === '0' ? '1' : '0');
    await fs.writeFile(
      path.join(tempDataDir, 'accounts.json'),
      JSON.stringify(parsedAccounts, null, 2),
      'utf-8',
    );

    const storage = app.get(JsonStorageService);
    expect(storage).toBeDefined();
    await http.get('/api/accounts').expect(500);
  });
});
