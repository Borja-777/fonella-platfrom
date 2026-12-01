import { ArchivosAdjuntosModule } from './modules/archivos-adjuntos/archivos-adjuntos.module';
import { InformesPdfModule } from './modules/informes-pdf/informes-pdf.module';
import { NotasEvolucionModule } from './modules/notas-evolucion/notas-evolucion.module';
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ScheduleModule } from "@nestjs/schedule";
import { PrismaModule } from "./prisma/prisma.module";
import { MailModule } from "./modules/mail/mail.module";
import { AuthModule } from "./modules/auth/auth.module";
import { UsuariosModule } from "./modules/usuarios/usuarios.module";
import { InventarioModule } from "./modules/inventario/inventario.module";
import { PacientesModule } from "./modules/pacientes/pacientes.module";
import { CitasModule } from "./modules/citas/citas.module";
import { HistoriasClinicasModule } from "./modules/historias-clinicas/historias-clinicas.module";
import { NotificacionesModule } from "./modules/notificaciones/notificaciones.module";
import { ServiciosModule } from "./modules/servicios/servicios.module";

@Module({
  imports: [
    PacientesModule,
    HistoriasClinicasModule,
    NotasEvolucionModule,
    InformesPdfModule,
    ArchivosAdjuntosModule,
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    MailModule,
    AuthModule,
    UsuariosModule,
    InventarioModule,
    PacientesModule,
    CitasModule,
    HistoriasClinicasModule,
    NotificacionesModule,
    ServiciosModule,
  ],
})
export class AppModule {}



