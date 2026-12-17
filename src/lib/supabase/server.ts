import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./env";

/**
 * Cliente do Supabase para Server Components, Server Actions e Route Handlers.
 * Crie um novo cliente a cada requisição — nunca compartilhe entre usuários.
 *
 * Com Cache Components, componentes que chamam esta função leem cookies e por
 * isso precisam ficar dentro de um <Suspense>.
 */
export async function createClient() {
  const { url, key } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Chamado a partir de um Server Component, onde não dá para gravar
          // cookies. Tudo bem: o proxy (src/proxy.ts) renova a sessão.
        }
      },
    },
  });
}
