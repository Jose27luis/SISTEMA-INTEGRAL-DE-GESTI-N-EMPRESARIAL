'use client';

import type { TareaDetalle } from '@sige/types';
import { cn } from '@sige/ui/cn';
import { Campo } from '@sige/ui/components';
import { Check, ChevronUp, Paperclip, PartyPopper, RotateCcw } from 'lucide-react';
import { type ReactNode, startTransition, useActionState, useOptimistic, useState } from 'react';
import { ArchivoAdjunto } from '@/components/file-viewer';
import { MensajeFormulario } from '@/components/form-message';
import { BotonEnvio } from '@/components/submit-button';
import { ESTADO_INICIAL, type EstadoFormulario } from '@/lib/form-state';
import { formatearFechaHora } from '@/lib/format';
import { FormularioAvance } from './progress-form';

type Item = TareaDetalle['items'][number];

export interface EvidenciaPaso {
  id: string;
  nombre: string;
  tamanoBytes: number;
}

type AccionMarcar = (anterior: EstadoFormulario) => Promise<EstadoFormulario>;
type AccionFormulario = (anterior: EstadoFormulario, datos: FormData) => Promise<EstadoFormulario>;

interface ContextoPaso {
  tareaId: string;
  porcentajeActual: number;
  total: number;
  hechos: number;
  completar: AccionFormulario | null;
}

function FilaPaso({
  item,
  indice,
  editable,
  marcar,
  evidencias,
  contexto,
}: {
  item: Item;
  indice: number;
  editable: boolean;
  marcar: AccionMarcar;
  evidencias: readonly EvidenciaPaso[];
  contexto: ContextoPaso;
}): ReactNode {
  const [estado, accion, pendiente] = useActionState(marcar, ESTADO_INICIAL);
  const [hecho, setHecho] = useOptimistic(item.completado);
  const [abierto, setAbierto] = useState(false);
  const observado = !hecho && item.observadoEnRonda !== null;

  const alternar = (): void => {
    startTransition(() => {
      setHecho(!item.completado);
      accion();
    });
  };

  return (
    <li
      className={cn(
        'rounded-lg border px-3 py-2.5 transition-colors motion-safe:animate-entrar',
        observado ? 'border-rojo/50 bg-rojo-suave/60' : hecho ? 'border-verde/30 bg-verde-suave/40' : 'border-borde bg-superficie',
      )}
      style={{ animationDelay: `${String(indice * 40)}ms` }}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={hecho}
          aria-label={`${hecho ? 'Desmarcar' : 'Marcar'} «${item.texto}»`}
          disabled={!editable || pendiente}
          onClick={alternar}
          className={cn(
            'mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border-2 transition-all duration-200',
            hecho
              ? 'border-verde bg-verde text-superficie'
              : observado
                ? 'border-rojo bg-superficie hover:bg-rojo-suave'
                : 'border-borde bg-superficie hover:scale-110 hover:border-verde',
          )}
        >
          {hecho ? (
            <Check key="hecho" aria-hidden="true" className="size-4 motion-safe:animate-pop" strokeWidth={3.5} />
          ) : (
            <span className="text-[0.6875rem] font-bold text-apagado">{indice + 1}</span>
          )}
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span
            className={cn(
              'text-sm break-words transition-colors',
              hecho ? 'text-apagado line-through decoration-verde/60' : 'font-medium text-tinta',
            )}
          >
            {item.texto}
          </span>
          {hecho && item.completadoEn !== null ? (
            <span className="text-xs text-apagado">
              {item.completadoPor ?? ''} · {formatearFechaHora(item.completadoEn)}
            </span>
          ) : null}
          {observado ? (
            <span className="inline-flex items-center gap-1 self-start rounded-full bg-rojo px-2 py-0.5 text-[0.6875rem] font-bold text-superficie">
              <RotateCcw aria-hidden="true" className="size-3" />
              Observado en la ronda {item.observadoEnRonda}
            </span>
          ) : null}
          {evidencias.length === 0 ? null : (
            <ul className="mt-1 grid gap-1.5 @container sm:grid-cols-2">
              {evidencias.map((evidencia) => (
                <li key={evidencia.id} className="min-w-0">
                  <ArchivoAdjunto id={evidencia.id} nombre={evidencia.nombre} tamanoBytes={evidencia.tamanoBytes} className="py-1.5" />
                </li>
              ))}
            </ul>
          )}
        </div>
        {!hecho && contexto.completar !== null ? (
          <button
            type="button"
            aria-expanded={abierto}
            onClick={() => {
              setAbierto((actual) => !actual);
            }}
            className={cn(
              'inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors',
              abierto ? 'bg-marino text-superficie' : 'border border-borde bg-superficie text-marino hover:border-marino-claro',
            )}
          >
            {abierto ? <ChevronUp aria-hidden="true" className="size-4" /> : <Paperclip aria-hidden="true" className="size-4" />}
            <span className="hidden sm:inline">{abierto ? 'Cerrar' : 'Completar con evidencia'}</span>
          </button>
        ) : null}
      </div>
      {estado.mensaje !== null && !estado.exito ? (
        <div className="mt-2">
          <MensajeFormulario estado={estado} />
        </div>
      ) : null}
      {abierto && contexto.completar !== null ? (
        <div className="mt-3 border-t border-borde pt-3 motion-safe:animate-entrar">
          <FormularioAvance
            accion={contexto.completar}
            tareaId={contexto.tareaId}
            porcentajeActual={contexto.porcentajeActual}
            porcentajeSugerido={Math.round(((contexto.hechos + 1) / contexto.total) * 100)}
            evidenciaRequerida={null}
            corregibles={[]}
            paso={{ id: item.id, texto: item.texto }}
            alRegistrar={() => {
              setAbierto(false);
            }}
          />
        </div>
      ) : null}
    </li>
  );
}

interface PropiedadesListaVerificacion {
  items: Item[];
  editable: boolean;
  puedeAgregar: boolean;
  marcadores: Record<string, AccionMarcar>;
  agregar: AccionFormulario;
  completar: AccionFormulario | null;
  tareaId: string;
  porcentajeActual: number;
  evidenciasPorPaso: Record<string, EvidenciaPaso[]>;
}

export function ListaVerificacion({
  items,
  editable,
  puedeAgregar,
  marcadores,
  agregar,
  completar,
  tareaId,
  porcentajeActual,
  evidenciasPorPaso,
}: PropiedadesListaVerificacion): ReactNode {
  const [estado, accion] = useActionState(agregar, ESTADO_INICIAL);
  const hechos = items.filter(({ completado }) => completado).length;
  const total = items.length;
  const sugerido = total === 0 ? 0 : Math.round((hechos / total) * 100);
  const contexto: ContextoPaso = { tareaId, porcentajeActual, total, hechos, completar };

  return (
    <div className="flex flex-col gap-4">
      {total === 0 ? (
        <p className="text-sm text-apagado">La tarea no tiene lista de verificación.</p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-tinta">
                {hechos} de {total} pasos
              </p>
              <p className="text-xs text-apagado">
                La lista sugiere un avance de <span className="font-semibold text-marino">{sugerido} %</span>
                {porcentajeActual === sugerido ? '' : ` (registrado: ${String(porcentajeActual)} %)`}
              </p>
            </div>
            <div aria-hidden="true" className="flex gap-1">
              {items.map((item) => (
                <span
                  key={item.id}
                  className={cn(
                    'h-2 flex-1 rounded-full transition-colors duration-500',
                    item.completado ? 'bg-verde' : item.observadoEnRonda !== null ? 'bg-rojo' : 'bg-borde',
                  )}
                />
              ))}
            </div>
          </div>
          {hechos === total ? (
            <p className="flex items-center gap-2 rounded-lg bg-verde-suave px-3 py-2 text-sm font-semibold text-verde-oscuro motion-safe:animate-pop">
              <PartyPopper aria-hidden="true" className="size-5" />
              Lista completa
            </p>
          ) : null}
          <ol className="flex flex-col gap-2">
            {items.flatMap((item, indice) => {
              const marcar = marcadores[item.id];
              return marcar === undefined
                ? []
                : [
                    <FilaPaso
                      key={item.id}
                      item={item}
                      indice={indice}
                      editable={editable}
                      marcar={marcar}
                      evidencias={evidenciasPorPaso[item.id] ?? []}
                      contexto={contexto}
                    />,
                  ];
            })}
          </ol>
        </>
      )}
      {puedeAgregar ? (
        <form action={accion} key={estado.exito ? `agregado-${String(total)}` : 'item'} className="flex flex-col gap-3">
          {estado.mensaje !== null && !estado.exito ? <MensajeFormulario estado={estado} /> : null}
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1">
              <Campo
                id="nuevo-item"
                name="texto"
                etiqueta="Agregar paso"
                maxLength={200}
                required
                defaultValue={estado.exito ? '' : estado.valores.texto}
                error={estado.errores.texto}
              />
            </div>
            <BotonEnvio variante="secundario" textoPendiente="Agregando…">
              Agregar
            </BotonEnvio>
          </div>
        </form>
      ) : null}
    </div>
  );
}
