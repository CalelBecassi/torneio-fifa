import { describe, expect, it } from "vitest";
import { criarTorneio, tituloDoTorneio } from "./torneio";

describe("criar torneio", () => {
  it("cria o torneio com o nome informado, que vira o título", () => {
    const resultado = criarTorneio("Torneio de Dezembro 2026");

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(tituloDoTorneio(resultado.estado)).toBe("Torneio de Dezembro 2026");
  });

  it("remove espaços nas pontas do nome", () => {
    const resultado = criarTorneio("   Copa da Sala  ");

    expect(resultado.ok && tituloDoTorneio(resultado.estado)).toBe("Copa da Sala");
  });

  it.each(["", "   ", "\t\n"])("recusa criar sem nome (%j)", (nome) => {
    const resultado = criarTorneio(nome);

    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.erro.codigo).toBe("nome-obrigatorio");
  });
});
