import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  criarTorneio,
  lerEstado,
  participantes,
  removerParticipante,
  renomearParticipante,
  type EstadoTorneio,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

function torneioCom(...nomes: string[]): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Torneio"));
  for (const nome of nomes) estado = estadoDe(adicionarParticipante(estado, nome));
  return estado;
}

function nomes(estado: EstadoTorneio): string[] {
  return participantes(estado).map((p) => p.nome);
}

function idDe(estado: EstadoTorneio, nome: string): string {
  const participante = participantes(estado).find((p) => p.nome === nome);
  if (!participante) throw new Error(`sem participante ${nome}`);
  return participante.id;
}

describe("adicionar participante", () => {
  it("um torneio novo começa sem participantes", () => {
    expect(nomes(torneioCom())).toEqual([]);
  });

  it("adiciona na ordem de cadastro, sem limite de quantidade", () => {
    const vinte = Array.from({ length: 20 }, (_, i) => `Participante ${i + 1}`);
    expect(nomes(torneioCom(...vinte))).toEqual(vinte);
  });

  it("remove espaços sobrando no nome", () => {
    expect(nomes(torneioCom("  Ana   Paula "))).toEqual(["Ana Paula"]);
  });

  it.each(["", "   "])("recusa nome vazio (%j)", (nome) => {
    const resultado = adicionarParticipante(torneioCom("Ana"), nome);
    expect(resultado.ok || resultado.erro.codigo).toBe("nome-do-participante-obrigatorio");
  });

  it.each(["Ana", "ana", "ANA", " ana "])("recusa nome repetido sem diferenciar maiúsculas (%j)", (nome) => {
    const resultado = adicionarParticipante(torneioCom("Ana"), nome);
    expect(resultado.ok || resultado.erro.codigo).toBe("nome-duplicado");
  });

  it("aceita nomes que diferem só no acento, pois são nomes diferentes", () => {
    expect(nomes(torneioCom("Joao", "João"))).toEqual(["Joao", "João"]);
  });
});

describe("renomear participante", () => {
  it("troca o nome mantendo a posição e o id", () => {
    const antes = torneioCom("Ana", "Bruno", "Carla");
    const id = idDe(antes, "Bruno");

    const depois = estadoDe(renomearParticipante(antes, id, "Bruno M."));

    expect(nomes(depois)).toEqual(["Ana", "Bruno M.", "Carla"]);
    expect(idDe(depois, "Bruno M.")).toBe(id);
  });

  it("permite mudar só as maiúsculas do próprio nome", () => {
    const antes = torneioCom("ana");
    expect(nomes(estadoDe(renomearParticipante(antes, idDe(antes, "ana"), "Ana")))).toEqual(["Ana"]);
  });

  it("recusa o nome de outro participante", () => {
    const antes = torneioCom("Ana", "Bruno");
    const resultado = renomearParticipante(antes, idDe(antes, "Bruno"), "ANA");
    expect(resultado.ok || resultado.erro.codigo).toBe("nome-duplicado");
  });

  it("recusa nome vazio", () => {
    const antes = torneioCom("Ana");
    const resultado = renomearParticipante(antes, idDe(antes, "Ana"), "  ");
    expect(resultado.ok || resultado.erro.codigo).toBe("nome-do-participante-obrigatorio");
  });

  it("recusa participante que não existe", () => {
    const resultado = renomearParticipante(torneioCom("Ana"), "p999", "Bia");
    expect(resultado.ok || resultado.erro.codigo).toBe("participante-inexistente");
  });
});

describe("remover participante", () => {
  it("tira o participante da lista", () => {
    const antes = torneioCom("Ana", "Bruno", "Carla");
    expect(nomes(estadoDe(removerParticipante(antes, idDe(antes, "Bruno"))))).toEqual(["Ana", "Carla"]);
  });

  it("libera o nome para ser usado de novo", () => {
    const antes = torneioCom("Ana");
    const semAna = estadoDe(removerParticipante(antes, idDe(antes, "Ana")));
    expect(nomes(estadoDe(adicionarParticipante(semAna, "ana")))).toEqual(["ana"]);
  });

  it("nunca reaproveita o id de quem foi removido", () => {
    const antes = torneioCom("Ana", "Bruno");
    const idBruno = idDe(antes, "Bruno");
    const depois = estadoDe(adicionarParticipante(estadoDe(removerParticipante(antes, idBruno)), "Carla"));
    expect(idDe(depois, "Carla")).not.toBe(idBruno);
  });

  it("recusa participante que não existe", () => {
    const resultado = removerParticipante(torneioCom("Ana"), "p999");
    expect(resultado.ok || resultado.erro.codigo).toBe("participante-inexistente");
  });
});

describe("ler estado guardado", () => {
  it("aceita um torneio guardado antes do cadastro de participantes", () => {
    const estado = lerEstado({ versao: 1, nome: "Torneio Teste" });

    expect(nomes(estado)).toEqual([]);
    expect(nomes(estadoDe(adicionarParticipante(estado, "Ana")))).toEqual(["Ana"]);
  });

  it("continua os ids a partir dos participantes guardados", () => {
    const guardado = torneioCom("Ana", "Bruno");
    const relido = lerEstado(JSON.parse(JSON.stringify(guardado)));

    const depois = estadoDe(adicionarParticipante(relido, "Carla"));

    expect(new Set(participantes(depois).map((p) => p.id)).size).toBe(3);
  });
});
