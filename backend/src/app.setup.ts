import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupApplication(
  app: INestApplication,
  configService: ConfigService,
): void {
  const rawCorsOrigin = (
    configService.get<string>('CORS_ORIGIN') || '*'
  ).trim();
  let corsOrigin: string | string[] = '*';
  if (rawCorsOrigin && rawCorsOrigin !== '*') {
    const origins = rawCorsOrigin
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    corsOrigin =
      origins.length === 0 ? '*' : origins.length === 1 ? origins[0] : origins;
  }

  app.enableCors({
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerEnabled =
    (configService.get<string>('SWAGGER_ENABLED') ?? 'true') === 'true';

  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Finanzas Flow API')
      .setDescription(
        'API REST de gestión financiera personal proactiva por ciclo de sueldo (multi-moneda ARS/USD, tarjetas en cuotas y cifrado AES-256-GCM en reposo)',
      )
      .setVersion('1.0.0')
      .addBearerAuth()
      .addTag('auth', 'Autenticación de usuario, sesión y cambio de contraseña')
      .addTag('health', 'Verificación de estado de la API')
      .addTag('dashboard', 'Cálculo del Saldo Libre Real, Dinero Físico Total y alertas')
      .addTag('accounts', 'Cuentas, billeteras, efectivo, transferencias y cambio de divisa')
      .addTag('categories', 'Categorías preconfiguradas y personalizables de gastos e ingresos')
      .addTag('credit-cards', 'Tarjetas de crédito, resúmenes y proyección futura')
      .addTag('installments', 'Motor de compras en cuotas, 1 pago y suscripciones')
      .addTag('recurring-expenses', 'Plantillas maestras de obligaciones fijas mensuales')
      .addTag('savings', 'Reglas y ejecución inmediata de ahorro (Pay Yourself First)')
      .addTag('pay-cycles', 'Ciclos mensuales de sueldo, obligaciones y cierre Rollover/Ahorro')
      .addTag('transactions', 'Registro rápido de gastos diarios y libro de movimientos')
      .addTag('advisor', 'Asesor financiero híbrido (IA Gemini + diagnóstico y tips locales)')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      jsonDocumentUrl: 'api/docs-json',
    });
  }
}
