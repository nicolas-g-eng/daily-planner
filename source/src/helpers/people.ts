/* Duas pessoas e o casal: quem usa este aparelho, de quem é cada coisa e o recorte dos dados. */
import { useSyncExternalStore } from "react";
import type { planner } from "./planner";

export type Person = "a" | "b";
export type Owner = Person | "ab";

const listeners = new Set<() => void>();
const read = () => { try { return localStorage.getItem("nk-eu"); } catch { return null; } };
let current: string | null = read();
export const setMe = (p: Person) => { current = p; try { localStorage.setItem("nk-eu", p); } catch { /* sem armazenamento: vale até fechar */ } listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
/** escolhido = null enquanto ninguém disse quem usa o aparelho */
export const useMe = () => {
  const chosen = useSyncExternalStore(subscribe, () => current) as Person | null;
  return { me: chosen ?? "a", chosen };
};

export const personName = (d: planner.Data | undefined, p: Owner) => p === "ab" ? "Casal" : (p === "a" ? d?.prefs.nameA || "Pessoa 1" : d?.prefs.nameB || "Pessoa 2");
export const ownerOptions = (d: planner.Data): [string, string][] => (["a", "b", "ab"] as Owner[]).map((o) => [o, personName(d, o)]);
export const ownerOf = (x: { owner?: string } | undefined | null): Owner => (x?.owner as Owner) || "a";
export const accountOwner = (d: planner.Data, id: string | null) => ownerOf(d.accounts.find((a) => a.id === id));

/** quem fez: o nome marcado no lançamento; o que é antigo vale o dono da conta */
export const whoOf = (d: planner.Data, x: { owner?: string; accountId: string | null }): Owner => (x.owner as Owner) || accountOwner(d, x.accountId);

/** "ab" é tudo junto; uma pessoa vê só o que ela fez. A conta é uma só, então o saldo continua o mesmo. */
export function scope(d: planner.Data, who: Owner): planner.Data {
  if (who === "ab") return d;
  const mine = (x: { owner?: string }) => ownerOf(x) === who;
  const records = d.records.filter((r) => whoOf(d, r) === who);
  // o que as outras pessoas fizeram entra no saldo inicial, para o saldo da conta não mudar
  const others = new Map<string, number>();
  for (const r of d.records) if (!r.voided && whoOf(d, r) !== who) others.set(r.accountId, (others.get(r.accountId) ?? 0) + r.amount);
  return {
    ...d, records,
    accounts: d.accounts.map((a) => ({ ...a, initial: a.initial + (others.get(a.id) ?? 0) })),
    budgets: d.budgets.filter(mine),
    planned: d.planned.filter((p) => whoOf(d, p) === who),
    moneyGoals: d.moneyGoals.filter(mine),
  };
}
