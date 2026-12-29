/* A cara do app: duas pessoas. Cada uma tem a sua cor e a sua inicial, o casal são as duas juntas. */
import React from "react";
import { usePlanner } from "../helpers/usePlanner";
import { personName, type Owner, type Person } from "../helpers/people";
import k from "./Couple.module.css";

/** o símbolo do app: um coração com a linha de um gráfico subindo */
export const Rings = ({ size = 34 }: { size?: number }) => (
  <svg width={size * 0.85} height={size * 0.85} viewBox="92 108 328 310" aria-hidden="true">
    <path d="M256 418C170 358 92 288 92 204c0-55 42-96 93-96 31 0 56 15 71 40 15-25 40-40 71-40 51 0 93 41 93 96 0 84-78 154-164 214z" fill="var(--person-b)" />
    <path d="M92 204c0-55 42-96 93-96 31 0 56 15 71 40 15-25 40-40 71-40 51 0 93 41 93 92L322 268l-62-48-134 103C105 285 92 246 92 204z" fill="var(--person-a)" />
    <path d="M110 336l150-116 62 48 110-68" fill="none" stroke="var(--background)" strokeWidth="30" strokeLinejoin="round" />
  </svg>
);

export const Avatar = ({ who, size = 28 }: { who: Person; size?: number }) => {
  const { data } = usePlanner();
  const pick = data?.prefs[who === "a" ? "avatarA" : "avatarB"] ?? "";
  const initial = data?.prefs[who === "a" ? "nameA" : "nameB"]?.[0] ?? (who === "a" ? "1" : "2");
  const image = pick.startsWith("data:");
  return (
    <span className={`${k.avatar} ${who === "b" ? k.b : k.a}`} style={{ width: size, height: size, fontSize: size * (pick ? 0.62 : 0.46) }} aria-hidden="true">
      {image ? <img src={pick} alt="" /> : pick || initial}
    </span>
  );
};
export const Faces = ({ who, size }: { who: Owner; size?: number }) =>
  who === "ab" ? <span className={k.duo}><Avatar who="a" size={size} /><Avatar who="b" size={size} /></span> : <Avatar who={who} size={size} />;

/** escolha entre um, outro e os dois */
export const Who3 = ({ value, onChange, label, order = ["ab", "a", "b"], names }: { value: Owner; onChange: (o: Owner) => void; label: string; order?: Owner[]; names?: Partial<Record<Owner, string>> }) => {
  const { data } = usePlanner();
  return (
    <div className={k.seg} role="group" aria-label={label}>
      {order.map((o) => <button type="button" key={o} aria-pressed={value === o} className={value === o ? `${k.on} ${k[`on_${o}`]}` : ""} onClick={() => onChange(o)}><Faces who={o} size={22} /><span>{names?.[o] ?? personName(data, o)}</span></button>)}
    </div>
  );
};
