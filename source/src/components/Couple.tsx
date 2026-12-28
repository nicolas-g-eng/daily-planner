/* A cara do app: duas pessoas. Cada uma tem a sua cor e a sua inicial, o casal são as duas juntas. */
import React from "react";
import { usePlanner } from "../helpers/usePlanner";
import { personName, type Owner, type Person } from "../helpers/people";
import k from "./Couple.module.css";

/** duas alianças entrelaçadas */
export const Rings = ({ size = 34 }: { size?: number }) => (
  <svg width={size} height={size * 0.7} viewBox="0 0 60 42" aria-hidden="true" fill="none" strokeWidth="5.5">
    <circle cx="21" cy="21" r="17" stroke="var(--person-a)" />
    <circle cx="39" cy="21" r="17" stroke="var(--person-b)" />
    <path d="M30 6.6a17 17 0 0 1 8 14.4" stroke="var(--person-a)" />
  </svg>
);

export const Avatar = ({ who, size = 28 }: { who: Person; size?: number }) => {
  const { data } = usePlanner();
  return <span className={`${k.avatar} ${who === "b" ? k.b : k.a}`} style={{ width: size, height: size, fontSize: size * 0.46 }} aria-hidden="true">{data?.prefs[who === "a" ? "nameA" : "nameB"]?.[0] ?? (who === "a" ? "1" : "2")}</span>;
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
