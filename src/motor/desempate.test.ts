import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  classificacao,
  criarTorneio,
  iniciarTorneio,
  lancarPlacar,
  rodadas,
  type EstadoTorneio,
  type Partida,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

/** Torneio iniciado sem sorteio (aleatório sempre 0), para as partidas serem previsíveis. */
function iniciado(...nomes: string[]): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Torneio"));
  for (const nome of nomes) estado = estadoDe(adicionarParticipante(estado, nome));
  return estadoDe(iniciarTorneio(estado, () => 0));
}

function idDoParticipante(estado: EstadoTorneio, nome: string): string {
  return estado.participantes.find((p) => p.nome === nome)!.id;
}

function partidaEntre(estado: EstadoTorneio, a: string, b: string): Partida {
  const [idA, idB] = [idDoParticipante(estado, a), idDoParticipante(estado, b)];
  return rodadas(estado)
    .flatMap((r) => r.partidas)
    .find((p) => (p.primeiro === idA && p.segundo === idB) || (p.primeiro === idB && p.segundo === idA))!;
}

/** Lança "a golsA x golsB b" independentemente de quem aparece primeiro na partida. */
function jogar(estado: EstadoTorneio, a: string, golsA: number, golsB: number, b: string): EstadoTorneio {
  const partida = partidaEntre(estado, a, b);
  const aPrimeiro = partida.primeiro === idDoParticipante(estado, a);
  return estadoDe(lancarPlacar(estado, partida.id, aPrimeiro ? golsA : golsB, aPrimeiro ? golsB : golsA));
}

/** As linhas da classificação dos participantes citados, como [posição, nome], na ordem mostrada. */
function posicoes(estado: EstadoTorneio, ...nomes: string[]): [number, string][] {
  return classificacao(estado)
    .filter((l) => nomes.includes(l.nome))
    .map((l) => [l.posicao, l.nome]);
}

describe("critérios de desempate", () => {
  it("com pontos iguais, mais vitórias fica na frente, mesmo com saldo e gols piores", () => {
    let estado = iniciado("Carla", "Ana", "Bruno", "Dani", "Eva");
    // Ana: 3 pontos, 1 vitória, saldo -2, 1 gol.
    estado = jogar(estado, "Ana", 1, 0, "Bruno");
    estado = jogar(estado, "Ana", 0, 3, "Dani");
    // Carla: 3 pontos, 0 vitórias, saldo 0, 6 gols.
    estado = jogar(estado, "Carla", 2, 2, "Bruno");
    estado = jogar(estado, "Carla", 2, 2, "Dani");
    estado = jogar(estado, "Carla", 2, 2, "Eva");

    expect(posicoes(estado, "Ana", "Carla")).toEqual([
      [2, "Ana"],
      [3, "Carla"],
    ]);
  });

  it("com pontos e vitórias iguais, maior saldo fica na frente, mesmo com menos gols", () => {
    let estado = iniciado("Carla", "Ana", "Bruno", "Dani");
    estado = jogar(estado, "Ana", 2, 0, "Bruno"); // saldo +2, 2 gols
    estado = jogar(estado, "Carla", 4, 3, "Dani"); // saldo +1, 4 gols

    expect(posicoes(estado, "Ana", "Carla")).toEqual([
      [1, "Ana"],
      [2, "Carla"],
    ]);
  });

  it("com pontos, vitórias e saldo iguais, mais gols marcados fica na frente", () => {
    let estado = iniciado("Carla", "Ana", "Bruno", "Dani");
    estado = jogar(estado, "Ana", 3, 2, "Bruno"); // saldo +1, 3 gols
    estado = jogar(estado, "Carla", 1, 0, "Dani"); // saldo +1, 1 gol

    expect(posicoes(estado, "Ana", "Carla")).toEqual([
      [1, "Ana"],
      [2, "Carla"],
    ]);
  });

  it("empatados em pontos, vitórias, saldo e gols são separados pelo confronto direto", () => {
    let estado = iniciado("Carla", "Ana", "Bruno", "Dani");
    // Ana e Carla: 3 pontos, 1 vitória, saldo 0, 1 gol cada; Ana venceu a partida entre elas.
    estado = jogar(estado, "Ana", 1, 0, "Carla");
    estado = jogar(estado, "Ana", 0, 1, "Dani");
    estado = jogar(estado, "Carla", 1, 0, "Bruno");

    expect(posicoes(estado, "Ana", "Carla")).toEqual([
      [2, "Ana"],
      [3, "Carla"],
    ]);
  });

  it("com três empatados, o confronto direto é uma mini-classificação só com as partidas entre eles", () => {
    let estado = iniciado("Carla", "Bruno", "Ana", "Dani", "Eva");
    // Entre os três: Ana vence Bruno, empata com Carla; Bruno vence Carla.
    // Mini-classificação: Ana 4, Bruno 3, Carla 1 (comparando de dois em dois, Ana e Carla empatariam).
    estado = jogar(estado, "Ana", 1, 0, "Bruno");
    estado = jogar(estado, "Ana", 0, 0, "Carla");
    estado = jogar(estado, "Bruno", 1, 0, "Carla");
    // Contra os outros, os três fecham com 7 pontos, 2 vitórias, saldo +1 e 2 gols.
    estado = jogar(estado, "Ana", 0, 1, "Dani");
    estado = jogar(estado, "Ana", 1, 0, "Eva");
    estado = jogar(estado, "Bruno", 0, 0, "Dani");
    estado = jogar(estado, "Bruno", 1, 0, "Eva");
    estado = jogar(estado, "Carla", 1, 0, "Dani");
    estado = jogar(estado, "Carla", 1, 0, "Eva");

    expect(posicoes(estado, "Ana", "Bruno", "Carla")).toEqual([
      [1, "Ana"],
      [2, "Bruno"],
      [3, "Carla"],
    ]);
  });

  it("se o confronto direto separa só alguns, ele é refeito só entre os que continuam empatados", () => {
    let estado = iniciado("Ana", "Bruno", "Carla", "Dani", "Eva", "Fabio", "Gabi");
    // Entre os quatro: Ana vence os outros três, que empatam entre si.
    estado = jogar(estado, "Ana", 2, 1, "Bruno");
    estado = jogar(estado, "Ana", 1, 0, "Carla");
    estado = jogar(estado, "Ana", 2, 1, "Dani");
    estado = jogar(estado, "Bruno", 1, 1, "Carla");
    estado = jogar(estado, "Carla", 1, 1, "Dani");
    estado = jogar(estado, "Bruno", 0, 0, "Dani");
    // Mini-classificação dos quatro: Ana na frente; Bruno, Carla e Dani com 2 pontos, saldo -1 e 2 gols.
    // Só entre os três: Carla tem 2 gols, Bruno e Dani têm 1 (e empataram entre si).
    // Contra os outros, os quatro fecham com 11 pontos, 3 vitórias, saldo +2 e 5 gols.
    estado = jogar(estado, "Ana", 0, 0, "Eva");
    estado = jogar(estado, "Ana", 0, 0, "Fabio");
    estado = jogar(estado, "Ana", 0, 1, "Gabi");
    for (const nome of ["Bruno", "Carla", "Dani"]) {
      for (const outro of ["Eva", "Fabio", "Gabi"]) estado = jogar(estado, nome, 1, 0, outro);
    }
    estado = jogar(estado, "Eva", 0, 0, "Fabio");
    estado = jogar(estado, "Eva", 0, 0, "Gabi");
    estado = jogar(estado, "Fabio", 0, 0, "Gabi");

    expect(posicoes(estado, "Ana", "Bruno", "Carla", "Dani")).toEqual([
      [1, "Ana"],
      [2, "Carla"],
      [3, "Bruno"],
      [3, "Dani"],
    ]);
  });
});

describe("posição dividida", () => {
  it("empatados em todos os critérios ficam na mesma posição, e a seguinte pula as vagas", () => {
    let estado = iniciado("Dani", "Carla", "Bruno", "Ana");
    // Ciclo: cada um vence um e perde para outro, pelo mesmo placar.
    estado = jogar(estado, "Ana", 1, 0, "Bruno");
    estado = jogar(estado, "Bruno", 1, 0, "Carla");
    estado = jogar(estado, "Carla", 1, 0, "Ana");

    expect(posicoes(estado, "Ana", "Bruno", "Carla", "Dani")).toEqual([
      [1, "Carla"],
      [1, "Bruno"],
      [1, "Ana"],
      [4, "Dani"],
    ]);
  });

  it("vale também fora do 1º lugar", () => {
    let estado = iniciado("Ana", "Bruno", "Carla");
    estado = jogar(estado, "Ana", 2, 0, "Bruno");
    estado = jogar(estado, "Ana", 2, 0, "Carla");
    estado = jogar(estado, "Bruno", 1, 1, "Carla");

    expect(posicoes(estado, "Ana", "Bruno", "Carla")).toEqual([
      [1, "Ana"],
      [2, "Bruno"],
      [2, "Carla"],
    ]);
  });
});
