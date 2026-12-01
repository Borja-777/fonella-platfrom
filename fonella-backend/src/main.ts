import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import * as cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { json, urlencoded, Request, Response, NextFunction } from 'express';
import { AppModule } from './app.module';
import {
  esEntornoProduccion,
  obtenerSecretoValidado,
} from './common/utils/secretos.util';

async function bootstrap() {
  obtenerSecretoValidado(process.env.JWT_SECRET, 'JWT_SECRET');
  if (esEntornoProduccion()) {
    obtenerSecretoValidado(
      process.env.SIGNED_URL_SECRET,
      'SIGNED_URL_SECRET',
    );
  }

  const app = await NestFactory.create(AppModule);

  // Confiar en proxy inverso según topología real (TRUST_PROXY=1 por defecto; ej. 2 si hay Cloudflare + Render)
  const trustProxyRaw = process.env.TRUST_PROXY?.trim();
  const trustProxyParsed = trustProxyRaw ? Number(trustProxyRaw) : 1;
  app
    .getHttpAdapter()
    .getInstance()
    .set('trust proxy', Number.isFinite(trustProxyParsed) ? trustProxyParsed : 1);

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

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

  // 1. Mecanismo de Seguridad: Cabeceras HTTP y CSP explícita
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          frameAncestors: ["'self'", frontendUrl],
          objectSrc: ["'self'"],
        },
      },
    }),
  );

  // Evitar cacheo en navegador/proxies de endpoints clínicos y de sesión
  const rutasNoStore = [
    '/api/v1/auth',
    '/api/v1/usuarios',
    '/api/v1/pacientes',
    '/api/v1/citas',
    '/api/v1/historias',
  ];
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (rutasNoStore.some((prefijo) => req.path.startsWith(prefijo))) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
    }
    next();
  });

  // 2. Mecanismo de Seguridad: Lectura de Cookies JWT HttpOnly (ADR-03)
  app.use(cookieParser());

  // 3. Mecanismo de Seguridad: CORS estricto con envío de credenciales
  app.enableCors({
    origin: frontendUrl,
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

