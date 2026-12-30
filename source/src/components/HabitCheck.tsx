/* Um toque num hábito: desmarca direto; para marcar, pede a foto e comemora. */
import React, { useRef, useState } from "react";
import { celebrate } from "../helpers/celebrate";
import type { planner } from "../helpers/planner";
import { useProof } from "./Proof";

type Props = { name: string; on: boolean; toggle: (photo?: planner.Attachment) => Promise<unknown>; className: (on: boolean, popping: boolean) => string; label?: string; children: (on: boolean) => React.ReactNode };

export function HabitCheck({ name, on, toggle, className, label, children }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const [popping, setPopping] = useState(false);
  const proof = useProof(name, async (photo) => {
    await toggle(photo).catch(() => {});
    if (!button.current) return;
    celebrate(button.current);
    setPopping(true);
    setTimeout(() => setPopping(false), 900);
  });
  return (
    <>
      <button ref={button} type="button" className={className(on, popping)} aria-pressed={on} aria-label={label} onClick={() => (on ? void toggle().catch(() => {}) : proof.open())}>{children(on)}</button>
      {proof.element}
    </>
  );
}
