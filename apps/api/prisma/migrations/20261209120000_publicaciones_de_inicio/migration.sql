-- CreateTable
CREATE TABLE "publicaciones_inicio" (
    "id" UUID NOT NULL,
    "archivo_id" UUID NOT NULL,
    "titulo" TEXT,
    "texto" TEXT,
    "enlace" TEXT,
    "para_todos" BOOLEAN NOT NULL DEFAULT false,
    "rol_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "creada_por_id" UUID NOT NULL,
    "creada_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizada_en" TIMESTAMPTZ(3) NOT NULL,
    "retirada_en" TIMESTAMPTZ(3),
    "retirada_por_id" UUID,

    CONSTRAINT "publicaciones_inicio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "publicaciones_inicio_retirada_en_creada_en_idx" ON "publicaciones_inicio"("retirada_en", "creada_en");

-- CreateIndex
CREATE INDEX "publicaciones_inicio_archivo_id_idx" ON "publicaciones_inicio"("archivo_id");

-- AddForeignKey
ALTER TABLE "publicaciones_inicio" ADD CONSTRAINT "publicaciones_inicio_archivo_id_fkey" FOREIGN KEY ("archivo_id") REFERENCES "archivos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publicaciones_inicio" ADD CONSTRAINT "publicaciones_inicio_creada_por_id_fkey" FOREIGN KEY ("creada_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publicaciones_inicio" ADD CONSTRAINT "publicaciones_inicio_retirada_por_id_fkey" FOREIGN KEY ("retirada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "publicaciones_inicio" ADD CONSTRAINT "publicaciones_inicio_con_destinatarios" CHECK (
    "para_todos" OR coalesce(cardinality("rol_ids"), 0) > 0
);

ALTER TABLE "publicaciones_inicio" ADD CONSTRAINT "publicaciones_inicio_enlace_valido" CHECK (
    "enlace" IS NULL OR "enlace" ~ '^(https?://[^[:space:]/$.?#][^[:space:]]*|/[^[:space:]]*)$'
);

