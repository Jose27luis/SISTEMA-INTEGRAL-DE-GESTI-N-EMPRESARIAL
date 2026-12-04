import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  ArchivoWorkspace,
  ArchivoWorkspaceDeTarea,
  CarpetaWorkspace,
  CompartidaConmigo,
  ComparticionWorkspace,
  ContenidoWorkspace,
  DetalleArchivoWorkspace,
  FiltroWorkspace,
  OpcionesWorkspace,
  RutaCarpetaWorkspace,
} from '@sige/types';
import type { ContextoCliente, UsuarioAutenticado } from '../../common/auth/authenticated-request';
import { aIso, aIsoONulo } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { rutasDeCarpetas } from '../documents/folders.service';
import { AccesoTareasService } from '../tasks/task-access.service';
import { AccesoWorkspaceService, filtroTareasEnlazables } from './workspace-access.service';
import { raizCompartida } from './workspace-sharing';

const INCLUSION_ARCHIVO = {
  tarea: { select: { id: true, codigo: true, titulo: true } },
  versiones: {
    orderBy: { numero: 'desc' },
    take: 1,
    select: { archivo: { select: { id: true, mime: true, tamanoBytes: true } } },
  },
  _count: { select: { comentarios: true } },
} satisfies Prisma.ArchivoWorkspaceInclude;

type FilaArchivo = Prisma.ArchivoWorkspaceGetPayload<{ include: typeof INCLUSION_ARCHIVO }>;

function aResumen(fila: FilaArchivo, ruta: string | null): ArchivoWorkspace {
  const vigente = fila.versiones[0]?.archivo;

  if (vigente === undefined) {
    throw new NotFoundException({ mensaje: 'El archivo no tiene versiones.', errores: [] });
  }

  return {
    id: fila.id,
    nombre: fila.nombre,
    archivoId: vigente.id,
    mime: vigente.mime,
    tamanoBytes: vigente.tamanoBytes,
    versionActual: fila.versionActual,
    actualizadoEn: aIso(fila.actualizadoEn),
    tarea: fila.tarea,
    comentarios: fila._count.comentarios,
    ruta,
    archivadoEn: aIsoONulo(fila.archivadoEn),
    motivoArchivo: fila.motivoArchivo,
  };
}

@Injectable()
export class ConsultaWorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly acceso: AccesoWorkspaceService,
    private readonly tareas: AccesoTareasService,
  ) {}

  async opciones(usuario: UsuarioAutenticado): Promise<OpcionesWorkspace> {
    const puedeRevisar = this.acceso.puedeRevisar(usuario);
    const [activos, tareas, carpetas] = await Promise.all([
      this.prisma.usuario.findMany({ where: { activo: true }, orderBy: { nombre: 'asc' }, select: { id: true, nombre: true } }),
      this.prisma.tarea.findMany({
        where: filtroTareasEnlazables(usuario.usuarioId),
        orderBy: [{ fechaLimite: 'asc' }, { codigo: 'asc' }],
        take: 300,
        select: { id: true, codigo: true, titulo: true },
      }),
      this.rutas(usuario.usuarioId, true),
    ]);

    return {
      personas: puedeRevisar ? activos : activos.filter(({ id }) => id === usuario.usuarioId),
      companeros: activos.filter(({ id }) => id !== usuario.usuarioId),
      tareas,
      carpetas,
      puedeRevisar,
    };
  }

  async contenido(filtro: FiltroWorkspace, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<ContenidoWorkspace> {
    const { propietario, alcance } = await this.acceso.asegurarEspacioVisible(filtro.usuarioId ?? usuario.usuarioId, usuario, contexto);
    const esPropio = alcance === 'PROPIO';
    const base = { propietario, esPropio, puedeEditar: esPropio && filtro.archivados === undefined, compartidas: [], comparticiones: [] };

    if (alcance === 'COMPARTIDO') {
      return this.contenidoCompartido(filtro, propietario, usuario, contexto);
    }

    if (filtro.archivados !== undefined) {
      const [archivados, rutas] = await Promise.all([
        this.prisma.archivoWorkspace.findMany({
          where: { propietarioId: propietario.id, archivadoEn: { not: null } },
          orderBy: { archivadoEn: 'desc' },
          take: 300,
          include: INCLUSION_ARCHIVO,
        }),
        this.mapaRutas(propietario.id, false),
      ]);

      return {
        ...base,
        archivados: true,
        carpeta: null,
        ruta: [],
        carpetas: [],
        archivos: archivados.map((fila) => aResumen(fila, fila.carpetaId === null ? null : (rutas.get(fila.carpetaId) ?? null))),
      };
    }

    const carpeta =
      filtro.carpetaId === undefined
        ? null
        : await this.prisma.carpetaWorkspace.findFirst({
            where: { id: filtro.carpetaId, propietarioId: propietario.id, archivadoEn: null },
            select: { id: true, nombre: true, padreId: true },
          });

    if (filtro.carpetaId !== undefined && carpeta === null) {
      throw new NotFoundException({ mensaje: 'La carpeta no existe o fue archivada.', errores: [] });
    }

    const carpetaId = carpeta?.id ?? null;
    const [hijas, archivos, ruta, compartidas, comparticiones] = await Promise.all([
      this.hijas(propietario.id, carpetaId),
      this.archivosDe(propietario.id, carpetaId),
      this.migas(carpeta, null),
      esPropio && carpetaId === null ? this.compartidasConmigo(usuario.usuarioId) : Promise.resolve([]),
      esPropio && carpetaId !== null ? this.comparticiones(carpetaId) : Promise.resolve([]),
    ]);

    return { ...base, archivados: false, carpeta, ruta, carpetas: hijas, archivos, compartidas, comparticiones };
  }

  private async contenidoCompartido(
    filtro: FiltroWorkspace,
    propietario: { id: string; nombre: string },
    usuario: UsuarioAutenticado,
    contexto: ContextoCliente,
  ): Promise<ContenidoWorkspace> {
    const base = { propietario, esPropio: false, puedeEditar: false, archivados: false, compartidas: [], comparticiones: [] };

    if (filtro.carpetaId === undefined || filtro.archivados !== undefined) {
      const raices = await this.prisma.carpetaWorkspace.findMany({
        where: {
          propietarioId: propietario.id,
          archivadoEn: null,
          comparticiones: { some: { usuarioId: usuario.usuarioId, retiradaEn: null } },
        },
        select: { id: true },
      });
      const carpetas = await this.hijas(propietario.id, undefined, raices.map(({ id }) => id));

      return { ...base, carpeta: null, ruta: [], carpetas, archivos: [] };
    }

    const raiz = await this.acceso.raizCompartidaVisible(filtro.carpetaId, usuario, contexto);
    const carpeta = await this.prisma.carpetaWorkspace.findFirstOrThrow({
      where: { id: filtro.carpetaId },
      select: { id: true, nombre: true, padreId: true },
    });
    const [hijas, archivos, ruta] = await Promise.all([
      this.hijas(propietario.id, carpeta.id),
      this.archivosDe(propietario.id, carpeta.id),
      this.migas(carpeta, raiz),
    ]);

    return { ...base, carpeta, ruta, carpetas: hijas, archivos };
  }

  private async hijas(propietarioId: string, padreId: string | null | undefined, ids?: string[]): Promise<CarpetaWorkspace[]> {
    const filas = await this.prisma.carpetaWorkspace.findMany({
      where: { propietarioId, archivadoEn: null, ...(padreId === undefined ? {} : { padreId }), ...(ids === undefined ? {} : { id: { in: ids } }) },
      orderBy: { nombre: 'asc' },
      select: {
        id: true,
        nombre: true,
        creadoEn: true,
        _count: {
          select: {
            hijas: { where: { archivadoEn: null } },
            archivos: { where: { archivadoEn: null } },
            comparticiones: { where: { retiradaEn: null } },
          },
        },
      },
    });

    return filas.map((fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      subcarpetas: fila._count.hijas,
      archivos: fila._count.archivos,
      creadoEn: aIso(fila.creadoEn),
      compartidaCon: fila._count.comparticiones,
    }));
  }

  private async archivosDe(propietarioId: string, carpetaId: string | null): Promise<ArchivoWorkspace[]> {
    const filas = await this.prisma.archivoWorkspace.findMany({
      where: { propietarioId, carpetaId, archivadoEn: null },
      orderBy: { nombre: 'asc' },
      include: INCLUSION_ARCHIVO,
    });

    return filas.map((fila) => aResumen(fila, null));
  }

  private async compartidasConmigo(usuarioId: string): Promise<CompartidaConmigo[]> {
    const filas = await this.prisma.comparticionCarpetaWorkspace.findMany({
      where: { usuarioId, retiradaEn: null, carpeta: { archivadoEn: null } },
      orderBy: { compartidaEn: 'desc' },
      select: {
        compartidaEn: true,
        carpeta: { select: { id: true, nombre: true, propietario: { select: { id: true, nombre: true } } } },
      },
    });

    return filas.map((fila) => ({
      carpetaId: fila.carpeta.id,
      nombre: fila.carpeta.nombre,
      propietario: fila.carpeta.propietario,
      compartidaEn: aIso(fila.compartidaEn),
    }));
  }

  private async rutaVisible(propietarioId: string, carpetaId: string, esPropio: boolean, usuario: UsuarioAutenticado): Promise<string | null> {
    const rutas = await this.mapaRutas(propietarioId, false);
    const completa = rutas.get(carpetaId) ?? null;

    if (esPropio || this.acceso.puedeRevisar(usuario) || completa === null) {
      return completa;
    }

    const raiz = await raizCompartida(this.prisma, carpetaId, usuario.usuarioId);
    const padre =
      raiz === null ? null : (await this.prisma.carpetaWorkspace.findUnique({ where: { id: raiz }, select: { padreId: true } }))?.padreId;
    const prefijo = padre === null || padre === undefined ? null : rutas.get(padre);

    return prefijo === undefined || prefijo === null ? completa : completa.slice(prefijo.length + 3);
  }

  private async comparticiones(carpetaId: string): Promise<ComparticionWorkspace[]> {
    const filas = await this.prisma.comparticionCarpetaWorkspace.findMany({
      where: { carpetaId, retiradaEn: null },
      orderBy: { compartidaEn: 'asc' },
      select: { id: true, compartidaEn: true, usuario: { select: { id: true, nombre: true } } },
    });

    return filas.map((fila) => ({ id: fila.id, persona: fila.usuario, compartidaEn: aIso(fila.compartidaEn) }));
  }

  async detalle(id: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<DetalleArchivoWorkspace> {
    await this.acceso.archivoVisible(id, usuario, contexto);
    const fila = await this.prisma.archivoWorkspace.findUniqueOrThrow({
      where: { id },
      include: {
        ...INCLUSION_ARCHIVO,
        propietario: { select: { id: true, nombre: true } },
        versiones: {
          orderBy: { numero: 'desc' },
          select: {
            numero: true,
            cargadoEn: true,
            archivo: { select: { id: true, mime: true, tamanoBytes: true, nombreOriginal: true } },
          },
        },
        comentarios: {
          orderBy: { creadoEn: 'asc' },
          select: { id: true, texto: true, creadoEn: true, autor: { select: { id: true, nombre: true } } },
        },
      },
    });
    const esPropio = fila.propietarioId === usuario.usuarioId;
    const ruta = fila.carpetaId === null ? null : await this.rutaVisible(fila.propietarioId, fila.carpetaId, esPropio, usuario);

    return {
      ...aResumen(fila, ruta),
      propietario: fila.propietario,
      carpeta: fila.carpetaId === null ? null : { id: fila.carpetaId, ruta: ruta ?? '' },
      esPropio,
      puedeEditar: esPropio && fila.archivadoEn === null,
      versiones: fila.versiones.map((version) => ({
        numero: version.numero,
        archivoId: version.archivo.id,
        nombre: version.archivo.nombreOriginal,
        tamanoBytes: version.archivo.tamanoBytes,
        cargadoEn: aIso(version.cargadoEn),
      })),
      listaComentarios: fila.comentarios.map((comentario) => ({
        id: comentario.id,
        autor: comentario.autor,
        texto: comentario.texto,
        creadoEn: aIso(comentario.creadoEn),
      })),
    };
  }

  async deTarea(tareaId: string, usuario: UsuarioAutenticado, contexto: ContextoCliente): Promise<ArchivoWorkspaceDeTarea[]> {
    await this.tareas.obtenerVisible(usuario, tareaId, contexto);
    const filas = await this.prisma.archivoWorkspace.findMany({
      where: { tareaId, archivadoEn: null },
      orderBy: { actualizadoEn: 'desc' },
      include: { ...INCLUSION_ARCHIVO, propietario: { select: { id: true, nombre: true } } },
    });

    return filas.map((fila) => {
      const resumen = aResumen(fila, null);
      return {
        id: resumen.id,
        nombre: resumen.nombre,
        archivoId: resumen.archivoId,
        tamanoBytes: resumen.tamanoBytes,
        versionActual: resumen.versionActual,
        propietario: fila.propietario,
        actualizadoEn: resumen.actualizadoEn,
      };
    });
  }

  private async migas(
    carpeta: { id: string; nombre: string; padreId: string | null } | null,
    raiz: string | null,
  ): Promise<{ id: string; nombre: string }[]> {
    const migas: { id: string; nombre: string }[] = [];
    let actual = carpeta;

    while (actual !== null && migas.length < 10) {
      migas.unshift({ id: actual.id, nombre: actual.nombre });
      actual =
        actual.padreId === null || actual.id === raiz
          ? null
          : await this.prisma.carpetaWorkspace.findUnique({
              where: { id: actual.padreId },
              select: { id: true, nombre: true, padreId: true },
            });
    }

    return migas;
  }

  private async mapaRutas(propietarioId: string, soloActivas: boolean): Promise<Map<string, string>> {
    const carpetas = await this.prisma.carpetaWorkspace.findMany({
      where: { propietarioId, ...(soloActivas ? { archivadoEn: null } : {}) },
      select: { id: true, nombre: true, padreId: true },
    });

    return rutasDeCarpetas(carpetas);
  }

  private async rutas(propietarioId: string, soloActivas: boolean): Promise<RutaCarpetaWorkspace[]> {
    const rutas = await this.mapaRutas(propietarioId, soloActivas);

    return [...rutas.entries()].map(([id, ruta]) => ({ id, ruta })).sort((a, b) => a.ruta.localeCompare(b.ruta));
  }
}
