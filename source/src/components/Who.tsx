/* Primeira abertura em cada aparelho: de quem ele é. */
import React from "react";
import { Dialog, DialogContent } from "./Dialog";
import { usePlanner } from "../helpers/usePlanner";
import { useMe, setMe, personName } from "../helpers/people";
import s from "./Shell.module.css";
import { Avatar } from "./Couple";

export const Who = () => {
  const { data } = usePlanner();
  const { chosen } = useMe();
  return (
    <Dialog open={!chosen && !!data?.prefs.nameB} onOpenChange={(o) => !o && setMe("a")}>
      <DialogContent>
        <h2 style={{ marginTop: 0 }}>Quem está usando este aparelho?</h2>
        <p className={s.muted}>Dá para trocar depois em Ajustes.</p>
        <div className={s.tools}>{(["a", "b"] as const).map((p) => <button key={p} className={`${s.btn} ${s.main_btn}`} onClick={() => setMe(p)}><Avatar who={p} size={22} />{personName(data, p)}</button>)}</div>
      </DialogContent>
    </Dialog>
  );
};
