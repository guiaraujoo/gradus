import "server-only";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CATALOG_BUCKET, thumbPathOf } from "@/lib/catalog-image-url";
import type { Database } from "@/types/database";

/*
 * Upload das fotos do catálogo.
 *
 * O arquivo enviado nunca vai direto para o Storage: o servidor confere o
 * conteúdo, corrige a orientação, reduz e converte para WebP (sem metadados,
 * o que também remove a localização GPS que fotos de celular carregam).
 * Saem dois arquivos: a foto (até 1200 px) e uma miniatura quadrada de 256 px
 * para as listas, que assim baixam poucos KB por item.
 */

/** Limite do arquivo original. A Vercel aceita no máximo 4,5 MB por requisição. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

const MAX_SIDE = 1200;
const THUMB_SIDE = 256;
/** Recusa imagens gigantes (até ~40 megapixels) antes de decodificar tudo. */
const MAX_INPUT_PIXELS = 40_000_000;

export type CatalogFolder = "exercicios" | "maquinas";

export class ImageValidationError extends Error {}

type Client = SupabaseClient<Database>;

/** Lê o campo de arquivo do formulário. Campo vazio = nenhuma foto nova. */
export function imageFileFrom(formData: FormData, field = "image"): File | null {
  const value = formData.get(field);
  if (!(value instanceof File) || value.size === 0) return null;
  return value;
}

async function toWebp(file: File) {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new ImageValidationError("A foto pode ter no máximo 4 MB.");
  }
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    throw new ImageValidationError("Use uma foto JPG, PNG ou WebP.");
  }

  const input = Buffer.from(await file.arrayBuffer());

  // O tipo informado pelo navegador pode ser falso: confere o conteúdo real.
  let format: string | undefined;
  try {
    ({ format } = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata());
  } catch {
    throw new ImageValidationError("Não foi possível ler a foto. Tente outro arquivo.");
  }
  if (format !== "jpeg" && format !== "png" && format !== "webp") {
    throw new ImageValidationError("Use uma foto JPG, PNG ou WebP.");
  }

  const base = () => sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, animated: false }).rotate();
  try {
    const [full, thumb] = await Promise.all([
      base()
        .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer(),
      base()
        .resize(THUMB_SIDE, THUMB_SIDE, { fit: "cover", position: "attention" })
        .webp({ quality: 75 })
        .toBuffer(),
    ]);
    return { full, thumb };
  } catch {
    throw new ImageValidationError("Não foi possível processar a foto. Tente outro arquivo.");
  }
}

/**
 * Converte e envia a foto. Devolve o caminho salvo no banco.
 * O nome é sempre um UUID novo (nunca o nome do arquivo do usuário): evita
 * caracteres estranhos, colisões e cache de foto antiga.
 * Quem pode enviar é decidido pelo RLS do Storage (só admin).
 */
export async function uploadCatalogImage(supabase: Client, folder: CatalogFolder, ownerId: string, file: File) {
  const { full, thumb } = await toWebp(file);
  const path = `${folder}/${ownerId}/${crypto.randomUUID()}.webp`;
  const storage = supabase.storage.from(CATALOG_BUCKET);
  const options = { contentType: "image/webp", cacheControl: "31536000", upsert: false };

  const { error } = await storage.upload(path, full, options);
  if (error) throw new Error(`Erro ao enviar a foto: ${error.message}`);

  const { error: thumbError } = await storage.upload(thumbPathOf(path), thumb, options);
  if (thumbError) {
    await storage.remove([path]);
    throw new Error(`Erro ao enviar a miniatura: ${thumbError.message}`);
  }
  return path;
}

/** Remove a foto e a miniatura. Falhas aqui não devem travar a ação principal. */
export async function removeCatalogImage(supabase: Client, path: string | null | undefined) {
  if (!path) return;
  const { error } = await supabase.storage.from(CATALOG_BUCKET).remove([path, thumbPathOf(path)]);
  if (error) console.error(`Não foi possível remover a foto ${path}: ${error.message}`);
}
