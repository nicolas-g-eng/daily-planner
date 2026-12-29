/* O celular fecha o app sozinho quando ele fica em segundo plano: ao voltar, abre na mesma tela e altura. */
const KEY = "nk-onde";
type Spot = { hash: string; y: number; at: number };
const read = (): Spot | null => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
const write = () => { try { localStorage.setItem(KEY, JSON.stringify({ hash: location.hash, y: window.scrollY, at: Date.now() })); } catch { /* só não lembra */ } };

export function resume() {
  const last = read();
  // só quando o app abre na tela inicial: um link direto continua mandando
  const fresh = !location.hash || location.hash === "#/";
  if (last && fresh && Date.now() - last.at < 12 * 3_600_000 && last.hash.startsWith("#/")) {
    history.replaceState(null, "", last.hash);
    let tries = 0;
    const put = () => { window.scrollTo(0, last.y); if (Math.abs(window.scrollY - last.y) > 4 && tries++ < 20) setTimeout(put, 120); };
    if (last.y > 0) setTimeout(put, 150);
  }
  let timer = 0;
  window.addEventListener("scroll", () => { clearTimeout(timer); timer = window.setTimeout(write, 200); }, { passive: true });
  window.addEventListener("hashchange", () => setTimeout(write, 50));
  window.addEventListener("popstate", () => setTimeout(write, 50));
  document.addEventListener("click", () => setTimeout(write, 80), true);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && write());
}
