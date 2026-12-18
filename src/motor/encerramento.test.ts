import { describe, expect, it } from "vitest";
import * as motor from "./torneio";
import {
  adicionarParticipante,
  campeoes,
  criarTorneio,
  encerrarTorneio,
  escolherDesempate,
  iniciarTorneio,
  lancarPlacar,
  lancarPlacarDoDesempate,
  podeEncerrar,
  rodadas,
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

/** Ana vence todos: campeã sem empate. */
function anaCampea(): EstadoTorneio {
  let estado = iniciado("Ana", "Bruno", "Carla");
  estado = jogar(estado, "Ana", 2, 0, "Bruno");
  estado = jogar(estado, "Ana", 3, 1, "Carla");
  return jogar(estado, "Bruno", 1, 1, "Carla");
}

/** Ana e Bruno empatam entre si e vencem Carla pelo mesmo placar: empatados em tudo no 1º lugar. */
function anaEBrunoEmpatados(): EstadoTorneio {
  let estado = iniciado("Ana", "Bruno", "Carla");
  estado = jogar(estado, "Ana", 1, 1, "Bruno");
  estado = jogar(estado, "Ana", 2, 0, "Carla");
  return jogar(estado, "Bruno", 2, 0, "Carla");
}

describe("quando o torneio pode ser encerrado", () => {
  it("com todas as partidas com placar e sem empate no 1º lugar, pode encerrar", () => {
    expect(podeEncerrar(anaCampea())).toBe(true);
  });

  it("enquanto falta placar em alguma partida, não pode encerrar", () => {
    let estado = iniciado("Ana", "Bruno", "Carla");
    estado = jogar(estado, "Ana", 2, 0, "Bruno");
    estado = jogar(estado, "Ana", 3, 1, "Carla");
    expect(podeEncerrar(estado)).toBe(false);
    expect(encerrarTorneio(estado)).toMatchObject({ ok: false, erro: { codigo: "nao-pode-encerrar" } });
  });

  it("antes do início, não pode encerrar", () => {
    const estado = estadoDe(criarTorneio("Torneio"));
    expect(podeEncerrar(estado)).toBe(false);
    expect(encerrarTorneio(estado)).toMatchObject({ ok: false, erro: { codigo: "nao-pode-encerrar" } });
  });

  it("com empate no 1º lugar esperando a escolha, não pode encerrar", () => {
    expect(podeEncerrar(anaEBrunoEmpatados())).toBe(false);
    expect(encerrarTorneio(anaEBrunoEmpatados())).toMatchObject({ ok: false, erro: { codigo: "nao-pode-encerrar" } });
  });

  it("com a partida de desempate ainda sem placar, não pode encerrar", () => {
    const estado = estadoDe(escolherDesempate(anaEBrunoEmpatados(), "partida-de-desempate"));
    expect(podeEncerrar(estado)).toBe(false);
  });

  it("com o desempate resolvido (partida jogada ou posição dividida), pode encerrar", () => {
    const comPartida = estadoDe(escolherDesempate(anaEBrunoEmpatados(), "partida-de-desempate"));
    expect(podeEncerrar(estadoDe(lancarPlacarDoDesempate(comPartida, "d1", 2, 1)))).toBe(true);
    expect(podeEncerrar(estadoDe(escolherDesempate(anaEBrunoEmpatados(), "posicao-dividida")))).toBe(true);
  });
});

describe("depois do encerramento", () => {
  const RECUSA = { ok: false, erro: { codigo: "torneio-encerrado" } };

  it("o torneio fica encerrado", () => {
    const estado = estadoDe(encerrarTorneio(anaCampea()));
    expect(motor.statusDoTorneio(estado)).toBe("encerrado");
    expect(podeEncerrar(estado)).toBe(false);
  });

  it("recusa lançar, corrigir ou apagar placares e marcar W.O.", () => {
    const estado = estadoDe(encerrarTorneio(anaCampea()));
    const partida = partidaEntre(estado, "Bruno", "Carla");
    expect(lancarPlacar(estado, partida.id, 0, 5)).toMatchObject(RECUSA);
    expect(motor.apagarPlacar(estado, partida.id)).toMatchObject(RECUSA);
    expect(motor.marcarWO(estado, partida.id, partida.primeiro)).toMatchObject(RECUSA);
    expect(motor.desmarcarWO(estado, partida.id)).toMatchObject(RECUSA);
  });

  it("recusa corrigir a partida de desempate", () => {
    const comPartida = estadoDe(escolherDesempate(anaEBrunoEmpatados(), "partida-de-desempate"));
    const estado = estadoDe(encerrarTorneio(estadoDe(lancarPlacarDoDesempate(comPartida, "d1", 2, 1))));
    expect(lancarPlacarDoDesempate(estado, "d1", 0, 3)).toMatchObject(RECUSA);
  });

  it("recusa encerrar de novo", () => {
    expect(encerrarTorneio(estadoDe(encerrarTorneio(anaCampea())))).toMatchObject(RECUSA);
  });

  // Rede de segurança: toda operação exportada pelo motor (função que devolve um Resultado)
  // precisa recusar um torneio encerrado, inclusive as que forem criadas depois.
  it("toda operação do motor recusa alterar um torneio encerrado", () => {
    const estado = estadoDe(encerrarTorneio(anaCampea()));
    const naoAlteramUmTorneio = new Set(["criarTorneio", "criarNovoTorneio", "lerEstado"]);
    const operacoes = Object.entries(motor).filter(
      ([nome, valor]) => typeof valor === "function" && !naoAlteramUmTorneio.has(nome),
    ) as [string, (...args: unknown[]) => unknown][];
    const verificadas: string[] = [];
    for (const [nome, funcao] of operacoes) {
      const resultado = funcao(estado, "p1", 1, 0, () => 0);
      if (resultado && typeof resultado === "object" && "ok" in resultado) {
        expect(resultado, nome).toMatchObject(RECUSA);
        verificadas.push(nome);
      }
    }
    expect(verificadas).toEqual(expect.arrayContaining(["lancarPlacar", "adicionarParticipante", "iniciarTorneio"]));
  });
});

describe("campeão", () => {
  it("com o torneio encerrado sem empate, o 1º colocado é o campeão", () => {
    const estado = estadoDe(encerrarTorneio(anaCampea()));
    expect(campeoes(estado)).toEqual([id(estado, "Ana")]);
  });

  it("com a partida de desempate, o vencedor dela é o campeão", () => {
    const comPartida = estadoDe(escolherDesempate(anaEBrunoEmpatados(), "partida-de-desempate"));
    const d1 = comPartida.desempate!.partidas[0]!;
    // Quem aparece em segundo na partida vence nos pênaltis.
    const estado = estadoDe(encerrarTorneio(estadoDe(lancarPlacarDoDesempate(comPartida, "d1", 1, 1, { primeiro: 3, segundo: 4 }))));
    expect(campeoes(estado)).toEqual([d1.segundo]);
  });

  it("com posição dividida no 1º lugar, todos os empatados são campeões", () => {
    const estado = estadoDe(encerrarTorneio(estadoDe(escolherDesempate(anaEBrunoEmpatados(), "posicao-dividida"))));
    expect(campeoes(estado)).toEqual([id(estado, "Ana"), id(estado, "Bruno")]);
  });

  it("antes do encerramento, ainda não há campeão anunciado", () => {
    expect(campeoes(anaCampea())).toEqual([]);
  });

  it("um torneio encerrado continua encerrado ao ser lido de novo", () => {
    const estado = estadoDe(encerrarTorneio(anaCampea()));
    const lido = motor.lerEstado(JSON.parse(JSON.stringify(estado)));
    expect(motor.statusDoTorneio(lido)).toBe("encerrado");
    expect(campeoes(lido)).toEqual([id(estado, "Ana")]);
  });
});
