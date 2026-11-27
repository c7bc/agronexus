"use client";

import { type ComponentProps, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { registrationSchema, type RegistrationInput } from "@/lib/registration";
import { useAuthStore } from "@/lib/store";
import { getErrorMessage } from "@/lib/utils";

type FieldProps = ComponentProps<typeof Input> & {
  id: string;
  label: string;
  error?: string;
};

function Field({ id, label, error, ...props }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-gray-800">
        {label}
      </label>
      <Input
        {...props}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && <p id={`${id}-error`} className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export default function CadastroPage() {
  const router = useRouter();
  const createAccount = useAuthStore((state) => state.register);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const { register, handleSubmit, setError, formState } = useForm<RegistrationInput>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      name: "", email: "", phone: "", password: "", confirmPassword: "",
      farmName: "", farmAddress: "", farmArea: "",
    },
  });
  const { errors, isSubmitting } = formState;

  useEffect(() => { checkAuth(); }, [checkAuth]);
  useEffect(() => {
    if (isAuthenticated) router.replace("/dashboard");
  }, [isAuthenticated, router]);

  const submit = handleSubmit(async (data) => {
    try {
      await createAccount({
        name: data.name,
        email: data.email,
        password: data.password,
        phone: data.phone.replace(/\D/g, "") || undefined,
        farm_name: data.farmName,
        farm_address: data.farmAddress || undefined,
        farm_area: data.farmArea ? Number(data.farmArea) : undefined,
      });
    } catch (error) {
      setError("root", { message: getErrorMessage(error, "Não foi possível criar sua conta.") });
    }
  });

  return (
    <main className="min-h-screen bg-gradient-to-br from-green-50 to-lime-50 p-4 py-10">
      <div className="mx-auto max-w-2xl space-y-5">
        <Link href="/" className="text-sm font-medium text-green-800">← AgroNexus</Link>
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-2xl">Crie sua conta</CardTitle>
            <p className="text-sm text-gray-600">Comece no plano gratuito e cadastre sua fazenda.</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} noValidate className="space-y-6">
              <fieldset className="space-y-4">
                <legend className="mb-3 text-base font-semibold">Dados pessoais</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="name" {...register("name")} label="Nome completo" autoComplete="name" required error={errors.name?.message} />
                  <Field id="email" {...register("email")} label="E-mail" type="email" autoComplete="email" required error={errors.email?.message} />
                </div>
                <Field id="phone" {...register("phone")} label="Telefone (opcional)" type="tel" autoComplete="tel-national" error={errors.phone?.message} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="password" {...register("password")} label="Senha" type="password" autoComplete="new-password" required error={errors.password?.message} />
                  <Field id="confirmPassword" {...register("confirmPassword")} label="Confirmar senha" type="password" autoComplete="new-password" required error={errors.confirmPassword?.message} />
                </div>
              </fieldset>
              <fieldset className="space-y-4">
                <legend className="mb-3 text-base font-semibold">Dados da fazenda</legend>
                <Field id="farmName" {...register("farmName")} label="Nome da fazenda" required error={errors.farmName?.message} />
                <Field id="farmAddress" {...register("farmAddress")} label="Endereço (opcional)" error={errors.farmAddress?.message} />
                <Field id="farmArea" {...register("farmArea")} label="Área em hectares (opcional)" type="number" min="0" step="any" error={errors.farmArea?.message} />
              </fieldset>
              {errors.root?.message && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{errors.root.message}</p>}
              <Button type="submit" disabled={isSubmitting} className="w-full bg-green-700 text-white hover:bg-green-800">
                {isSubmitting ? "Criando conta…" : "Criar conta"}
              </Button>
            </form>
          </CardContent>
        </Card>
        <p className="text-center text-sm text-gray-700">
          Já tem conta? <Link href="/login" className="font-medium text-green-800">Entrar</Link>
        </p>
      </div>
    </main>
  );
}
