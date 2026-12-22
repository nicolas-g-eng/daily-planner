import React, { useState } from "react";
import { Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./Dialog";
import { attach, openAttachment } from "../lib/store";
import { accept } from "../lib/files";
import type { planner } from "../helpers/planner";
import s from "./Shell.module.css";
import f from "./Attachments.module.css";

export const Viewer = ({ items }: { items: planner.Attachment[] }) => {
  const [open, setOpen] = useState<{ name: string; type: string; url: string } | null>(null);
  const show = async (a: planner.Attachment) => {
    try { setOpen({ name: a.name, type: a.type, url: URL.createObjectURL(await openAttachment(a)) }); }
    catch (e) { toast.error((e as Error).message); }
  };
  const close = () => { if (open) URL.revokeObjectURL(open.url); setOpen(null); };
  return (
    <>
      {items.map((a, i) => <button type="button" key={a.id} className={s.btn} onClick={() => void show(a)} aria-label={`Ver anexo ${a.name}`}><Paperclip size={13} /> {i + 1}</button>)}
      <Dialog open={!!open} onOpenChange={(o) => !o && close()}>
        {open && (
          <DialogContent>
            <DialogHeader><DialogTitle>Comprovante</DialogTitle></DialogHeader>
            {open.type.startsWith("image/") && <img className={f.image} src={open.url} alt={open.name} />}
            <a className={`${s.btn} ${f.save}`} href={open.url} download={open.name}>Baixar {open.name}</a>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
};

export const AttachField = ({ value, onChange }: { value: planner.Attachment[]; onChange: (v: planner.Attachment[]) => void }) => {
  const [busy, setBusy] = useState(false);
  const add = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    const next = [...value];
    for (const file of Array.from(list)) {
      try { next.push(await attach(file)); } catch (e) { toast.error((e as Error).message); }
    }
    onChange(next);
    setBusy(false);
  };
  return (
    <span className={f.list}>
      {value.map((a) => (
        <span key={a.id} className={f.item}>
          <Paperclip size={13} /><span className={s.grow}>{a.name}</span>
          <button type="button" className={s.icon} aria-label={`Tirar ${a.name} deste lançamento`} onClick={() => onChange(value.filter((x) => x.id !== a.id))}><X size={14} /></button>
        </span>
      ))}
      <label className={s.btn}>{busy ? "Preparando..." : "Foto ou PDF"}<input type="file" accept={accept} multiple hidden onChange={(e) => { void add(e.target.files); e.target.value = ""; }} /></label>
    </span>
  );
};
