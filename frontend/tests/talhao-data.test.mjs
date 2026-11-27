import assert from "node:assert/strict";
import test from "node:test";
import { decodeTalhao, decodeTalhaoPage } from "../lib/talhao-data.ts";

const plot = {
  id: "plot-1", user_id: "farmer-1", nome: "Lote Norte", cultura: "Soja",
  status: "Preparação", ativo: true, created_at: "2026-11-27T12:00:00Z",
  updated_at: "2026-11-27T12:00:00Z",
  area: "12.25", produtividade_esperada: "3.5", produtividade_real: "0",
  custo_hectare: "210.30", receita_esperada: null, ph_solo: 6.5,
  data_plantio: null, data_colheita: "0001-01-01T00:00:00Z",
};

test("normalizes decimal strings, numeric cache entries, and missing dates", () => {
  const decoded = decodeTalhao(plot);
  assert.equal(decoded.area, 12.25);
  assert.equal(decoded.produtividade_esperada, 3.5);
  assert.equal(decoded.produtividade_real, 0);
  assert.equal(decoded.custo_hectare, 210.3);
  assert.equal(decoded.receita_esperada, undefined);
  assert.equal(decoded.ph_solo, 6.5);
  assert.equal(decoded.data_plantio, undefined);
  assert.equal(decoded.data_colheita, undefined);
  assert.equal(decodeTalhao(decoded).area, 12.25);
});

test("can sum decimal plots without altering pagination", () => {
  const pagination = { page: 1, limit: 2, total: 3, total_pages: 2 };
  const result = decodeTalhaoPage({ data: [plot, { ...plot, area: "39.75" }], pagination });
  assert.equal(result.pagination, pagination);
  assert.equal(result.data.reduce((area, item) => area + item.area, 0), 52);
});

test("does not report zero hectares when a required decimal is malformed", () => {
  for (const invalid of [null, "", "12,5", "12 hectares", "Infinity", NaN]) {
    assert.throws(() => decodeTalhao({ ...plot, area: invalid }), /número inválido para area/);
  }
});
