import { esquemaDetalleArchivoWorkspace, esquemaOpcionesWorkspace } from '@sige/types';
import { Alerta, Insignia, Tarjeta } from '@sige/ui/components';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { FormularioConfirmacion } from '@/components/confirm-action-form';
import { VisorArchivo } from '@/components/file-viewer';
import { SinAcceso } from '@/components/no-access';
import { EncabezadoPagina } from '@/components/page-header';
import { solicitarApi } from '@/lib/api';
import { formatearFechaHora, formatearTamano } from '@/lib/format';
import { obtenerPerfil, tienePermiso } from '@/lib/profile';
import { archivarArchivo } from '../../actions';
import { FormularioComentario, FormularioEdicion } from './file-forms';

export const metadata: Metadata = { title: 'Archivo del Workspace · TORRES ASOCIADOS' };

interface PropiedadesPaginaArchivo {
  params: Promise<{ id: string }>;
}

export default async function PaginaArchivoWorkspace({ params }: PropiedadesPaginaArchivo): Promise<ReactNode> {
  const perfil = await obtenerPerfil();

  if (!tienePermiso(perfil, 'workspace:usar')) {
    return <SinAcceso />;
  }

  const { id } = await params;

  if (!z.uuid().safeParse(id).success) {
    notFound();
  }

  const resultado = await solicitarApi(`/workspace/archivos/${id}`, { esquema: esquemaDetalleArchivoWorkspace });

  if (!resultado.ok) {
    if (resultado.estado === 404) {
      notFound();
    }

    return (
      <>
        <EncabezadoPagina titulo="Archivo del Workspace" />
        <Alerta tono={resultado.estado === 403 ? 'aviso' : 'error'}>{resultado.error.mensaje}</Alerta>
      </>
    );
  }

  const archivo = resultado.datos;
  const opciones = archivo.puedeEditar ? await solicitarApi('/workspace/opciones', { esquema: esquemaOpcionesWorkspace }) : null;
  const consulta = new URLSearchParams();

  if (!archivo.esPropio) {
    consulta.set('usuario', archivo.propietario.id);
  }

  if (archivo.archivadoEn !== null) {
    consulta.set('archivados', '1');
  } else if (archivo.carpeta !== null) {
    consulta.set('carpeta', archivo.carpeta.id);
  }

  const volver = consulta.toString() === '' ? '/workspace' : `/workspace?${consulta.toString()}`;
  const ubicacion = archivo.archivadoEn !== null ? 'Archivados' : (archivo.carpeta?.ruta ?? (archivo.esPropio ? 'Mi Workspace' : 'Raíz'));

  return (
    <>
      <EncabezadoPagina
        antetitulo={
          <Link href={volver} className="text-sm font-medium text-marino-claro hover:underline">
            ← {ubicacion}
          </Link>
        }
        titulo={archivo.nombre}
        descripcion={`${formatearTamano(archivo.tamanoBytes)} · Versión ${String(archivo.versionActual)} · Workspace de ${archivo.propietario.nombre}`}
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            {archivo.archivadoEn === null ? null : <Insignia>Archivado</Insignia>}
            <a
              href={`/archivos/${archivo.archivoId}?descarga=1`}
              className="inline-flex min-h-11 items-center rounded-md border border-borde bg-superficie px-4 text-sm font-semibold text-marino hover:border-marino-claro"
            >
              Descargar
            </a>
          </div>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          {archivo.archivadoEn === null ? null : (
            <Alerta tono="aviso" titulo="Archivo archivado">
              Archivado el {formatearFechaHora(archivo.archivadoEn)}: {archivo.motivoArchivo}
            </Alerta>
          )}
          <div className="h-[36rem] min-h-0 overflow-hidden rounded-xl border border-borde bg-superficie lg:h-[44rem]">
            <VisorArchivo key={archivo.archivoId} id={archivo.archivoId} nombre={archivo.nombre} incrustado />
          </div>
          {archivo.versiones.length > 1 ? (
            <Tarjeta titulo={`Versiones (${String(archivo.versiones.length)})`} descripcion="Cada versión se conserva.">
              <ul className="flex flex-col divide-y divide-borde">
                {archivo.versiones.map((version) => (
                  <li key={version.numero} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-tinta">
                        Versión {version.numero}
                        {version.numero === archivo.versionActual ? <Insignia tono="exito">Vigente</Insignia> : null}
                      </p>
                      <p className="text-xs text-apagado">
                        {formatearTamano(version.tamanoBytes)} · {formatearFechaHora(version.cargadoEn)}
                      </p>
                    </div>
                    <a
                      href={`/archivos/${version.archivoId}?descarga=1`}
                      className="inline-flex min-h-9 items-center rounded-md px-2 text-sm font-semibold text-marino-claro hover:underline"
                    >
                      Descargar
                    </a>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Tarjeta titulo="Datos">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
              <dt className="text-apagado">Dueño</dt>
              <dd className="font-semibold text-tinta">{archivo.propietario.nombre}</dd>
              <dt className="text-apagado">Ubicación</dt>
              <dd className="break-words">{ubicacion}</dd>
              <dt className="text-apagado">Tarea</dt>
              <dd>
                {archivo.tarea === null ? (
                  'Sin tarea'
                ) : (
                  <Link href={`/tareas/${archivo.tarea.id}`} className="font-semibold break-words text-marino-claro hover:underline">
                    {archivo.tarea.codigo} · {archivo.tarea.titulo}
                  </Link>
                )}
              </dd>
              <dt className="text-apagado">Actualizado</dt>
              <dd>{formatearFechaHora(archivo.actualizadoEn)}</dd>
            </dl>
          </Tarjeta>
          <Tarjeta
            titulo={`Comentarios (${String(archivo.listaComentarios.length)})`}
            descripcion={archivo.esPropio ? 'Quien comentó recibe un aviso cuando usted responde.' : 'La persona dueña del archivo recibe un aviso.'}
          >
            <div className="flex flex-col gap-4">
              {archivo.listaComentarios.length === 0 ? (
                <p className="text-sm text-apagado">Todavía no hay comentarios.</p>
              ) : (
                <ol className="flex flex-col gap-3">
                  {archivo.listaComentarios.map((comentario) => (
                    <li
                      key={comentario.id}
                      className={
                        comentario.autor.id === archivo.propietario.id
                          ? 'rounded-lg border border-borde bg-fondo p-3'
                          : 'rounded-lg border border-marino-claro/30 bg-marino-claro/5 p-3'
                      }
                    >
                      <p className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-apagado">
                        <span className="font-semibold text-tinta">{comentario.autor.nombre}</span>
                        {formatearFechaHora(comentario.creadoEn)}
                      </p>
                      <p className="mt-1 text-sm break-words whitespace-pre-line text-tinta">{comentario.texto}</p>
                    </li>
                  ))}
                </ol>
              )}
              {archivo.archivadoEn === null ? <FormularioComentario archivoId={archivo.id} /> : null}
            </div>
          </Tarjeta>
          {archivo.puedeEditar && opciones?.ok === true ? (
            <Tarjeta titulo="Editar" descripcion="Cambie el nombre, muévalo a otra carpeta o enlácelo a una tarea.">
              <FormularioEdicion
                archivo={{ id: archivo.id, nombre: archivo.nombre, carpetaId: archivo.carpeta?.id ?? null, tarea: archivo.tarea }}
                carpetas={opciones.datos.carpetas}
                tareas={opciones.datos.tareas}
              />
            </Tarjeta>
          ) : null}
          {archivo.puedeEditar ? (
            <Tarjeta titulo="Archivar" descripcion="El archivo deja de verse en sus carpetas, pero no se borra: queda en «Archivados».">
              <FormularioConfirmacion
                accion={archivarArchivo.bind(null, archivo.id)}
                etiquetaBoton="Archivar archivo"
                textoPendiente="Archivando…"
                variante="peligro"
                pedirMotivo
              />
            </Tarjeta>
          ) : null}
        </div>
      </div>
    </>
  );
}
