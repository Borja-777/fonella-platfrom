import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Request } from "express";
import { PrismaService } from "../../prisma/prisma.service";
import {
  esEntornoProduccion,
  obtenerSecretoValidado,
} from "../utils/secretos.util";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest();
    const response = http.getResponse();
    const token = request.cookies?.["fonella_token"];

    if (!token) {
      throw new UnauthorizedException(
        "Sesión no iniciada o expirada por inactividad.",
      );
    }

    let secret: string;
    try {
      secret = obtenerSecretoValidado(process.env.JWT_SECRET, "JWT_SECRET");
    } catch {
      throw new UnauthorizedException("Configuración de autenticación inválida.");
    }

    try {
      // 1. Verificamos la firma criptográfica del token
      const payload = await this.jwtService.verifyAsync(token, {
        secret,
      });

      // 2. Verificamos en BD que la cuenta siga en estado ACTIVO y la versión del token coincida
      const usuario = await this.prisma.usuario.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          rol: true,
          estado: true,
          tokenVersion: true,
          nombreCompleto: true,
          fotoPerfilUrl: true,
        },
      });

      if (
        !usuario ||
        usuario.estado !== "ACTIVO" ||
        typeof payload.tv !== "number" ||
        payload.tv !== usuario.tokenVersion
      ) {
        throw new UnauthorizedException(
          "Tu sesión fue revocada o la cuenta está inactiva. Inicia sesión nuevamente.",
        );
      }

      // 3. Renovación deslizante si queda menos de la mitad de la ventana (ej. < 15 min)
      if (typeof payload.exp === "number") {
        const segundosRestantes = payload.exp - Math.floor(Date.now() / 1000);
        if (segundosRestantes > 0 && segundosRestantes < 15 * 60 && response?.cookie) {
          const expiresIn = (process.env.JWT_EXPIRES_IN || "30m") as any;
          const nuevoToken = await this.jwtService.signAsync(
            {
              sub: usuario.id,
              email: usuario.email,
              rol: usuario.rol,
              nombreCompleto: usuario.nombreCompleto,
              tv: usuario.tokenVersion,
            },
            { secret, expiresIn },
          );
          response.cookie("fonella_token", nuevoToken, {
            httpOnly: true,
            secure: esEntornoProduccion(),
            sameSite: "strict",
            maxAge: 30 * 60 * 1000,
          });
        }
      }

      // Adjuntamos el usuario autenticado a la petición
      const { tokenVersion: _, ...usuarioSeguro } = usuario;
      request.user = usuarioSeguro;
      request.usuario = usuarioSeguro;

      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException("Token de sesión inválido o expirado.");
    }
  }
}
