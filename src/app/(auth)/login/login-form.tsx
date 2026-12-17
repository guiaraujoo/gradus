"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { login, type AuthState } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, {});
  const next = useSearchParams().get("next") ?? "/inicio";

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <FormField
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="voce@email.com"
        defaultValue={state.values?.email}
        errors={state.fieldErrors?.email}
        required
      />
      <FormField
        label="Senha"
        name="password"
        type="password"
        autoComplete="current-password"
        errors={state.fieldErrors?.password}
        required
      />
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
