import { planner } from "../helpers/planner";
import { ownerOptions } from "../helpers/people";
import { areas, repeats, type Task } from "../helpers/tasks";
import type { FormSpec } from "../components/FormDialog";
import type { Api } from "./forms";

export function taskForm({ data, save }: Api, task?: Task, preset: Record<string, unknown> = {}): FormSpec {
  return {
    title: task ? "Editar tarefa" : "Nova tarefa",
    fields: [
      { name: "title", label: "O que precisa ser feito", placeholder: "Lavar o carro, pagar a luz..." },
      { name: "owner", label: "De quem é", type: "select", options: ownerOptions(data) },
      { name: "due", label: "Prazo", type: "date", date: "future", optional: true, quick: [[planner.today(), "Hoje"], [planner.addDays(planner.today(), 1), "Amanhã"], [planner.addDays(planner.today(), 7), "Em 7 dias"]] },
      { name: "repeat", label: "Repete?", type: "select", optional: true, options: repeats },
      { name: "area", label: "Área", type: "select", options: areas.map((a): [string, string] => [a, a]) },
      { name: "priority", label: "Importância", type: "select", options: [["normal", "Normal"], ["high", "Urgente"]] },
      { name: "note", label: "Observação", optional: true, more: true },
      { name: "image", label: "Foto", type: "image", optional: true, more: true },
    ],
    initial: task ? { ...task } : { area: "Casa", priority: "normal", repeat: "", due: planner.today(), ...preset },
    remove: task ? () => save("tasks", { archived: true }, task.id) : undefined,
    onSubmit: (v) => save("tasks", { ...v, due: v.due || (v.repeat ? planner.today() : "") }, task?.id),
  };
}
