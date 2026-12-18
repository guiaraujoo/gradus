import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/password-input";

type FormFieldProps = ComponentProps<"input"> & {
  label: string;
  name: string;
  errors?: string[];
};

export function FormField({ label, name, errors, ...props }: FormFieldProps) {
  const errorId = `${name}-error`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      {props.type === "password" ? (
        <PasswordInput
          id={name}
          name={name}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={errors?.length ? errorId : undefined}
          {...props}
        />
      ) : (
        <Input
          id={name}
          name={name}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={errors?.length ? errorId : undefined}
          {...props}
        />
      )}
      {errors?.length ? (
        <p id={errorId} className="text-sm text-danger">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}
