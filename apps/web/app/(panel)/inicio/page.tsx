import {
  type DistribucionAbiertas,
  esquemaIndicadoresDocumentales,
  esquemaIndicadoresFinancieros,
  esquemaIndicadoresProyectos,
  esquemaIndicadoresTributarios,
  esquemaOpcionesTarea,
  esquemaPublicacionInicio,
  esquemaTablero,
  ETIQUETAS_ESTADO_TAREA,
} from '@sige/types';
import { cn } from '@sige/ui/cn';
import { Alerta, Tarjeta } from '@sige/ui/components';
import { ArrowUpRight } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BarraSegmentada } from '@/components/charts/stacked-bars';
import { EncabezadoPagina } from '@/components/page-header';
import { FiltroPeriodo } from '@/components/period-filter';
import { solicitarApi } from '@/lib/api';
import { opcionesCatalogo } from '@/lib/catalog-options';
import {
  fechaHoyEnLima,
  formatearFecha,
  formatearFechaHora,
  formatearMinutos,
  formatearMoneda,
  formatearPeriodo,
} from '@/lib/format';
import { navegacionPermitida } from '@/lib/navigation';
import { leerRango } from '@/lib/periods';
import { obtenerPerfil, tienePermiso } from '@/lib/profile';
import { CarruselPublicaciones } from './announcement-carousel';
import { CuadroAtencion } from './attention-table';
import { GraficoActividad, GraficoCarga, GraficoFinanzas } from './dashboard-charts';

export const metadata: Metadata = { title: 'Inicio · TORRES ASOCIADOS' };

type ParametrosBusqueda = Record<string, string | string[] | undefined>;

function primerValor(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor) ?? '';
}

interface Cifra {
  etiqueta: string;
  valor: string;
  detalle?: string;
  enlace?: string;
  tono?: 'normal' | 'alerta' | 'exito';
}

function FranjaCifras({ cifras, etiqueta }: { cifras: Cifra[]; etiqueta: string }): ReactNode {
  return (
    <section
      aria-label={etiqueta}
      className="grid grid-cols-2 overflow-hidden rounded-xl border border-borde bg-superficie shadow-[0_1px_2px_rgb(1_41_93/0.04)] sm:grid-cols-3 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none"
    >
      {cifras.map((cifra, indice) => {
        const contenido = (
          <>
            <span className="text-xs font-medium text-apagado">{cifra.etiqueta}</span>
            <span
              className={cn(
                'text-2xl font-semibold tabular-nums sm:text-[1.75rem]',
                cifra.tono === 'alerta' ? 'text-rojo' : cifra.tono === 'exito' ? 'text-verde-oscuro' : 'text-marino',
              )}
            >
              {cifra.valor}
            </span>
            {cifra.detalle === undefined ? null : <span className="text-xs text-apagado">{cifra.detalle}</span>}
          </>
        );

        return (
          <div
            key={cifra.etiqueta}
            className={cn('border-borde motion-safe:animate-entrar', indice > 0 && 'border-t sm:border-t-0 sm:border-l')}
            style={{ animationDelay: `${String(indice * 50)}ms` }}
          >
            {cifra.enlace === undefined ? (
              <div className="flex h-full flex-col gap-1 px-5 py-4">{contenido}</div>
            ) : (
              <Link href={cifra.enlace} className="group relative flex h-full flex-col gap-1 px-5 py-4 transition-colors hover:bg-fondo">
                {contenido}
                <ArrowUpRight
                  aria-hidden="true"
                  className="absolute top-3 right-3 size-4 text-borde transition-colors group-hover:text-marino-claro"
                />
              </Link>
            )}
          </div>
        );
      })}
    </section>
  );
}

function Panel({
  titulo,
  descripcion,
  children,
  className,
  accion,
}: {
  titulo: string;
  descripcion?: string;
  children: ReactNode;
  className?: string;
  accion?: ReactNode;
}): ReactNode {
  return (
    <section className={cn('min-w-0 rounded-xl border border-borde bg-superficie p-4 shadow-[0_1px_2px_rgb(1_41_93/0.04)] sm:p-5', className)}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold text-marino">{titulo}</h2>
          {descripcion === undefined ? null : <p className="text-sm text-apagado">{descripcion}</p>}
        </div>
        {accion}
      </header>
      {children}
    </section>
  );
}

function PanelTareasAbiertas({
  abiertas,
  enlaceTareas,
}: {
  abiertas: DistribucionAbiertas;
  enlaceTareas: (extra: Record<string, string>) => string;
}): ReactNode {
  const maximo = Math.max(1, ...abiertas.porEstado.map((fila) => fila.cantidad));

  return (
    <Panel titulo="Tareas abiertas" descripcion="Según su fecha límite y en qué estado están.">
      <div className="flex flex-col gap-5">
        <BarraSegmentada
          descripcion="Tareas abiertas por plazo"
          segmentos={[
            { clave: 'aTiempo', nombre: 'A tiempo', color: '#008945', valor: abiertas.aTiempo },
            { clave: 'porVencer', nombre: 'Por vencer', color: '#d9a400', valor: abiertas.porVencer },
            {
              clave: 'vencidas',
              nombre: 'Vencidas',
              color: '#b3261e',
              valor: abiertas.vencidas,
              enlace: enlaceTareas({ atrasadas: 'si' }),
            },
          ]}
        />
        {abiertas.porEstado.length === 0 ? null : (
          <table className="w-full text-sm">
            <caption className="sr-only">Tareas abiertas por estado</caption>
            <tbody className="divide-y divide-borde">
              {abiertas.porEstado.map(({ estado, cantidad }) => (
                <tr key={estado}>
                  <th scope="row" className="py-2 pr-3 text-left font-medium text-tinta">
                    <Link href={enlaceTareas({ estado })} className="hover:text-marino-claro hover:underline">
                      {ETIQUETAS_ESTADO_TAREA[estado]}
                    </Link>
                  </th>
                  <td className="w-full py-2 pr-3">
                    <span className="block h-1.5 rounded-full bg-fondo">
                      <span
                        className="block h-full origin-left rounded-full bg-marino-claro motion-safe:animate-crecer-x"
                        style={{ width: `${String((cantidad / maximo) * 100)}%` }}
                      />
                    </span>
                  </td>
                  <td className="py-2 text-right font-semibold tabular-nums">{cantidad}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Panel>
  );
}

function AccesosDirectos({ rutas }: { rutas: { ruta: string; etiqueta: string }[] }): ReactNode {
  return (
    <Tarjeta titulo="Accesos directos">
      <ul className="flex flex-col divide-y divide-borde">
        {rutas.map((acceso) => (
          <li key={acceso.ruta}>
            <Link
              href={acceso.ruta}
              className="flex min-h-11 items-center justify-between text-sm font-medium text-marino hover:text-marino-claro"
            >
              {acceso.etiqueta}
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}

interface PropiedadesPaginaInicio {
  searchParams: Promise<ParametrosBusqueda>;
}

export default async function PaginaInicio({ searchParams }: PropiedadesPaginaInicio): Promise<ReactNode> {
  const perfil = await obtenerPerfil();
  const accesos = navegacionPermitida(perfil.permisos)
    .flatMap(({ elementos }) => elementos)
    .filter(({ ruta }) => ruta !== '/inicio');
  const encabezado = (
    <EncabezadoPagina
      titulo={`Hola, ${perfil.usuario.nombre}`}
      descripcion={`Último ingreso: ${formatearFechaHora(perfil.usuario.ultimoIngreso)} · ${perfil.roles.map(({ nombre }) => nombre).join(' · ')}`}
    />
  );

  if (!tienePermiso(perfil, 'tarea:ver')) {
    return (
      <>
        {encabezado}
        <AccesosDirectos rutas={accesos} />
      </>
    );
  }

  const crudos = await searchParams;
  const rango = leerRango(crudos, fechaHoyEnLima());
  const verEquipo = tienePermiso(perfil, 'reporte:personal');
  const areaId = verEquipo ? primerValor(crudos.areaId) : '';
  const usuarioId = verEquipo ? primerValor(crudos.usuarioId) : '';
  const consulta = new URLSearchParams({ desde: rango.desde, hasta: rango.hasta });

  if (areaId !== '') {
    consulta.set('areaId', areaId);
  }

  if (usuarioId !== '') {
    consulta.set('usuarioId', usuarioId);
  }

  const [tablero, areas, opciones, tributario, documental, financiero, proyectos, comunicados] = await Promise.all([
    solicitarApi(`/tablero?${consulta.toString()}`, { esquema: esquemaTablero }),
    verEquipo ? opcionesCatalogo('areas') : Promise.resolve(undefined),
    verEquipo ? solicitarApi('/tareas/opciones', { esquema: esquemaOpcionesTarea }) : Promise.resolve(null),
    tienePermiso(perfil, 'obligacion:ver')
      ? solicitarApi('/obligaciones/indicadores', { esquema: esquemaIndicadoresTributarios })
      : Promise.resolve(null),
    tienePermiso(perfil, 'documento:ver')
      ? solicitarApi('/documentos/indicadores', { esquema: esquemaIndicadoresDocumentales })
      : Promise.resolve(null),
    tienePermiso(perfil, 'finanza:ingresos')
      ? solicitarApi('/finanzas/indicadores', { esquema: esquemaIndicadoresFinancieros })
      : Promise.resolve(null),
    tienePermiso(perfil, 'proyecto:ver')
      ? solicitarApi('/proyectos/indicadores', { esquema: esquemaIndicadoresProyectos })
      : Promise.resolve(null),
    solicitarApi('/publicaciones-inicio/mias', { esquema: esquemaPublicacionInicio.array() }),
  ]);
  const publicaciones = comunicados.ok ? comunicados.datos : [];

  const filtroTareas = new URLSearchParams();

  if (areaId !== '') {
    filtroTareas.set('areaId', areaId);
  }

  if (usuarioId !== '') {
    filtroTareas.set('responsableId', usuarioId);
  }

  const enlaceTareas = (extra: Record<string, string>): string =>
    `/tareas?${new URLSearchParams({ ...Object.fromEntries(filtroTareas), ...extra }).toString()}`;

  const modulos: { modulo: string; pendiente: number; etiquetaPendiente: string; vencido: number; hecho: number | null; etiquetaHecho: string; enlace: string }[] = [
    ...(tributario?.ok === true
      ? [
          {
            modulo: 'Obligaciones tributarias',
            pendiente: tributario.datos.porVencer,
            etiquetaPendiente: 'vencen en 7 días',
            vencido: tributario.datos.vencidas,
            hecho: tributario.datos.presentadasDelMes,
            etiquetaHecho: 'presentadas este mes',
            enlace: '/obligaciones?vista=control',
          },
        ]
      : []),
    ...(documental?.ok === true
      ? [
          {
            modulo: 'Documentos con vencimiento',
            pendiente: documental.datos.porVencer,
            etiquetaPendiente: 'vencen en 30 días',
            vencido: documental.datos.vencidos,
            hecho: null,
            etiquetaHecho: '',
            enlace: '/documentos?vencimiento=por-vencer',
          },
          {
            modulo: 'Documentación esperada',
            pendiente: 0,
            etiquetaPendiente: '',
            vencido: documental.datos.documentacionAtrasada,
            hecho: null,
            etiquetaHecho: '',
            enlace: '/documentos',
          },
        ]
      : []),
    ...(proyectos?.ok === true
      ? [
          {
            modulo: 'Proyectos',
            pendiente: proyectos.datos.activos,
            etiquetaPendiente: 'activos',
            vencido: proyectos.datos.atrasados,
            hecho: proyectos.datos.finalizadosDelAnio,
            etiquetaHecho: 'finalizados en el año',
            enlace: '/proyectos',
          },
        ]
      : []),
  ];

  return (
    <>
      {encabezado}
      <div className="flex flex-col gap-6">
        <Tarjeta>
          <FiltroPeriodo
            periodo={rango.periodo}
            desde={rango.desde}
            hasta={rango.hasta}
            areas={areas}
            areaId={areaId}
            usuarios={opciones?.ok === true ? opciones.datos.usuarios : undefined}
            usuarioId={usuarioId}
          />
        </Tarjeta>

        {!tablero.ok ? (
          <Alerta tono="error">{tablero.error.mensaje}</Alerta>
        ) : (
          <>
            <FranjaCifras
              etiqueta="Indicadores del periodo"
              cifras={[
                {
                  etiqueta: 'Abiertas',
                  valor: String(tablero.datos.equipo.abiertas),
                  detalle: `${String(tablero.datos.equipo.asignadas)} asignadas en el periodo`,
                  enlace: enlaceTareas({ estado: 'ABIERTAS' }),
                },
                {
                  etiqueta: 'Atrasadas',
                  valor: String(tablero.datos.equipo.atrasadas),
                  detalle: 'Abiertas con plazo vencido',
                  enlace: enlaceTareas({ atrasadas: 'si' }),
                  tono: tablero.datos.equipo.atrasadas > 0 ? 'alerta' : 'normal',
                },
                {
                  etiqueta: 'Cumplimiento',
                  valor: tablero.datos.equipo.cumplimiento === null ? '—' : `${String(tablero.datos.equipo.cumplimiento)} %`,
                  detalle: 'Terminadas a tiempo',
                  tono:
                    tablero.datos.equipo.cumplimiento === null
                      ? 'normal'
                      : tablero.datos.equipo.cumplimiento >= 90
                        ? 'exito'
                        : tablero.datos.equipo.cumplimiento < 70
                          ? 'alerta'
                          : 'normal',
                },
                {
                  etiqueta: 'Por revisar',
                  valor: String(tablero.datos.equipo.porRevisar),
                  detalle: 'Esperan aprobación',
                  enlace: '/por-revisar',
                },
                {
                  etiqueta: 'Tiempo registrado',
                  valor: formatearMinutos(tablero.datos.equipo.minutos),
                  detalle:
                    tablero.datos.trabajadoresActivos === null
                      ? 'En el periodo'
                      : `${String(tablero.datos.trabajadoresActivos)} trabajadores activos`,
                },
                ...(tablero.datos.clientes === null
                  ? []
                  : [
                      {
                        etiqueta: 'Clientes activos',
                        valor: String(tablero.datos.clientes.activos),
                        detalle: `${String(tablero.datos.clientes.nuevos)} nuevos en el periodo`,
                        enlace: '/clientes',
                      },
                    ]),
              ]}
            />

            <div
              className={cn(
                'grid grid-cols-1 gap-6',
                publicaciones.length > 0 ? 'xl:grid-cols-5' : 'xl:grid-cols-3',
              )}
            >
              <Panel
                className={publicaciones.length > 0 ? 'flex flex-col xl:col-span-3' : 'xl:col-span-2'}
                titulo="Actividad del periodo"
                descripcion={`${String(tablero.datos.equipo.asignadas)} asignadas · ${String(tablero.datos.equipo.terminadas)} terminadas · del ${formatearFecha(tablero.datos.desde)} al ${formatearFecha(tablero.datos.hasta)}`}
              >
                <GraficoActividad
                  actividad={tablero.datos.actividad}
                  granularidad={tablero.datos.granularidad}
                  llenar={publicaciones.length > 0}
                />
              </Panel>

              {publicaciones.length > 0 ? (
                <div className="flex min-w-0 flex-col xl:col-span-2">
                  <CarruselPublicaciones publicaciones={publicaciones} />
                </div>
              ) : (
                <PanelTareasAbiertas abiertas={tablero.datos.abiertas} enlaceTareas={enlaceTareas} />
              )}
            </div>

            {tablero.datos.carga === null ? null : (
              <Panel titulo="Carga del equipo" descripcion="Tareas abiertas por trabajador, con su cumplimiento. Ordenado por atrasos.">
                <GraficoCarga carga={tablero.datos.carga} desde={rango.desde} hasta={rango.hasta} />
              </Panel>
            )}

            {financiero?.ok === true ? (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                <Panel className="xl:col-span-2" titulo="Facturado y cobrado" descripcion="Últimos seis meses.">
                  <GraficoFinanzas meses={financiero.datos.meses} />
                </Panel>
                <Panel titulo={`Finanzas · ${formatearPeriodo(financiero.datos.periodo)}`}>
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-borde">
                      {[
                        { etiqueta: 'Facturado del mes', valor: formatearMoneda(financiero.datos.facturadoMes), enlace: `/finanzas/ingresos?periodo=${financiero.datos.periodo}`, alerta: false },
                        { etiqueta: 'Cobrado del mes', valor: formatearMoneda(financiero.datos.cobradoMes), enlace: '/reportes/finanzas', alerta: false },
                        { etiqueta: 'Por cobrar', valor: formatearMoneda(financiero.datos.porCobrar), enlace: '/finanzas/ingresos', alerta: false },
                        {
                          etiqueta: `Vencido · ${String(financiero.datos.clientesMorosos)} ${financiero.datos.clientesMorosos === 1 ? 'cliente' : 'clientes'}`,
                          valor: formatearMoneda(financiero.datos.vencido),
                          enlace: '/finanzas/ingresos?vencidos=si',
                          alerta: financiero.datos.vencido > 0,
                        },
                      ].map((fila) => (
                        <tr key={fila.etiqueta}>
                          <th scope="row" className="py-3 pr-3 text-left font-medium text-apagado">
                            <Link href={fila.enlace} className="hover:text-marino-claro hover:underline">
                              {fila.etiqueta}
                            </Link>
                          </th>
                          <td className={cn('py-3 text-right text-base font-semibold tabular-nums', fila.alerta ? 'text-rojo' : 'text-tinta')}>
                            {fila.valor}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Panel>
              </div>
            ) : null}

            <div className={cn('grid grid-cols-1 gap-6', publicaciones.length > 0 && 'xl:grid-cols-3')}>
            <Panel
              className={publicaciones.length > 0 ? 'xl:col-span-2' : ''}
              titulo="Atención inmediata"
              descripcion="Lo que conviene resolver primero."
            >
              <CuadroAtencion
                pestanas={[
                  {
                    clave: 'atrasadas',
                    titulo: 'Atrasadas',
                    tareas: tablero.datos.alertas.atrasadas,
                    total: tablero.datos.equipo.atrasadas,
                    vacio: 'No hay tareas atrasadas.',
                    enlace: enlaceTareas({ atrasadas: 'si' }),
                  },
                  {
                    clave: 'urgentes',
                    titulo: 'Urgentes sin iniciar',
                    tareas: tablero.datos.alertas.urgentesSinIniciar,
                    total: tablero.datos.alertas.urgentesSinIniciar.length,
                    vacio: 'No hay urgentes pendientes.',
                    enlace: enlaceTareas({ estado: 'PENDIENTE', prioridad: 'URGENTE' }),
                  },
                  {
                    clave: 'revision',
                    titulo: 'Por revisar',
                    tareas: tablero.datos.alertas.porRevisar,
                    total: tablero.datos.equipo.porRevisar,
                    vacio: 'No hay trabajos en revisión.',
                    enlace: '/por-revisar',
                  },
                ]}
              />
            </Panel>
            {publicaciones.length > 0 ? (
              <PanelTareasAbiertas abiertas={tablero.datos.abiertas} enlaceTareas={enlaceTareas} />
            ) : null}
            </div>

            {modulos.length === 0 ? null : (
              <Panel titulo="Pendientes por módulo" descripcion="Resumen de obligaciones, documentos y proyectos.">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[36rem] text-left text-sm">
                    <thead className="border-b border-borde text-xs tracking-wide text-apagado uppercase">
                      <tr>
                        <th scope="col" className="py-2.5 pr-4 font-semibold">
                          Módulo
                        </th>
                        <th scope="col" className="py-2.5 pr-4 text-right font-semibold">
                          Pendiente
                        </th>
                        <th scope="col" className="py-2.5 pr-4 text-right font-semibold">
                          Vencido
                        </th>
                        <th scope="col" className="py-2.5 pr-4 text-right font-semibold">
                          Hecho
                        </th>
                        <th scope="col" className="py-2.5 font-semibold">
                          <span className="sr-only">Ir</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-borde">
                      {modulos.map((fila) => (
                        <tr key={fila.modulo} className="transition-colors hover:bg-fondo/70">
                          <th scope="row" className="py-3 pr-4 font-medium text-tinta">
                            {fila.modulo}
                          </th>
                          <td className="py-3 pr-4 text-right">
                            {fila.etiquetaPendiente === '' ? (
                              <span className="text-apagado">—</span>
                            ) : (
                              <>
                                <span className="font-semibold tabular-nums">{fila.pendiente}</span>
                                <span className="block text-xs text-apagado">{fila.etiquetaPendiente}</span>
                              </>
                            )}
                          </td>
                          <td className={cn('py-3 pr-4 text-right font-semibold tabular-nums', fila.vencido > 0 ? 'text-rojo' : 'text-tinta')}>
                            {fila.vencido}
                          </td>
                          <td className="py-3 pr-4 text-right">
                            {fila.hecho === null ? (
                              <span className="text-apagado">—</span>
                            ) : (
                              <>
                                <span className="font-semibold text-verde-oscuro tabular-nums">{fila.hecho}</span>
                                <span className="block text-xs text-apagado">{fila.etiquetaHecho}</span>
                              </>
                            )}
                          </td>
                          <td className="py-3 text-right">
                            <Link href={fila.enlace} className="inline-flex items-center gap-1 text-sm font-semibold text-marino-claro hover:underline">
                              Ver
                              <ArrowUpRight aria-hidden="true" className="size-3.5" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            )}

            {(tributario?.ok === true && tributario.datos.proximas.length > 0) ||
            (proyectos?.ok === true && proyectos.datos.conDificultades.length > 0) ? (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                {tributario?.ok === true && tributario.datos.proximas.length > 0 ? (
                  <Panel titulo="Próximos vencimientos tributarios" descripcion="Los próximos 7 días.">
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-borde">
                        {tributario.datos.proximas.map((obligacion) => (
                          <tr key={obligacion.id} className="transition-colors hover:bg-fondo/70">
                            <td className="max-w-0 py-2.5 pr-3">
                              <Link href={`/obligaciones/${obligacion.id}`} className="block truncate font-medium text-marino hover:underline">
                                {obligacion.tipoObligacion.codigo} · {obligacion.cliente.razonSocial}
                              </Link>
                            </td>
                            <td className={cn('py-2.5 text-right text-xs font-semibold whitespace-nowrap', obligacion.vencida ? 'text-rojo' : 'text-apagado')}>
                              {obligacion.vencida ? 'Venció' : 'Vence'} {formatearFecha(obligacion.fechaVencimiento)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Panel>
                ) : null}
                {proyectos?.ok === true && proyectos.datos.conDificultades.length > 0 ? (
                  <Panel titulo="Proyectos con dificultades">
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-borde">
                        {proyectos.datos.conDificultades.map((proyecto) => (
                          <tr key={proyecto.id} className="transition-colors hover:bg-fondo/70">
                            <td className="py-2.5 pr-3">
                              <Link href={`/proyectos/${proyecto.id}`} className="font-semibold text-marino hover:underline">
                                {proyecto.codigo} · {proyecto.nombre}
                              </Link>
                              <span className="block text-xs text-rojo">{proyecto.detalleDificultad}</span>
                            </td>
                            <td className="py-2.5 text-right text-xs whitespace-nowrap text-apagado">
                              {proyecto.responsable.nombre}
                              <span className="block">
                                {String(proyecto.avance)} % · entrega {formatearFecha(proyecto.fechaEntrega)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Panel>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
