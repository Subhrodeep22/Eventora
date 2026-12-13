import { INestApplication, ValidationPipe } from '@nestjs/common';

export function resolveCorsOrigins(frontendUrl?: string): string[] {
  if (!frontendUrl?.trim()) return ['http://localhost:5173'];
  return frontendUrl
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export function configureApp(app: INestApplication): void {
  app.enableCors({
    origin: resolveCorsOrigins(process.env.FRONTEND_URL),
    credentials: true,
  });

  app.setGlobalPrefix('api', {
    exclude: ['health'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
