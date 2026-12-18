import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  apagarPlacar,
  classificacao,
  criarTorneio,
  desmarcarWO,
  iniciarTorneio,
  lancarPlacar,
  lerEstado,
  marcarWO,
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

/** Torneio iniciado sem sorteio (aleatório sempre 0), para os confrontos serem previsíveis. */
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

function linhaDe(estado: EstadoTorneio, nome: string): LinhaClassificacao {
  return classificacao(estado).find((l) => l.nome === nome)!;
}

/** Marca W.O. de "ausente" na partida contra "adversario", com o placar padrão. */
function wo(estado: EstadoTorneio, ausente: string, adversario: string): EstadoTorneio {
  const partida = partidaEntre(estado, ausente, adversario);
  return estadoDe(marcarWO(estado, partida.id, idDoParticipante(estado, ausente)));
}

describe("marcar W.O.", () => {
  it("sem placar informado, registra 3 x 0 para o adversário e conta na classificação", () => {
    const estado = wo(iniciado("Ana", "Bruno"), "Bruno", "Ana");

    expect(linhaDe(estado, "Ana")).toMatchObject({ jogos: 1, vitorias: 1, pontos: 3, golsPro: 3, golsContra: 0 });
    expect(linhaDe(estado, "Bruno")).toMatchObject({ jogos: 1, derrotas: 1, pontos: 0, golsPro: 0, golsContra: 3 });
  });

  it("a partida indica quem não jogou", () => {
    const estado = wo(iniciado("Ana", "Bruno"), "Bruno", "Ana");
    expect(partidaEntre(estado, "Ana", "Bruno").wo).toBe(idDoParticipante(estado, "Bruno"));
  });

  it("aceita um placar alterado, que vale na classificação", () => {
    const inicio = iniciado("Ana", "Bruno");
    const partida = partidaEntre(inicio, "Ana", "Bruno");
    const brunoPrimeiro = partida.primeiro === idDoParticipante(inicio, "Bruno");
    // Bruno não jogou; Ana vence por 2 x 1.
    const [golsPrimeiro, golsSegundo] = brunoPrimeiro ? [1, 2] : [2, 1];

    const estado = estadoDe(marcarWO(inicio, partida.id, idDoParticipante(inicio, "Bruno"), golsPrimeiro, golsSegundo));

    expect(linhaDe(estado, "Ana")).toMatchObject({ vitorias: 1, pontos: 3, golsPro: 2, golsContra: 1 });
    expect(linhaDe(estado, "Bruno")).toMatchObject({ derrotas: 1, golsPro: 1, golsContra: 2 });
  });

  it("recusa quem não está na partida", () => {
    const estado = iniciado("Ana", "Bruno", "Carla");
    const partida = partidaEntre(estado, "Ana", "Bruno");
    const resultado = marcarWO(estado, partida.id, idDoParticipante(estado, "Carla"));
    expect(resultado.ok || resultado.erro.codigo).toBe("participante-inexistente");
  });

  it.each([
    [-1, 3],
    [1.5, 0],
    [Number.NaN, 3],
  ])("recusa gols inválidos (%s x %s)", (golsPrimeiro, golsSegundo) => {
    const estado = iniciado("Ana", "Bruno");
    const partida = partidaEntre(estado, "Ana", "Bruno");
    const resultado = marcarWO(estado, partida.id, partida.primeiro, golsPrimeiro, golsSegundo);
    expect(resultado.ok || resultado.erro.codigo).toBe("placar-invalido");
  });

  it.each([
    [1, 1],
    [2, 0],
  ])("recusa placar em que o adversário não vence (%s x %s para quem não jogou)", (golsAusente, golsAdversario) => {
    const estado = iniciado("Ana", "Bruno");
    const partida = partidaEntre(estado, "Ana", "Bruno");
    const resultado = marcarWO(estado, partida.id, partida.primeiro, golsAusente, golsAdversario);
    expect(resultado.ok || resultado.erro.codigo).toBe("placar-invalido");
  });

  it("recusa partida que não existe", () => {
    const estado = iniciado("Ana", "Bruno");
    const resultado = marcarWO(estado, "r99-1", idDoParticipante(estado, "Ana"));
    expect(resultado.ok || resultado.erro.codigo).toBe("partida-inexistente");
  });
});

describe("converter W.O. e partida normal", () => {
  it("desmarcar W.O. torna a partida normal, mantendo o placar", () => {
    const comWO = wo(iniciado("Ana", "Bruno"), "Bruno", "Ana");
    const partida = partidaEntre(comWO, "Ana", "Bruno");

    const estado = estadoDe(desmarcarWO(comWO, partida.id));

    expect(partidaEntre(estado, "Ana", "Bruno")).toMatchObject({ wo: null, placar: partida.placar });
    expect(linhaDe(estado, "Ana")).toMatchObject({ vitorias: 1, golsPro: 3 });
  });

  it("lançar placar numa partida W.O. a torna normal, aceitando até empate", () => {
    const comWO = wo(iniciado("Ana", "Bruno"), "Bruno", "Ana");
    const partida = partidaEntre(comWO, "Ana", "Bruno");

    const estado = estadoDe(lancarPlacar(comWO, partida.id, 1, 1));

    expect(partidaEntre(estado, "Ana", "Bruno").wo).toBeNull();
    expect(linhaDe(estado, "Ana")).toMatchObject({ empates: 1, pontos: 1 });
  });

  it("uma partida normal já jogada vira W.O. com o placar padrão", () => {
    const inicio = iniciado("Ana", "Bruno");
    const partida = partidaEntre(inicio, "Ana", "Bruno");
    const jogada = estadoDe(lancarPlacar(inicio, partida.id, 1, 1));

    const estado = wo(jogada, "Ana", "Bruno");

    expect(partidaEntre(estado, "Ana", "Bruno").wo).toBe(idDoParticipante(estado, "Ana"));
    expect(linhaDe(estado, "Bruno")).toMatchObject({ vitorias: 1, golsPro: 3, golsContra: 0 });
    expect(linhaDe(estado, "Ana")).toMatchObject({ derrotas: 1, empates: 0 });
  });

  it("apagar o placar de um W.O. devolve a partida ao estado de não jogada", () => {
    const comWO = wo(iniciado("Ana", "Bruno"), "Bruno", "Ana");
    const estado = estadoDe(apagarPlacar(comWO, partidaEntre(comWO, "Ana", "Bruno").id));

    expect(partidaEntre(estado, "Ana", "Bruno")).toMatchObject({ wo: null, placar: null });
    expect(linhaDe(estado, "Ana").jogos).toBe(0);
  });

  it("recusa desmarcar W.O. de partida que não existe", () => {
    const resultado = desmarcarWO(iniciado("Ana", "Bruno"), "r99-1");
    expect(resultado.ok || resultado.erro.codigo).toBe("partida-inexistente");
  });
});

describe("quem desistiu", () => {
  it("as partidas que já jogou continuam valendo", () => {
    let estado = iniciado("Ana", "Bruno", "Carla");
    const jogada = partidaEntre(estado, "Bruno", "Carla");
    const brunoPrimeiro = jogada.primeiro === idDoParticipante(estado, "Bruno");
    // Bruno venceu Carla por 2 x 0 e depois desistiu.
    estado = estadoDe(lancarPlacar(estado, jogada.id, brunoPrimeiro ? 2 : 0, brunoPrimeiro ? 0 : 2));
    estado = wo(estado, "Bruno", "Ana");

    expect(linhaDe(estado, "Bruno")).toMatchObject({ jogos: 2, vitorias: 1, derrotas: 1, pontos: 3, golsPro: 2, golsContra: 3 });
    expect(linhaDe(estado, "Carla")).toMatchObject({ jogos: 1, derrotas: 1 });
  });
});

describe("torneio guardado antes do W.O.", () => {
  it("lê partidas sem o campo de W.O. como partidas normais", () => {
    const antigo = lerEstado({
      versao: 1,
      nome: "Torneio Teste",
      fase: "em-andamento",
      participantes: [
        { id: "p1", nome: "Renan" },
        { id: "p2", nome: "Jão" },
      ],
      proximoIdParticipante: 3,
      rodadas: [{ numero: 1, folga: null, partidas: [{ id: "r1-1", primeiro: "p1", segundo: "p2", placar: { primeiro: 2, segundo: 1 } }] }],
    });

    expect(rodadas(antigo)[0]!.partidas[0]!.wo).toBeNull();
    expect(linhaDe(estadoDe(marcarWO(antigo, "r1-1", "p2")), "Renan")).toMatchObject({ pontos: 3, golsPro: 3 });
  });
});
