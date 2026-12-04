-- AlterEnum
ALTER TYPE "TipoNotificacion" ADD VALUE 'WORKSPACE_COMPARTIDO';

-- CreateTable
CREATE TABLE "comparticiones_carpeta_workspace" (
    "id" UUID NOT NULL,
    "carpeta_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "compartida_por_id" UUID NOT NULL,
    "compartida_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retirada_en" TIMESTAMPTZ(3),
    "retirada_por_id" UUID,

    CONSTRAINT "comparticiones_carpeta_workspace_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "comparticiones_carpeta_workspace_carpeta_id_retirada_en_idx" ON "comparticiones_carpeta_workspace"("carpeta_id", "retirada_en");

-- CreateIndex
CREATE INDEX "comparticiones_carpeta_workspace_usuario_id_retirada_en_idx" ON "comparticiones_carpeta_workspace"("usuario_id", "retirada_en");

-- AddForeignKey
ALTER TABLE "comparticiones_carpeta_workspace" ADD CONSTRAINT "comparticiones_carpeta_workspace_carpeta_id_fkey" FOREIGN KEY ("carpeta_id") REFERENCES "carpetas_workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comparticiones_carpeta_workspace" ADD CONSTRAINT "comparticiones_carpeta_workspace_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comparticiones_carpeta_workspace" ADD CONSTRAINT "comparticiones_carpeta_workspace_compartida_por_id_fkey" FOREIGN KEY ("compartida_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comparticiones_carpeta_workspace" ADD CONSTRAINT "comparticiones_carpeta_workspace_retirada_por_id_fkey" FOREIGN KEY ("retirada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE UNIQUE INDEX "comparticiones_carpeta_workspace_vigente_key" ON "comparticiones_carpeta_workspace"("carpeta_id", "usuario_id") WHERE "retirada_en" IS NULL;
ALTER TABLE "comparticiones_carpeta_workspace" ADD CONSTRAINT "comparticiones_carpeta_workspace_no_consigo_mismo" CHECK ("usuario_id" <> "compartida_por_id");
ALTER TABLE "comparticiones_carpeta_workspace" ADD CONSTRAINT "comparticiones_carpeta_workspace_retiro_completo" CHECK (("retirada_en" IS NULL) = ("retirada_por_id" IS NULL));
