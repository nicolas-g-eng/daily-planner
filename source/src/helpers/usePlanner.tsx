import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { act, getSnapshot, subscribe } from "../lib/store";
import type { InputType, SaveEntity } from "../lib/actions";

const run = (input: InputType) => act(input).catch((e: Error) => { toast.error(e.message); throw e; });
/* o que some da tela ao tocar sempre pode voltar */
const removing: Partial<Record<SaveEntity, string>> = { habits: "archived", budgets: "archived", items: "archived", moneyGoals: "archived", events: "archived", planned: "active", plans: "archived", tasks: "archived", accounts: "archived", records: "voided" };
const save = (entity: SaveEntity, values: Record<string, unknown>, id?: string) => {
  const flag = removing[entity];
  const gone = flag && (flag === "active" ? values.active === false : values[flag] === true || (entity === "moneyGoals" && values.closed === true));
  const data = getSnapshot().data;
  const before = gone && id ? (data?.[entity as "habits"] as { id: string }[] | undefined)?.find((x) => x.id === id) as Record<string, unknown> | undefined : undefined;
  return run({ op: "save", entity, values, id }).then((r) => {
    if (before) {
      const back = Object.fromEntries(Object.keys(values).map((k) => [k, before[k] ?? (k === "active" ? true : false)]));
      toast.success(`${String(before.name || before.title || before.payee || before.note || "Item")}: ${values[flag!] === false && flag === "active" || values[flag!] === true ? "excluído" : "feito"}.`, { duration: 8000, action: { label: "Desfazer", onClick: () => void run({ op: "save", entity, values: back, id }).catch(() => {}) } });
    }
    return r;
  });
};

export function usePlanner() {
  const { data, error, status, remote } = useSyncExternalStore(subscribe, getSnapshot);
  return { data, error, status, remote, act: run, save };
}
