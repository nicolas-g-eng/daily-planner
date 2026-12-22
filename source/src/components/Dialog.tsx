import React, { useEffect, useRef } from "react";
import s from "./Dialog.module.css";

export const Dialog = ({ open, onOpenChange, children }: { open: boolean; onOpenChange: (o: boolean) => void; children: React.ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open && !ref.current?.open) ref.current?.showModal(); }, [open]);
  if (!open) return null;
  return (
    <dialog ref={ref} className={s.dialog} onClose={() => onOpenChange(false)}>
      <button type="button" className={s.close} aria-label="Fechar" onClick={() => onOpenChange(false)}>✕</button>
      {children}
    </dialog>
  );
};
export const DialogContent = ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={`${s.content} ${className ?? ""}`}>{children}</div>;
export const DialogHeader = ({ children }: { children: React.ReactNode }) => <header className={s.header}>{children}</header>;
export const DialogTitle = ({ children }: { children: React.ReactNode }) => <h2 className={s.title}>{children}</h2>;
