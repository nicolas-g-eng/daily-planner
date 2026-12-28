/* "pagar multa sexta" vira o título "pagar multa" com a data da sexta. */
import { planner } from "./planner";

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const week = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const months = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function when(text: string, today = planner.today()): { date: string; title: string } | null {
  const flat = plain(text);
  const day = new Date(`${today}T12:00:00`).getDay();
  const year = Number(today.slice(0, 4));
  const pad = (n: number) => String(n).padStart(2, "0");
  const rules: [RegExp, (m: RegExpExecArray) => string | null][] = [
    [/\bdepois de amanha\b/, () => planner.addDays(today, 2)],
    [/\bamanha\b/, () => planner.addDays(today, 1)],
    [/\bhoje\b/, () => today],
    [/\bsemana que vem\b/, () => planner.addDays(today, 7)],
    [/\bmes que vem\b/, () => planner.addMonths(today, 1)],
    [/\b(?:ate o )?fim do mes\b/, () => planner.range("month", today).end],
    [/\b(?:ate o )?fim do ano\b/, () => `${year}-12-31`],
    [/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/, (m) => {
      const d = Number(m[1]), mo = Number(m[2]);
      if (d < 1 || d > 31 || mo < 1 || mo > 12) return null;
      const iso = `${m[3] ?? year}-${pad(mo)}-${pad(d)}`;
      return !m[3] && iso < today ? `${year + 1}-${pad(mo)}-${pad(d)}` : iso;
    }],
    [/\bdia (\d{1,2})\b/, (m) => (Number(m[1]) >= 1 && Number(m[1]) <= 31 ? planner.nextDay(Number(m[1]), today) : null)],
    [new RegExp(`\\b(?:ate|em) (${months.join("|")})\\b`), (m) => {
      const mo = months.indexOf(m[1]) + 1;
      const y = mo < Number(today.slice(5, 7)) ? year + 1 : year;
      return planner.range("month", `${y}-${pad(mo)}-01`).end;
    }],
    [new RegExp(`\\b(?:n[ao] |ate )?(${week.join("|")})(?:-feira)?\\b`), (m) => planner.addDays(today, ((week.indexOf(m[1]) - day + 7) % 7) || 7)],
  ];
  for (const [re, make] of rules) {
    const m = re.exec(flat);
    const date = m && make(m);
    if (!m || !date) continue;
    // o texto sem acento tem o mesmo tamanho do original
    const title = (text.normalize("NFC").slice(0, m.index) + text.normalize("NFC").slice(m.index + m[0].length)).replace(/\s+/g, " ").trim();
    return { date, title: title || text.trim() };
  }
  return null;
}

/** em que horizonte um prazo cai */
export const horizonFor = (due: string, today = planner.today()) => {
  const days = (Date.parse(due) - Date.parse(today)) / 864e5;
  return days <= 1 ? "day" : days <= 7 ? "week" : days <= 45 ? "month" : days <= 400 ? "year" : "decade";
};
