import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  alterarEscolhas,
  criarTorneio,
  formatoDoTorneio,
  iniciarTorneio,
  lerEstado,
  mensagemDoMinimoDeParticipantes,
  minimoDeParticipantes,
  modalidadeDoTorneio,
  statusDoTorneio,
  type EstadoTorneio,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

function comParticipantes(estado: EstadoTorneio, quantos: number): EstadoTorneio {
  const nomes = ["Ana", "Bruno", "Carla", "Davi", "Eva", "Fábio"];
  for (const nome of nomes.slice(0, quantos)) estado = estadoDe(adicionarParticipante(estado, nome));
  return estado;
}

describe("escolha do formato na criação", () => {
  it("sem escolha, o torneio é de pontos corridos em turno único", () => {
    const estado = estadoDe(criarTorneio("Copa"));
    expect(formatoDoTorneio(estado)).toBe("pontos-corridos");
    expect(modalidadeDoTorneio(estado)).toBe("turno-unico");
  });

  it("o organizador pode criar um mata-mata", () => {
    const estado = estadoDe(criarTorneio("Copa", { formato: "mata-mata" }));
    expect(formatoDoTorneio(estado)).toBe("mata-mata");
  });

  it("o organizador pode criar pontos corridos em turno e returno", () => {
    const estado = estadoDe(criarTorneio("Copa", { formato: "pontos-corridos", modalidade: "turno-e-returno" }));
    expect(formatoDoTorneio(estado)).toBe("pontos-corridos");
    expect(modalidadeDoTorneio(estado)).toBe("turno-e-returno");
  });
});

describe("alterar as escolhas", () => {
  it("durante as inscrições, formato e modalidade podem ser alterados", () => {
    let estado = comParticipantes(estadoDe(criarTorneio("Copa")), 2);
    estado = estadoDe(alterarEscolhas(estado, { formato: "mata-mata" }));
    expect(formatoDoTorneio(estado)).toBe("mata-mata");
    estado = estadoDe(alterarEscolhas(estado, { formato: "pontos-corridos", modalidade: "turno-e-returno" }));
    expect(formatoDoTorneio(estado)).toBe("pontos-corridos");
    expect(modalidadeDoTorneio(estado)).toBe("turno-e-returno");
    expect(estado.participantes).toHaveLength(2);
  });

  it("alterar só a modalidade mantém o formato", () => {
    let estado = estadoDe(criarTorneio("Copa", { formato: "pontos-corridos" }));
    estado = estadoDe(alterarEscolhas(estado, { modalidade: "turno-e-returno" }));
    expect(formatoDoTorneio(estado)).toBe("pontos-corridos");
    expect(modalidadeDoTorneio(estado)).toBe("turno-e-returno");
  });

  it("depois de iniciar, as escolhas ficam fixas", () => {
    let estado = comParticipantes(estadoDe(criarTorneio("Copa")), 2);
    estado = estadoDe(iniciarTorneio(estado, () => 0));
    expect(alterarEscolhas(estado, { formato: "mata-mata" })).toMatchObject({
      ok: false,
      erro: { codigo: "torneio-ja-comecou" },
    });
    expect(alterarEscolhas(estado, { modalidade: "turno-e-returno" })).toMatchObject({
      ok: false,
      erro: { codigo: "torneio-ja-comecou" },
    });
  });
});

describe("mínimo de participantes do mata-mata", () => {
  it("com menos de 4 participantes, iniciar um mata-mata é recusado com mensagem clara", () => {
    const estado = comParticipantes(estadoDe(criarTorneio("Copa", { formato: "mata-mata" })), 3);
    const resultado = iniciarTorneio(estado, () => 0);
    expect(resultado).toMatchObject({ ok: false, erro: { codigo: "participantes-insuficientes" } });
    if (!resultado.ok) expect(resultado.erro.mensagem).toMatch(/4 participantes/);
  });

  it("com 4 participantes, o mata-mata inicia", () => {
    const estado = comParticipantes(estadoDe(criarTorneio("Copa", { formato: "mata-mata" })), 4);
    expect(statusDoTorneio(estadoDe(iniciarTorneio(estado, () => 0)))).toBe("em-andamento");
  });

  it("pontos corridos continua iniciando com 2 participantes", () => {
    const estado = comParticipantes(estadoDe(criarTorneio("Copa")), 2);
    expect(statusDoTorneio(estadoDe(iniciarTorneio(estado, () => 0)))).toBe("em-andamento");
  });
});

describe("leitura de estado antigo", () => {
  it("um estado guardado sem formato é lido como pontos corridos", () => {
    const estado = lerEstado({ versao: 1, nome: "Torneio antigo", modalidade: "turno-e-returno", status: "inscricoes" });
    expect(formatoDoTorneio(estado)).toBe("pontos-corridos");
    expect(modalidadeDoTorneio(estado)).toBe("turno-e-returno");
  });

  it("um mata-mata guardado continua mata-mata ao ser lido de novo", () => {
    const estado = estadoDe(criarTorneio("Copa", { formato: "mata-mata" }));
    expect(formatoDoTorneio(lerEstado(JSON.parse(JSON.stringify(estado))))).toBe("mata-mata");
  });
});

describe("escolhas inválidas", () => {
  it("criar com um formato desconhecido é recusado", () => {
    expect(criarTorneio("Copa", { formato: "zzz" as never })).toMatchObject({
      ok: false,
      erro: { codigo: "formato-invalido" },
    });
  });
});

describe("escolhas inválidas ao alterar", () => {
  it("alterar para um formato desconhecido é recusado", () => {
    const estado = estadoDe(criarTorneio("Copa", { formato: "mata-mata" }));
    expect(alterarEscolhas(estado, { formato: "zzz" as never })).toMatchObject({
      ok: false,
      erro: { codigo: "formato-invalido" },
    });
  });
});

describe("modalidade inválida", () => {
  it("criar com uma modalidade desconhecida é recusado", () => {
    expect(criarTorneio("Copa", { modalidade: "ida-e-volta" as never })).toMatchObject({
      ok: false,
      erro: { codigo: "modalidade-invalida" },
    });
  });
});

describe("modalidade inválida ao alterar", () => {
  it("alterar para uma modalidade desconhecida é recusado", () => {
    const estado = estadoDe(criarTorneio("Copa"));
    expect(alterarEscolhas(estado, { modalidade: "ida-e-volta" as never })).toMatchObject({
      ok: false,
      erro: { codigo: "modalidade-invalida" },
    });
  });
});

describe("mínimo de participantes de cada formato", () => {
  const casos = [
    { escolhas: { formato: "pontos-corridos" }, minimo: 2, mensagem: "Cadastre pelo menos 2 participantes para iniciar." },
    { escolhas: { formato: "mata-mata" }, minimo: 4, mensagem: "Cadastre pelo menos 4 participantes para iniciar um mata-mata." },
    {
      escolhas: { formato: "grupos-e-mata-mata", numeroDeGrupos: 4 },
      minimo: 12,
      mensagem: "Cadastre pelo menos 12 participantes para iniciar com 4 grupos (3 por grupo).",
    },
  ] as const;

  for (const { escolhas, minimo, mensagem } of casos) {
    it(`${escolhas.formato}: exige ${minimo} e explica o mínimo com a mesma mensagem da recusa ao iniciar`, () => {
      const estado = comParticipantes(estadoDe(criarTorneio("Copa", escolhas)), 1);
      expect(minimoDeParticipantes(estado)).toBe(minimo);
      expect(mensagemDoMinimoDeParticipantes(estado)).toBe(mensagem);
      expect(iniciarTorneio(estado, () => 0)).toEqual({ ok: false, erro: { codigo: "participantes-insuficientes", mensagem } });
    });
  }
});
