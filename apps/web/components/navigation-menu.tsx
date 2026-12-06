'use client';

import { cn } from '@sige/ui/cn';
import {
  Activity,
  BadgeDollarSign,
  Bell,
  Building2,
  CalendarRange,
  ChartColumn,
  ChevronDown,
  CircleUserRound,
  ClipboardCheck,
  ClipboardList,
  Copy,
  FileCheck2,
  Files,
  FileSpreadsheet,
  FolderKanban,
  FolderOpen,
  FolderTree,
  History,
  House,
  IdCard,
  Landmark,
  ListChecks,
  ListTree,
  type LucideIcon,
  ReceiptText,
  Repeat,
  ScrollText,
  ShieldCheck,
  Tags,
  TrendingUp,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useId, useState } from 'react';
import type { GrupoNavegacion, IconoNavegacion } from '@/lib/navigation';

const ICONOS: Record<IconoNavegacion, LucideIcon> = {
  inicio: House,
  cuenta: CircleUserRound,
  'mi-trabajo': ClipboardCheck,
  tareas: ListChecks,
  notificaciones: Bell,
  historial: History,
  'por-revisar': FileCheck2,
  reportes: ChartColumn,
  obligaciones: Landmark,
  cronograma: CalendarRange,
  'tipos-obligacion': ClipboardList,
  documentos: FolderOpen,
  workspace: FolderTree,
  'tipos-documento': Files,
  recurrentes: Repeat,
  plantillas: Copy,
  'reporte-clientes': FileSpreadsheet,
  procesos: Activity,
  proyectos: FolderKanban,
  ingresos: BadgeDollarSign,
  egresos: ReceiptText,
  'reportes-financieros': TrendingUp,
  'catalogos-financieros': Tags,
  clientes: Building2,
  personal: IdCard,
  usuarios: Users,
  roles: ShieldCheck,
  catalogos: ListTree,
  auditoria: ScrollText,
};

interface PropiedadesMenu {
  grupos: GrupoNavegacion[];
}

const CLAVE_GRUPOS = 'sige_menu_grupos';

function esActivo(rutaActual: string, ruta: string): boolean {
  return rutaActual === ruta || rutaActual.startsWith(`${ruta}/`);
}

function leerGuardados(): Record<string, boolean> {
  try {
    const crudo = window.localStorage.getItem(CLAVE_GRUPOS);
    const datos: unknown = crudo === null ? null : JSON.parse(crudo);

    if (typeof datos !== 'object' || datos === null || Array.isArray(datos)) {
      return {};
    }

    return Object.fromEntries(
      Object.entries(datos).filter((entrada): entrada is [string, boolean] => typeof entrada[1] === 'boolean'),
    );
  } catch {
    return {};
  }
}

function guardar(abiertos: Record<string, boolean>): void {
  try {
    window.localStorage.setItem(CLAVE_GRUPOS, JSON.stringify(abiertos));
  } catch {
    return;
  }
}

export function MenuNavegacion({ grupos }: PropiedadesMenu): ReactNode {
  const rutaActual = usePathname();
  const idBase = useId();
  const grupoActivo = grupos.find((grupo) => grupo.elementos.some((elemento) => esActivo(rutaActual, elemento.ruta)))?.titulo ?? null;
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>(() => (grupoActivo === null ? {} : { [grupoActivo]: true }));

  useEffect(() => {
    setAbiertos((actuales) => ({ ...actuales, ...leerGuardados() }));
  }, []);

  useEffect(() => {
    if (grupoActivo !== null) {
      setAbiertos((actuales) => (actuales[grupoActivo] === true ? actuales : { ...actuales, [grupoActivo]: true }));
    }
  }, [grupoActivo]);

  const alternar = (titulo: string): void => {
    setAbiertos((actuales) => {
      const siguientes = { ...actuales, [titulo]: actuales[titulo] !== true };
      guardar(siguientes);
      return siguientes;
    });
  };

  return (
    <nav aria-label="Navegación principal" className="flex flex-col gap-2 px-3 py-4">
      {grupos.map((grupo, indice) => {
        const abierto = abiertos[grupo.titulo] === true;
        const contieneActivo = grupo.titulo === grupoActivo;
        const idLista = `${idBase}-grupo-${String(indice)}`;

        return (
          <div key={grupo.titulo} className="flex flex-col">
            <button
              type="button"
              aria-expanded={abierto}
              aria-controls={idLista}
              onClick={() => {
                alternar(grupo.titulo);
              }}
              className={cn(
                'group flex min-h-10 items-center gap-2 rounded-md px-3 text-xs font-semibold tracking-wider uppercase transition-colors hover:bg-white/5 hover:text-white',
                contieneActivo && !abierto ? 'text-dorado' : 'text-white/55',
              )}
            >
              <span className="flex-1 text-left">{grupo.titulo}</span>
              {abierto ? null : (
                <span className="rounded-full bg-white/10 px-1.5 text-[0.65rem] font-bold tracking-normal text-white/70 tabular-nums">
                  {grupo.elementos.length}
                </span>
              )}
              <ChevronDown
                aria-hidden="true"
                className={cn('size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none', abierto ? 'rotate-0' : '-rotate-90')}
              />
            </button>
            <div
              id={idLista}
              inert={!abierto}
              className={cn(
                'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
                abierto ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
              )}
            >
              <div className="flex min-h-0 flex-col gap-1 overflow-hidden pt-1">
                {grupo.elementos.map((elemento) => {
                  const Icono = ICONOS[elemento.icono];
                  const activo = esActivo(rutaActual, elemento.ruta);

                  return (
                    <Link
                      key={elemento.ruta}
                      href={elemento.ruta}
                      aria-current={activo ? 'page' : undefined}
                      className={cn(
                        'flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white',
                        activo && 'bg-white/10 text-white shadow-[inset_3px_0_0_var(--color-dorado)]',
                      )}
                    >
                      <Icono aria-hidden="true" className="size-5 shrink-0" />
                      {elemento.etiqueta}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
