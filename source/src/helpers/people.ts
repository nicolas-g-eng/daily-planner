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

/** "ab" é tudo junto; uma pessoa vê só o que é dela */
export function scope(d: planner.Data, who: Owner): planner.Data {
  const accounts = who === "ab" ? d.accounts : d.accounts.filter((a) => ownerOf(a) === who);
  const ids = new Set(accounts.map((a) => a.id));
  const mine = (x: { owner?: string }) => who === "ab" || ownerOf(x) === who;
  // o envelope de uma pessoa não conta o gasto da outra
  const budgets = d.budgets.filter(mine).map((b) => {
    if (b.accountIds.length || ownerOf(b) === "ab") return b;
    const own = d.accounts.filter((a) => ownerOf(a) === ownerOf(b)).map((a) => a.id);
    return { ...b, accountIds: own.length ? own : ["nenhuma"] };
  });
  return {
    ...d, accounts, budgets,
    records: who === "ab" ? d.records : d.records.filter((r) => ids.has(r.accountId)),
    planned: who === "ab" ? d.planned : d.planned.filter((p) => (p.accountId ? ids.has(p.accountId) : who === "a")),
    moneyGoals: d.moneyGoals.filter(mine),
  };
}
