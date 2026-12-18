"use client";

import { useActionState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { signup, type AuthState } from "../actions";

export function SignupForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(signup, {});

  if (state.message) {
    return (
      <p role="status" className="rounded-xl bg-ink-soft p-4 text-paper ring-1 ring-acid">
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <FormField
        label="Nome"
        name="name"
        autoComplete="name"
        maxLength={60}
        defaultValue={state.values?.name}
        errors={state.fieldErrors?.name}
        className="h-11"
        required
      />
      <FormField
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="voce@email.com"
        defaultValue={state.values?.email}
        errors={state.fieldErrors?.email}
        className="h-11"
        required
      />
      <FormField
        label="Senha"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="Mínimo de 8 caracteres"
        errors={state.fieldErrors?.password}
        className="h-11"
        required
      />
      <FormField
        label="Confirmar senha"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        errors={state.fieldErrors?.confirmPassword}
        className="h-11"
        required
      />
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Criando conta…" : "Criar conta"}
      </Button>
    </form>
  );
}
