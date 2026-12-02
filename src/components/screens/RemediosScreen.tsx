"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { useReadyApp } from "@/components/AppData";
import { useConfirm } from "@/components/Confirm";
import { Avatar, BottleIcon, CalendarIcon, EditIcon, Mascot, PlusIcon, TrashIcon } from "@/components/Art";
import { whenText } from "@/components/AsNeeded";
import { ChildFilter } from "@/components/ChildFilter";
import { ScreenHeader } from "@/components/ScreenHeader";
import { fmtDate } from "@/lib/format";
import { formatClock, lastDoseAt, previewDay, repeatsDaily, treatmentEnded } from "@/lib/schedule";
import type { Medication } from "@/lib/types";

/** "10:00", "10:00 e 22:00" ou "06:00, 14:00 e 22:00". */
function listTimes(med: Medication): string {
  const first = new Date(med.firstDoseAt);
  const times = previewDay(first.getHours() * 60 + first.getMinutes(), med.intervalMinutes)
    .map((d) => d.minuteOfDay)
    .sort((a, b) => a - b)
    .map(formatClock);
  return times.length <= 1 ? times.join("") : `${times.slice(0, -1).join(", ")} e ${times[times.length - 1]}`;
}

export function RemediosScreen() {
  const { state, now, actions } = useReadyApp();
  const confirm = useConfirm();
  const [filter, setFilter] = useState<number | null>(null);

  // Tratamentos que já terminaram saem da lista principal e vão para "Já terminaram", no fim.
  const visibleKids = useMemo(() => state.children.filter((k) => filter === null || k.id === filter), [state, filter]);
  const ended = useMemo(
    () =>
      state.medications
        .filter((m) => treatmentEnded(m, now) && visibleKids.some((k) => k.id === m.childId))
        .sort((a, b) => lastDoseAt(b.firstDoseAt, b.intervalMinutes, b.days) - lastDoseAt(a.firstDoseAt, a.intervalMinutes, a.days)),
    [state, visibleKids, now],
  );

  const groups = useMemo(
    () =>
      visibleKids
        .map((child) => ({
          child,
          meds: state.medications
            .filter((m) => m.childId === child.id && !treatmentEnded(m, now))
            .sort((a, b) => b.createdAt - a.createdAt),
          prn: state.asNeeded.filter((m) => m.childId === child.id).sort((a, b) => b.createdAt - a.createdAt),
        }))
        .filter((g) => g.meds.length > 0 || g.prn.length > 0),
    [state, visibleKids, now],
  );

  async function onRemove(id: number, name: string) {
    const ok = await confirm({
      title: `Remover ${name} da lista?`,
      message: "As próximas doses são canceladas e os avisos param. As doses que já passaram ficam no histórico.",
      confirmLabel: "Remover",
      danger: true,
    });
    if (ok) await actions.deleteMedication(id);
  }

  const empty = state.medications.length === 0 && state.asNeeded.length === 0;

  return (
    <div className="flex flex-col">
      <ScreenHeader title="Remédios" />

      <div className="flex flex-col gap-5">
        <ChildFilter label="Filtrar por criança:" kids={state.children} value={filter} onChange={setFilter} />

        {empty && (
          <section className="card flex flex-col items-center gap-3 p-6 text-center">
            <Mascot size={150} />
            <p className="text-ink-soft">Nenhum remédio cadastrado ainda.</p>
          </section>
        )}

        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          {groups.map(({ child, meds, prn }) => (
            <li key={child.id} className="card overflow-hidden">
              <div className="flex items-center gap-3 bg-brand-soft px-4 py-2.5">
                <Avatar fill={child.fill} photo={child.photoUrl} size={36} />
                <h2 className="min-w-0 break-words text-xl font-extrabold">{child.name}</h2>
              </div>
              <div className="flex flex-col px-4">
                {meds.map((med, i) => {
                  const end = lastDoseAt(med.firstDoseAt, med.intervalMinutes, med.days);
                  return (
                    <Fragment key={med.id}>
                      {i > 0 && <hr className="border-dashed border-line" />}
                      <div className="flex flex-col gap-2.5 py-3.5">
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 text-cta">
                            <BottleIcon size={24} />
                          </span>
                          <div className="min-w-0">
                            <h3 className="break-words text-lg font-extrabold leading-tight">{med.name}</h3>
                            {med.doseText && <p className="text-sm text-ink-soft">Dose prescrita: {med.doseText}</p>}
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 text-ink-soft">
                            <CalendarIcon size={24} />
                          </span>
                          <div className="min-w-0 text-[15px] leading-snug">
                            <p>
                              <b>Horários:</b> {listTimes(med)}
                              {!repeatsDaily(med.intervalMinutes) && (
                                <span className="text-ink-soft"> (mudam a cada dia)</span>
                              )}
                            </p>
                            <p>
                              <b>Duração:</b> por {med.days} {med.days === 1 ? "dia" : "dias"}
                              <span className="text-ink-soft">
                                {" "}
                                · {fmtDate(med.firstDoseAt)} a {fmtDate(end)}
                              </span>
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <Link href={`/remedios/${med.id}`} className="btn btn-outline h-10 text-[15px]">
                            <EditIcon /> Editar
                          </Link>
                          <button onClick={() => onRemove(med.id, med.name)} className="btn btn-danger h-10 text-[15px]">
                            <TrashIcon /> Remover
                          </button>
                        </div>
                      </div>
                    </Fragment>
                  );
                })}
                {prn.map((med, i) => (
                  <Fragment key={`prn-${med.id}`}>
                    {(meds.length > 0 || i > 0) && <hr className="border-dashed border-line" />}
                    <div className="flex flex-col gap-2.5 py-3.5">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 text-cta">
                          <BottleIcon size={24} />
                        </span>
                        <div className="min-w-0">
                          <h3 className="break-words text-lg font-extrabold leading-tight">
                            {med.name}{" "}
                            <span className="ml-1 whitespace-nowrap rounded-full bg-sun/40 px-2 py-0.5 align-middle text-xs font-extrabold">
                              se necessário
                            </span>
                          </h3>
                          <p className="text-sm text-ink-soft">Dose prescrita: {med.doseText}</p>
                        </div>
                      </div>
                      {med.instructions && (
                        <p className="rounded-xl bg-brand-soft px-3 py-2 text-[15px] leading-snug">
                          <b>Orientação:</b> {med.instructions}
                        </p>
                      )}
                      <p className="text-[15px] text-ink-soft">
                        {med.lastGivenAt ? `Última dose: ${whenText(med.lastGivenAt, now)}` : "Nenhuma dose registrada ainda."}
                      </p>
                      <Link href={`/remedios/${med.id}/dose`} className="btn btn-primary h-11 text-[15px]">
                        <PlusIcon size={20} /> Registrar dose
                      </Link>
                      <div className="grid grid-cols-2 gap-2.5">
                        <Link href={`/remedios/${med.id}`} className="btn btn-outline h-10 text-[15px]">
                          <EditIcon /> Editar
                        </Link>
                        <button onClick={() => onRemove(med.id, med.name)} className="btn btn-danger h-10 text-[15px]">
                          <TrashIcon /> Remover
                        </button>
                      </div>
                    </div>
                  </Fragment>
                ))}
              </div>
            </li>
          ))}
        </ul>

        {groups.length === 0 && !empty && ended.length > 0 && (
          <p className="card p-4 text-center text-ink-soft">Nenhum remédio em uso agora.</p>
        )}

        {ended.length > 0 && (
          <details className="card group overflow-hidden">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3.5 text-lg font-extrabold [&::-webkit-details-marker]:hidden">
              <span className="flex-1">Já terminaram ({ended.length})</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-ink-soft transition-transform group-open:rotate-180" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </summary>
            <ul className="flex flex-col px-4 pb-2">
              {ended.map((med) => {
                const child = state.children.find((k) => k.id === med.childId);
                const end = lastDoseAt(med.firstDoseAt, med.intervalMinutes, med.days);
                return (
                  <li key={med.id} className="flex items-center gap-3 border-t border-dashed border-line py-3">
                    {child && <Avatar fill={child.fill} photo={child.photoUrl} size={36} />}
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-extrabold leading-tight">{med.name}</p>
                      <p className="text-sm text-ink-soft">
                        {child ? `${child.name} · ` : ""}
                        {fmtDate(med.firstDoseAt)} a {fmtDate(end)}
                      </p>
                    </div>
                    <Link href={`/remedios/${med.id}`} aria-label={`Editar ${med.name}`} className="btn btn-outline size-10 shrink-0 p-0">
                      <EditIcon />
                    </Link>
                    <button onClick={() => onRemove(med.id, med.name)} aria-label={`Remover ${med.name}`} className="btn btn-danger size-10 shrink-0 p-0">
                      <TrashIcon />
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
        )}

        <Link
          href="/novo"
          className="btn btn-brand sticky bottom-[calc(84px+env(safe-area-inset-bottom,0px)+0.75rem)] h-14 text-lg shadow-[0_8px_20px_-8px_rgb(15_110_108/0.7)] lg:static lg:self-start lg:px-8"
        >
          <PlusIcon size={22} /> Adicionar remédio
        </Link>
      </div>
    </div>
  );
}
