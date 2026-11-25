'use client';

import { cn } from '@sige/ui/cn';
import { AreaTexto } from '@sige/ui/components';
import { Check, CircleCheck, Eye, RotateCcw } from 'lucide-react';
import { type ReactNode, useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { VisorArchivo } from '@/components/file-viewer';
import { MensajeFormulario } from '@/components/form-message';
import { BotonEnvio } from '@/components/submit-button';
import { ESTADO_INICIAL, type EstadoFormulario } from '@/lib/form-state';

type AccionFormulario = (anterior: EstadoFormulario, datos: FormData) => Promise<EstadoFormulario>;

interface PropiedadesFormularioEnvio {
  accion: AccionFormulario;
  requiereAprobacion: boolean;
  esCorreccion: boolean;
  faltaEvidencia: string | null;
}

export function FormularioEnvio({
  accion,
  requiereAprobacion,
  esCorreccion,
  faltaEvidencia,
}: PropiedadesFormularioEnvio): ReactNode {
  const [estado, accionFormulario] = useActionState(accion, ESTADO_INICIAL);

  return (
    <form action={accionFormulario} className="flex flex-col gap-4">
      <MensajeFormulario estado={estado} />
      <p className="text-sm text-apagado">
        {requiereAprobacion
          ? 'La tarea pasará a revisión y el revisor recibirá un aviso. Terminar no equivale a aprobar.'
          : 'La tarea no requiere aprobación: quedará finalizada.'}
      </p>
      {faltaEvidencia === null ? null : (
        <p className="rounded-md bg-rojo-suave px-3 py-2 text-sm text-rojo">
          Falta adjuntar la evidencia requerida ({faltaEvidencia}). Regístrela en un avance antes de enviar.
        </p>
      )}
      <AreaTexto
        id="comentario-envio"
        name="comentario"
        etiqueta={esCorreccion ? 'Qué se corrigió' : 'Comentario para el revisor'}
        rows={2}
        maxLength={1000}
        defaultValue={estado.exito ? undefined : estado.valores.comentario}
        error={estado.errores.comentario}
      />
      {estado.errores.evidencias === undefined ? null : (
        <p className="text-sm font-medium text-rojo">{estado.errores.evidencias}</p>
      )}
      <BotonEnvio textoPendiente="Enviando…" className="self-start">
        {esCorreccion ? 'Reenviar a revisión' : requiereAprobacion ? 'Terminar y enviar a revisión' : 'Terminar tarea'}
      </BotonEnvio>
    </form>
  );
}

export interface ArchivoRevision {
  id: string;
  nombre: string;
  tamanoBytes: number;
}

export interface PasoRevision {
  id: string;
  texto: string;
  completado: boolean;
  evidencias: ArchivoRevision[];
}

function BotonDecision({
  valor,
  activo,
  children,
}: {
  valor: 'APROBADA' | 'OBSERVADA';
  activo: boolean;
  children: ReactNode;
}): ReactNode {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      name="decision"
      value={valor}
      disabled={pending || !activo}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition-all disabled:opacity-40',
        valor === 'APROBADA'
          ? 'bg-verde text-superficie hover:bg-verde-oscuro enabled:hover:-translate-y-0.5'
          : 'bg-rojo text-superficie hover:bg-rojo/90 enabled:hover:-translate-y-0.5',
      )}
    >
      {valor === 'APROBADA' ? <CircleCheck aria-hidden="true" className="size-4" /> : <RotateCcw aria-hidden="true" className="size-4" />}
      {pending ? 'Registrando…' : children}
    </button>
  );
}

interface PropiedadesRevision {
  accion: AccionFormulario;
  pasos: PasoRevision[];
  evidenciasGenerales: ArchivoRevision[];
  ronda: number;
}

export function FormularioRevision({ accion, pasos, evidenciasGenerales, ronda }: PropiedadesRevision): ReactNode {
  const [estado, accionFormulario] = useActionState(accion, ESTADO_INICIAL);
  const [observados, setObservados] = useState<string[]>([]);
  const todos = [...pasos.flatMap(({ evidencias }) => evidencias), ...evidenciasGenerales];
  const [elegido, setElegido] = useState<ArchivoRevision | null>(todos[0] ?? null);
  const [comentario, setComentario] = useState('');
  const observa = observados.length > 0;

  const alternar = (id: string): void => {
    setObservados((actuales) => (actuales.includes(id) ? actuales.filter((actual) => actual !== id) : [...actuales, id]));
  };

  const chip = (archivo: ArchivoRevision): ReactNode => (
    <button
      key={archivo.id}
      type="button"
      aria-pressed={elegido?.id === archivo.id}
      onClick={() => {
        setElegido(archivo);
      }}
      className={cn(
        'inline-flex max-w-full min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-all',
        elegido?.id === archivo.id
          ? 'border-marino bg-marino text-superficie shadow-sm'
          : 'border-borde bg-superficie text-marino hover:border-marino-claro',
      )}
    >
      <Eye aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="truncate">{archivo.nombre}</span>
    </button>
  );

  return (
    <form action={accionFormulario} className="flex flex-col gap-5">
      <MensajeFormulario estado={estado} />
      {observados.map((id) => (
        <input key={id} type="hidden" name="itemsObservados" value={id} />
      ))}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          {pasos.length === 0 ? null : (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold text-tinta">Pasos entregados</p>
              <ol className="flex flex-col gap-2">
                {pasos.map((paso, indice) => {
                  const marcado = observados.includes(paso.id);

                  return (
                    <li
                      key={paso.id}
                      className={cn(
                        'rounded-lg border px-3 py-2.5 transition-all motion-safe:animate-entrar',
                        marcado ? 'border-rojo bg-rojo-suave shadow-sm' : 'border-borde bg-superficie',
                      )}
                      style={{ animationDelay: `${String(indice * 40)}ms` }}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={cn(
                            'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[0.6875rem] font-bold',
                            paso.completado ? 'bg-verde text-superficie' : 'bg-fondo text-apagado',
                          )}
                        >
                          {paso.completado ? <Check aria-hidden="true" className="size-3.5" strokeWidth={3.5} /> : indice + 1}
                        </span>
                        <span className="min-w-0 flex-1 text-sm font-medium break-words text-tinta">{paso.texto}</span>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={marcado}
                          onClick={() => {
                            alternar(paso.id);
                          }}
                          className={cn(
                            'inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors',
                            marcado ? 'bg-rojo text-superficie' : 'border border-borde text-apagado hover:border-rojo hover:text-rojo',
                          )}
                        >
                          <RotateCcw aria-hidden="true" className="size-3.5" />
                          {marcado ? 'Observado' : 'Observar'}
                        </button>
                      </div>
                      {paso.evidencias.length === 0 ? (
                        <p className="mt-1.5 pl-9 text-xs text-apagado">Sin evidencia propia.</p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-1.5 pl-9">
                          {paso.evidencias.map(chip)}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-tinta">Evidencias de los avances</p>
            {evidenciasGenerales.length === 0 ? (
              <p className="text-sm text-apagado">No hay otras evidencias.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {evidenciasGenerales.map(chip)}
              </div>
            )}
          </div>
        </div>
        <div className="min-w-0">
          {elegido === null ? (
            <div className="grid h-full min-h-60 place-items-center rounded-lg border border-dashed border-borde bg-fondo p-6 text-center text-sm text-apagado">
              No hay archivos para revisar. Puede decidir con la lista y los avances.
            </div>
          ) : (
            <div className="h-[32rem] motion-safe:animate-entrar" key={elegido.id}>
              <VisorArchivo id={elegido.id} nombre={elegido.nombre} incrustado />
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-4 rounded-lg border border-borde bg-fondo p-4">
        <AreaTexto
          id="comentario-revision"
          name="comentario"
          etiqueta={observa ? 'Qué debe corregirse' : 'Comentario'}
          ayuda={
            observa
              ? `Obligatorio. ${String(observados.length)} ${observados.length === 1 ? 'paso se reabrirá' : 'pasos se reabrirán'} para que el responsable los corrija.`
              : 'Opcional si aprueba; obligatorio si observa.'
          }
          rows={3}
          maxLength={2000}
          value={comentario}
          onChange={(evento) => {
            setComentario(evento.target.value);
          }}
          error={estado.errores.comentario ?? estado.errores.itemsObservados}
        />
        <div className="flex flex-wrap items-center gap-2">
          <BotonDecision valor="APROBADA" activo={!observa}>
            Aprobar ronda {ronda}
          </BotonDecision>
          <BotonDecision valor="OBSERVADA" activo={comentario.trim().length >= 5}>
            Observar{observa ? ` ${String(observados.length)} ${observados.length === 1 ? 'paso' : 'pasos'}` : ''}
          </BotonDecision>
          <span className="text-xs text-apagado">
            {observa ? 'Para aprobar, quite las marcas de «Observado».' : 'Para observar, escriba qué debe corregirse.'}
          </span>
        </div>
      </div>
    </form>
  );
}
