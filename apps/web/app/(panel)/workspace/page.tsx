import { type ArchivoWorkspace, esquemaContenidoWorkspace, esquemaOpcionesWorkspace } from '@sige/types';
import { Alerta, Insignia } from '@sige/ui/components';
import { Archive, ChevronRight, Folder, FolderInput, FolderTree, MessageSquare, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { IconoArchivo } from '@/components/file-icon';
import { SinAcceso } from '@/components/no-access';
import { EncabezadoPagina } from '@/components/page-header';
import { solicitarApi } from '@/lib/api';
import { formatearFechaHora, formatearTamano } from '@/lib/format';
import { obtenerPerfil, tienePermiso } from '@/lib/profile';
import { AccionesCarpeta, HerramientasWorkspace, SelectorPersona } from './workspace-tools';

export const metadata: Metadata = { title: 'Workspace · TORRES ASOCIADOS' };

type ParametrosBusqueda = Record<string, string | string[] | undefined>;

function primerValor(valor: string | string[] | undefined): string | undefined {
  const texto = Array.isArray(valor) ? valor[0] : valor;
  return texto !== undefined && z.uuid().safeParse(texto).success ? texto : undefined;
}

function enlaceWorkspace(propio: boolean, usuarioId: string, extra: Record<string, string> = {}): string {
  const consulta = new URLSearchParams(propio ? extra : { usuario: usuarioId, ...extra });
  const texto = consulta.toString();
  return texto === '' ? '/workspace' : `/workspace?${texto}`;
}

function FilaArchivo({ archivo, archivados }: { archivo: ArchivoWorkspace; archivados: boolean }): ReactNode {
  return (
    <li>
      <Link
        href={`/workspace/archivos/${archivo.id}`}
        className="group flex items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-fondo sm:px-4"
      >
        <IconoArchivo nombre={archivo.nombre} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-sm font-semibold text-tinta group-hover:text-marino">{archivo.nombre}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-apagado">
            <span>{formatearTamano(archivo.tamanoBytes)}</span>
            {archivo.versionActual > 1 ? <span>· Versión {archivo.versionActual}</span> : null}
            <span>· {formatearFechaHora(archivados ? archivo.archivadoEn : archivo.actualizadoEn)}</span>
            {archivados && archivo.ruta !== null ? <span>· {archivo.ruta}</span> : null}
          </span>
          {archivados && archivo.motivoArchivo !== null ? (
            <span className="text-xs break-words text-apagado">Motivo: {archivo.motivoArchivo}</span>
          ) : null}
        </span>
        <span className="hidden shrink-0 flex-wrap items-center justify-end gap-2 sm:flex">
          {archivo.tarea === null ? null : <Insignia tono="info">{archivo.tarea.codigo}</Insignia>}
          {archivo.comentarios === 0 ? null : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-marino-claro">
              <MessageSquare aria-hidden="true" className="size-3.5" />
              {archivo.comentarios}
              <span className="sr-only">comentarios</span>
            </span>
          )}
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-apagado group-hover:text-marino" />
      </Link>
    </li>
  );
}

interface PropiedadesPaginaWorkspace {
  searchParams: Promise<ParametrosBusqueda>;
}

export default async function PaginaWorkspace({ searchParams }: PropiedadesPaginaWorkspace): Promise<ReactNode> {
  const perfil = await obtenerPerfil();

  if (!tienePermiso(perfil, 'workspace:usar')) {
    return <SinAcceso />;
  }

  const crudos = await searchParams;
  const usuarioId = primerValor(crudos.usuario);
  const carpetaId = primerValor(crudos.carpeta);
  const archivados = crudos.archivados === '1';
  const consulta = new URLSearchParams();

  if (usuarioId !== undefined) {
    consulta.set('usuarioId', usuarioId);
  }

  if (carpetaId !== undefined && !archivados) {
    consulta.set('carpetaId', carpetaId);
  }

  if (archivados) {
    consulta.set('archivados', '1');
  }

  const [contenido, opciones] = await Promise.all([
    solicitarApi(`/workspace?${consulta.toString()}`, { esquema: esquemaContenidoWorkspace }),
    solicitarApi('/workspace/opciones', { esquema: esquemaOpcionesWorkspace }),
  ]);

  if (!contenido.ok) {
    if (contenido.estado === 404) {
      notFound();
    }

    return (
      <>
        <EncabezadoPagina titulo="Workspace" />
        <Alerta tono={contenido.estado === 403 ? 'aviso' : 'error'}>{contenido.error.mensaje}</Alerta>
      </>
    );
  }

  const datos = contenido.datos;
  const propio = datos.esPropio;
  const dueno = datos.propietario.id;
  const vacio = datos.carpetas.length === 0 && datos.archivos.length === 0;
  const puedeRevisar = opciones.ok && opciones.datos.puedeRevisar;

  return (
    <>
      <EncabezadoPagina
        titulo="Workspace"
        descripcion={
          propio
            ? 'Su espacio de trabajo: ordene sus archivos en carpetas, enlácelos a sus tareas y comparta carpetas con quien deba revisarlas.'
            : puedeRevisar
              ? `Espacio de trabajo de ${datos.propietario.nombre}. Puede ver, descargar y comentar sus archivos.`
              : `Carpetas que ${datos.propietario.nombre} compartió con usted. Puede ver, descargar y comentar sus archivos.`
        }
        acciones={opciones.ok && puedeRevisar ? <SelectorPersona personas={opciones.datos.personas} actual={dueno} /> : null}
      />
      <div className="flex flex-col gap-5">
        <nav aria-label="Ubicación" className="flex flex-wrap items-center justify-between gap-3">
          <ol className="flex min-w-0 flex-wrap items-center gap-1 text-sm">
            <li>
              <Link
                href={enlaceWorkspace(propio, dueno)}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold text-marino-claro hover:bg-fondo"
              >
                <FolderTree aria-hidden="true" className="size-4" />
                {propio ? 'Mi Workspace' : datos.propietario.nombre}
              </Link>
            </li>
            {datos.archivados ? (
              <li className="flex items-center gap-1 text-apagado">
                <ChevronRight aria-hidden="true" className="size-4" />
                <span className="px-2 py-1 font-semibold text-tinta">Archivados</span>
              </li>
            ) : (
              datos.ruta.map((miga, indice) => (
                <li key={miga.id} className="flex items-center gap-1 text-apagado">
                  <ChevronRight aria-hidden="true" className="size-4" />
                  {indice === datos.ruta.length - 1 ? (
                    <span aria-current="page" className="px-2 py-1 font-semibold break-all text-tinta">
                      {miga.nombre}
                    </span>
                  ) : (
                    <Link
                      href={enlaceWorkspace(propio, dueno, { carpeta: miga.id })}
                      className="rounded-md px-2 py-1 font-semibold break-all text-marino-claro hover:bg-fondo"
                    >
                      {miga.nombre}
                    </Link>
                  )}
                </li>
              ))
            )}
          </ol>
          {propio || puedeRevisar ? (
            <Link
              href={datos.archivados ? enlaceWorkspace(propio, dueno) : enlaceWorkspace(propio, dueno, { archivados: '1' })}
              className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-semibold text-marino-claro hover:bg-fondo"
            >
              <Archive aria-hidden="true" className="size-4" />
              {datos.archivados ? 'Volver a las carpetas' : 'Ver archivados'}
            </Link>
          ) : null}
        </nav>

        {datos.puedeEditar ? (
          <HerramientasWorkspace
            carpetaId={datos.carpeta?.id ?? null}
            tareas={opciones.ok ? opciones.datos.tareas : []}
            companeros={opciones.ok ? opciones.datos.companeros : []}
            comparticiones={datos.comparticiones}
          />
        ) : null}

        {datos.compartidas.length === 0 ? null : (
          <section aria-labelledby="titulo-compartidas" className="flex flex-col gap-3">
            <h2 id="titulo-compartidas" className="text-sm font-semibold tracking-wide text-apagado uppercase">
              Compartido conmigo
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {datos.compartidas.map((compartida) => (
                <li key={compartida.carpetaId}>
                  <Link
                    href={`/workspace?usuario=${compartida.propietario.id}&carpeta=${compartida.carpetaId}`}
                    className="flex items-center gap-3 rounded-xl border border-marino-claro/30 bg-marino-claro/5 p-3 transition-shadow hover:shadow-[0_4px_14px_rgb(1_41_93/0.08)]"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-superficie text-marino-claro">
                      <FolderInput aria-hidden="true" className="size-6" />
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold text-tinta">{compartida.nombre}</span>
                      <span className="truncate text-xs text-apagado">De {compartida.propietario.nombre}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {vacio && (datos.compartidas.length === 0 || datos.carpeta !== null) ? (
          <div className="grid place-items-center gap-2 rounded-xl border border-dashed border-borde bg-superficie px-6 py-12 text-center">
            <Folder aria-hidden="true" className="size-10 text-borde" />
            <p className="font-semibold text-tinta">
              {datos.archivados ? 'No hay archivos archivados.' : datos.carpeta === null ? 'El Workspace está vacío.' : 'Esta carpeta está vacía.'}
            </p>
            {datos.puedeEditar ? (
              <p className="max-w-md text-sm text-apagado">Use «Subir archivos» o «Nueva carpeta» para empezar.</p>
            ) : null}
          </div>
        ) : null}

        {datos.carpetas.length === 0 ? null : (
          <section aria-labelledby="titulo-carpetas" className="flex flex-col gap-3">
            <h2 id="titulo-carpetas" className="text-sm font-semibold tracking-wide text-apagado uppercase">
              Carpetas
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {datos.carpetas.map((carpeta) => (
                <li
                  key={carpeta.id}
                  className="relative rounded-xl border border-borde bg-superficie p-3 shadow-[0_1px_2px_rgb(1_41_93/0.04)] transition-shadow focus-within:z-10 hover:shadow-[0_4px_14px_rgb(1_41_93/0.08)]"
                >
                  <Link
                    href={enlaceWorkspace(propio, dueno, { carpeta: carpeta.id })}
                    className="flex items-center gap-3 rounded-lg pr-10"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-dorado-suave text-dorado-oscuro">
                      <Folder aria-hidden="true" className="size-6" />
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold text-tinta">{carpeta.nombre}</span>
                      <span className="text-xs text-apagado">
                        {carpeta.subcarpetas === 0 ? '' : `${String(carpeta.subcarpetas)} ${carpeta.subcarpetas === 1 ? 'carpeta' : 'carpetas'} · `}
                        {carpeta.archivos} {carpeta.archivos === 1 ? 'archivo' : 'archivos'}
                      </span>
                      {propio && carpeta.compartidaCon > 0 ? (
                        <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-marino-claro">
                          <Users aria-hidden="true" className="size-3.5" />
                          Compartida con {carpeta.compartidaCon}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                  {datos.puedeEditar ? <AccionesCarpeta carpeta={{ id: carpeta.id, nombre: carpeta.nombre }} /> : null}
                </li>
              ))}
            </ul>
          </section>
        )}

        {datos.archivos.length === 0 ? null : (
          <section aria-labelledby="titulo-archivos" className="flex flex-col gap-3">
            <h2 id="titulo-archivos" className="text-sm font-semibold tracking-wide text-apagado uppercase">
              {datos.archivados ? 'Archivos archivados' : 'Archivos'}
            </h2>
            <ul className="flex flex-col divide-y divide-borde rounded-xl border border-borde bg-superficie p-1 shadow-[0_1px_2px_rgb(1_41_93/0.04)]">
              {datos.archivos.map((archivo) => (
                <FilaArchivo key={archivo.id} archivo={archivo} archivados={datos.archivados} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
