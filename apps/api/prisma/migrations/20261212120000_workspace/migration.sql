-- AlterEnum
ALTER TYPE "TipoNotificacion" ADD VALUE 'WORKSPACE_ARCHIVO';
ALTER TYPE "TipoNotificacion" ADD VALUE 'WORKSPACE_COMENTARIO';

-- CreateTable
CREATE TABLE "carpetas_workspace" (
    "id" UUID NOT NULL,
    "propietario_id" UUID NOT NULL,
    "padre_id" UUID,
    "nombre" CITEXT NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivado_en" TIMESTAMPTZ(3),
    "archivado_por_id" UUID,
    "motivo_archivo" TEXT,

    CONSTRAINT "carpetas_workspace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "archivos_workspace" (
    "id" UUID NOT NULL,
    "propietario_id" UUID NOT NULL,
    "carpeta_id" UUID,
    "nombre" CITEXT NOT NULL,
    "tarea_id" UUID,
    "version_actual" INTEGER NOT NULL DEFAULT 1,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(3) NOT NULL,
    "archivado_en" TIMESTAMPTZ(3),
    "archivado_por_id" UUID,
    "motivo_archivo" TEXT,

    CONSTRAINT "archivos_workspace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "versiones_archivo_workspace" (
    "id" UUID NOT NULL,
    "archivo_workspace_id" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "archivo_id" UUID NOT NULL,
    "cargado_por_id" UUID NOT NULL,
    "cargado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "versiones_archivo_workspace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comentarios_workspace" (
    "id" UUID NOT NULL,
    "archivo_workspace_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "texto" TEXT NOT NULL,
    "creado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comentarios_workspace_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "carpetas_workspace_propietario_id_padre_id_idx" ON "carpetas_workspace"("propietario_id", "padre_id");

-- CreateIndex
CREATE INDEX "carpetas_workspace_padre_id_idx" ON "carpetas_workspace"("padre_id");

-- CreateIndex
CREATE INDEX "archivos_workspace_propietario_id_carpeta_id_idx" ON "archivos_workspace"("propietario_id", "carpeta_id");

-- CreateIndex
CREATE INDEX "archivos_workspace_carpeta_id_idx" ON "archivos_workspace"("carpeta_id");

-- CreateIndex
CREATE INDEX "archivos_workspace_tarea_id_idx" ON "archivos_workspace"("tarea_id");

-- CreateIndex
CREATE INDEX "versiones_archivo_workspace_archivo_id_idx" ON "versiones_archivo_workspace"("archivo_id");

-- CreateIndex
CREATE UNIQUE INDEX "versiones_archivo_workspace_archivo_workspace_id_numero_key" ON "versiones_archivo_workspace"("archivo_workspace_id", "numero");

-- CreateIndex
CREATE INDEX "comentarios_workspace_archivo_workspace_id_creado_en_idx" ON "comentarios_workspace"("archivo_workspace_id", "creado_en");

-- AddForeignKey
ALTER TABLE "carpetas_workspace" ADD CONSTRAINT "carpetas_workspace_propietario_id_fkey" FOREIGN KEY ("propietario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carpetas_workspace" ADD CONSTRAINT "carpetas_workspace_archivado_por_id_fkey" FOREIGN KEY ("archivado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carpetas_workspace" ADD CONSTRAINT "carpetas_workspace_padre_id_fkey" FOREIGN KEY ("padre_id") REFERENCES "carpetas_workspace"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivos_workspace" ADD CONSTRAINT "archivos_workspace_propietario_id_fkey" FOREIGN KEY ("propietario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivos_workspace" ADD CONSTRAINT "archivos_workspace_archivado_por_id_fkey" FOREIGN KEY ("archivado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivos_workspace" ADD CONSTRAINT "archivos_workspace_carpeta_id_fkey" FOREIGN KEY ("carpeta_id") REFERENCES "carpetas_workspace"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivos_workspace" ADD CONSTRAINT "archivos_workspace_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tareas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "versiones_archivo_workspace" ADD CONSTRAINT "versiones_archivo_workspace_archivo_workspace_id_fkey" FOREIGN KEY ("archivo_workspace_id") REFERENCES "archivos_workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "versiones_archivo_workspace" ADD CONSTRAINT "versiones_archivo_workspace_archivo_id_fkey" FOREIGN KEY ("archivo_id") REFERENCES "archivos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "versiones_archivo_workspace" ADD CONSTRAINT "versiones_archivo_workspace_cargado_por_id_fkey" FOREIGN KEY ("cargado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comentarios_workspace" ADD CONSTRAINT "comentarios_workspace_archivo_workspace_id_fkey" FOREIGN KEY ("archivo_workspace_id") REFERENCES "archivos_workspace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comentarios_workspace" ADD CONSTRAINT "comentarios_workspace_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


CREATE UNIQUE INDEX "carpetas_workspace_raiz_nombre_key" ON "carpetas_workspace"("propietario_id", "nombre") WHERE "padre_id" IS NULL AND "archivado_en" IS NULL;
CREATE UNIQUE INDEX "carpetas_workspace_hija_nombre_key" ON "carpetas_workspace"("padre_id", "nombre") WHERE "padre_id" IS NOT NULL AND "archivado_en" IS NULL;
CREATE UNIQUE INDEX "archivos_workspace_raiz_nombre_key" ON "archivos_workspace"("propietario_id", "nombre") WHERE "carpeta_id" IS NULL AND "archivado_en" IS NULL;
CREATE UNIQUE INDEX "archivos_workspace_carpeta_nombre_key" ON "archivos_workspace"("carpeta_id", "nombre") WHERE "carpeta_id" IS NOT NULL AND "archivado_en" IS NULL;
ALTER TABLE "carpetas_workspace" ADD CONSTRAINT "carpetas_workspace_no_es_su_propia_padre" CHECK ("padre_id" IS NULL OR "padre_id" <> "id");
ALTER TABLE "carpetas_workspace" ADD CONSTRAINT "carpetas_workspace_nombre_no_vacio" CHECK (length(trim("nombre")) > 0);
ALTER TABLE "carpetas_workspace" ADD CONSTRAINT "carpetas_workspace_archivada_completa" CHECK ("archivado_en" IS NULL OR ("archivado_por_id" IS NOT NULL AND length(trim(coalesce("motivo_archivo", ''))) > 0));
ALTER TABLE "archivos_workspace" ADD CONSTRAINT "archivos_workspace_nombre_no_vacio" CHECK (length(trim("nombre")) > 0);
ALTER TABLE "archivos_workspace" ADD CONSTRAINT "archivos_workspace_version_positiva" CHECK ("version_actual" > 0);
ALTER TABLE "archivos_workspace" ADD CONSTRAINT "archivos_workspace_archivado_completo" CHECK ("archivado_en" IS NULL OR ("archivado_por_id" IS NOT NULL AND length(trim(coalesce("motivo_archivo", ''))) > 0));
ALTER TABLE "versiones_archivo_workspace" ADD CONSTRAINT "versiones_archivo_workspace_numero_positivo" CHECK ("numero" > 0);
ALTER TABLE "comentarios_workspace" ADD CONSTRAINT "comentarios_workspace_texto_no_vacio" CHECK (length(trim("texto")) > 0);

INSERT INTO "permisos" ("id", "codigo", "modulo", "descripcion", "sensible") VALUES
    (gen_random_uuid(), 'workspace:usar', 'Workspace', 'Usar su propio Workspace: crear carpetas, subir archivos y responder comentarios', false),
    (gen_random_uuid(), 'workspace:revisar', 'Workspace', 'Ver y comentar el Workspace de cualquier trabajador', false);

INSERT INTO "roles_permisos" ("id", "rol_id", "permiso_id")
SELECT gen_random_uuid(), r."id", p."id"
FROM "roles" r
JOIN "permisos" p ON (
    p."codigo" = 'workspace:usar'
    OR (p."codigo" = 'workspace:revisar' AND r."codigo" IN ('GERENCIA', 'CONTABILIDAD', 'ADMINISTRACION'))
)
WHERE r."codigo" IN ('GERENCIA', 'CONTABILIDAD', 'ASISTENTE_CONTABLE', 'ADMINISTRACION', 'COMERCIAL');
