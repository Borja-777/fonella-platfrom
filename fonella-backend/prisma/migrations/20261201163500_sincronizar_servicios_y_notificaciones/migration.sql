-- CreateEnum
CREATE TYPE "CanalNotificacion" AS ENUM ('SMS', 'WHATSAPP', 'DUAL');

-- CreateEnum
CREATE TYPE "EstadoNotificacion" AS ENUM ('ENVIADO', 'SIMULADO', 'FALLIDO');

-- AlterTable
ALTER TABLE "citas" ADD COLUMN     "canal_notificacion" "CanalNotificacion",
ADD COLUMN     "fallo_notificacion" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "ultimo_error_notificacion" TEXT;

-- AlterTable
ALTER TABLE "servicios_terapeuticos" ADD COLUMN     "imagen_url" TEXT,
ADD COLUMN     "publicado_portal" BOOLEAN NOT NULL DEFAULT true,
ALTER COLUMN "precio_referencia" SET DEFAULT 0;

-- CreateTable
CREATE TABLE "notificaciones_citas" (
    "id" UUID NOT NULL,
    "cita_id" UUID NOT NULL,
    "tipo" VARCHAR(20) NOT NULL,
    "canal" "CanalNotificacion" NOT NULL,
    "estado" "EstadoNotificacion" NOT NULL,
    "telefono_destino" VARCHAR(30) NOT NULL,
    "mensaje" TEXT NOT NULL,
    "proveedor" VARCHAR(50) NOT NULL,
    "detalle_error" TEXT,
    "enviado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notificaciones_citas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notificaciones_citas_cita_id_enviado_en_idx" ON "notificaciones_citas"("cita_id", "enviado_en");

-- AddForeignKey
ALTER TABLE "notificaciones_citas" ADD CONSTRAINT "notificaciones_citas_cita_id_fkey" FOREIGN KEY ("cita_id") REFERENCES "citas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
