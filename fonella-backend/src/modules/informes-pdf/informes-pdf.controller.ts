import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { RolUsuario } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  CanalEnvioInforme,
  InformesPdfService,
  TipoInformeClinico,
} from './informes-pdf.service';

@Controller('historias')
export class InformesPdfController {
  constructor(private readonly informesPdfService: InformesPdfService) {}

  @Get('informes/pdf/:codigo')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async descargarConCodigoTemporal(
    @Param('codigo') codigo: string,
    @Res() res: Response,
  ) {
    const { historiaId, tipo } =
      this.informesPdfService.validarCodigoTemporalDescarga(codigo);
    let buffer: Buffer;
    let filename: string;
    try {
      const generado = await this.informesPdfService.generarInformePdf(
        historiaId,
        tipo,
      );
      buffer = generado.buffer;
      filename = generado.filename;
      // Revocar solo tras generar correctamente el PDF
      this.informesPdfService.consumirCodigoTemporalDescarga(codigo);
    } catch (err) {
      this.informesPdfService.liberarCodigoTemporalDescarga(codigo);
      throw err;
    }

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });

    res.end(buffer);
  }

  @Get('informes/:id/pdf')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  async descargarInformePdf(
    @Param('id') id: string,
    @Query('tipo') tipo: TipoInformeClinico = 'VALORACION_INICIAL',
    @Query('inline') inline: string,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.informesPdfService.generarInformePdf(
      id,
      tipo,
    );

    const disposition = inline === 'true' ? 'inline' : 'attachment';

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${filename}"`,
      'Content-Length': buffer.length,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });

    res.end(buffer);
  }

  @Post('informes/:id/enviar')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  async enviarInforme(
    @Param('id') id: string,
    @Body() body: { canal: CanalEnvioInforme; tipo?: TipoInformeClinico },
    @Req() req: Request & { user?: { id?: string; sub?: string } },
  ) {
    const usuarioId = req.user?.id || req.user?.sub || '';
    const forwardedProto = (req.headers['x-forwarded-proto'] as string)
      ?.split(',')[0]
      ?.trim();
    const protocol = forwardedProto || req.protocol || 'http';
    const forwardedHost = (req.headers['x-forwarded-host'] as string)
      ?.split(',')[0]
      ?.trim();
    const host = forwardedHost || req.get('host') || 'localhost:4000';
    const baseUrlBackend = `${protocol}://${host}`;

    return this.informesPdfService.prepararYRegistrarEnvioInforme(
      id,
      body.canal,
      body.tipo || 'VALORACION_INICIAL',
      usuarioId,
      baseUrlBackend,
    );
  }

  @Get('informes/:id/bitacora-envios')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RolUsuario.FONOAUDIOLOGA)
  async obtenerBitacoraEnvios(@Param('id') id: string) {
    return this.informesPdfService.listarBitacoraEnvios(id);
  }
}

