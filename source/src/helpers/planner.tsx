import { config } from "../lib/config";
export namespace planner {
  export type Attachment = { id: string; name: string; type: string; size: number };
  export type Rate = { id: string; rate: number; date: string };
  export type Account = { owner?: string; dueDay: number | null; currency: string; id: string; name: string; type: string; initial: number; color: string; archived: boolean };
  export type Category = { id: string; name: string; grp: string; nature: string; color: string; archived: boolean };
  export type Import = { id: string; accountId: string; file: string; added: number; matched: number; paid: number; records: string[]; links: string[]; planned: { id: string; nextDate: string; remaining: number | null; active: boolean }[]; undone: boolean; createdAt: string };
  export type Rec = { owner?: string; neutral: boolean; bankRef: string; rate: number | null; attachments: Attachment[]; id: string; accountId: string; categoryId: string | null; amount: number; date: string; payee: string; note: string; labels: string[]; transferId: string | null; source: string; voided: boolean };
  export type Budget = { image?: string; owner?: string; id: string; name: string; period: string; amount: number; categoryIds: string[]; accountIds: string[]; labels: string[]; archived: boolean };
  export type Planned = { image?: string; owner?: string; split?: string; note: string; check: boolean; id: string; name: string; amount: number; accountId: string | null; categoryId: string | null; nextDate: string; frequency: string; remaining: number | null; active: boolean };
  export type MoneyGoal = { image?: string; moves?: { date: string; value: number }[]; owner?: string; perMonth?: number; priority?: string; link?: string; from?: string | null; id: string; kind: string; name: string; target: number; current: number; due: string | null; note: string; closed: boolean };
  export type Plan = { image?: string; owner?: string; repeat: string; priority: string; time: string; goal: number; done: number; unit: string; nextId: string; id: string; parentId: string | null; title: string; horizon: string; due: string; area: string; status: string; progress: number; notes: string; reschedules: number; createdAt: string };
  export type PlanLog = { planId: string; at: string; event: string };
  export type MapNode = { id: string; parent: string | null; x: number; y: number; text: string; kind: string; status: string; note: string; discarded: boolean; collapsed: boolean; chance: number | null; planId: string | null };
  export type MapLink = { from: string; to: string };
  export type LifeMap = { id: string; title: string; nodes: MapNode[]; links: MapLink[]; archived: boolean; updatedAt: string };
  export type Event = { id: string; title: string; date: string; time: string; kind: string; owner?: string; yearly: boolean; note: string; end?: string; days?: string[]; image?: string };
  export type Habit = { owner?: string; id: string; name: string; archived: boolean };
  export type Review = { horizon: string; period: string; good: string; improve: string; next: string; wheel: Record<string, number> };
  export type Item = { id: string; kind: string; name: string; note: string; price: number; until: string | null; done: boolean; archived: boolean; attachments: Attachment[]; createdAt: string };
  export type Prefs = { nameA?: string; nameB?: string; colorA?: string; colorB?: string; avatarA?: string; avatarB?: string; cushion: number; gross?: number; margin?: number; saved?: number };
  export type Data = { items: Item[]; prefs: Prefs;
    accounts: Account[]; categories: Category[]; records: Rec[]; budgets: Budget[]; planned: Planned[]; moneyGoals: MoneyGoal[];
    plans: Plan[]; planLog: PlanLog[]; maps: LifeMap[]; imports: Import[]; rates: Rate[]; habits: Habit[]; events: Event[]; tasks: import("./tasks").Task[]; taskLogs: import("./tasks").TaskLog[]; habitLogs: { habitId: string; day: string; photo?: Attachment }[]; reviews: Review[];
  };

  export const areas = ["Pessoal", "Saúde", "Finanças", "Carreira", "Estudos", "Relacionamentos", "Família", "Lazer"];
  export const horizons = [
    { id: "day", label: "Dia" }, { id: "week", label: "Semana" }, { id: "month", label: "Mês" }, { id: "year", label: "Ano" }, { id: "decade", label: "10 anos" },
  ];

  export const currencies = ["BRL", "USD", "EUR", "GBP", "ARS", "PYG", "UYU", "CLP", "MXN", "CAD", "AUD", "CHF", "JPY", "CNY"];
  export const money = (v: number, currency = "BRL") => config().hide ? "R$ ••••" : new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(v);
  export const num = (s: string) => {
    const t = s.replace(/[R$\s]/g, "");
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  };

  const pad = (n: number) => String(n).padStart(2, "0");
  export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  export const today = () => iso(new Date());
  const parse = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  export const br = (s: string) => s.split("-").reverse().join("/");
  export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  export const addMonths = (s: string, n: number) => {
    const d = parse(s);
    const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
    return iso(new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last)));
  };
  export const step = (s: string, horizon: string, n: number) =>
    horizon === "day" ? addDays(s, n) : horizon === "week" ? addDays(s, 7 * n) : horizon === "month" ? addMonths(s, n) : horizon === "year" ? addMonths(s, 12 * n) : addMonths(s, 120 * n);

  export const nextDue = (p: { nextDate: string; frequency: string }, n = 1) =>
    p.frequency === "week" ? addDays(p.nextDate, 7 * n) : p.frequency === "fortnight" ? addDays(p.nextDate, 14 * n) : p.frequency === "month" ? addMonths(p.nextDate, n) : p.frequency === "year" ? addMonths(p.nextDate, 12 * n) : p.nextDate;

  export type Due = { plan: Planned | null; card: Account | null; name: string; date: string; amount: number; brl: number; first: boolean; left: number | null };
  const dayOfMonth = (ref: string, day: number) => {
    const [y, m] = ref.split("-").map(Number);
    return iso(new Date(y, m - 1, Math.min(day, new Date(y, m, 0).getDate())));
  };
  export const nextDay = (day: number, from = today()) => (dayOfMonth(from, day) >= from ? dayOfMonth(from, day) : dayOfMonth(addMonths(from.slice(0, 8) + "01", 1), day));

  /** cada vencimento até a data: contas agendadas (as atrasadas entram) e faturas de cartão */
  export function dues(d: Data, until: string, start = today()): Due[] {
    const out: Due[] = [];
    for (const p of d.planned) {
      if (!p.active) continue;
      const times = p.frequency === "once" ? 1 : p.remaining ?? 2000;
      for (let n = 0; n < times; n++) {
        const date = n === 0 ? p.nextDate : nextDue(p, n);
        if (date > until) break;
        out.push({ plan: p, card: null, name: p.name, date, amount: p.amount, brl: p.amount * rateOf(d, currencyOf(d, p.accountId)), first: n === 0, left: p.remaining === null ? null : p.remaining - n });
      }
    }
    for (const a of d.accounts) {
      if (a.archived || a.type !== "cartao") continue;
      const owed = balance(d, a);
      const day = a.dueDay ?? 10;
      let date = nextDay(day, start);
      if (owed < 0 && date <= until) out.push({ plan: null, card: a, name: `Fatura ${a.name.replace(/\s*\(fatura\)/i, "")}`, date, amount: owed, brl: owed * rateOf(d, a.currency), first: true, left: null });
      // cobranças futuras no cartão (assinaturas) caem na fatura seguinte, não no dia da compra
      const charges = out.filter((x) => x.plan?.accountId === a.id);
      for (const x of charges) { const pay = nextDay(day, addDays(x.date, 1)); x.date = pay; }
    }
    return out.filter((x) => x.date <= until).sort((a, b) => a.date.localeCompare(b.date) || a.amount - b.amount);
  }

  /** quanto de cada envelope (orçamento) ainda deve ser gasto em cada dia */
  export function everyday(d: Data, days: number, start = today()) {
    const perDay = new Array<number>(days + 1).fill(0);
    for (const b of d.budgets) {
      if (b.archived) continue;
      for (let i = 0; i <= days; ) {
        const day = addDays(start, i);
        const p = range(b.period, day);
        const length = Math.round((parse(p.end).getTime() - parse(day).getTime()) / 86_400_000) + 1;
        const full = Math.round((parse(p.end).getTime() - parse(p.start).getTime()) / 86_400_000) + 1;
        // período já em andamento: só o proporcional aos dias que faltam, sem passar do que ainda está no envelope
        const share = (b.amount * length) / full;
        const amount = i === 0 ? Math.min(share, Math.max(0, b.amount - spent(d, b, day))) : share;
        for (let j = i; j < i + length && j <= days; j++) perDay[j] += amount / length;
        i += length;
      }
    }
    return perDay;
  }

  export type Extra = { date: string; amount: number; accountId: string };
  /** saldo dia a dia: o que há nas contas, menos o que vence, mais o que entra */
  export function forecast(d: Data, days: number, options: { start?: string; daily?: boolean; extra?: Extra[] } = {}) {
    const start = options.start ?? today();
    const end = addDays(start, days);
    let cash = 0, card = 0;
    for (const a of d.accounts) {
      if (a.archived) continue;
      const v = balance(d, a) * rateOf(d, a.currency);
      if (a.type === "cartao") card += v; else if (!/reserva/i.test(a.name)) cash += v;
    }
    const list = dues(d, end, start);
    for (const x of options.extra ?? []) {
      const acc = d.accounts.find((a) => a.id === x.accountId);
      const date = acc?.type === "cartao" ? nextDay(acc.dueDay ?? 10, addDays(x.date, 1)) : x.date;
      if (date <= end) list.push({ plan: null, card: null, name: "Esta compra", date, amount: -x.amount, brl: -x.amount * rateOf(d, acc?.currency ?? "BRL"), first: false, left: null });
    }
    const spend = options.daily === false ? new Array<number>(days + 1).fill(0) : everyday(d, days, start);
    const toPay = -list.reduce((s, x) => s + Math.min(0, x.brl), 0);
    const toGet = list.reduce((s, x) => s + Math.max(0, x.brl), 0);
    let running = cash;
    const series = Array.from({ length: days + 1 }, (_, i) => {
      const day = addDays(start, i);
      const items = list.filter((x) => (x.date < start ? start : x.date) === day);
      running += items.reduce((s, x) => s + x.brl, 0) - spend[i];
      return { day, value: Math.round(running * 100) / 100, items };
    });
    const low = series.reduce((m, x) => (x.value < m.value ? x : m), series[0]);
    return { end, cash, card, toPay, toGet, everyday: spend.reduce((s, x) => s + x, 0), left: series[days].value, series, low, list };
  }

  /** próxima entrada de dinheiro agendada */
  export const payday = (d: Data, from = today()) => {
    const incomes = d.planned.filter((p) => p.active && p.amount > 0);
    // reembolso e rateio pequenos não são "o dia em que entra dinheiro"
    const big = Math.max(0, ...incomes.map((p) => p.amount)) * 0.2;
    return incomes.filter((p) => p.amount >= big && p.nextDate > from).map((p) => p.nextDate).sort()[0] ?? addDays(from, 30);
  };

  /** parcela fixa (Tabela Price). i = juros ao mês em fração */
  export const pmt = (principal: number, i: number, n: number) => (i > 0 ? (principal * i) / (1 - (1 + i) ** -n) : principal / n);
  export const monthlyRate = (yearly: number) => (1 + yearly / 100) ** (1 / 12) - 1;

  export function loan(principal: number, i: number, n: number, system: "price" | "sac") {
    if (system === "price") {
      const first = pmt(principal, i, n);
      return { first, last: first, total: first * n, interest: first * n - principal };
    }
    const amort = principal / n;
    const interest = (i * principal * (n + 1)) / 2;
    return { first: amort + principal * i, last: amort * (1 + i), total: principal + interest, interest };
  }
  /** maior valor financiável para uma primeira parcela */
  export const maxLoan = (payment: number, i: number, n: number, system: "price" | "sac") =>
    payment <= 0 ? 0 : system === "sac" ? payment / (1 / n + i) : i > 0 ? (payment * (1 - (1 + i) ** -n)) / i : payment * n;

  /** o que sobra por mês daqui a k meses: recebimentos − contas que ainda existirem − envelopes */
  /** um mês "normal": k = 0 é o mês que vem. Só conta o que já começou e ainda não terminou naquele mês. */
  /** o que as reservas pedem num mês (AAAA-MM): só as que já começaram, não venceram e não encheram */
  export const held = (d: Data, ym: string) => d.moneyGoals.filter((g) => !g.closed && g.kind === "goal" && g.current < (g.target || Infinity)
    && (!g.from || g.from.slice(0, 7) <= ym) && (!g.due || g.due.slice(0, 7) >= ym)).reduce((t, g) => t + (g.perMonth ?? 0), 0);

  /** o mês como ele vai ser: conta cada vencimento que cai nele (psicóloga 2 ou 3 vezes, parcela só enquanto existe) */
  export function surplus(d: Data, k = 0) {
    let income = 0, bills = 0;
    const { start, end } = range("month", addMonths(today().slice(0, 8) + "01", k + 1));
    for (const p of d.planned) {
      // conta única paga por uma reserva já entra na reserva
      if (!p.active || (p.frequency === "once" && (p as Planned & { reserved?: boolean }).reserved)) continue;
      const times = p.frequency === "once" ? 1 : p.remaining ?? 2000;
      for (let n = 0; n < times; n++) {
        const date = n ? nextDue(p, n) : p.nextDate;
        if (date > end) break;
        if (date < start) continue;
        const v = p.amount * rateOf(d, currencyOf(d, p.accountId));
        if (v > 0) income += v; else bills -= v;
      }
    }
    income = Math.round(income * 100) / 100;
    bills = Math.round(bills * 100) / 100;
    const envelopes = d.budgets.filter((b) => !b.archived).reduce((t, b) => t + (b.period === "week" ? (b.amount * 52) / 12 : b.period === "year" ? b.amount / 12 : b.amount), 0);
    return { income, bills, envelopes, value: Math.round((income - bills - envelopes) * 100) / 100 };
  }
  /** meses em que a sobra muda porque alguma parcela acaba */
  export function steps(d: Data, months = 36, start = today()) {
    const free = (k: number) => Math.round((surplus(d, k).value - held(d, addMonths(start.slice(0, 8) + "01", k + 1).slice(0, 7))) * 100) / 100;
    const out = [{ month: start, k: 0, value: free(0), ended: [] as string[] }];
    for (let k = 1; k <= months; k++) {
      const value = free(k);
      if (Math.abs(value - out[out.length - 1].value) < 0.01) continue;
      const before = range("month", addMonths(start.slice(0, 8) + "01", k));
      const ended = d.planned.filter((p) => p.active && p.remaining !== null && p.remaining > 0 && p.frequency !== "once" && nextDue(p, p.remaining - 1) >= before.start && nextDue(p, p.remaining - 1) <= before.end).map((p) => p.name);
      out.push({ month: addMonths(start.slice(0, 8) + "01", k + 1), k, value, ended });
    }
    return out;
  }
  export const monthsToSave = (missing: number, perMonthValue: number) => (missing <= 0 ? 0 : perMonthValue > 0 ? Math.ceil(missing / perMonthValue) : null);

  export function canBuy(d: Data, buy: { amount: number; parts: number; date: string; accountId: string; rate?: number }) {
    const part = Math.round(pmt(buy.amount, buy.parts > 1 ? buy.rate ?? 0 : 0, buy.parts) * 100) / 100;
    const total = buy.parts > 1 && buy.rate ? part * buy.parts : buy.amount;
    const days = Math.min(730, Math.max(90, buy.parts * 31 + 45));
    const extra = Array.from({ length: buy.parts }, (_, i) => ({ date: addMonths(buy.date, i), amount: i === buy.parts - 1 ? total - part * (buy.parts - 1) : part, accountId: buy.accountId }));
    const before = forecast(d, days);
    const after = forecast(d, days, { extra });
    const cushion = d.prefs.cushion;
    const verdict = after.low.value >= cushion ? "yes" : after.low.value >= 0 ? "tight" : "no";
    // primeiro dia em que a compra à vista caberia sem furar o colchão
    let when: string | null = null;
    if (verdict !== "yes" && buy.parts === 1) {
      for (let i = 0; i < before.series.length; i++) {
        if (before.series.slice(i).every((x) => x.value - buy.amount >= cushion)) { when = before.series[i].day; break; }
      }
    }
    return { part, total, before, after, verdict: verdict as "yes" | "tight" | "no", when };
  }

  export function range(horizon: string, ref: string) {
    const d = parse(ref);
    const y = d.getFullYear();
    const m = d.getMonth();
    if (horizon === "day") return { start: ref, end: ref, label: d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) };
    if (horizon === "week") {
      const start = addDays(ref, -((d.getDay() + 6) % 7));
      const end = addDays(start, 6);
      return { start, end, label: `Semana de ${br(start).slice(0, 5)} a ${br(end).slice(0, 5)}` };
    }
    if (horizon === "month") return { start: iso(new Date(y, m, 1)), end: iso(new Date(y, m + 1, 0)), label: d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) };
    if (horizon === "year") return { start: `${y}-01-01`, end: `${y}-12-31`, label: String(y) };
    const base = y - (y % 10);
    return { start: `${base}-01-01`, end: `${base + 9}-12-31`, label: `${base} a ${base + 9}` };
  }

  export const live = (d: Data) => d.records.filter((r) => !r.voided);
  export const balance = (d: Data, a: Account) => Math.round((a.initial + live(d).filter((r) => r.accountId === a.id).reduce((s, r) => s + r.amount, 0)) * 100) / 100;
  export const currencyOf = (d: Data, accountId: string | null) => d.accounts.find((a) => a.id === accountId)?.currency ?? "BRL";
  /** reais por 1 unidade da moeda, pela cotação mais recente */
  export const rateOf = (d: Data, currency: string) => (currency === "BRL" ? 1 : d.rates.find((r) => r.id === currency)?.rate ?? 0);
  /** o lançamento em reais, pela cotação do dia em que foi feito */
  export const inBRL = (d: Data, r: Rec) => { const c = currencyOf(d, r.accountId); return c === "BRL" ? r.amount : r.amount * (r.rate ?? rateOf(d, c)); };
  export const total = (d: Data) => d.accounts.filter((a) => !a.archived).reduce((s, a) => s + balance(d, a) * rateOf(d, a.currency), 0);

  export function flow(d: Data, start: string, end: string) {
    let income = 0;
    let expense = 0;
    for (const r of live(d)) {
      if (r.transferId || r.neutral || r.date < start || r.date > end) continue;
      const v = inBRL(d, r);
      if (v > 0) income += v;
      else expense -= v;
    }
    return { income, expense };
  }

  export function spent(d: Data, b: Budget, ref = today()) {
    const { start, end } = range(b.period, ref);
    const sum = live(d)
      .filter((r) => !r.transferId && !r.neutral && r.date >= start && r.date <= end)
      .filter((r) => !b.categoryIds.length || (r.categoryId && b.categoryIds.includes(r.categoryId)))
      .filter((r) => !b.accountIds.length || b.accountIds.includes(r.accountId))
      .filter((r) => !b.labels.length || r.labels.some((l) => b.labels.includes(l)))
      .reduce((s, r) => s - inBRL(d, r), 0);
    return Math.max(0, sum);
  }

  /** quanto uma conta recorrente pesa por mês */
  export const perMonth = (p: Planned) => (p.frequency === "week" ? (p.amount * 52) / 12 : p.frequency === "fortnight" ? (p.amount * 26) / 12 : p.frequency === "month" ? p.amount : p.frequency === "year" ? p.amount / 12 : 0);

  /** gasto real por categoria no período (sem transferências nem ajustes) */
  export function byCategory(d: Data, start: string, end: string) {
    const out = new Map<string, number>();
    for (const r of live(d)) {
      if (r.transferId || r.neutral || r.amount >= 0 || r.date < start || r.date > end) continue;
      const k = r.categoryId ?? "";
      out.set(k, (out.get(k) ?? 0) - inBRL(d, r));
    }
    return out;
  }

  export const unsorted = (d: Data, r: Rec) => !r.voided && !r.transferId && !r.neutral && (!r.categoryId || /sem identifica|categoria a definir|unknown/i.test(`${d.categories.find((c) => c.id === r.categoryId)?.name} ${r.note}`));

  /** o que sobra de verdade até o próximo dinheiro entrar */
  export function free(d: Data, start = today()) {
    const until = payday(d, start);
    const days = Math.max(0, Math.round((parse(until).getTime() - parse(start).getTime()) / 86_400_000) - 1);
    const f = forecast(d, days, { start });
    const bills = f.toPay;
    const envelopes = f.everyday;
    const value = f.cash + f.toGet - bills - envelopes - d.prefs.cushion;
    const limit = f.cash + f.toGet - bills - d.prefs.cushion;
    return { until, days: days + 1, cash: f.cash, toGet: f.toGet, bills, envelopes, cushion: d.prefs.cushion, value: Math.round(value * 100) / 100, limit: Math.round(limit * 100) / 100 };
  }

  const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  /** "42,90 mercado itau ontem" or "+1500 salario" */
  export function quick(d: Data, text: string) {
    const m = text.match(/([+-])?\s*(?:R\$\s*)?(\d[\d.]*(?:,\d{1,2})?)/);
    if (!m) return null;
    const value = num(m[2]);
    if (!value) return null;
    let rest = text.replace(m[0], " ").trim();
    let date = today();
    if (/\bontem\b/i.test(rest)) { date = addDays(date, -1); rest = rest.replace(/\bontem\b/i, ""); }
    const words = plain(rest);
    const accounts = d.accounts.filter((a) => !a.archived);
    const account = accounts.find((a) => words.includes(plain(a.name))) ?? accounts.find((a) => plain(a.name).includes("itau")) ?? accounts[0];
    if (!account) return null;
    const known = live(d).filter((r) => r.categoryId && r.payee).find((r) => words.includes(plain(r.payee)));
    const category = d.categories.find((c) => words.includes(plain(c.name)))?.id ?? known?.categoryId ?? null;
    return { accountId: account.id, categoryId: category, amount: m[1] === "+" ? value : -value, date, note: rest.replace(/\s+/g, " ").trim() };
  }
}
