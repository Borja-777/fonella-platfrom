-- CreateTable
CREATE TABLE "configuracion_portal" (
    "id" VARCHAR(50) NOT NULL DEFAULT 'default',
    "foto_presentacion_url" TEXT,
    "carrusel_imagenes_json" JSONB,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracion_portal_pkey" PRIMARY KEY ("id")
);

