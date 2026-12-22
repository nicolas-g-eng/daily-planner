import React, { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { Sun, Target, Network, Wallet, Repeat, Settings, Cloud, CloudOff, RefreshCw, CloudAlert, Plus } from "lucide-react";
import { Toaster } from "sonner";
import s from "./Shell.module.css";
import { usePlanner } from "../helpers/usePlanner";
import { toggleTheme } from "../lib/theme";
import { Palette } from "./Palette";

const links = [["/", "Hoje", Sun], ["/planos", "Planos", Target], ["/financas", "Finanças", Wallet], ["/mapas", "Mapas", Network], ["/habitos", "Hábitos", Repeat]] as const;

const Logo = () => (
  <svg viewBox="0 0 48 48" className={s.logo} role="img" aria-label="N">
    <path d="M12 38V10L36 38V10" />
    <circle cx="12" cy="38" r="4" /><circle cx="12" cy="10" r="4" /><circle cx="36" cy="38" r="4" /><circle cx="36" cy="10" r="4" />
  </svg>
);

const icons = { off: CloudOff, ok: Cloud, syncing: RefreshCw, pending: RefreshCw, error: CloudAlert };

export const Shell = ({ children }: { children: React.ReactNode }) => {
  const { status } = usePlanner();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const State = icons[status.state];
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } };
    addEventListener("keydown", key);
    // atalho do ícone instalado: abre direto o lançamento rápido
    if (location.hash.includes("novo=1")) { setOpen(true); navigate("/", { replace: true }); }
    return () => removeEventListener("keydown", key);
  }, []);
  return (
    <div className={s.shell}>
      <aside className={s.side}>
        <div className={s.brand}><Logo /><b>Daily Planner</b></div>
        <nav className={s.nav}>
          <button className={s.add} onClick={() => setOpen(true)} aria-label="Adicionar ou buscar"><Plus size={20} /><span>Adicionar</span><kbd><span>Ctrl K</span></kbd></button>
          {links.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `${s.link} ${isActive ? s.active : ""} ${to === "/habitos" ? s.secondary_link : ""}`}><Icon size={19} /><span>{label}</span></NavLink>
          ))}
          <NavLink to="/ajustes" className={({ isActive }) => `${s.link} ${isActive ? s.active : ""} ${s.secondary_link}`}><Settings size={19} /><span>Ajustes</span></NavLink>
        </nav>
        <div className={s.foot}>
          <NavLink to="/ajustes" className={`${s.state} ${status.state === "error" ? s.bad : ""}`}><State size={14} /> {status.message}</NavLink>
          <button className={s.theme} onClick={toggleTheme}>Alternar claro e escuro</button>
        </div>
      </aside>
      <main className={s.main}>
        <div className={s.top}>
          <NavLink to="/habitos" className={s.icon} aria-label="Hábitos"><Repeat size={19} /></NavLink>
          <NavLink to="/ajustes" className={s.icon} aria-label={`Ajustes. ${status.message}`}><Settings size={19} /></NavLink>
        </div>
        {children}
      </main>
      <Palette open={open} close={() => setOpen(false)} />
      <Toaster theme={document.documentElement.classList.contains("dark") ? "dark" : "light"} position="top-center" richColors />
    </div>
  );
};
