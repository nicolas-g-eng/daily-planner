/* Preferências deste aparelho: aparência, privacidade e o que aparece em cada tela. */
import { useSyncExternalStore } from "react";

export const sections = { juntos: "Contador e próximas datas", mes: "Resumo do mês", planos: "Nossos planos", metas: "Nossas metas", hoje: "Para resolver hoje", receber: "A receber", contas: "Contas e livre para gastar", pagar: "A pagar", habitos: "Hábitos de hoje" } as const;
export type Section = keyof typeof sections;
export const accents = { verde: "Verde", azul: "Azul", roxo: "Roxo", rosa: "Rosa", ambar: "Âmbar" } as const;

export type Config = {
  theme: "dark" | "light" | "auto"; accent: keyof typeof accents; blind: boolean; size: "normal" | "grande" | "maior"; compact: boolean;
  hide: boolean; order: Section[]; off: Section[]; start: string; habits: boolean; receive: string; money: "simples" | "completo";
};
const base: Config = { theme: "dark", accent: "verde", blind: false, size: "normal", compact: false, hide: false, order: Object.keys(sections) as Section[], off: [], start: "/", habits: true, receive: "30", money: "simples" };

const load = (): Config => {
  try {
    const saved = JSON.parse(localStorage.getItem("nk-cfg") || "{}");
    const theme = saved.theme ?? (localStorage.getItem("theme") === "light" ? "light" : "dark");
    const known = Object.keys(sections) as Section[];
    const order = [...known.filter((k) => k === "juntos" && !saved.order?.includes(k)), ...((saved.order as Section[]) ?? []).filter((k) => known.includes(k)), ...known.filter((k) => k !== "juntos" && !saved.order?.includes(k))];
    return { ...base, ...saved, theme, order };
  } catch { return base; }
};

let current = load();
const listeners = new Set<() => void>();
const system = matchMedia("(prefers-color-scheme: light)");

function apply() {
  const dark = current.theme === "dark" || (current.theme === "auto" && !system.matches);
  const html = document.documentElement;
  html.classList.toggle("dark", dark);
  html.dataset.accent = current.accent;
  html.dataset.size = current.size;
  html.toggleAttribute("data-blind", current.blind);
  html.toggleAttribute("data-compact", current.compact);
  document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", dark ? "dark light" : "light");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#060a08" : "#eef1ef");
  // o index.html lê esta chave antes de carregar o app, para não piscar
  try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch { /* segue sem guardar */ }
}
apply();
system.addEventListener("change", apply);

export const config = () => current;
export const setConfig = (change: Partial<Config>) => {
  current = { ...current, ...change };
  try { localStorage.setItem("nk-cfg", JSON.stringify(current)); } catch { /* vale até fechar */ }
  apply();
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
export const useConfig = () => useSyncExternalStore(subscribe, config);
