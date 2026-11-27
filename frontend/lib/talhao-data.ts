import type { PaginatedResponse, Talhao } from "./types";

type DecimalField =
  | "area"
  | "produtividade_esperada"
  | "produtividade_real"
  | "custo_hectare"
  | "receita_esperada"
  | "ph_solo";

type NullableDateField = "data_plantio" | "data_colheita" | "data_colheita_prevista";
type DecimalValue = string | number;

export type TalhaoPayload =
  Omit<Talhao, DecimalField | NullableDateField>
  & { area: DecimalValue }
  & Partial<Record<Exclude<DecimalField, "area">, DecimalValue | null>>
  & Partial<Record<NullableDateField, string | null>>;

// A API em Go transmite decimais como texto para preservar a precisão do PostgreSQL.
function readDecimal(value: DecimalValue, field: DecimalField): number {
  const number = typeof value === "string" && /^-?\d+(?:\.\d+)?$/.test(value)
    ? Number(value)
    : value;
  if (typeof number !== "number" || !Number.isFinite(number)) {
    throw new TypeError(`O servidor retornou um número inválido para ${field}.`);
  }
  return number;
}

function optionalDecimal(value: DecimalValue | null | undefined, field: DecimalField) {
  return value == null ? undefined : readDecimal(value, field);
}

function optionalDate(value: string | null | undefined) {
  // Versões antigas da API persistiam time.Time zero para datas omitidas.
  return value && !value.startsWith("0001-01-01") && !value.startsWith("0000-") ? value : undefined;
}

export function decodeTalhao(payload: TalhaoPayload): Talhao {
  return {
    ...payload,
    area: readDecimal(payload.area, "area"),
    produtividade_esperada: optionalDecimal(payload.produtividade_esperada, "produtividade_esperada"),
    produtividade_real: optionalDecimal(payload.produtividade_real, "produtividade_real"),
    custo_hectare: optionalDecimal(payload.custo_hectare, "custo_hectare"),
    receita_esperada: optionalDecimal(payload.receita_esperada, "receita_esperada"),
    ph_solo: optionalDecimal(payload.ph_solo, "ph_solo"),
    data_plantio: optionalDate(payload.data_plantio),
    data_colheita: optionalDate(payload.data_colheita),
    data_colheita_prevista: optionalDate(payload.data_colheita_prevista),
  };
}

export function decodeTalhaoPage(response: PaginatedResponse<TalhaoPayload>): PaginatedResponse<Talhao> {
  return { ...response, data: response.data.map(decodeTalhao) };
}
