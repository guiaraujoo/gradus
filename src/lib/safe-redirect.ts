/**
 * Aceita só caminhos internos ("/inicio", "/perfil?aviso=email") para o
 * parâmetro ?next=. Recusa "//site.com", "/\site.com" e URLs completas, que
 * o navegador trataria como outro site (redirecionamento aberto).
 */
export function safeNextPath(value: unknown, fallback = "/inicio") {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  // Barras invertidas e caracteres de controle viram "/" ou somem no navegador
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return fallback;
  try {
    const base = "http://gradus.local";
    const url = new URL(value, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
