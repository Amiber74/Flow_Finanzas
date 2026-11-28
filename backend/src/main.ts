import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupApplication } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  setupApplication(app, configService);

  const swaggerEnabled =
    (configService.get<string>('SWAGGER_ENABLED') ?? 'true') === 'true';
  const port = Number(configService.get<string>('PORT') || 3003);
  await app.listen(port);
  console.log(`Backend listening on http://localhost:${port}`);
  if (swaggerEnabled) {
    console.log(`Swagger UI available on http://localhost:${port}/api/docs`);
  }
}

bootstrap();
