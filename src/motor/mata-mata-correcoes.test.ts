import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  apagarPlacarDoMataMata,
  criarTorneio,
  decidirDisputaDoTerceiro,
  desmarcarWODoMataMata,
  fasesDaChave,
  iniciarTorneio,
  lancarPlacarDoMataMata,
  lerEstado,
  situacaoDoTerceiroLugar,
  marcarWODoMataMata,
  type EstadoTorneio,
  type PartidaDaChave,
  type Placar,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

/** Mata-mata de 4 iniciado: semifinais nos jogos 1 e 2, final no jogo 3. */
function iniciado(): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Copa", { formato: "mata-mata" }));
  for (const nome of ["Ana", "Bruno", "Carla", "Davi"]) estado = estadoDe(adicionarParticipante(estado, nome));
  return estadoDe(iniciarTorneio(estado, () => 0));
}

function partida(estado: EstadoTorneio, numero: number): PartidaDaChave {
  return fasesDaChave(estado)
    .flatMap((f) => f.partidas)
    .find((p) => p.numero === numero)!;
}

/** Lança o placar; se a decisão sobre o 3º lugar estiver pendente, decide antes que não haverá disputa (tratada em terceiro-lugar.test.ts). */
function jogar(estado: EstadoTorneio, numero: number, gols: [number, number], penaltis: Placar | null = null): EstadoTorneio {
  if (situacaoDoTerceiroLugar(estado).decisao === "pendente") estado = estadoDe(decidirDisputaDoTerceiro(estado, false));
  return estadoDe(lancarPlacarDoMataMata(estado, partida(estado, numero).id, gols[0], gols[1], penaltis));
}

describe("W.O. no mata-mata", () => {
  it("sem placar informado, registra 3 x 0 para o adversário de quem não jogou, que avança sem pênaltis", () => {
    const inicial = iniciado();
    const { id, primeiro, segundo } = partida(inicial, 1);
    const estado = estadoDe(marcarWODoMataMata(inicial, id, primeiro!));

    expect(partida(estado, 1)).toMatchObject({
      wo: primeiro,
      placar: { primeiro: 0, segundo: 3 },
      penaltis: null,
      vencedor: segundo,
    });
    expect(partida(estado, 3).primeiro).toBe(segundo);
  });

  it("o placar do W.O. pode ser ajustado, desde que dê a vitória ao adversário de quem não jogou", () => {
    const inicial = iniciado();
    const { id, primeiro, segundo } = partida(inicial, 2);

    const estado = estadoDe(marcarWODoMataMata(inicial, id, segundo!, 1, 0));
    expect(partida(estado, 2)).toMatchObject({ wo: segundo, placar: { primeiro: 1, segundo: 0 }, vencedor: primeiro });
    expect(partida(estado, 3).segundo).toBe(primeiro);
    for (const [a, b] of [
      [0, 1],
      [2, 2],
      [-1, -3],
    ] as const) {
      expect(marcarWODoMataMata(inicial, id, segundo!, a, b)).toMatchObject({ ok: false, erro: { codigo: "placar-invalido" } });
    }
  });

  it("quem não jogou precisa ser um dos dois da partida, e a partida precisa estar definida", () => {
    const inicial = iniciado();
    const jogo1 = partida(inicial, 1);
    expect(marcarWODoMataMata(inicial, jogo1.id, partida(inicial, 2).primeiro!)).toMatchObject({
      ok: false,
      erro: { codigo: "participante-inexistente" },
    });
    expect(marcarWODoMataMata(inicial, partida(inicial, 3).id, jogo1.primeiro!)).toMatchObject({
      ok: false,
      erro: { codigo: "partida-indefinida" },
    });
  });

  it("um placar lançado depois do W.O. deixa a partida normal", () => {
    const inicial = iniciado();
    const { id, primeiro } = partida(inicial, 1);
    const estado = jogar(estadoDe(marcarWODoMataMata(inicial, id, primeiro!)), 1, [0, 2]);
    expect(partida(estado, 1)).toMatchObject({ wo: null, placar: { primeiro: 0, segundo: 2 } });
  });

  it("o W.O. fica guardado: lido de novo, a partida continua W.O.", () => {
    const inicial = iniciado();
    const { id, primeiro } = partida(inicial, 1);
    const estado = estadoDe(marcarWODoMataMata(inicial, id, primeiro!));
    expect(partida(lerEstado(JSON.parse(JSON.stringify(estado))), 1).wo).toBe(primeiro);
  });

  it("uma chave guardada antes do W.O. no mata-mata é lida com as partidas sem W.O.", () => {
    const antigo = JSON.parse(JSON.stringify(jogar(iniciado(), 1, [2, 0])));
    for (const p of antigo.chave.partidas) delete p.wo;
    const relido = lerEstado(antigo);
    expect(fasesDaChave(relido).flatMap((f) => f.partidas.map((p) => p.wo))).toEqual([null, null, null]);
    expect(partida(relido, 3).primeiro).toBe(partida(relido, 1).primeiro);
  });
});

describe("desmarcar W.O. e apagar placar no mata-mata", () => {
  it("desmarcar o W.O. devolve a partida a não jogada e tira o vencedor da partida seguinte", () => {
    const inicial = iniciado();
    const { id, primeiro } = partida(inicial, 1);
    const estado = estadoDe(desmarcarWODoMataMata(estadoDe(marcarWODoMataMata(inicial, id, primeiro!)), id));

    expect(partida(estado, 1)).toMatchObject({ wo: null, placar: null, penaltis: null, vencedor: null });
    expect(partida(estado, 3).primeiro).toBeNull();
  });

  it("apagar o placar devolve a partida a não jogada e tira o vencedor da partida seguinte", () => {
    let estado = jogar(iniciado(), 1, [1, 1], { primeiro: 4, segundo: 2 });
    estado = estadoDe(apagarPlacarDoMataMata(estado, partida(estado, 1).id));

    expect(partida(estado, 1)).toMatchObject({ placar: null, penaltis: null, wo: null, vencedor: null });
    expect(partida(estado, 3).primeiro).toBeNull();
  });

  it("apagar ou desmarcar com a partida seguinte já jogada é recusado, pedindo para apagar aquele placar antes", () => {
    let estado = iniciado();
    estado = estadoDe(marcarWODoMataMata(estado, partida(estado, 1).id, partida(estado, 1).primeiro!));
    estado = jogar(jogar(estado, 2, [1, 0]), 3, [2, 1]);
    const id = partida(estado, 1).id;

    for (const resultado of [apagarPlacarDoMataMata(estado, id), desmarcarWODoMataMata(estado, id)]) {
      expect(resultado).toMatchObject({ ok: false, erro: { codigo: "partida-seguinte-jogada" } });
      if (!resultado.ok) expect(resultado.erro.mensagem).toMatch(/jogo 3 já tem placar.*Apague aquele placar antes/);
    }
    // Apagando a final primeiro, a semifinal pode ser apagada.
    estado = estadoDe(apagarPlacarDoMataMata(estado, partida(estado, 3).id));
    estado = estadoDe(apagarPlacarDoMataMata(estado, id));
    expect(partida(estado, 3)).toMatchObject({ primeiro: null, placar: null });
  });

  it("apagar ou desmarcar fora de um mata-mata em andamento é recusado", () => {
    let estado = estadoDe(criarTorneio("Copa", { formato: "mata-mata" }));
    expect(apagarPlacarDoMataMata(estado, "m1")).toMatchObject({ ok: false, erro: { codigo: "torneio-nao-comecou" } });
    estado = iniciado();
    expect(desmarcarWODoMataMata(estado, "x9")).toMatchObject({ ok: false, erro: { codigo: "partida-inexistente" } });
  });
});

describe("correções no mata-mata", () => {
  /** Semifinais e final jogadas, com o primeiro de cada partida vencendo. */
  function tudoJogado(): EstadoTorneio {
    return jogar(jogar(jogar(iniciado(), 1, [2, 0]), 2, [1, 0]), 3, [3, 1]);
  }

  it("uma correção que mantém o vencedor é sempre aceita, mesmo com a partida seguinte jogada", () => {
    let estado = tudoJogado();
    const vencedor = partida(estado, 1).vencedor;

    estado = jogar(estado, 1, [5, 4]);
    expect(partida(estado, 1)).toMatchObject({ placar: { primeiro: 5, segundo: 4 }, vencedor });
    estado = jogar(estado, 1, [0, 0], { primeiro: 3, segundo: 1 });
    expect(partida(estado, 1)).toMatchObject({ penaltis: { primeiro: 3, segundo: 1 }, vencedor });
    estado = estadoDe(marcarWODoMataMata(estado, partida(estado, 1).id, partida(estado, 1).segundo!));
    expect(partida(estado, 1)).toMatchObject({ wo: partida(estado, 1).segundo, vencedor });
    expect(partida(estado, 3)).toMatchObject({ primeiro: vencedor, placar: { primeiro: 3, segundo: 1 } });
  });

  it("uma correção que troca o vencedor põe o novo vencedor na partida seguinte, se ela não tiver placar", () => {
    let estado = jogar(jogar(iniciado(), 1, [2, 0]), 2, [1, 0]);
    const jogo1 = partida(estado, 1);

    estado = jogar(estado, 1, [1, 1], { primeiro: 2, segundo: 4 });
    expect(partida(estado, 3)).toMatchObject({ primeiro: jogo1.segundo, segundo: partida(estado, 2).primeiro });
    estado = estadoDe(marcarWODoMataMata(estado, jogo1.id, jogo1.segundo!));
    expect(partida(estado, 3).primeiro).toBe(jogo1.primeiro);
  });

  it("uma correção que troca o vencedor é recusada, com mensagem clara, se a partida seguinte já tiver placar", () => {
    const estado = tudoJogado();
    const jogo2 = partida(estado, 2);

    const tentativas = [
      lancarPlacarDoMataMata(estado, jogo2.id, 0, 1),
      lancarPlacarDoMataMata(estado, jogo2.id, 2, 2, { primeiro: 0, segundo: 1 }),
      marcarWODoMataMata(estado, jogo2.id, jogo2.primeiro!),
    ];
    for (const resultado of tentativas) {
      expect(resultado).toMatchObject({ ok: false, erro: { codigo: "partida-seguinte-jogada" } });
      if (!resultado.ok) {
        expect(resultado.erro.mensagem).toBe("Essa correção muda o vencedor, mas o jogo 3 já tem placar. Apague aquele placar antes.");
      }
    }
    expect(partida(estado, 3)).toMatchObject({ segundo: jogo2.primeiro, placar: { primeiro: 3, segundo: 1 } });
  });

  it("com 8 participantes, a regra vale entre quartas e semifinal: só a partida seguinte importa", () => {
    let estado = estadoDe(criarTorneio("Copa", { formato: "mata-mata" }));
    for (const nome of "Ana Bruno Carla Davi Eva Fábio Gabi Hugo".split(" ")) estado = estadoDe(adicionarParticipante(estado, nome));
    estado = estadoDe(iniciarTorneio(estado, () => 0));
    for (let numero = 1; numero <= 4; numero++) estado = jogar(estado, numero, [1, 0]);
    estado = jogar(estado, 5, [2, 0]);

    // O jogo 3 alimenta o jogo 6, ainda sem placar: a troca é aceita.
    estado = jogar(estado, 3, [0, 1]);
    expect(partida(estado, 6).primeiro).toBe(partida(estado, 3).segundo);
    // O jogo 1 alimenta o jogo 5, já jogado: a troca é recusada.
    expect(lancarPlacarDoMataMata(estado, partida(estado, 1).id, 0, 1)).toMatchObject({
      ok: false,
      erro: { codigo: "partida-seguinte-jogada", mensagem: expect.stringMatching(/jogo 5/) },
    });
  });

  it("desmarcar o W.O. de uma partida que não é W.O. não muda nada", () => {
    const estado = jogar(iniciado(), 1, [2, 0]);
    expect(fasesDaChave(estadoDe(desmarcarWODoMataMata(estado, partida(estado, 1).id)))).toEqual(fasesDaChave(estado));
  });
});

describe("W.O. e correções numa chave com folga", () => {
  it("com 5 participantes, o W.O. da única partida da 1ª fase leva o adversário à semifinal contra quem folgou, e a regra de correção vale", () => {
    let estado = estadoDe(criarTorneio("Copa", { formato: "mata-mata" }));
    for (const nome of ["Ana", "Bruno", "Carla", "Davi", "Eva"]) estado = estadoDe(adicionarParticipante(estado, nome));
    estado = estadoDe(iniciarTorneio(estado, () => 0));
    const jogo1 = partida(estado, 1);

    estado = estadoDe(marcarWODoMataMata(estado, jogo1.id, jogo1.primeiro!));
    expect(fasesDaChave(estado)[0]!.partidas).toHaveLength(1);
    const semifinal = partida(estado, 3);
    expect([semifinal.primeiro, semifinal.segundo]).toContain(jogo1.segundo);
    expect([semifinal.primeiro, semifinal.segundo]).not.toContain(null);

    estado = jogar(estado, 3, [1, 0]);
    expect(apagarPlacarDoMataMata(estado, jogo1.id)).toMatchObject({ ok: false, erro: { codigo: "partida-seguinte-jogada" } });
    expect(marcarWODoMataMata(estado, jogo1.id, jogo1.primeiro!, 2, 0)).toMatchObject({ ok: false, erro: { codigo: "placar-invalido" } });
    estado = estadoDe(marcarWODoMataMata(estado, jogo1.id, jogo1.primeiro!, 0, 2));
    expect(partida(estado, 1).placar).toEqual({ primeiro: 0, segundo: 2 });
  });
});
