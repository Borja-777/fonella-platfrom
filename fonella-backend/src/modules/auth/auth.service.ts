import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { PrismaService } from "../../prisma/prisma.service";
import { MailService } from "../mail/mail.service";
import * as bcrypt from "bcrypt";
import * as crypto from "crypto";
import { Request, Response } from "express";
import { RolUsuario } from "@prisma/client";
import { SolicitarRecuperacionDto } from "./dto/solicitar-recuperacion.dto";
import { RestablecerPasswordDto } from "./dto/restablecer-password.dto";
import { RegistroAdministradorDto } from "./dto/registro-administrador.dto";
import { ConfirmarCuentaDto } from "./dto/confirmar-cuenta.dto";
import { esEntornoProduccion } from "../../common/utils/secretos.util";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  private hashearToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  private obtenerDuracionSesionMs(): number {
    const raw = (process.env.JWT_EXPIRES_IN || "30m").trim();
    const match = /^(\d+)([smhd])$/i.exec(raw);
    if (!match) return 30 * 60 * 1000;
    const valor = Number(match[1]);
    const unidad = match[2].toLowerCase();
    const factor =
      unidad === "s"
        ? 1000
        : unidad === "m"
          ? 60_000
          : unidad === "h"
            ? 3_600_000
            : 86_400_000;
    return valor * factor;
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
  ) {}

  /**
   * Valida credenciales, controla fuerza bruta (5 intentos) y verifica estado ACTIVO
   */
  async validarUsuario(email: string, contrasenaPlana: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    // 1. Si no existe el usuario, lanzamos error genérico por seguridad
    if (!usuario) {
      throw new UnauthorizedException("Usuario o contraseña incorrectos");
    }

    // 2. ¿Está bloqueado por exceso de intentos fallidos?
    const ahora = new Date();
    if (usuario.bloqueadoHasta && usuario.bloqueadoHasta > ahora) {
      const minutosRestantes = Math.ceil(
        (usuario.bloqueadoHasta.getTime() - ahora.getTime()) / (1000 * 60),
      );
      throw new HttpException(
        {
          statusCode: 423,
          message: `Cuenta bloqueada temporalmente por seguridad. Intenta nuevamente en ${minutosRestantes} minuto(s).`,
          error: "Locked",
        },
        423,
      );
    }

    // 3. ¿La cuenta está inactiva?
    if (usuario.estado !== "ACTIVO") {
      if (usuario.resetToken && usuario.resetTokenExpira && usuario.resetTokenExpira > ahora) {
        throw new UnauthorizedException(
          "Tu cuenta aún no ha sido activada. Por favor revisa tu correo electrónico y haz clic en el enlace de confirmación para activarla.",
        );
      }
      throw new UnauthorizedException(
        "Tu cuenta se encuentra inactiva. Contacta a la administradora.",
      );
    }

    // 4. Comparar contraseña plana con el hash de la BD usando bcrypt
    const contrasenaValida = await bcrypt.compare(
      contrasenaPlana,
      usuario.passwordHash,
    );
    if (!contrasenaValida) {
      const nuevosIntentos = usuario.intentosFallidos + 1;
      if (nuevosIntentos >= 5) {
        const bloqueo = new Date(Date.now() + 15 * 60 * 1000); // +15 minutos
        await this.prisma.usuario.update({
          where: { id: usuario.id },
          data: {
            intentosFallidos: nuevosIntentos,
            bloqueadoHasta: bloqueo,
          },
        });
        throw new HttpException(
          {
            statusCode: 423,
            message:
              "Has superado el límite de 5 intentos fallidos. Tu cuenta ha sido bloqueada por 15 minutos.",
            error: "Locked",
          },
          423,
        );
      }
      await this.prisma.usuario.update({
        where: { id: usuario.id },
        data: { intentosFallidos: nuevosIntentos },
      });
      throw new UnauthorizedException("Usuario o contraseña incorrectos");
    }

    // 5. Credenciales válidas: reiniciamos el contador de intentos y desbloqueamos
    if (usuario.intentosFallidos > 0 || usuario.bloqueadoHasta) {
      await this.prisma.usuario.update({
        where: { id: usuario.id },
        data: {
          intentosFallidos: 0,
          bloqueadoHasta: null,
        },
      });
    }

    const { passwordHash, ...usuarioSeguro } = usuario;
    return usuarioSeguro;
  }

  /**
   * Genera el JWT y lo adjunta como Cookie HttpOnly segura en la respuesta
   */
  async login(usuario: any, res: Response) {
    const payload = {
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol,
      nombreCompleto: usuario.nombreCompleto,
      tv: usuario.tokenVersion ?? 0,
    };
    const token = this.jwtService.sign(payload);

    res.cookie("fonella_token", token, {
      httpOnly: true,
      secure: esEntornoProduccion(),
      sameSite: "strict",
      maxAge: this.obtenerDuracionSesionMs(),
    });
    return res.status(HttpStatus.OK).json({
      mensaje: "Inicio de sesión exitoso",
      usuario: {
        id: usuario.id,
        nombreCompleto: usuario.nombreCompleto,
        email: usuario.email,
        rol: usuario.rol,
      },
    });
  }

  /**
   * Cierra sesión revocando tokenVersion en BD y destruyendo la Cookie HttpOnly
   */
  async logout(req: Request, res: Response) {
    const token = req.cookies?.["fonella_token"];
    if (token && process.env.JWT_SECRET) {
      try {
        const payload = await this.jwtService.verifyAsync<{ sub?: string }>(
          token,
          { secret: process.env.JWT_SECRET },
        );
        if (payload?.sub) {
          await this.prisma.usuario.updateMany({
            where: { id: payload.sub },
            data: { tokenVersion: { increment: 1 } },
          });
        }
      } catch {
        // Token ya expirado o inválido: igual limpiamos la cookie
      }
    }

    res.clearCookie("fonella_token", {
      httpOnly: true,
      secure: esEntornoProduccion(),
      sameSite: "strict",
    });
    return res.status(HttpStatus.OK).json({
      mensaje: "Sesión cerrada exitosamente",
    });
  }

  /**
   * Solicita la recuperación de contraseña generando un token seguro
   */
  async solicitarRecuperacion(dto: SolicitarRecuperacionDto) {
    const emailNormalizado = dto.email.toLowerCase().trim();
    const respuestaGenerica = {
      mensaje: `Si el correo ${emailNormalizado} está registrado y activo en el sistema, recibirás instrucciones para restablecer tu contraseña en los próximos minutos.`,
      email: emailNormalizado,
    };

    // 1. Validar que el dominio del correo exista en internet (MX)
    await this.mailService.validarDominioEmail(emailNormalizado);

    const usuario = await this.prisma.usuario.findUnique({
      where: { email: emailNormalizado },
    });

    // A-04: Evitar enumeración de cuentas — respuesta idéntica si no existe o está inactivo
    if (!usuario || usuario.estado !== "ACTIVO") {
      return respuestaGenerica;
    }

    // 2. Generar token criptográfico único y guardar solo su hash SHA-256
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = this.hashearToken(token);
    const expiracion = new Date(Date.now() + 15 * 60 * 1000); // 15 minutos

    // 3. Almacenar hash del token en base de datos
    await this.prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        resetToken: tokenHash,
        resetTokenExpira: expiracion,
      },
    });

    // 4. Crear enlace de restablecimiento
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const enlaceRecuperacion = `${frontendUrl}/restablecer-password?token=${token}`;

    // 5. Enviar correo real vía MailService
    await this.mailService.enviarEmailRecuperacion(
      usuario.email,
      usuario.nombreCompleto,
      enlaceRecuperacion,
    );

    return respuestaGenerica;
  }

  /**
   * Restablece la contraseña validando el token y su vigencia temporal
   */
  async restablecerPassword(dto: RestablecerPasswordDto) {
    const ahora = new Date();

    // 1. Buscar usuario con hash de token activo no expirado
    const usuario = await this.prisma.usuario.findFirst({
      where: {
        resetToken: this.hashearToken(dto.token),
        resetTokenExpira: {
          gt: ahora,
        },
      },
    });

    if (!usuario) {
      throw new BadRequestException(
        "El enlace de recuperación es inválido o ha expirado. Por favor solicita uno nuevo desde la pantalla de login.",
      );
    }

    // 2. Hashear nueva contraseña con bcrypt
    const nuevoHash = await bcrypt.hash(dto.nuevaPassword, 10);

    // 3. Actualizar contraseña, limpiar token, invalidar bloqueos y revocar sesiones previas
    await this.prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        passwordHash: nuevoHash,
        resetToken: null,
        resetTokenExpira: null,
        intentosFallidos: 0,
        bloqueadoHasta: null,
        tokenVersion: { increment: 1 },
      },
    });

    this.logger.log(
      `🔑 Contraseña restablecida exitosamente para usuario: ${usuario.email}`,
    );

    return {
      mensaje:
        "Tu contraseña ha sido restablecida exitosamente. Ya puedes iniciar sesión con tu nueva clave.",
    };
  }

  /**
   * Registra una nueva cuenta de administradora clínica titular (FONOAUDIOLOGA)
   * Valida existencia real del correo y envía confirmación/activación vía email
   */
  async registroAdministrador(dto: RegistroAdministradorDto) {
    // C-01: Cerrado por defecto en cualquier entorno salvo habilitación explícita de bootstrap
    if (process.env.ALLOW_BOOTSTRAP_ADMIN !== "true") {
      throw new ForbiddenException(
        "El registro público de administradora clínica está deshabilitado.",
      );
    }

    const emailNormalizado = dto.email.toLowerCase().trim();

    // 1. Validar que el dominio del correo exista en internet (registros MX)
    await this.mailService.validarDominioEmail(emailNormalizado);

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const token = crypto.randomBytes(32).toString("hex");
    const expiracion = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 horas

    // 2. Verificar existencia previa y crear dentro de una transacción para evitar TOCTOU
    const resultadoTx = await this.prisma.$transaction(async (tx) => {
      const totalAdmins = await tx.usuario.count({
        where: { rol: RolUsuario.FONOAUDIOLOGA },
      });

      if (totalAdmins > 0) {
        throw new ForbiddenException(
          "El registro público de administradora clínica está deshabilitado porque ya existe una cuenta titular registrada.",
        );
      }

      const usuarioExistente = await tx.usuario.findUnique({
        where: { email: emailNormalizado },
      });

      if (usuarioExistente) {
        if (usuarioExistente.estado === "ACTIVO") {
          throw new BadRequestException(
            "Ya existe una cuenta activa registrada con este correo electrónico. Por favor inicia sesión o utiliza la opción de recuperación de contraseña.",
          );
        }

        const actualizado = await tx.usuario.update({
          where: { id: usuarioExistente.id },
          data: {
            resetToken: this.hashearToken(token),
            resetTokenExpira: expiracion,
          },
        });
        return { reenvio: true, usuario: actualizado };
      }

      const creado = await tx.usuario.create({
        data: {
          nombreCompleto: dto.nombreCompleto.trim(),
          email: emailNormalizado,
          passwordHash,
          rol: RolUsuario.FONOAUDIOLOGA,
          registroRethus: dto.registroRethus?.trim() || null,
          fotoPerfilUrl: dto.fotoPerfilUrl || null,
          estado: "INACTIVO",
          resetToken: this.hashearToken(token),
          resetTokenExpira: expiracion,
        },
      });
      return { reenvio: false, usuario: creado };
    });

    const enlaceConfirmacion = `${frontendUrl}/confirmar-cuenta?token=${token}`;

    await this.mailService.enviarEmailConfirmacion(
      resultadoTx.usuario.email,
      resultadoTx.usuario.nombreCompleto,
      enlaceConfirmacion,
      RolUsuario.FONOAUDIOLOGA,
    );

    if (resultadoTx.reenvio) {
      return {
        mensaje: `Ya existía un registro pendiente para este correo. Hemos reenviado un nuevo enlace de activación a ${resultadoTx.usuario.email}.`,
        email: resultadoTx.usuario.email,
      };
    }

    this.logger.log(
      `👩‍⚕️ Cuenta administradora registrada (pendiente confirmación): ${resultadoTx.usuario.email}`,
    );

    return {
      mensaje: `Hemos enviado un correo de confirmación a ${resultadoTx.usuario.email}. Por favor verifica tu bandeja de entrada o spam para activar tu cuenta.`,
      email: resultadoTx.usuario.email,
    };
  }

  /**
   * Confirma y activa la cuenta del usuario validando el token enviado por correo
   */
  async confirmarCuenta(dto: ConfirmarCuentaDto) {
    const ahora = new Date();

    const usuario = await this.prisma.usuario.findFirst({
      where: {
        resetToken: this.hashearToken(dto.token),
        resetTokenExpira: {
          gt: ahora,
        },
      },
    });

    if (!usuario) {
      throw new BadRequestException(
        "El enlace de confirmación es inválido o ha expirado. Por favor solicita un nuevo registro o contacta a soporte.",
      );
    }

    // Activar usuario y limpiar token
    const usuarioActivo = await this.prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        estado: "ACTIVO",
        resetToken: null,
        resetTokenExpira: null,
      },
    });

    this.logger.log(
      `🎉 Cuenta activada exitosamente tras confirmar correo: ${usuarioActivo.email} (${usuarioActivo.rol})`,
    );

    return {
      mensaje: "¡Tu cuenta ha sido confirmada y activada con éxito!",
      usuario: {
        id: usuarioActivo.id,
        email: usuarioActivo.email,
        nombreCompleto: usuarioActivo.nombreCompleto,
        rol: usuarioActivo.rol,
      },
    };
  }

  /**
   * Valida sintaxis, registros MX y existencia real de un correo vía SMTP
   */
  async validarExistenciaEmail(email: string) {
    await this.mailService.validarDominioEmail(email);
    return {
      valido: true,
      email: email.trim().toLowerCase(),
      mensaje: "El correo electrónico existe y está habilitado.",
    };
  }
}
