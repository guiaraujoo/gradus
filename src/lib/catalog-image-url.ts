/*
 * URL pública das fotos do catálogo (bucket "catalogo" do Supabase Storage).
 * Funciona no servidor e no navegador: só monta a URL a partir do caminho
 * salvo no banco, sem chamar a API.
 */

export const CATALOG_BUCKET = "catalogo";

export type CatalogImageVariant = "thumb" | "full";

/** Caminho da miniatura: mesmo arquivo com sufixo _thumb. */
export function thumbPathOf(path: string) {
  return path.replace(/\.webp$/, "_thumb.webp");
}

export function catalogImageUrl(path: string, variant: CatalogImageVariant = "full") {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  const file = variant === "thumb" ? thumbPathOf(path) : path;
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/${CATALOG_BUCKET}/${file}`;
}
