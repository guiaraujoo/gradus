"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { CATEGORY_VALUES } from "@/lib/catalog";
import {
  ImageValidationError,
  imageFileFrom,
  removeCatalogImage,
  uploadCatalogImage,
  type CatalogFolder,
} from "@/lib/catalog-images";
import { createClient } from "@/lib/supabase/server";

/*
 * Server Actions da área administrativa (F14).
 * Toda ação chama requireAdmin() antes de qualquer coisa; o RLS do banco
 * repete a checagem, então nem uma chamada direta à API passa.
 */

export type AdminFormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Valores enviados, para o formulário não ser limpo após um erro. */
  values?: Record<string, string>;
};

const idSchema = z.uuid("Identificador inválido.");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .transform((value) => value || null);

const exerciseSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do exercício.").max(80, "Use no máximo 80 caracteres."),
  category: z.enum(CATEGORY_VALUES, { error: "Escolha uma categoria." }),
  muscleGroupId: z.coerce
    .number({ error: "Escolha o grupo muscular." })
    .int()
    .positive("Escolha o grupo muscular."),
  machineId: z
    .string()
    .transform((value) => value || null)
    .pipe(idSchema.nullable()),
  description: optionalText(500),
});

const machineSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da máquina.").max(80, "Use no máximo 80 caracteres."),
  description: optionalText(300),
});

// Códigos de erro do PostgreSQL
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

/** O catálogo aparece para todos os usuários: atualiza toda a área logada. */
function refreshCatalog() {
  revalidatePath("/(app)", "layout");
}

function fieldsFrom(formData: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((key) => [key, String(formData.get(key) ?? "")]));
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

type ImageChange =
  | { ok: true; /** undefined = foto não mudou */ imagePath?: string | null; uploaded: string | null }
  | { ok: false; state: Pick<AdminFormState, "error" | "fieldErrors"> };

/**
 * Lê os campos de foto do formulário ("image" e "removeImage") e, se houver
 * arquivo novo, valida, converte e envia. O banco só é alterado depois.
 */
async function prepareImage(supabase: Supabase, folder: CatalogFolder, ownerId: string, formData: FormData): Promise<ImageChange> {
  const file = imageFileFrom(formData);
  if (!file) {
    return formData.get("removeImage") === "on" ? { ok: true, imagePath: null, uploaded: null } : { ok: true, uploaded: null };
  }
  try {
    const path = await uploadCatalogImage(supabase, folder, ownerId, file);
    return { ok: true, imagePath: path, uploaded: path };
  } catch (error) {
    if (error instanceof ImageValidationError) return { ok: false, state: { fieldErrors: { image: [error.message] } } };
    console.error(error);
    return { ok: false, state: { error: "Não foi possível enviar a foto. Tente novamente." } };
  }
}

async function currentImagePath(supabase: Supabase, table: "exercises" | "machines", id: string) {
  const { data } = await supabase.from(table).select("image_path").eq("id", id).maybeSingle();
  return data?.image_path ?? null;
}

// ---------------------------------------------------------------------------
// Exercícios
// ---------------------------------------------------------------------------

function exerciseRow(data: z.infer<typeof exerciseSchema>) {
  return {
    name: data.name,
    category: data.category,
    muscle_group_id: data.muscleGroupId,
    machine_id: data.machineId,
    description: data.description,
  };
}

const exerciseKeys = ["name", "category", "muscleGroupId", "machineId", "description"];

export async function createExercise(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const values = fieldsFrom(formData, exerciseKeys);
  const parsed = exerciseSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const supabase = await createClient();
  // O id é gerado aqui para a foto já ir para a pasta do exercício.
  const id = crypto.randomUUID();
  const image = await prepareImage(supabase, "exercicios", id, formData);
  if (!image.ok) return { ...image.state, values };

  const { error } = await supabase
    .from("exercises")
    .insert({ id, ...exerciseRow(parsed.data), image_path: image.imagePath ?? null });

  if (error) {
    await removeCatalogImage(supabase, image.uploaded);
    return error.code === UNIQUE_VIOLATION
      ? { fieldErrors: { name: ["Já existe um exercício com esse nome."] }, values }
      : { error: "Não foi possível cadastrar o exercício. Tente novamente.", values };
  }

  refreshCatalog();
  redirect("/admin/exercicios");
}

export async function updateExercise(
  exerciseId: string,
  _prev: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();
  const id = idSchema.parse(exerciseId);
  const values = fieldsFrom(formData, exerciseKeys);
  const parsed = exerciseSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const supabase = await createClient();
  const previousImage = await currentImagePath(supabase, "exercises", id);
  const image = await prepareImage(supabase, "exercicios", id, formData);
  if (!image.ok) return { ...image.state, values };

  const { error } = await supabase
    .from("exercises")
    .update({ ...exerciseRow(parsed.data), ...(image.imagePath !== undefined && { image_path: image.imagePath }) })
    .eq("id", id);

  if (error) {
    await removeCatalogImage(supabase, image.uploaded);
    return error.code === UNIQUE_VIOLATION
      ? { fieldErrors: { name: ["Já existe um exercício com esse nome."] }, values }
      : { error: "Não foi possível salvar as alterações. Tente novamente.", values };
  }

  if (image.imagePath !== undefined) await removeCatalogImage(supabase, previousImage);
  refreshCatalog();
  redirect("/admin/exercicios");
}

/**
 * Exclui o exercício. Se ele já foi usado em treinos ou sessões, o banco
 * impede a exclusão (para não apagar histórico): nesse caso ele é arquivado,
 * some do catálogo dos usuários e continua aparecendo no histórico.
 */
export async function deleteExercise(exerciseId: string) {
  await requireAdmin();
  const id = idSchema.parse(exerciseId);
  const supabase = await createClient();
  const imagePath = await currentImagePath(supabase, "exercises", id);

  const { error } = await supabase.from("exercises").delete().eq("id", id);

  // Arquivado continua com a foto (ainda aparece no histórico e pode voltar).
  if (error?.code === FOREIGN_KEY_VIOLATION) {
    const { error: archiveError } = await supabase
      .from("exercises")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
    if (archiveError) throw new Error(`Erro ao arquivar exercício: ${archiveError.message}`);
    refreshCatalog();
    redirect("/admin/exercicios?aviso=arquivado");
  }

  if (error) throw new Error(`Erro ao excluir exercício: ${error.message}`);

  await removeCatalogImage(supabase, imagePath);
  refreshCatalog();
  redirect("/admin/exercicios?aviso=excluido");
}

export async function restoreExercise(exerciseId: string) {
  await requireAdmin();
  const id = idSchema.parse(exerciseId);
  const supabase = await createClient();

  const { error } = await supabase.from("exercises").update({ archived_at: null }).eq("id", id);
  if (error) throw new Error(`Erro ao reativar exercício: ${error.message}`);

  refreshCatalog();
}

// ---------------------------------------------------------------------------
// Máquinas
// ---------------------------------------------------------------------------

export async function createMachine(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const values = fieldsFrom(formData, ["name", "description"]);
  const parsed = machineSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const supabase = await createClient();
  const id = crypto.randomUUID();
  const image = await prepareImage(supabase, "maquinas", id, formData);
  if (!image.ok) return { ...image.state, values };

  const { error } = await supabase.from("machines").insert({ id, ...parsed.data, image_path: image.imagePath ?? null });

  if (error) {
    await removeCatalogImage(supabase, image.uploaded);
    return error.code === UNIQUE_VIOLATION
      ? { fieldErrors: { name: ["Já existe uma máquina com esse nome."] }, values }
      : { error: "Não foi possível cadastrar a máquina. Tente novamente.", values };
  }

  refreshCatalog();
  redirect("/admin/maquinas");
}

export async function updateMachine(
  machineId: string,
  _prev: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();
  const id = idSchema.parse(machineId);
  const values = fieldsFrom(formData, ["name", "description"]);
  const parsed = machineSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const supabase = await createClient();
  const previousImage = await currentImagePath(supabase, "machines", id);
  const image = await prepareImage(supabase, "maquinas", id, formData);
  if (!image.ok) return { ...image.state, values };

  const { error } = await supabase
    .from("machines")
    .update({ ...parsed.data, ...(image.imagePath !== undefined && { image_path: image.imagePath }) })
    .eq("id", id);

  if (error) {
    await removeCatalogImage(supabase, image.uploaded);
    return error.code === UNIQUE_VIOLATION
      ? { fieldErrors: { name: ["Já existe uma máquina com esse nome."] }, values }
      : { error: "Não foi possível salvar as alterações. Tente novamente.", values };
  }

  if (image.imagePath !== undefined) await removeCatalogImage(supabase, previousImage);
  refreshCatalog();
  redirect("/admin/maquinas");
}

/** Exercícios ligados à máquina continuam existindo, apenas sem máquina. */
export async function deleteMachine(machineId: string) {
  await requireAdmin();
  const id = idSchema.parse(machineId);
  const supabase = await createClient();
  const imagePath = await currentImagePath(supabase, "machines", id);

  const { error } = await supabase.from("machines").delete().eq("id", id);
  if (error) throw new Error(`Erro ao excluir máquina: ${error.message}`);

  await removeCatalogImage(supabase, imagePath);
  refreshCatalog();
  redirect("/admin/maquinas");
}
