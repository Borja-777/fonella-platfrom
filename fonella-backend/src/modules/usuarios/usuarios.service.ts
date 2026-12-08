import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import * as bcrypt from "bcrypt";
import * as crypto from "crypto";
import { EstadoRegistro, RolUsuario } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { MailService } from "../mail/mail.service";
import { CrearPersonalDto } from "./dto/crear-personal.dto";
import { ActualizarEstadoDto } from "./dto/actualizar-estado.dto";
import { ActualizarPersonalDto } from "./dto/actualizar-personal.dto";
import { ActualizarPortalPublicoDto } from "./dto/actualizar-portal-publico.dto";

@Injectable()
export class UsuariosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  private hashearToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  /**
   * Registra una nueva cuenta de personal (asistente o fonoaudióloga)
   * Valida existencia real del correo y envía confirmación/activación por email
   */
  async crearPersonal(dto: CrearPersonalDto) {
    const emailNormalizado = dto.email.toLowerCase().trim();

    // 1. Validar que el dominio del correo electrónico exista en internet (registros MX)
    await this.mailService.validarDominioEmail(emailNormalizado);

    // 2. Validar que no exista otro usuario con el mismo email (409 Conflict)
    const usuarioExistente = await this.prisma.usuario.findUnique({
      where: { email: emailNormalizado },
    });

    if (usuarioExistente) {
      throw new ConflictException(
        "Ya existe un usuario registrado con este correo electrónico.",
      );
    }

    // 3. Hashear la contraseña con bcrypt (10 rondas de salt)
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    // 4. Generar token criptográfico para activación vía email (24 horas de vigencia)
    const token = crypto.randomBytes(32).toString("hex");
    const expiracion = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // 5. Crear el registro en PostgreSQL en estado INACTIVO (pendiente de activación por correo)
    const nuevoUsuario = await this.prisma.usuario.create({
      data: {
        nombreCompleto: dto.nombreCompleto.trim(),
        email: emailNormalizado,
        passwordHash,
        rol: dto.rol,
        registroRethus: dto.registroRethus?.trim() || null,
        fotoPerfilUrl: dto.fotoPerfilUrl || null,
        ocultoEnPanel: false,
        estado: EstadoRegistro.INACTIVO,
        resetToken: this.hashearToken(token),
        resetTokenExpira: expiracion,
      },
      select: {
        id: true,
        nombreCompleto: true,
        email: true,
        rol: true,
        registroRethus: true,
        fotoPerfilUrl: true,
        ocultoEnPanel: true,
        estado: true,
        createdAt: true,
      },
    });

    // 6. Enviar correo de activación con enlace seguro
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const enlaceConfirmacion = `${frontendUrl}/confirmar-cuenta?token=${token}`;

    await this.mailService.enviarEmailConfirmacion(
      nuevoUsuario.email,
      nuevoUsuario.nombreCompleto,
      enlaceConfirmacion,
      nuevoUsuario.rol,
    );

    return {
      mensaje: `Personal registrado exitosamente. Se ha enviado un correo a ${nuevoUsuario.email} para confirmar y activar la cuenta.`,
      usuario: {
        ...nuevoUsuario,
        pendienteActivacion: true,
      },
    };
  }

  /**
   * Reenvía el correo de activación para cuentas pendientes
   */
  async reenviarActivacion(id: string) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });

    if (!usuario) {
      throw new NotFoundException("El colaborador no existe en el sistema.");
    }

    if (usuario.estado === EstadoRegistro.ACTIVO) {
      throw new BadRequestException("Esta cuenta ya se encuentra activa y confirmada.");
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expiracion = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        resetToken: this.hashearToken(token),
        resetTokenExpira: expiracion,
      },
    });

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const enlaceConfirmacion = `${frontendUrl}/confirmar-cuenta?token=${token}`;

    await this.mailService.enviarEmailConfirmacion(
      usuario.email,
      usuario.nombreCompleto,
      enlaceConfirmacion,
      usuario.rol,
    );

    return {
      mensaje: `Correo de activación reenviado exitosamente a ${usuario.email}.`,
    };
  }

  /**
   * Obtiene la lista completa de personal administrativo y clínico
   */
  async listarPersonal() {
    const usuarios = await this.prisma.usuario.findMany({
      where: {
        // Cuentas de fonoaudiólogas externas pendientes de confirmación de email no aparecen en el panel
        NOT: {
          AND: [
            { estado: "INACTIVO" },
            { resetToken: { not: null } },
            { rol: "FONOAUDIOLOGA" },
          ],
        },
      },
      select: {
        id: true,
        nombreCompleto: true,
        email: true,
        rol: true,
        registroRethus: true,
        fotoPerfilUrl: true,
        ocultoEnPanel: true,
        estado: true,
        resetToken: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return usuarios.map(({ resetToken, ...u }) => ({
      ...u,
      pendienteActivacion: Boolean(resetToken),
    }));
  }

  /**
   * Actualiza la información de una cuenta de personal (incluyendo foto de perfil y visibilidad)
   */
  async actualizarPersonal(id: string, dto: ActualizarPersonalDto) {
    // 1. Verificar si el usuario existe
    const usuario = await this.prisma.usuario.findUnique({
      where: { id },
    });

    if (!usuario) {
      throw new NotFoundException("El usuario especificado no existe.");
    }

    // 2. Si se cambia el email, validar que no esté en uso por otro usuario
    let emailNormalizado: string | undefined = undefined;
    if (dto.email) {
      emailNormalizado = dto.email.toLowerCase().trim();
      if (emailNormalizado !== usuario.email) {
        const usuarioConMismoEmail = await this.prisma.usuario.findUnique({
          where: { email: emailNormalizado },
        });
        if (usuarioConMismoEmail && usuarioConMismoEmail.id !== id) {
          throw new ConflictException(
            "El correo electrónico especificado ya se encuentra en uso por otro colaborador.",
          );
        }
      }
    }

    // 3. Regla de seguridad: Si es la Dra. Bárbara, no se le puede degradar el rol ni ocultar
    if (usuario.email === "barbara.ccucho@fonella.co") {
      if (dto.rol && dto.rol !== "FONOAUDIOLOGA") {
        throw new BadRequestException(
          "La cuenta principal de la Dra. Bárbara Ccucho debe mantener el rol de FONOAUDIOLOGA.",
        );
      }
      if (dto.ocultoEnPanel === true) {
        throw new BadRequestException(
          "No es posible ocultar la cuenta titular de la dirección clínica.",
        );
      }
    }

    // 4. Preparar datos a actualizar
    const datosActualizacion: any = {};

    if (dto.nombreCompleto) {
      datosActualizacion.nombreCompleto = dto.nombreCompleto.trim();
    }
    if (emailNormalizado) {
      datosActualizacion.email = emailNormalizado;
    }
    if (dto.rol && dto.rol !== usuario.rol) {
      datosActualizacion.rol = dto.rol;
      datosActualizacion.tokenVersion = { increment: 1 };
    }
    if (dto.registroRethus !== undefined) {
      datosActualizacion.registroRethus = dto.registroRethus ? dto.registroRethus.trim() : null;
    }
    if (dto.fotoPerfilUrl !== undefined) {
      datosActualizacion.fotoPerfilUrl = dto.fotoPerfilUrl;
    }
    if (dto.ocultoEnPanel !== undefined) {
      datosActualizacion.ocultoEnPanel = dto.ocultoEnPanel;
    }
    if (dto.password && dto.password.trim().length >= 8) {
      datosActualizacion.passwordHash = await bcrypt.hash(dto.password, 10);
      datosActualizacion.tokenVersion = { increment: 1 };
    }

    // 5. Ejecutar la actualización en PostgreSQL
    const usuarioActualizado = await this.prisma.usuario.update({
      where: { id },
      data: datosActualizacion,
      select: {
        id: true,
        nombreCompleto: true,
        email: true,
        rol: true,
        registroRethus: true,
        fotoPerfilUrl: true,
        ocultoEnPanel: true,
        estado: true,
        updatedAt: true,
      },
    });

    return {
      mensaje: `La información de ${usuarioActualizado.nombreCompleto} ha sido actualizada exitosamente.`,
      usuario: usuarioActualizado,
    };
  }

  /**
   * Activa o desactiva una cuenta (Soft-delete)
   */
  async cambiarEstado(id: string, dto: ActualizarEstadoDto) {
    // 1. Verificar si el usuario existe
    const usuario = await this.prisma.usuario.findUnique({
      where: { id },
    });

    if (!usuario) {
      throw new NotFoundException("El usuario especificado no existe.");
    }

    // 2. Regla de seguridad: Las cuentas de Fonoaudióloga son administradoras y no pueden desactivarse
    if (
      usuario.rol === RolUsuario.FONOAUDIOLOGA &&
      dto.estado === EstadoRegistro.INACTIVO
    ) {
      throw new BadRequestException(
        "Las cuentas con rol de Fonoaudióloga (Administración Clínica) no pueden ser desactivadas.",
      );
    }

    // 3. Actualizar el estado en PostgreSQL
    const usuarioActualizado = await this.prisma.usuario.update({
      where: { id },
      data: {
        estado: dto.estado,
        ...(dto.estado === EstadoRegistro.INACTIVO
          ? { tokenVersion: { increment: 1 } }
          : {}),
      },
      select: {
        id: true,
        nombreCompleto: true,
        email: true,
        rol: true,
        fotoPerfilUrl: true,
        ocultoEnPanel: true,
        estado: true,
        updatedAt: true,
      },
    });

    return {
      mensaje: `La cuenta de personal ha sido cambiada a estado ${dto.estado} exitosamente.`,
      usuario: usuarioActualizado,
    };
  }

  /**
   * Obtiene la configuración de fotos públicas del portal (retrato y carrusel)
   */
  async obtenerPortalPublico() {
    const config = await this.prisma.configuracionPortal.findUnique({
      where: { id: "default" },
    });

    return {
      fotoPresentacionUrl: config?.fotoPresentacionUrl ?? null,
      carruselImagenes: Array.isArray(config?.carruselImagenesJson)
        ? config?.carruselImagenesJson
        : null,
    };
  }

  /**
   * Actualiza la foto de presentación y las fotografías del carrusel público
   */
  async actualizarPortalPublico(dto: ActualizarPortalPublicoDto) {
    const dataUpdate: {
      fotoPresentacionUrl?: string | null;
      carruselImagenesJson?: object | undefined;
    } = {};

    if (dto.fotoPresentacionUrl !== undefined) {
      dataUpdate.fotoPresentacionUrl = dto.fotoPresentacionUrl;
    }

    if (dto.carruselImagenes !== undefined) {
      dataUpdate.carruselImagenesJson =
        dto.carruselImagenes === null
          ? []
          : dto.carruselImagenes.map((f) => ({
              src: f.src,
              titulo: f.titulo.trim(),
              descripcion: f.descripcion.trim(),
            }));
    }

    const config = await this.prisma.configuracionPortal.upsert({
      where: { id: "default" },
      update: dataUpdate,
      create: {
        id: "default",
        fotoPresentacionUrl: dto.fotoPresentacionUrl ?? null,
        carruselImagenesJson:
          dto.carruselImagenes && dto.carruselImagenes.length > 0
            ? dto.carruselImagenes.map((f) => ({
                src: f.src,
                titulo: f.titulo.trim(),
                descripcion: f.descripcion.trim(),
              }))
            : undefined,
      },
    });

    return {
      mensaje: "Las fotografías del portal público han sido actualizadas.",
      fotoPresentacionUrl: config.fotoPresentacionUrl ?? null,
      carruselImagenes: Array.isArray(config.carruselImagenesJson)
        ? config.carruselImagenesJson
        : null,
    };
  }

  /**
   * Elimina una cuenta de asistente o nueva fonoaudióloga.
   * Protege estrictamente el perfil principal de la Dra. Bárbara y la cuenta en sesión.
   */
  async eliminarPersonal(id: string, usuarioActualId: string) {
    if (id === usuarioActualId) {
      throw new BadRequestException(
        "No puedes eliminar tu propia cuenta mientras estás en sesión.",
      );
    }

    const usuario = await this.prisma.usuario.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            citasCreadas: true,
            historiasAbiertas: true,
            notasFirmadas: true,
            archivosSubidos: true,
            movimientosInventario: true,
            ventasRegistradas: true,
            consultasJugueteAtendidas: true,
          },
        },
      },
    });

    if (!usuario) {
      throw new NotFoundException("El usuario especificado no existe.");
    }

    const nombreNormalizado = usuario.nombreCompleto
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    const emailNormalizado = usuario.email.toLowerCase();

    if (
      nombreNormalizado.includes("barbara") ||
      emailNormalizado.includes("barbara")
    ) {
      throw new BadRequestException(
        "El perfil principal de la Dra. Bárbara está protegido y no puede ser eliminado.",
      );
    }

    const totalRelaciones =
      usuario._count.citasCreadas +
      usuario._count.historiasAbiertas +
      usuario._count.notasFirmadas +
      usuario._count.archivosSubidos +
      usuario._count.movimientosInventario +
      usuario._count.ventasRegistradas +
      usuario._count.consultasJugueteAtendidas;

    if (totalRelaciones > 0) {
      await this.prisma.usuario.update({
        where: { id },
        data: {
          estado: EstadoRegistro.INACTIVO,
          ocultoEnPanel: true,
          tokenVersion: { increment: 1 },
        },
      });

      return {
        id,
        mensaje: `La cuenta de ${usuario.nombreCompleto} fue desactivada y retirada del panel (conserva historial clínico/operativo asociado).`,
      };
    }

    await this.prisma.usuario.delete({ where: { id } });

    return {
      id,
      mensaje: `Usuario ${usuario.nombreCompleto} eliminado permanentemente del sistema.`,
    };
  }
}
