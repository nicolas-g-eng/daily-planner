/* Confete ao concluir: sai do botão marcado, sem biblioteca, e se apaga sozinho. */
export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const colors = ["var(--person-a, #2f6bff)", "var(--person-b, #ff3b5c)", "var(--primary)", "#ffc83d", "#ffffff"];

export function celebrate(from: HTMLElement) {
  if (calm()) return;
  navigator.vibrate?.(25);
  const box = from.getBoundingClientRect();
  const x = box.left + box.width / 2, y = box.top + box.height / 2;
  for (let i = 0; i < 36; i++) {
    const bit = document.createElement("i");
    const size = 5 + Math.random() * 5;
    bit.setAttribute("aria-hidden", "true");
    Object.assign(bit.style, { position: "fixed", left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${i % 3 ? size * 0.5 : size}px`, borderRadius: i % 3 ? "1px" : "50%", background: colors[i % colors.length], pointerEvents: "none", zIndex: "9999" });
    document.body.appendChild(bit);
    // abre em leque para cima e para a direita (o botão fica na borda esquerda) e cai
    const angle = -Math.PI * (0.02 + Math.random() * 0.82);
    const reach = 50 + Math.random() * 110;
    const dx = Math.cos(angle) * reach, dy = Math.sin(angle) * reach;
    const spin = Math.random() * 720 - 360;
    bit.animate([
      { transform: "translate(-50%, -50%)", opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx * 1.15}px, ${dy + 90}px) rotate(${spin}deg)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 400, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" }).onfinish = () => bit.remove();
  }
}
