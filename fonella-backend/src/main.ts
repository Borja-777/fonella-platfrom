import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import * as cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { json, urlencoded, Request, Response, NextFunction } from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Confiar en proxy inverso en producción (Render/Cloudflare/Nginx) para Rate Limiting por IP real
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  // Límite estricto de 1 MB global; 15 MB solo para endpoints que reciben imágenes base64
  const rutasCargaImagen = [
    '/api/v1/servicios',
    '/api/v1/inventario',
    '/api/v1/usuarios',
  ];
  const jsonEstandar = json({ limit: '1mb' });
  const jsonImagenes = json({ limit: '15mb' });

  app.use((req: Request, res: Response, next: NextFunction) => {
    const permiteImagen = rutasCargaImagen.some((prefijo) =>
      req.path.startsWith(prefijo),
    );
    return (permiteImagen ? jsonImagenes : jsonEstandar)(req, res, next);
  });
  app.use(urlencoded({ extended: true, limit: '1mb' }));

  // Prefijo global de versiÃ³n segÃºn Contrato de API REST
  app.setGlobalPrefix('api/v1');

  // 1. Mecanismo de Seguridad: Cabeceras HTTP (ProtecciÃ³n XSS / Clickjacking)
  app.use(helmet());

  // 2. Mecanismo de Seguridad: Lectura de Cookies JWT HttpOnly (ADR-03)
  app.use(cookieParser());

  // 3. Mecanismo de Seguridad: CORS estricto con envÃ­o de credenciales
  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  // 4. Mecanismo de Seguridad: SanitizaciÃ³n y bloqueo de campos no autorizados
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`🚀 Fonella Backend API corriendo de forma segura en: http://localhost:${port}/api/v1`);
}
bootstrap();

