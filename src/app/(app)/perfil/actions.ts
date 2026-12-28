"use server";

import { createClient as createStatelessClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type ProfileFormState = {
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Valores enviados, para o formulário não ser limpo após um erro (senhas nunca voltam). */
  values?: Record<string, string>;
};

const dataSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe seu nome.")
    .max(60, "Use no máximo 60 caracteres.")
    .transform((value) => value.replace(/\s+/g, " ")),
  weekdays: z.array(z.coerce.number().int().min(0, "Dia inválido.").max(6, "Dia inválido.")).max(7),
});

const emailSchema = z.object({
  email: z.email("Informe um e-mail válido.").trim().toLowerCase(),
  currentPassword: z.string().min(1, "Informe sua senha atual."),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe sua senha atual."),
    password: z.string().min(8, "A nova senha precisa ter pelo menos 8 caracteres.").max(72, "Use no máximo 72 caracteres."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "As senhas não conferem.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.password !== data.currentPassword, {
    message: "A nova senha precisa ser diferente da atual.",
    path: ["password"],
  });

/**
 * Confere a senha atual sem mexer na sessão do navegador: usa um cliente
 * avulso, sem cookies, e encerra só a sessão de teste que ele abriu.
 */
async function passwordMatches(email: string, password: string) {
  const { url, key } = getSupabaseEnv();
  const client = createStatelessClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) return false;
  await client.auth.signOut({ scope: "local" });
  return true;
}

const wrongPassword = { currentPassword: ["Senha atual incorreta."] };

/** Meta de dias de treino por semana (1 a 7) ou null para tirar a meta. */
export async function setWeeklyGoal(days: number | null): Promise<{ ok: boolean }> {
  const parsed = z.int().min(1).max(7).nullable().safeParse(days);
  if (!parsed.success) return { ok: false };
  const user = await getSessionUser();
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ weekly_goal_days: parsed.data }).eq("id", user.id);
  if (error) return { ok: false };
  revalidatePath("/(app)", "layout");
  return { ok: true };
}

/** Nome e dia de referência para a pesagem (F09). */
export async function updateProfileData(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const weekdays = formData.getAll("weekdays").map(String);
  const values = { name: String(formData.get("name") ?? ""), weekdays: weekdays.join(",") };
  const parsed = dataSchema.safeParse({ name: values.name, weekdays });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const user = await getSessionUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ name: parsed.data.name, weigh_in_weekdays: [...new Set(parsed.data.weekdays)].sort() })
    .eq("id", user.id);
  if (error) return { error: "Não foi possível salvar. Tente novamente.", values };

  revalidatePath("/(app)", "layout");
  redirect("/perfil?aviso=dados");
}

/**
 * Troca de e-mail. O Supabase envia um link de confirmação e o e-mail só
 * muda depois que ele for aberto; até lá, o login continua com o atual.
 */
export async function changeEmail(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = emailSchema.safeParse({ ...values, currentPassword: formData.get("currentPassword") ?? "" });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const user = await getSessionUser();
  const { email, currentPassword } = parsed.data;
  if (email === user.email.toLowerCase()) {
    return { fieldErrors: { email: ["Este já é o seu e-mail."] }, values };
  }
  if (!(await passwordMatches(user.email, currentPassword))) return { fieldErrors: wrongPassword, values };

  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.updateUser(
    { email },
    { emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent("/perfil?aviso=email")}` },
  );

  if (error) {
    const messages: Record<string, string> = {
      email_exists: "Já existe uma conta com este e-mail.",
      email_address_invalid: "Este e-mail não pode ser usado.",
      over_email_send_rate_limit: "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
    };
    const message = (error.code && messages[error.code]) ?? "Não foi possível alterar o e-mail. Tente novamente.";
    return error.code === "email_exists" || error.code === "email_address_invalid"
      ? { fieldErrors: { email: [message] }, values }
      : { error: message, values };
  }

  revalidatePath("/(app)", "layout");
  // Sem confirmação de e-mail ligada no Supabase, a troca já vale
  if (data.user?.email?.toLowerCase() === email) redirect("/perfil?aviso=email");
  return {
    message: `Enviamos um link de confirmação para ${email}. Seu e-mail muda assim que você abrir o link.`,
  };
}

/** Troca de senha, pedindo a senha atual. */
export async function changePassword(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const user = await getSessionUser();
  if (!(await passwordMatches(user.email, parsed.data.currentPassword))) return { fieldErrors: wrongPassword };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "weak_password") {
      return { fieldErrors: { password: ["Senha fraca. Misture letras, números e símbolos."] } };
    }
    if (error.code === "same_password") {
      return { fieldErrors: { password: ["A nova senha precisa ser diferente da atual."] } };
    }
    if (error.code === "reauthentication_needed") {
      return { error: "Por segurança, saia e entre de novo na conta antes de trocar a senha." };
    }
    return { error: "Não foi possível alterar a senha. Tente novamente." };
  }

  redirect("/perfil?aviso=senha");
}
