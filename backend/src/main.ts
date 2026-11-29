import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupApplication } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.enableShutdownHooks();
  setupApplication(app, configService);

  const swaggerEnabled =
    (configService.get<string>('SWAGGER_ENABLED') ?? 'true') === 'true';
  const port = Number(configService.get<string>('PORT') || 3003);
  await app.listen(port, '0.0.0.0');
  console.log(`Backend listening on http://0.0.0.0:${port}`);
  if (swaggerEnabled) {
    console.log(`Swagger UI available on http://localhost:${port}/api/docs`);
  }
}

bootstrap();
