import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { act, getSnapshot, subscribe } from "../lib/store";
import type { InputType, SaveEntity } from "../lib/actions";

const run = (input: InputType) => act(input).catch((e: Error) => { toast.error(e.message); throw e; });
const save = (entity: SaveEntity, values: Record<string, unknown>, id?: string) => run({ op: "save", entity, values, id });

export function usePlanner() {
  const { data, error, status, remote } = useSyncExternalStore(subscribe, getSnapshot);
  return { data, error, status, remote, act: run, save };
}
