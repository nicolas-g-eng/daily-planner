/* Tudo que tem data, num lugar só: o que foi marcado no calendário, aniversários, planos, metas e dinheiro. */
import { planner } from "./planner";
import { personName, ownerOf, type Owner } from "./people";

export const kinds = {
  namoro: ["Nosso aniversário", "❤"], mes: ["Mesversário", "♡"], niver: ["Aniversário", "🎂"], compromisso: ["Compromisso", "●"],
  data: ["Data nossa", "★"], plano: ["Plano", "◎"], meta: ["Meta e compra", "◆"], receber: ["A receber", "↓"], pagar: ["A pagar", "↑"], feriado: ["Feriado", "⚑"],
} as const;
export type Kind = keyof typeof kinds;
export type Mark = { day: string; kind: Kind; title: string; owner: Owner; sub: string; id?: string };

/** o mesmo dia em outro ano; 29/02 cai em 28/02 */
const on = (date: string, year: number) => {
  const md = date.slice(5);
  return md === "02-29" && new Date(year, 1, 29).getMonth() !== 1 ? `${year}-02-28` : `${year}-${md}`;
};
export const between = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

/** há quanto tempo: anos, meses e dias cheios */
export function together(since: string, today: string) {
  let months = (Number(today.slice(0, 4)) - Number(since.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(since.slice(5, 7));
  if (planner.addMonths(since, months) > today) months--;
  months = Math.max(0, months);
  return { years: Math.floor(months / 12), months: months % 12, days: Math.max(0, between(planner.addMonths(since, months), today)), total: Math.max(0, between(since, today)) };
}
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const span = (t: { years: number; months: number; days: number }) =>
  [t.years && plural(t.years, "ano", "anos"), t.months && plural(t.months, "mês", "meses"), t.days && plural(t.days, "dia", "dias")].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " e $1") || "hoje";

export const couple = (d: planner.Data) => d.events.find((e) => e.kind === "namoro");

/* Páscoa (algoritmo de Gauss) e os feriados que saem dela */
const easter = (y: number) => {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((8 * b + 13) / 25) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${y}-${String(Math.floor(n / 31)).padStart(2, "0")}-${String((n % 31) + 1).padStart(2, "0")}`;
};
const holidays = (y: number): [string, string][] => {
  const e = easter(y);
  return [["01-01", "Ano novo"], ["04-21", "Tiradentes"], ["05-01", "Dia do trabalho"], ["06-12", "Dia dos namorados"], ["09-07", "Independência"], ["10-12", "Nossa Senhora Aparecida"], ["11-02", "Finados"], ["11-15", "Proclamação da República"], ["11-20", "Consciência Negra"], ["12-25", "Natal"]]
    .map(([md, n]): [string, string] => [`${y}-${md}`, n])
    .concat([[planner.addDays(e, -47), "Carnaval"], [planner.addDays(e, -2), "Sexta-feira santa"], [e, "Páscoa"], [planner.addDays(e, 60), "Corpus Christi"]]);
};

/** todas as marcas entre duas datas, em ordem */
export function marks(d: planner.Data, from: string, to: string): Mark[] {
  const out: Mark[] = [];
  const add = (m: Mark) => { if (m.day >= from && m.day <= to) out.push(m); };
  const years = Array.from({ length: Number(to.slice(0, 4)) - Number(from.slice(0, 4)) + 1 }, (_, i) => Number(from.slice(0, 4)) + i);

  for (const e of d.events) {
    const base = { id: e.id, owner: ownerOf(e), kind: e.kind as Kind, title: e.title };
    const sub = [e.time, e.note].filter(Boolean).join(" · ");
    if (!e.yearly) {
      const list = e.days?.length ? e.days : [e.date];
      if (!e.days?.length && e.end) for (let d = planner.addDays(e.date, 1); d <= e.end && list.length < 370; d = planner.addDays(d, 1)) list.push(d);
      for (const day of list) add({ ...base, day, sub });
      continue;
    }
    for (const y of years) {
      const n = y - Number(e.date.slice(0, 4));
      if (n < 0) continue;
      add({ ...base, day: on(e.date, y), sub: n === 0 || e.date.startsWith("1904") ? sub : e.kind === "niver" ? `faz ${plural(n, "ano", "anos")}` : e.kind === "namoro" ? `${plural(n, "ano", "anos")} juntos` : sub });
    }
  }
  const love = couple(d);
  if (love) {
    for (let m = from.slice(0, 7) + "-01"; m <= to; m = planner.addMonths(m, 1)) {
      const day = planner.addMonths(love.date, (Number(m.slice(0, 4)) - Number(love.date.slice(0, 4))) * 12 + Number(m.slice(5, 7)) - Number(love.date.slice(5, 7)));
      const t = together(love.date, day);
      if (day > love.date && !(t.months === 0 && t.days === 0)) add({ day, kind: "mes", title: "Mesversário", owner: "ab", sub: `${span(t)} juntos`, id: love.id });
    }
  }
  for (const y of years) for (const [day, title] of holidays(y)) add({ day, kind: "feriado", title, owner: "ab", sub: "" });
  for (const p of d.plans) if (p.status !== "failed") add({ day: p.due, kind: "plano", title: p.title, owner: ownerOf(p), sub: p.status === "done" ? "cumprido ✓" : p.time || "", id: p.id });
  for (const g of d.moneyGoals) if (!g.closed && g.due) add({ day: g.due, kind: "meta", title: g.name, owner: ownerOf(g), sub: g.target > 0 ? `${planner.money(g.current)} de ${planner.money(g.target)}` : "", id: g.id });
  const today = planner.today();
  if (to >= today) for (const x of planner.dues(d, to)) add({ day: x.date, kind: x.amount > 0 ? "receber" : "pagar", title: x.name, owner: x.plan ? ownerOf(d.accounts.find((a) => a.id === x.plan!.accountId)) : "a", sub: planner.money(Math.abs(x.amount), x.card?.currency ?? planner.currencyOf(d, x.plan?.accountId ?? null)), id: x.plan?.id });
  const rank = Object.keys(kinds);
  return out.sort((a, b) => a.day.localeCompare(b.day) || rank.indexOf(a.kind) - rank.indexOf(b.kind));
}
