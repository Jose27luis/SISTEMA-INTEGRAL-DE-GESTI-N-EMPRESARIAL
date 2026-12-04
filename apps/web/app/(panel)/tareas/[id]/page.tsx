import { esquemaArchivoWorkspaceDeTarea, esquemaTareaDetalle } from '@sige/types';
import { Alerta, Insignia, Tarjeta } from '@sige/ui/components';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { FormularioConfirmacion } from '@/components/confirm-action-form';
import { ArchivoAdjunto } from '@/components/file-viewer';
import { SinAcceso } from '@/components/no-access';
import { EncabezadoPagina } from '@/components/page-header';
import { BarraAvance, EstadoTareaInsignia, PrioridadInsignia } from '@/components/task-badges';
import { solicitarApi } from '@/lib/api';
import { fechaHoyEnLima, formatearFecha, formatearFechaHora, formatearMinutos, formatearPlazo } from '@/lib/format';
import { obtenerPerfil, tienePermiso } from '@/lib/profile';
import {
  acusarTarea,
  agregarItem,
  cambiarPlazo,
  cancelarTarea,
  comentarTarea,
  cumplirConfirmacion,
  finalizarTarea,
  iniciarTarea,
  marcarHecha,
  marcarItem,
  registrarAvance,
  resolverProrroga,
  revisarTarea,
  solicitarProrroga,
} from '../actions';
import { type EvidenciaPaso, ListaVerificacion } from './checklist';
import { FormularioComentario } from './comment-form';
import { PanelConfirmacion } from './confirmations';
import { FormularioCambioPlazo, FormularioProrroga, FormularioResolucionProrroga } from './extension-forms';
import { siguientePaso } from './next-step';
import { BarraSiguientePaso } from './next-step-bar';
import { FormularioAvance } from './progress-form';
import { FormularioRevision } from './review-forms';
import { LineaDeTiempo } from './timeline';
import { armarLineaDeTiempo } from './timeline-events';
import { BarraSeguimiento } from './tracking-bar';

export const metadata: Metadata = { title: 'Tarea · TORRES ASOCIADOS' };

interface PropiedadesPaginaTarea {
  params: Promise<{ id: string }>;
}

function Seccion({ id, children }: { id: string; children: ReactNode }): ReactNode {
  return (
    <section id={id} className="scroll-mt-28 rounded-lg">
      {children}
    </section>
  );
}

export default async function PaginaTarea({ params }: PropiedadesPaginaTarea): Promise<ReactNode> {
  const perfil = await obtenerPerfil();

  if (!tienePermiso(perfil, 'tarea:ver')) {
    return <SinAcceso />;
  }

  const { id } = await params;

  if (!z.uuid().safeParse(id).success) {
    notFound();
  }

  const resultado = await solicitarApi(`/tareas/${id}`, { esquema: esquemaTareaDetalle });

  if (!resultado.ok) {
    if (resultado.estado === 404) {
      notFound();
    }

    return <Alerta tono="error">{resultado.error.mensaje}</Alerta>;
  }

  const tarea = resultado.datos;
  const enlazados = await solicitarApi(`/workspace/tareas/${id}`, { esquema: z.array(esquemaArchivoWorkspaceDeTarea) });
  const archivosWorkspace = enlazados.ok ? enlazados.datos : [];
  const seguimiento = tarea.seguimiento;
  const paso = siguientePaso(tarea);
  const prorrogaPendiente = seguimiento.prorrogas.find(({ estado }) => estado === 'PENDIENTE') ?? null;
  const corregibles = tarea.avances.map((avance) => ({
    id: avance.id,
    etiqueta: `${formatearFechaHora(avance.registradoEn)} · ${avance.actividad}`,
  }));
  const evidenciasPorPaso: Record<string, EvidenciaPaso[]> = {};
  const evidenciasGenerales: EvidenciaPaso[] = [];

  for (const avance of tarea.avances) {
    const archivos = avance.evidencias.map(({ id: archivoId, nombre, tamanoBytes }) => ({ id: archivoId, nombre, tamanoBytes }));

    if (avance.itemId === null) {
      evidenciasGenerales.push(...archivos);
    } else {
      (evidenciasPorPaso[avance.itemId] ??= []).push(...archivos);
    }
  }

  for (const confirmacion of tarea.confirmaciones) {
    if (confirmacion.archivo !== null) {
      evidenciasGenerales.push(confirmacion.archivo);
    }
  }

  const hechos = tarea.items.filter(({ completado }) => completado).length;
  const sugerido = tarea.items.length === 0 ? null : Math.round((hechos / tarea.items.length) * 100);
  const eventos = armarLineaDeTiempo(tarea);

  return (
    <>
      <EncabezadoPagina
        antetitulo={
          <Link href="/tareas" className="text-sm font-medium text-marino-claro hover:underline">
            ← Tareas
          </Link>
        }
        titulo={tarea.titulo}
        descripcion={`${tarea.codigo} · ${tarea.cliente?.nombre ?? 'Tarea interna'}`}
        acciones={
          <div className="flex flex-wrap items-start gap-2">
            {tarea.acciones.editar ? (
              <Link
                href={`/tareas/${tarea.id}/editar`}
                className="inline-flex min-h-11 items-center rounded-md border border-borde bg-superficie px-4 text-sm font-semibold text-marino hover:border-marino-claro"
              >
                Editar
              </Link>
            ) : null}
            {tienePermiso(perfil, 'tarea:crear') ? (
              <Link
                href={`/tareas/nueva?duplicar=${tarea.id}`}
                className="inline-flex min-h-11 items-center rounded-md border border-borde bg-superficie px-4 text-sm font-semibold text-marino hover:border-marino-claro"
              >
                Duplicar
              </Link>
            ) : null}
          </div>
        }
      />

      <BarraSiguientePaso
        paso={paso}
        porcentaje={tarea.porcentajeAvance}
        acusar={acusarTarea.bind(null, tarea.id)}
        iniciar={iniciarTarea.bind(null, tarea.id)}
        hecho={marcarHecha.bind(null, tarea.id)}
      />

      <section id="seguimiento" className="mb-6 scroll-mt-28">
        <Tarjeta titulo="Seguimiento">
          <BarraSeguimiento
            seguimiento={seguimiento}
            prioridad={tarea.prioridad}
            fechaLimite={tarea.fechaLimite}
            horaLimite={tarea.horaLimite}
          />
        </Tarjeta>
      </section>

      {tarea.acciones.revisar ? (
        <div className="mb-6">
          <Seccion id="revision">
            <Tarjeta
              titulo={`Revisar trabajo · ronda ${String(tarea.rondas.length + 1)}`}
              descripcion="Elija una evidencia para verla al lado. Marque «Observar» en los pasos que deben corregirse: se reabrirán para el responsable."
            >
              <FormularioRevision
                accion={revisarTarea.bind(null, tarea.id)}
                pasos={tarea.items.map((item) => ({
                  id: item.id,
                  texto: item.texto,
                  completado: item.completado,
                  evidencias: evidenciasPorPaso[item.id] ?? [],
                }))}
                evidenciasGenerales={evidenciasGenerales}
                ronda={tarea.rondas.length + 1}
              />
            </Tarjeta>
          </Seccion>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          {seguimiento.sinReporte && seguimiento.limiteReporte !== null ? (
            <Alerta tono="error" titulo="Sin reporte de avance">
              El último avance debía renovarse hasta el {formatearFecha(seguimiento.limiteReporte)}.
              {tarea.acciones.registrarAvance ? ' Registre un avance para ponerse al día.' : ''}
            </Alerta>
          ) : null}
          {tarea.etapa === null ? null : (
            <Alerta tono="info" titulo={`Proyecto ${tarea.etapa.proyecto.codigo}`}>
              Parte de la etapa «{tarea.etapa.nombre}» de{' '}
              <Link href={`/proyectos/${tarea.etapa.proyecto.id}`} className="font-semibold underline">
                {tarea.etapa.proyecto.nombre}
              </Link>
              .
            </Alerta>
          )}
          {tarea.obligacionId === null ? null : (
            <Alerta tono="info" titulo="Tarea de una obligación tributaria">
              Registre la presentación con su constancia desde la{' '}
              <Link href={`/obligaciones/${tarea.obligacionId}`} className="font-semibold underline">
                obligación
              </Link>
              : así queda la fecha, el número de orden y la constancia en el control tributario.
            </Alerta>
          )}
          {tarea.atrasada ? (
            <Alerta tono="error" titulo="Tarea atrasada">
              Venció el {formatearPlazo(tarea.fechaLimite, tarea.horaLimite)}.{' '}
              {seguimiento.estricto
                ? 'Registre un avance o pida una prórroga a quien la asignó.'
                : 'Registre un avance o coordine una nueva fecha con quien la asignó.'}
            </Alerta>
          ) : null}
          {tarea.estado === 'OBSERVADA' && tarea.rondas[0]?.decision === 'OBSERVADA' ? (
            <Alerta tono="error" titulo={`Observación de ${tarea.rondas[0].revisor.nombre}`}>
              {tarea.rondas[0].comentario}
              {tarea.acciones.registrarAvance ? ' Corrija los pasos marcados en rojo y luego reenvíela a revisión.' : ''}
            </Alerta>
          ) : null}

          <Tarjeta titulo="Instrucciones">
            <p className="text-sm whitespace-pre-line text-tinta">{tarea.instrucciones ?? 'Sin instrucciones adicionales.'}</p>
            {tarea.requiereEvidencia && tarea.evidenciaRequerida !== null ? (
              <p className="mt-4 rounded-md bg-dorado-suave px-3 py-2 text-sm text-dorado-oscuro">
                <span className="font-semibold">Evidencia requerida:</span> {tarea.evidenciaRequerida}
              </p>
            ) : null}
          </Tarjeta>

          {tarea.adjuntos.length === 0 ? null : (
            <Tarjeta
              titulo={`Archivos de la tarea (${String(tarea.adjuntos.length)})`}
              descripcion={`Adjuntados por ${[...new Set(tarea.adjuntos.map(({ agregadoPor }) => agregadoPor))].join(', ')} al asignarla.`}
            >
              <ul className="grid gap-2 @container sm:grid-cols-2">
                {tarea.adjuntos.map((adjunto) => (
                  <li key={adjunto.id} className="min-w-0">
                    <ArchivoAdjunto id={adjunto.id} nombre={adjunto.nombre} tamanoBytes={adjunto.tamanoBytes} />
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}

          {archivosWorkspace.length === 0 ? null : (
            <Tarjeta
              titulo={`Archivos del Workspace (${String(archivosWorkspace.length)})`}
              descripcion="Archivos de trabajo enlazados a esta tarea desde el Workspace."
            >
              <ul className="grid gap-2 @container sm:grid-cols-2">
                {archivosWorkspace.map((archivo) => (
                  <li key={archivo.id} className="flex min-w-0 flex-col gap-1">
                    <ArchivoAdjunto id={archivo.archivoId} nombre={archivo.nombre} tamanoBytes={archivo.tamanoBytes} />
                    <p className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-apagado">
                      <span>
                        {archivo.propietario.nombre} · {formatearFechaHora(archivo.actualizadoEn)}
                        {archivo.versionActual > 1 ? ` · Versión ${String(archivo.versionActual)}` : ''}
                      </span>
                      <Link href={`/workspace/archivos/${archivo.id}`} className="font-semibold text-marino-claro hover:underline">
                        Comentar
                      </Link>
                    </p>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}

          {tarea.items.length > 0 || tarea.acciones.registrarAvance || tarea.acciones.editar ? (
            <Seccion id="lista">
              <Tarjeta
                titulo="Lista de verificación"
                {...(tarea.plantilla === null ? {} : { descripcion: `Desde la plantilla «${tarea.plantilla.nombre}».` })}
              >
                <ListaVerificacion
                  items={tarea.items}
                  editable={tarea.acciones.registrarAvance || tarea.acciones.editar}
                  puedeAgregar={tarea.acciones.registrarAvance || tarea.acciones.editar}
                  marcadores={Object.fromEntries(
                    tarea.items.map((item) => [item.id, marcarItem.bind(null, tarea.id, item.id, !item.completado)]),
                  )}
                  agregar={agregarItem.bind(null, tarea.id)}
                  completar={tarea.acciones.registrarAvance ? registrarAvance.bind(null, tarea.id) : null}
                  tareaId={tarea.id}
                  porcentajeActual={tarea.porcentajeAvance}
                  evidenciasPorPaso={evidenciasPorPaso}
                />
              </Tarjeta>
            </Seccion>
          ) : null}

          {tarea.estado === 'CANCELADA' && tarea.motivoCancelacion !== null ? (
            <Alerta tono="aviso" titulo="Tarea cancelada">
              {tarea.motivoCancelacion}
            </Alerta>
          ) : null}

          {tarea.confirmaciones.length > 0 || tarea.acciones.registrarAvance ? (
            <Seccion id="confirmacion">
              <Tarjeta
                titulo="Confirmación"
                descripcion={
                  tarea.confirmaciones.length === 0
                    ? 'Cómo se da por terminada esta tarea.'
                    : 'Lo que se pidió presentar para darla por terminada.'
                }
              >
                <PanelConfirmacion
                  confirmaciones={tarea.confirmaciones}
                  acciones={
                    tarea.acciones.confirmar
                      ? Object.fromEntries(
                          tarea.confirmaciones.map((confirmacion) => [
                            confirmacion.id,
                            cumplirConfirmacion.bind(null, tarea.id, confirmacion.id),
                          ]),
                        )
                      : null
                  }
                  hecho={tarea.acciones.registrarAvance ? marcarHecha.bind(null, tarea.id) : null}
                  puedeMarcarHecha={tarea.acciones.marcarHecha}
                  requiereAprobacion={tarea.requiereAprobacion}
                  pendientes={seguimiento.requisitosEnvio.filter(({ cumplido }) => !cumplido).map(({ texto }) => texto)}
                />
              </Tarjeta>
            </Seccion>
          ) : null}

          {tarea.acciones.registrarAvance ? (
            <Seccion id="avance">
              <Tarjeta
                titulo="Registrar avance"
                descripcion="Opcional: para contar cómo va el trabajo. Si registra el 100 % y no falta nada, la tarea se entrega sola."
              >
                <FormularioAvance
                  accion={registrarAvance.bind(null, tarea.id)}
                  tareaId={tarea.id}
                  porcentajeActual={tarea.porcentajeAvance}
                  porcentajeSugerido={sugerido}
                  evidenciaRequerida={tarea.requiereEvidencia ? tarea.evidenciaRequerida : null}
                  corregibles={corregibles}
                />
              </Tarjeta>
            </Seccion>
          ) : null}

          {tarea.acciones.finalizar ? (
            <Seccion id="finalizar">
              <Tarjeta titulo="Finalizar tarea" descripcion="El trabajo ya fue aprobado.">
                <FormularioConfirmacion
                  accion={finalizarTarea.bind(null, tarea.id)}
                  etiquetaBoton="Finalizar"
                  textoPendiente="Finalizando…"
                  variante="primario"
                  consecuencia="La tarea queda cerrada como Finalizada."
                />
              </Tarjeta>
            </Seccion>
          ) : null}

          <Seccion id="historial">
            <Tarjeta titulo="Historial" descripcion="Avances, comentarios, revisiones, estados y plazo en un solo lugar.">
              <LineaDeTiempo
                eventos={eventos}
                pie={
                  tarea.acciones.comentar ? (
                    <div id="comentarios" className="scroll-mt-28 rounded-lg border border-borde bg-fondo p-3">
                      <FormularioComentario
                        accion={comentarTarea.bind(null, tarea.id)}
                        participantes={tarea.participantes.filter(({ id: participanteId }) => participanteId !== perfil.usuario.id)}
                      />
                    </div>
                  ) : null
                }
              />
            </Tarjeta>
          </Seccion>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Tarjeta titulo="Resumen">
            <div className="mb-4 flex flex-wrap gap-2">
              <EstadoTareaInsignia estado={tarea.estado} />
              <PrioridadInsignia prioridad={tarea.prioridad} />
            </div>
            <BarraAvance porcentaje={tarea.porcentajeAvance} className="mb-4" />
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
              <dt className="text-apagado">Responsable</dt>
              <dd className="font-medium">{tarea.responsable.nombre}</dd>
              <dt className="text-apagado">Colaboradores</dt>
              <dd>{tarea.colaboradores.length === 0 ? 'Ninguno' : tarea.colaboradores.map(({ nombre }) => nombre).join(', ')}</dd>
              <dt className="text-apagado">Revisor</dt>
              <dd>{tarea.revisor?.nombre ?? (tarea.requiereAprobacion ? 'Por definir' : 'No requiere aprobación')}</dd>
              <dt className="text-apagado">Asignada por</dt>
              <dd>{tarea.asignadoPor.nombre}</dd>
              <dt className="text-apagado">Cliente</dt>
              <dd>
                {tarea.cliente === null ? (
                  'Tarea interna'
                ) : (
                  <Link href={`/clientes/${tarea.cliente.id}`} className="text-marino-claro hover:underline">
                    {tarea.cliente.nombre}
                  </Link>
                )}
              </dd>
              <dt className="text-apagado">Inicio</dt>
              <dd>{tarea.fechaInicio === null ? 'Sin definir' : formatearPlazo(tarea.fechaInicio, tarea.horaInicio)}</dd>
              <dt className="text-apagado">Fecha límite</dt>
              <dd className={tarea.atrasada ? 'font-semibold text-rojo' : undefined}>
                {formatearPlazo(tarea.fechaLimite, tarea.horaLimite)}
              </dd>
              <dt className="text-apagado">Tiempo registrado</dt>
              <dd>{formatearMinutos(tarea.minutosRegistrados)}</dd>
              <dt className="text-apagado">Creada</dt>
              <dd>{formatearFechaHora(tarea.creadoEn)}</dd>
            </dl>
          </Tarjeta>

          {seguimiento.acciones.cambiarPlazo ||
          seguimiento.cambiosPlazo.length > 0 ||
          (seguimiento.estricto && (seguimiento.prorrogas.length > 0 || seguimiento.acciones.solicitarProrroga)) ? (
            <Tarjeta
              titulo="Plazo"
              descripcion={`Vence el ${formatearPlazo(tarea.fechaLimite, tarea.horaLimite)}. ${
                seguimiento.acciones.cambiarPlazo
                  ? 'Puede cambiarlo directamente; el responsable recibe el aviso.'
                  : 'Si necesita más tiempo, pida una prórroga a quien asignó la tarea.'
              }`}
            >
              <div className="flex flex-col gap-4">
                {seguimiento.acciones.cambiarPlazo ? (
                  <FormularioCambioPlazo
                    accion={cambiarPlazo.bind(null, tarea.id)}
                    fechaLimite={tarea.fechaLimite}
                    horaLimite={tarea.horaLimite}
                    hoy={fechaHoyEnLima()}
                  />
                ) : null}
                {seguimiento.cambiosPlazo.length === 0 ? null : (
                  <ol className="flex flex-col gap-3 border-t border-borde pt-4 text-sm">
                    {seguimiento.cambiosPlazo.map((cambio) => (
                      <li key={cambio.id} className="flex flex-col gap-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <Insignia tono="info">Plazo cambiado</Insignia>
                          <span className="text-tinta">
                            {formatearPlazo(cambio.fechaAnterior, cambio.horaAnterior)} → {formatearPlazo(cambio.fechaNueva, cambio.horaNueva)}
                          </span>
                        </span>
                        {cambio.motivo === null ? null : <span className="text-apagado">{cambio.motivo}</span>}
                        <span className="text-xs text-apagado">
                          {cambio.cambiadoPor} · {formatearFechaHora(cambio.cambiadoEn)}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                {prorrogaPendiente === null ? null : (
                  <div className="rounded-md border border-dorado bg-dorado-suave px-4 py-3 text-sm">
                    <p className="font-semibold text-dorado-oscuro">
                      Prórroga pendiente: {formatearPlazo(prorrogaPendiente.fechaAnterior, prorrogaPendiente.horaAnterior)} →{' '}
                      {formatearPlazo(prorrogaPendiente.fechaPropuesta, prorrogaPendiente.horaPropuesta)}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-tinta">{prorrogaPendiente.motivo}</p>
                    <p className="mt-1 text-xs text-apagado">
                      {prorrogaPendiente.solicitadaPor} · {formatearFechaHora(prorrogaPendiente.solicitadaEn)}
                    </p>
                  </div>
                )}
                {prorrogaPendiente !== null && seguimiento.acciones.resolverProrroga ? (
                  <FormularioResolucionProrroga accion={resolverProrroga.bind(null, tarea.id, prorrogaPendiente.id)} />
                ) : null}
                {seguimiento.acciones.solicitarProrroga ? (
                  <FormularioProrroga
                    accion={solicitarProrroga.bind(null, tarea.id)}
                    fechaLimite={tarea.fechaLimite}
                    horaLimite={tarea.horaLimite}
                  />
                ) : null}
                {seguimiento.prorrogas.some(({ estado }) => estado !== 'PENDIENTE') ? (
                  <ol className="flex flex-col gap-3 border-t border-borde pt-4 text-sm">
                    {seguimiento.prorrogas
                      .filter(({ estado }) => estado !== 'PENDIENTE')
                      .map((prorroga) => (
                        <li key={prorroga.id} className="flex flex-col gap-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <Insignia tono={prorroga.estado === 'APROBADA' ? 'exito' : 'peligro'}>
                              {prorroga.estado === 'APROBADA' ? 'Aprobada' : 'Rechazada'}
                            </Insignia>
                            <span className="text-tinta">
                              {formatearPlazo(prorroga.fechaAnterior, prorroga.horaAnterior)} →{' '}
                              {formatearPlazo(prorroga.fechaPropuesta, prorroga.horaPropuesta)}
                            </span>
                          </span>
                          <span className="text-apagado">{prorroga.motivo}</span>
                          <span className="text-xs text-apagado">
                            Pedida por {prorroga.solicitadaPor} · resuelta por {prorroga.resueltaPor ?? '—'}{' '}
                            {prorroga.resueltaEn === null ? '' : `el ${formatearFechaHora(prorroga.resueltaEn)}`}
                          </span>
                          {prorroga.respuesta === null ? null : <span className="text-tinta">«{prorroga.respuesta}»</span>}
                        </li>
                      ))}
                  </ol>
                ) : null}
              </div>
            </Tarjeta>
          ) : null}

          {tarea.acciones.cancelar ? (
            <Tarjeta titulo="Cancelar tarea" descripcion="Para trabajos que ya no deben hacerse.">
              <FormularioConfirmacion
                accion={cancelarTarea.bind(null, tarea.id)}
                etiquetaBoton="Cancelar tarea"
                textoPendiente="Cancelando…"
                variante="peligro"
                pedirMotivo
                ayudaMotivo="Justificación obligatoria; la verán los participantes."
                consecuencia="La tarea se cierra como Cancelada y no admite más avances. Su historial se conserva."
              />
            </Tarjeta>
          ) : null}
        </div>
      </div>
    </>
  );
}
