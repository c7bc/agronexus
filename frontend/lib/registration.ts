import { z } from "zod";

export const registrationSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome.").max(100),
  email: z.string().trim().email("Informe um e-mail válido."),
  phone: z.string().trim().refine((value) => {
    return !value || /^\d{10,11}$/.test(value.replace(/\D/g, ""));
  }, "Informe o DDD e o número do telefone."),
  password: z.string().min(8, "Use ao menos oito caracteres.")
    .regex(/[A-Z]/, "Inclua uma letra maiúscula.")
    .regex(/[a-z]/, "Inclua uma letra minúscula.")
    .regex(/[0-9]/, "Inclua um número.")
    .regex(/[!@#$%^&*()_+=\[\]{}|\\:;"'<>,.?/~`-]/, "Inclua um caractere especial.")
    .refine((value) => new TextEncoder().encode(value).length <= 72, "A senha é longa demais."),
  confirmPassword: z.string(),
  farmName: z.string().trim().min(1, "Informe o nome da fazenda.").max(200),
  farmAddress: z.string().trim().max(500, "Use até 500 caracteres."),
  farmArea: z.string().trim().refine((value) => {
    if (!value) return true;
    const area = Number(value);
    return Number.isFinite(area) && area >= 0;
  }, "Informe uma área maior ou igual a zero."),
}).refine(({ password, confirmPassword }) => password === confirmPassword, {
  message: "As senhas não coincidem.",
  path: ["confirmPassword"],
});

export type RegistrationInput = z.infer<typeof registrationSchema>;
