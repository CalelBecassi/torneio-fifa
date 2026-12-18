import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  chaveProvisoria,
  criarTorneio,
  cruzamentoDosGrupos,
  gruposDoTorneio,
  iniciarTorneio,
  lancarPlacar,
  rodadasDosGrupos,
  type Aleatorio,
  type EscolhasDoTorneio,
  type EstadoTorneio,
  type NumeroDeGrupos,
  type PartidaDaChaveProvisoria,
  type Resultado,
} from "./torneio";

describe("cruzamento estilo Copa", () => {
  it("com 2 grupos: 1A×2B e 1B×2A nas semifinais", () => {
    expect(
      cruzamentoDosGrupos([
        ["1A", "2A", "3A"],
        ["1B", "2B", "3B"],
      ]),
    ).toEqual(["1A", "2B", "1B", "2A"]);
  });

  /** Classificados fictícios: "1A", "2A", "3A" para o grupo A, e assim por diante. */
  function classificados(letras: string): string[][] {
    return [...letras].map((l) => [`1${l}`, `2${l}`, `3${l}`]);
  }

  it("com 4 grupos: A cruza com B e C com D, e as quartas montam as metades da chave", () => {
    expect(cruzamentoDosGrupos(classificados("ABCD"))).toEqual(["1A", "2B", "1C", "2D", "1B", "2A", "1D", "2C"]);
  });

  it("com 8 grupos: A×B, C×D, E×F, G×H, com 1º contra 2º do grupo par", () => {
    expect(cruzamentoDosGrupos(classificados("ABCDEFGH"))).toEqual([
      ...["1A", "2B", "1C", "2D", "1E", "2F", "1G", "2H"],
      ...["1B", "2A", "1D", "2C", "1F", "2E", "1H", "2G"],
    ]);
  });

  it.each(["AB", "ABCD", "ABCDEFGH"])("os dois classificados de um mesmo grupo ficam em metades opostas (%s)", (letras) => {
    const chave = cruzamentoDosGrupos(classificados(letras));
    const metade = chave.length / 2;
    expect(chave).toHaveLength(2 * letras.length);
    for (const letra of letras) {
      const primeiro = chave.indexOf(`1${letra}`);
      const segundo = chave.indexOf(`2${letra}`);
      expect(primeiro).toBeGreaterThanOrEqual(0);
      expect(segundo).toBeGreaterThanOrEqual(0);
      expect(primeiro < metade).not.toBe(segundo < metade);
    }
  });

  it("só os 2 primeiros de cada grupo entram na chave", () => {
    expect(cruzamentoDosGrupos(classificados("AB"))).not.toContain("3A");
  });
});

/** Aleatoriedade repetível para os testes (gerador congruencial linear). */
function sementeFixa(semente: number): Aleatorio {
  let s = semente;
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32;
    return s / 2 ** 32;
  };
}

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

function inscritos(quantidade: number, escolhas: Partial<EscolhasDoTorneio>): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Copa", escolhas));
  for (let i = 1; i <= quantidade; i++) estado = estadoDe(adicionarParticipante(estado, `P${i}`));
  return estado;
}

function iniciadoComGrupos(quantidade: number, numeroDeGrupos: NumeroDeGrupos): EstadoTorneio {
  return estadoDe(iniciarTorneio(inscritos(quantidade, { formato: "grupos-e-mata-mata", numeroDeGrupos }), sementeFixa(1)));
}

/** Lança o placar com os gols de `a` e de `b`, qualquer que seja a ordem na partida. */
function lancar(estado: EstadoTorneio, a: string, b: string, golsA: number, golsB: number): EstadoTorneio {
  const partida = rodadasDosGrupos(estado)
    .flatMap((r) => r.partidas)
    .find((p) => (p.primeiro === a && p.segundo === b) || (p.primeiro === b && p.segundo === a));
  if (!partida) throw new Error(`sem partida entre ${a} e ${b}`);
  const [primeiro, segundo] = partida.primeiro === a ? [golsA, golsB] : [golsB, golsA];
  return estadoDe(lancarPlacar(estado, partida.id, primeiro, segundo));
}

/** As partidas da 1ª fase da chave provisória. */
function primeiraFase(estado: EstadoTorneio): PartidaDaChaveProvisoria[] {
  return chaveProvisoria(estado)[0]?.partidas ?? [];
}

describe("chave provisória dos grupos", () => {
  it("usa os 2 primeiros de cada grupo na classificação atual, com o cruzamento estilo Copa", () => {
    let estado = iniciadoComGrupos(6, 2);
    const [a1, a2, a3] = gruposDoTorneio(estado)[0]!.participantes as [string, string, string];
    const [b1, b2, b3] = gruposDoTorneio(estado)[1]!.participantes as [string, string, string];
    // Grupo A: a3 (6 pts), a1 (3 pts), a2 (0). Grupo B: b2 (6 pts), b3 (3 pts), b1 (0).
    estado = lancar(estado, a3, a1, 1, 0);
    estado = lancar(estado, a3, a2, 2, 0);
    estado = lancar(estado, a1, a2, 1, 0);
    estado = lancar(estado, b2, b1, 1, 0);
    estado = lancar(estado, b2, b3, 2, 0);
    estado = lancar(estado, b3, b1, 1, 0);

    expect(primeiraFase(estado).map((p) => [p.primeiro, p.segundo])).toEqual([
      [{ grupo: "A", posicao: 1, participanteId: a3 }, { grupo: "B", posicao: 2, participanteId: b3 }],
      [{ grupo: "B", posicao: 1, participanteId: b2 }, { grupo: "A", posicao: 2, participanteId: a1 }],
    ]);
  });

  it("muda conforme a classificação muda", () => {
    let estado = iniciadoComGrupos(6, 2);
    const [a1, a2] = gruposDoTorneio(estado)[0]!.participantes as [string, string, string];
    estado = lancar(estado, a1, a2, 1, 0);
    expect(primeiraFase(estado)[0]!.primeiro!.participanteId).toBe(a1);
    estado = lancar(estado, a1, a2, 0, 3);
    expect(primeiraFase(estado)[0]!.primeiro!.participanteId).toBe(a2);
  });

  it("com 8 grupos, a 1ª fase tem 8 partidas e cada participante aparece uma única vez", () => {
    const estado = iniciadoComGrupos(24, 8);
    const partidas = primeiraFase(estado);
    expect(partidas).toHaveLength(8);
    const ids = partidas.flatMap((p) => [p.primeiro!.participanteId, p.segundo!.participanteId]);
    expect(new Set(ids).size).toBe(16);
    expect(partidas.map((p) => `${p.primeiro!.posicao}${p.primeiro!.grupo}×${p.segundo!.posicao}${p.segundo!.grupo}`)).toEqual([
      "1A×2B", "1C×2D", "1E×2F", "1G×2H", "1B×2A", "1D×2C", "1F×2E", "1H×2G",
    ]);
  });

  it("vem com as fases nomeadas e as partidas numeradas como no mata-mata, até a final", () => {
    const fases = chaveProvisoria(iniciadoComGrupos(12, 4));
    expect(fases.map((f) => f.nome)).toEqual(["Quartas de final", "Semifinal", "Final"]);
    expect(fases[0]!.partidas.map((p) => p.numero)).toEqual([1, 2, 3, 4]);
    expect(fases[1]!.partidas).toEqual([
      { numero: 5, primeiro: null, segundo: null, origemDoPrimeiro: 1, origemDoSegundo: 2 },
      { numero: 6, primeiro: null, segundo: null, origemDoPrimeiro: 3, origemDoSegundo: 4 },
    ]);
    expect(fases[2]!.partidas).toEqual([{ numero: 7, primeiro: null, segundo: null, origemDoPrimeiro: 5, origemDoSegundo: 6 }]);
  });

  it("não existe antes de iniciar nem fora dos grupos e mata-mata", () => {
    expect(chaveProvisoria(inscritos(6, { formato: "grupos-e-mata-mata" }))).toEqual([]);
    const pontosCorridos = estadoDe(iniciarTorneio(inscritos(4, { formato: "pontos-corridos" }), sementeFixa(1)));
    expect(chaveProvisoria(pontosCorridos)).toEqual([]);
  });
});
