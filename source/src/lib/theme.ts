const paint = (dark: boolean) => {
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#050706" : "#eef1ef");
};
export const toggleTheme = () => {
  const dark = !document.documentElement.classList.contains("dark");
  paint(dark);
  try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
};
