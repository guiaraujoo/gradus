import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
};

export type SessionUser = Pick<CurrentUser, "id" | "email">;

/**
 * Usuário logado, só com o que vem do token (id e e-mail): não consulta o
 * banco. Use para filtrar dados por usuário, que é o caso da maioria das
 * consultas. Assim elas começam já, sem esperar a leitura do perfil.
 * React.cache evita validar o token mais de uma vez na mesma requisição.
 * Quem chamar precisa estar dentro de um <Suspense> (lê cookies).
 */
export const getSessionUser = cache(async (): Promise<SessionUser> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;

  if (!claims?.sub) {
    redirect("/login");
  }

  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" };
});

/** Usuário logado com nome e papel (consulta o perfil). */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const { id, email } = await getSessionUser();
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("name, role").eq("id", id).maybeSingle();

  return {
    id,
    email,
    name: profile?.name ?? "",
    role: profile?.role === "admin" ? "admin" : "user",
  };
});

/** Use em páginas da área administrativa. */
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (user.role !== "admin") {
    redirect("/inicio");
  }
  return user;
}
