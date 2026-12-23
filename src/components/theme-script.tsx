/*
 * Tema de cores (escuro ou claro), escolhido no Perfil e guardado no aparelho.
 *
 * O script roda no <head>, antes de a página aparecer, para o tema claro não
 * "piscar" escuro ao abrir. Ele também ajusta a cor da barra do navegador e,
 * no iPhone com o app instalado, a cor do texto da barra de status.
 */

export const THEME_STORAGE_KEY = "gradus:tema";

export type ThemeChoice = "escuro" | "claro";

export const THEME_COLORS: Record<ThemeChoice, string> = { escuro: "#171717", claro: "#f1efe8" };

/** Aplica o tema na página. Repetida dentro do script do <head> (sem imports). */
function applyTheme(choice: string) {
  const light = choice === "claro";
  const root = document.documentElement;
  if (light) root.dataset.theme = "light";
  else delete root.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#f1efe8" : "#171717");
  document
    .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
    ?.setAttribute("content", light ? "default" : "black-translucent");
}

export function setTheme(choice: ThemeChoice) {
  try {
    if (choice === "escuro") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Sem armazenamento (modo privado): vale só até fechar a página
  }
  applyTheme(choice);
}

export function readTheme(): ThemeChoice {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === "claro" ? "claro" : "escuro";
  } catch {
    return "escuro";
  }
}

const script = `(function(){try{var c=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(c!=="claro")return;var a=${applyTheme.toString()};a(c);document.addEventListener("DOMContentLoaded",function(){a(c)});}catch(e){}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
