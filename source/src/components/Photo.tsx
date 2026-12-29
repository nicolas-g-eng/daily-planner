/* Foto é sempre opcional: sem foto, não ocupa lugar nenhum. */
import React from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { shrink } from "../lib/image";
import s from "./Shell.module.css";
import p from "./Photo.module.css";

export const Pic = ({ src, className = "" }: { src?: string; className?: string }) => (src ? <img src={src} alt="" className={`${p.pic} ${className}`} /> : null);

export const PhotoField = ({ value, onChange, label = "Foto", preview = true }: { value?: string; onChange: (v: string) => void; label?: string; preview?: boolean }) => (
  <span className={p.field}>
    {preview && <Pic src={value} />}
    <span className={p.row}>
      <label className={s.btn}><ImagePlus size={15} /> {value ? "Trocar foto" : label}<input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) shrink(f).then(onChange).catch(() => toast.error("Não consegui abrir essa imagem.")); }} /></label>
      {value && <button type="button" className={s.btn} onClick={() => onChange("")}><X size={15} /> Tirar foto</button>}
    </span>
  </span>
);
