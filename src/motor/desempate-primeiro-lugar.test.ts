import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  classificacao,
  escolherDesempate,
  criarTorneio,
  iniciarTorneio,
  lancarPlacar,
  lancarPlacarDoDesempate,
  lerEstado,
  rodadas,
  situacaoDoDesempate,
  type EstadoTorneio,
  type Partida,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

function iniciado(...nomes: string[]): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Torneio"));
  for (const nome of nomes) estado = estadoDe(adicionarParticipante(estado, nome));
  return estadoDe(iniciarTorneio(estado, () => 0));
}

function id(estado: EstadoTorneio, nome: string): string {
  return estado.participantes.find((p) => p.nome === nome)!.id;
}

function partidaEntre(estado: EstadoTorneio, a: string, b: string): Partida {
  const [idA, idB] = [id(estado, a), id(estado, b)];
  return rodadas(estado)
    .flatMap((r) => r.partidas)
    .find((p) => (p.primeiro === idA && p.segundo === idB) || (p.primeiro === idB && p.segundo === idA))!;
}

function jogar(estado: EstadoTorneio, a: string, golsA: number, golsB: number, b: string): EstadoTorneio {
  const partida = partidaEntre(estado, a, b);
  const aPrimeiro = partida.primeiro === id(estado, a);
  return estadoDe(lancarPlacar(estado, partida.id, aPrimeiro ? golsA : golsB, aPrimeiro ? golsB : golsA));
}

/** Ana e Bruno empatam entre si e vencem Carla pelo mesmo placar: empatados em tudo no 1º lugar. */
function anaEBrunoEmpatados(): EstadoTorneio {
  let estado = iniciado("Ana", "Bruno", "Carla");
  estado = jogar(estado, "Ana", 1, 1, "Bruno");
  estado = jogar(estado, "Ana", 2, 0, "Carla");
  return jogar(estado, "Bruno", 2, 0, "Carla");
}

describe("situação do desempate do 1º lugar", () => {
  it("com o 1º lugar empatado em tudo e todas as partidas com placar, aguarda a escolha do organizador", () => {
    const estado = anaEBrunoEmpatados();
    expect(situacaoDoDesempate(estado)).toEqual({
      tipo: "aguardando-escolha",
      empatados: [id(estado, "Ana"), id(estado, "Bruno")],
    });
  });

  it("enquanto falta placar em alguma partida, não há desempate a resolver", () => {
    let estado = iniciado("Ana", "Bruno", "Carla");
    estado = jogar(estado, "Ana", 1, 1, "Bruno");
    estado = jogar(estado, "Ana", 2, 0, "Carla");
    expect(situacaoDoDesempate(estado)).toEqual({ tipo: "sem-empate" });
  });
});

describe("posição dividida no 1º lugar", () => {
  it("resolve o desempate com os dois como campeões, empatados no 1º lugar", () => {
    const estado = estadoDe(escolherDesempate(anaEBrunoEmpatados(), "posicao-dividida"));
    const [ana, bruno] = [id(estado, "Ana"), id(estado, "Bruno")];

    expect(situacaoDoDesempate(estado)).toEqual({
      tipo: "resolvido",
      escolha: "posicao-dividida",
      empatados: [ana, bruno],
      campeoes: [ana, bruno],
      partidas: [],
    });
    expect(classificacao(estado).map((l) => [l.posicao, l.nome])).toEqual([
      [1, "Ana"],
      [1, "Bruno"],
      [3, "Carla"],
    ]);
  });
});

describe("partida de desempate entre dois", () => {
  it("escolhida, cria uma partida de desempate entre os dois, ainda sem placar", () => {
    const estado = estadoDe(escolherDesempate(anaEBrunoEmpatados(), "partida-de-desempate"));
    const [ana, bruno] = [id(estado, "Ana"), id(estado, "Bruno")];

    const situacao = situacaoDoDesempate(estado);
    expect(situacao).toMatchObject({ tipo: "em-disputa", empatados: [ana, bruno] });
    expect(situacao.tipo === "em-disputa" && situacao.partidas).toEqual([
      { id: expect.any(String), primeiro: ana, segundo: bruno, placar: null, penaltis: null },
    ]);
  });
});

/** Desempate com partida escolhida; devolve o estado e o id da partida de desempate. */
function comPartidaDeDesempate(): { estado: EstadoTorneio; partidaId: string } {
  const estado = estadoDe(escolherDesempate(anaEBrunoEmpatados(), "partida-de-desempate"));
  const situacao = situacaoDoDesempate(estado);
  if (situacao.tipo !== "em-disputa") throw new Error("esperava desempate em disputa");
  return { estado, partidaId: situacao.partidas[0]!.id };
}

describe("placar da partida de desempate", () => {
  it("quem vence a partida de desempate fica sozinho no 1º lugar, sem mudar pontos nem estatísticas", () => {
    const { estado: antes, partidaId } = comPartidaDeDesempate();
    const estatisticasAntes = classificacao(antes).map(({ posicao: _, ...resto }) => resto);

    // Ana é a primeira da partida de desempate: Ana 1 x 2 Bruno.
    const estado = estadoDe(lancarPlacarDoDesempate(antes, partidaId, 1, 2));

    expect(situacaoDoDesempate(estado)).toMatchObject({
      tipo: "resolvido",
      escolha: "partida-de-desempate",
      campeoes: [id(estado, "Bruno")],
    });
    expect(classificacao(estado).map((l) => [l.posicao, l.nome])).toEqual([
      [1, "Bruno"],
      [2, "Ana"],
      [3, "Carla"],
    ]);
    const estatisticasDepois = classificacao(estado).map(({ posicao: _, ...resto }) => resto);
    expect(estatisticasDepois).toEqual(expect.arrayContaining(estatisticasAntes));
    expect(classificacao(estado).find((l) => l.nome === "Bruno")).toMatchObject({ pontos: 4, jogos: 2, vitorias: 1 });
  });
});

describe("pênaltis na partida de desempate", () => {
  it("com o placar empatado, os pênaltis decidem o campeão", () => {
    const { estado: antes, partidaId } = comPartidaDeDesempate();
    // Ana 2 (4) x (3) 2 Bruno.
    const estado = estadoDe(lancarPlacarDoDesempate(antes, partidaId, 2, 2, { primeiro: 4, segundo: 3 }));

    const situacao = situacaoDoDesempate(estado);
    expect(situacao).toMatchObject({ tipo: "resolvido", campeoes: [id(estado, "Ana")] });
    expect(situacao.tipo === "resolvido" && situacao.partidas[0]).toMatchObject({
      placar: { primeiro: 2, segundo: 2 },
      penaltis: { primeiro: 4, segundo: 3 },
    });
    expect(classificacao(estado)[0]).toMatchObject({ posicao: 1, nome: "Ana" });
  });

  it("recusa pênaltis empatados", () => {
    const { estado, partidaId } = comPartidaDeDesempate();
    const resultado = lancarPlacarDoDesempate(estado, partidaId, 1, 1, { primeiro: 5, segundo: 5 });
    expect(resultado).toMatchObject({ ok: false, erro: { codigo: "penaltis-empatados" } });
  });

  it("recusa placar empatado sem pênaltis", () => {
    const { estado, partidaId } = comPartidaDeDesempate();
    const resultado = lancarPlacarDoDesempate(estado, partidaId, 0, 0);
    expect(resultado).toMatchObject({ ok: false, erro: { codigo: "penaltis-obrigatorios" } });
  });

  it("com vencedor no placar, ignora pênaltis informados", () => {
    const { estado: antes, partidaId } = comPartidaDeDesempate();
    const estado = estadoDe(lancarPlacarDoDesempate(antes, partidaId, 3, 1, { primeiro: 0, segundo: 5 }));
    const situacao = situacaoDoDesempate(estado);
    expect(situacao).toMatchObject({ tipo: "resolvido", campeoes: [id(estado, "Ana")] });
    expect(situacao.tipo === "resolvido" && situacao.partidas[0]!.penaltis).toBeNull();
  });
});

describe("escolha do desempate fora de hora", () => {
  it("recusa a escolha quando ainda falta placar", () => {
    let estado = iniciado("Ana", "Bruno", "Carla");
    estado = jogar(estado, "Ana", 1, 1, "Bruno");
    expect(escolherDesempate(estado, "posicao-dividida")).toMatchObject({
      ok: false,
      erro: { codigo: "sem-desempate-pendente" },
    });
  });

  it("recusa uma segunda escolha depois de feita a primeira", () => {
    const estado = estadoDe(escolherDesempate(anaEBrunoEmpatados(), "posicao-dividida"));
    expect(escolherDesempate(estado, "partida-de-desempate")).toMatchObject({ ok: false });
  });

  it("se um placar corrigido desfaz o empate, a escolha deixa de valer", () => {
    const { estado: comDesempate, partidaId } = comPartidaDeDesempate();
    const decidido = estadoDe(lancarPlacarDoDesempate(comDesempate, partidaId, 1, 0));
    const corrigido = jogar(decidido, "Bruno", 3, 0, "Carla");

    expect(situacaoDoDesempate(corrigido)).toEqual({ tipo: "sem-empate" });
    expect(classificacao(corrigido).map((l) => [l.posicao, l.nome])).toEqual([
      [1, "Bruno"],
      [2, "Ana"],
      [3, "Carla"],
    ]);
  });

  it("se o empate desfeito por um placar corrigido reaparece, é preciso escolher de novo", () => {
    const { estado: comDesempate, partidaId } = comPartidaDeDesempate();
    const decidido = estadoDe(lancarPlacarDoDesempate(comDesempate, partidaId, 3, 0));
    const desfeito = jogar(decidido, "Bruno", 3, 0, "Carla");
    const deVolta = jogar(desfeito, "Bruno", 2, 0, "Carla");

    expect(situacaoDoDesempate(deVolta)).toEqual({
      tipo: "aguardando-escolha",
      empatados: [id(deVolta, "Ana"), id(deVolta, "Bruno")],
    });
    expect(classificacao(deVolta).map((l) => [l.posicao, l.nome])).toEqual([
      [1, "Ana"],
      [1, "Bruno"],
      [3, "Carla"],
    ]);
  });
});

describe("três ou mais empatados", () => {
  it("escolhida a partida de desempate, fica aguardando o sorteio do mata-mata", () => {
    let estado = iniciado("Ana", "Bruno", "Carla");
    estado = jogar(estado, "Ana", 1, 0, "Bruno");
    estado = jogar(estado, "Bruno", 1, 0, "Carla");
    estado = jogar(estado, "Carla", 1, 0, "Ana");
    estado = estadoDe(escolherDesempate(estado, "partida-de-desempate"));
    expect(situacaoDoDesempate(estado)).toMatchObject({ tipo: "aguardando-sorteio" });
  });
});

describe("torneio guardado antes do desempate do 1º lugar", () => {
  it("é lido sem escolha de desempate", () => {
    const { desempate: _, ...antigo } = anaEBrunoEmpatados();
    const estado = lerEstado(JSON.parse(JSON.stringify(antigo)));
    expect(estado.desempate).toBeNull();
    expect(situacaoDoDesempate(estado)).toMatchObject({ tipo: "aguardando-escolha" });
  });
});

describe("torneio guardado com desempate do 1º lugar", () => {
  /** Guarda e lê o torneio com o desempate no formato em que era guardado até agora. */
  function guardadoELido(estado: EstadoTorneio, desempate: object): EstadoTorneio {
    return lerEstado(JSON.parse(JSON.stringify({ ...estado, desempate })));
  }

  it("em andamento, continua em disputa e pode ser decidido", () => {
    const estado = anaEBrunoEmpatados();
    const [ana, bruno] = [id(estado, "Ana"), id(estado, "Bruno")];
    const lido = guardadoELido(estado, {
      escolha: "partida-de-desempate",
      empatados: [ana, bruno],
      partidas: [{ id: "d1", primeiro: ana, segundo: bruno, placar: null, penaltis: null }],
      sorteio: null,
    });
    expect(situacaoDoDesempate(lido)).toMatchObject({ tipo: "em-disputa", partidas: [{ id: "d1" }] });

    const decidido = estadoDe(lancarPlacarDoDesempate(lido, "d1", 0, 1));
    expect(situacaoDoDesempate(decidido)).toMatchObject({ tipo: "resolvido", campeoes: [bruno] });
    expect(classificacao(decidido).map((l) => [l.posicao, l.nome])).toEqual([
      [1, "Bruno"],
      [2, "Ana"],
      [3, "Carla"],
    ]);
  });

  it("resolvido com posição dividida, continua resolvido e sobrevive a outras alterações", () => {
    const estado = anaEBrunoEmpatados();
    const [ana, bruno] = [id(estado, "Ana"), id(estado, "Bruno")];
    const lido = guardadoELido(estado, {
      escolha: "posicao-dividida",
      empatados: [ana, bruno],
      partidas: [],
      sorteio: null,
    });
    const partida = partidaEntre(lido, "Ana", "Carla");
    const relancado = estadoDe(lancarPlacar(lido, partida.id, partida.placar!.primeiro, partida.placar!.segundo));
    expect(situacaoDoDesempate(relancado)).toMatchObject({ tipo: "resolvido", campeoes: [ana, bruno] });
  });
});
