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

/**
 * Camada de acesso aos dados do usuário logado.
 * React.cache evita buscar o perfil mais de uma vez na mesma requisição.
 * Quem chamar precisa estar dentro de um <Suspense> (lê cookies).
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;

  if (!claims?.sub) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("name, role")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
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
