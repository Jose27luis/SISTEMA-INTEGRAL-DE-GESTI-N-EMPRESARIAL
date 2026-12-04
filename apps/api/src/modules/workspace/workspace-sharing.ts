import { PROFUNDIDAD_MAXIMA_WORKSPACE } from '@sige/types';
import type { ClienteBaseDatos } from '../audit/audit.service';

export async function ancestrosDeCarpeta(db: ClienteBaseDatos, carpetaId: string): Promise<string[]> {
  const ids: string[] = [];
  let actual: { id: string; padreId: string | null; archivadoEn: Date | null } | null = await db.carpetaWorkspace.findUnique({
    where: { id: carpetaId },
    select: { id: true, padreId: true, archivadoEn: true },
  });

  while (actual !== null && actual.archivadoEn === null && ids.length <= PROFUNDIDAD_MAXIMA_WORKSPACE) {
    ids.push(actual.id);
    actual =
      actual.padreId === null
        ? null
        : await db.carpetaWorkspace.findUnique({ where: { id: actual.padreId }, select: { id: true, padreId: true, archivadoEn: true } });
  }

  return ids;
}

export async function raizCompartida(db: ClienteBaseDatos, carpetaId: string, usuarioId: string): Promise<string | null> {
  const ancestros = await ancestrosDeCarpeta(db, carpetaId);

  if (ancestros.length === 0) {
    return null;
  }

  const comparticiones = await db.comparticionCarpetaWorkspace.findMany({
    where: { carpetaId: { in: ancestros }, usuarioId, retiradaEn: null },
    select: { carpetaId: true },
  });
  const compartidas = new Set(comparticiones.map(({ carpetaId: id }) => id));

  return [...ancestros].reverse().find((id) => compartidas.has(id)) ?? null;
}
