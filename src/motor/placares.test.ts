import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  apagarPlacar,
  classificacao,
  criarTorneio,
  iniciarTorneio,
  lancarPlacar,
  lerEstado,
  rodadas,
  type EstadoTorneio,
  type LinhaClassificacao,
  type Partida,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

function inscrito(...nomes: string[]): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Torneio"));
  for (const nome of nomes) estado = estadoDe(adicionarParticipante(estado, nome));
  return estado;
}

/** Torneio iniciado sem sorteio (aleatório sempre 0), para os confrontos serem previsíveis. */
function iniciado(...nomes: string[]): EstadoTorneio {
  return estadoDe(iniciarTorneio(inscrito(...nomes), () => 0));
}

function todasAsPartidas(estado: EstadoTorneio): Partida[] {
  return rodadas(estado).flatMap((r) => r.partidas);
}

function idDoParticipante(estado: EstadoTorneio, nome: string): string {
  return estado.participantes.find((p) => p.nome === nome)!.id;
}

/** A partida entre dois participantes, seja qual for o lado de cada um. */
function partidaEntre(estado: EstadoTorneio, a: string, b: string): Partida {
  const [idA, idB] = [idDoParticipante(estado, a), idDoParticipante(estado, b)];
  return todasAsPartidas(estado).find(
    (p) => (p.primeiro === idA && p.segundo === idB) || (p.primeiro === idB && p.segundo === idA),
  )!;
}

/** Lança "a golsA x golsB b" independentemente de quem aparece primeiro na partida. */
function jogar(estado: EstadoTorneio, a: string, golsA: number, golsB: number, b: string): EstadoTorneio {
  const partida = partidaEntre(estado, a, b);
  const aPrimeiro = partida.primeiro === idDoParticipante(estado, a);
  return estadoDe(lancarPlacar(estado, partida.id, aPrimeiro ? golsA : golsB, aPrimeiro ? golsB : golsA));
}

function linhaDe(estado: EstadoTorneio, nome: string): LinhaClassificacao {
  return classificacao(estado).find((l) => l.nome === nome)!;
}

describe("lançar placar", () => {
  it("as partidas começam sem placar", () => {
    expect(todasAsPartidas(iniciado("Ana", "Bruno", "Carla")).every((p) => p.placar === null)).toBe(true);
  });

  it("registra o placar da partida", () => {
    const estado = jogar(iniciado("Ana", "Bruno"), "Ana", 3, 1, "Bruno");
    const partida = partidaEntre(estado, "Ana", "Bruno");
    const golsAna = partida.primeiro === idDoParticipante(estado, "Ana") ? partida.placar!.primeiro : partida.placar!.segundo;
    expect(golsAna).toBe(3);
  });

  it("aceita placares em qualquer ordem, inclusive da última rodada primeiro", () => {
    const estado = iniciado("Ana", "Bruno", "Carla", "Dani");
    const ultima = rodadas(estado).at(-1)!.partidas[0]!;
    const depois = estadoDe(lancarPlacar(estado, ultima.id, 2, 2));
    expect(todasAsPartidas(depois).filter((p) => p.placar).map((p) => p.id)).toEqual([ultima.id]);
  });

  it("aceita empate e 0 x 0", () => {
    const partida = todasAsPartidas(iniciado("Ana", "Bruno"))[0]!;
    expect(lancarPlacar(iniciado("Ana", "Bruno"), partida.id, 0, 0).ok).toBe(true);
  });

  it("corrige um placar já lançado", () => {
    let estado = jogar(iniciado("Ana", "Bruno"), "Ana", 3, 1, "Bruno");
    estado = jogar(estado, "Ana", 0, 2, "Bruno");
    expect(linhaDe(estado, "Bruno").vitorias).toBe(1);
    expect(linhaDe(estado, "Ana").vitorias).toBe(0);
  });

  it.each([
    [-1, 0],
    [0, -2],
    [1.5, 0],
    [Number.NaN, 1],
    [Number.POSITIVE_INFINITY, 0],
  ])("recusa gols inválidos (%s x %s)", (golsPrimeiro, golsSegundo) => {
    const estado = iniciado("Ana", "Bruno");
    const resultado = lancarPlacar(estado, todasAsPartidas(estado)[0]!.id, golsPrimeiro, golsSegundo);
    expect(resultado.ok || resultado.erro.codigo).toBe("placar-invalido");
  });

  it("recusa partida que não existe", () => {
    const resultado = lancarPlacar(iniciado("Ana", "Bruno"), "r99-1", 1, 0);
    expect(resultado.ok || resultado.erro.codigo).toBe("partida-inexistente");
  });

  it("recusa antes do torneio começar", () => {
    const resultado = lancarPlacar(inscrito("Ana", "Bruno"), "r1-1", 1, 0);
    expect(resultado.ok || resultado.erro.codigo).toBe("torneio-nao-comecou");
  });
});

describe("apagar placar", () => {
  it("devolve a partida ao estado de não jogada e tira da classificação", () => {
    const comPlacar = jogar(iniciado("Ana", "Bruno"), "Ana", 3, 1, "Bruno");
    const partida = partidaEntre(comPlacar, "Ana", "Bruno");

    const depois = estadoDe(apagarPlacar(comPlacar, partida.id));

    expect(partidaEntre(depois, "Ana", "Bruno").placar).toBeNull();
    expect(linhaDe(depois, "Ana")).toMatchObject({ jogos: 0, pontos: 0, golsPro: 0 });
  });

  it("recusa partida que não existe", () => {
    const resultado = apagarPlacar(iniciado("Ana", "Bruno"), "r99-1");
    expect(resultado.ok || resultado.erro.codigo).toBe("partida-inexistente");
  });
});

describe("classificação", () => {
  it("mostra todos os participantes desde o início, zerados", () => {
    const linhas = classificacao(inscrito("Ana", "Bruno", "Carla"));
    expect(linhas.map((l) => l.nome)).toEqual(["Ana", "Bruno", "Carla"]);
    expect(linhas.every((l) => l.posicao === 1 && l.pontos === 0 && l.jogos === 0)).toBe(true);
  });

  it("vitória vale 3, empate 1 e derrota 0", () => {
    let estado = iniciado("Ana", "Bruno", "Carla");
    estado = jogar(estado, "Ana", 2, 0, "Bruno");
    estado = jogar(estado, "Ana", 1, 1, "Carla");

    expect(linhaDe(estado, "Ana").pontos).toBe(4);
    expect(linhaDe(estado, "Carla").pontos).toBe(1);
    expect(linhaDe(estado, "Bruno").pontos).toBe(0);
  });

  it("calcula jogos, vitórias, empates, derrotas, gols pró, gols contra e saldo", () => {
    let estado = iniciado("Ana", "Bruno", "Carla", "Dani");
    estado = jogar(estado, "Ana", 3, 1, "Bruno");
    estado = jogar(estado, "Ana", 2, 2, "Carla");
    estado = jogar(estado, "Ana", 0, 1, "Dani");

    expect(linhaDe(estado, "Ana")).toMatchObject({
      pontos: 4,
      jogos: 3,
      vitorias: 1,
      empates: 1,
      derrotas: 1,
      golsPro: 5,
      golsContra: 4,
      saldo: 1,
    });
    expect(linhaDe(estado, "Bruno")).toMatchObject({ jogos: 1, derrotas: 1, golsPro: 1, golsContra: 3, saldo: -2 });
  });

  it("só conta partidas com placar", () => {
    const estado = jogar(iniciado("Ana", "Bruno", "Carla"), "Ana", 1, 0, "Bruno");
    expect(linhaDe(estado, "Carla").jogos).toBe(0);
  });

  it("ordena por pontos", () => {
    let estado = iniciado("Ana", "Bruno", "Carla");
    estado = jogar(estado, "Carla", 2, 0, "Ana");
    estado = jogar(estado, "Carla", 1, 0, "Bruno");
    estado = jogar(estado, "Bruno", 1, 1, "Ana");

    expect(classificacao(estado).map((l) => [l.posicao, l.nome, l.pontos])).toEqual([
      [1, "Carla", 6],
      // Pontos iguais: Bruno fica na frente pelo saldo (-1 contra -2).
      [2, "Bruno", 1],
      [3, "Ana", 1],
    ]);
  });

  it("usa o nome atual do participante", () => {
    expect(classificacao(iniciado("Ana", "Bruno")).map((l) => l.nome)).toEqual(["Ana", "Bruno"]);
  });
});

describe("torneio guardado antes dos placares", () => {
  it("lê partidas sem o campo de placar como não jogadas", () => {
    const antigo = lerEstado({
      versao: 1,
      nome: "Torneio Teste",
      fase: "em-andamento",
      participantes: [
        { id: "p1", nome: "Renan" },
        { id: "p2", nome: "Jão" },
      ],
      proximoIdParticipante: 3,
      rodadas: [{ numero: 1, folga: null, partidas: [{ id: "r1-1", primeiro: "p1", segundo: "p2" }] }],
    });

    expect(todasAsPartidas(antigo)[0]!.placar).toBeNull();
    expect(linhaDe(estadoDe(lancarPlacar(antigo, "r1-1", 2, 1)), "Renan").pontos).toBe(3);
  });
});
