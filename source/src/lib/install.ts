let event: any = null;
const watchers = new Set<() => void>();
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); event = e; watchers.forEach((w) => w()); });
addEventListener("appinstalled", () => { event = null; watchers.forEach((w) => w()); });
export const installer = {
  ready: () => !!event,
  watch: (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; },
  run: async () => { await event?.prompt(); event = null; watchers.forEach((w) => w()); },
};
