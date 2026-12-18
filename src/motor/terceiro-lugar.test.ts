import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  campeoes,
  encerrarTorneio,
  lerEstado,
  podeEncerrar,
  podio,
  apagarPlacarDoMataMata,
  criarTorneio,
  decidirDisputaDoTerceiro,
  desmarcarWODoMataMata,
  fasesDaChave,
  iniciarTorneio,
  lancarPlacarDoMataMata,
  marcarWODoMataMata,
  situacaoDoTerceiroLugar,
  type EstadoTorneio,
  type PartidaDaChave,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

/** Mata-mata iniciado com os nomes na ordem da chave: com 4, semifinais nos jogos 1 e 2, final no jogo 3. */
function iniciado(nomes = ["Ana", "Bruno", "Carla", "Davi"]): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Copa", { formato: "mata-mata" }));
  for (const nome of nomes) estado = estadoDe(adicionarParticipante(estado, nome));
  return estadoDe(iniciarTorneio(estado, () => 0));
}

function partida(estado: EstadoTorneio, numero: number): PartidaDaChave {
  return fasesDaChave(estado)
    .flatMap((f) => f.partidas)
    .find((p) => p.numero === numero)!;
}

function jogar(estado: EstadoTorneio, numero: number, gols: [number, number]): EstadoTorneio {
  return estadoDe(lancarPlacarDoMataMata(estado, partida(estado, numero).id, gols[0], gols[1]));
}

/** Semifinais jogadas: o primeiro de cada uma vence. */
function semifinaisJogadas(): EstadoTorneio {
  return jogar(jogar(iniciado(), 1, [2, 0]), 2, [1, 0]);
}

describe("decisão sobre a disputa de 3º lugar", () => {
  it("só é pedida quando as duas semifinais têm vencedor", () => {
    let estado = iniciado();
    expect(situacaoDoTerceiroLugar(estado).decisao).toBe("indisponivel");
    expect(decidirDisputaDoTerceiro(estado, true)).toMatchObject({ ok: false, erro: { codigo: "decisao-do-terceiro-indisponivel" } });

    estado = jogar(estado, 1, [2, 0]);
    expect(situacaoDoTerceiroLugar(estado).decisao).toBe("indisponivel");

    estado = jogar(estado, 2, [1, 0]);
    expect(situacaoDoTerceiroLugar(estado).decisao).toBe("pendente");
  });

  it("lançar a final antes da decisão é recusado com mensagem clara; depois dela, é aceito", () => {
    const estado = semifinaisJogadas();
    const final = partida(estado, 3);
    const recusa = lancarPlacarDoMataMata(estado, final.id, 1, 0);
    expect(recusa).toMatchObject({ ok: false, erro: { codigo: "decisao-do-terceiro-pendente" } });
    if (!recusa.ok) expect(recusa.erro.mensagem).toMatch(/3º lugar/);
    expect(marcarWODoMataMata(estado, final.id, final.primeiro!)).toMatchObject({
      ok: false,
      erro: { codigo: "decisao-do-terceiro-pendente" },
    });

    for (const havera of [true, false]) {
      const decidido = estadoDe(decidirDisputaDoTerceiro(estado, havera));
      expect(lancarPlacarDoMataMata(decidido, final.id, 1, 0)).toMatchObject({ ok: true });
    }
  });

  it("com disputa, a partida é entre os perdedores das semifinais; sem disputa, não há partida", () => {
    const estado = semifinaisJogadas();
    const [semi1, semi2] = [partida(estado, 1), partida(estado, 2)];

    const com = situacaoDoTerceiroLugar(estadoDe(decidirDisputaDoTerceiro(estado, true)));
    expect(com.decisao).toBe("com-disputa");
    expect(com.partida).toMatchObject({ primeiro: semi1.segundo, segundo: semi2.segundo, placar: null, vencedor: null });

    const sem = situacaoDoTerceiroLugar(estadoDe(decidirDisputaDoTerceiro(estado, false)));
    expect(sem).toMatchObject({ decisao: "sem-disputa", partida: null });
  });

  it("pode ser revista enquanto a final e a disputa estiverem sem placar", () => {
    let estado = estadoDe(decidirDisputaDoTerceiro(semifinaisJogadas(), true));
    estado = estadoDe(decidirDisputaDoTerceiro(estado, false));
    expect(situacaoDoTerceiroLugar(estado)).toMatchObject({ decisao: "sem-disputa", podeDecidir: true });
    estado = estadoDe(decidirDisputaDoTerceiro(estado, true));
    expect(situacaoDoTerceiroLugar(estado)).toMatchObject({ decisao: "com-disputa", podeDecidir: true });

    // Com a disputa jogada, a decisão trava; apagando o placar, volta a poder mudar.
    const terceiro = situacaoDoTerceiroLugar(estado).partida!;
    const comDisputaJogada = estadoDe(lancarPlacarDoMataMata(estado, terceiro.id, 2, 1));
    expect(situacaoDoTerceiroLugar(comDisputaJogada).podeDecidir).toBe(false);
    expect(decidirDisputaDoTerceiro(comDisputaJogada, false)).toMatchObject({
      ok: false,
      erro: { codigo: "decisao-do-terceiro-travada" },
    });
    const apagada = estadoDe(apagarPlacarDoMataMata(comDisputaJogada, terceiro.id));
    expect(decidirDisputaDoTerceiro(apagada, false)).toMatchObject({ ok: true });

    // Com a final jogada, também trava.
    const comFinalJogada = jogar(estado, 3, [1, 0]);
    expect(decidirDisputaDoTerceiro(comFinalJogada, false)).toMatchObject({
      ok: false,
      erro: { codigo: "decisao-do-terceiro-travada" },
    });
  });
});

describe("partida da disputa de 3º lugar", () => {
  function comDisputa(): EstadoTorneio {
    return estadoDe(decidirDisputaDoTerceiro(semifinaisJogadas(), true));
  }
  const disputa = (estado: EstadoTorneio) => situacaoDoTerceiroLugar(estado).partida!;

  it("segue as regras das outras partidas: pênaltis no empate e W.O.", () => {
    const estado = comDisputa();
    const { id, primeiro, segundo } = disputa(estado);
    expect(lancarPlacarDoMataMata(estado, id, 1, 1)).toMatchObject({ ok: false, erro: { codigo: "penaltis-obrigatorios" } });
    const nosPenaltis = estadoDe(lancarPlacarDoMataMata(estado, id, 1, 1, { primeiro: 3, segundo: 4 }));
    expect(disputa(nosPenaltis).vencedor).toBe(segundo);

    const wo = estadoDe(marcarWODoMataMata(estado, id, segundo!));
    expect(disputa(wo)).toMatchObject({ wo: segundo, placar: { primeiro: 3, segundo: 0 }, vencedor: primeiro });
    expect(disputa(estadoDe(desmarcarWODoMataMata(wo, id)))).toMatchObject({ wo: null, placar: null, vencedor: null });
  });

  it("corrigir uma semifinal atualiza quem joga a final e a disputa, enquanto elas não têm placar", () => {
    const estado = comDisputa();
    const semi1 = partida(estado, 1);
    const corrigido = jogar(estado, 1, [0, 2]);
    expect(partida(corrigido, 3).primeiro).toBe(semi1.segundo);
    expect(disputa(corrigido).primeiro).toBe(semi1.primeiro);

    // Apagar a semifinal deixa os dois lados em aberto; a decisão continua tomada.
    const apagado = estadoDe(apagarPlacarDoMataMata(estado, semi1.id));
    expect(partida(apagado, 3).primeiro).toBeNull();
    expect(situacaoDoTerceiroLugar(apagado)).toMatchObject({ decisao: "com-disputa", partida: { primeiro: null } });
    expect(lancarPlacarDoMataMata(apagado, disputa(apagado).id, 1, 0)).toMatchObject({
      ok: false,
      erro: { codigo: "partida-indefinida" },
    });
  });

  it("trocar o vencedor de uma semifinal é recusado se a disputa já tem placar; manter o vencedor é aceito", () => {
    let estado = comDisputa();
    estado = estadoDe(lancarPlacarDoMataMata(estado, disputa(estado).id, 2, 1));
    const semi2 = partida(estado, 2);

    const recusa = lancarPlacarDoMataMata(estado, semi2.id, 0, 1);
    expect(recusa).toMatchObject({ ok: false, erro: { codigo: "partida-seguinte-jogada" } });
    if (!recusa.ok) expect(recusa.erro.mensagem).toContain(`jogo ${disputa(estado).numero}`);
    expect(apagarPlacarDoMataMata(estado, semi2.id)).toMatchObject({ ok: false, erro: { codigo: "partida-seguinte-jogada" } });
    expect(lancarPlacarDoMataMata(estado, semi2.id, 3, 0)).toMatchObject({ ok: true });
  });
});

describe("encerramento e pódio", () => {
  it("sem disputa: encerra com a final jogada e o pódio tem campeão e vice, sem 3º lugar", () => {
    let estado = estadoDe(decidirDisputaDoTerceiro(semifinaisJogadas(), false));
    const final = partida(estado, 3);
    expect(podio(estado)).toBeNull();
    estado = jogar(estado, 3, [0, 1]);
    expect(podeEncerrar(estado)).toBe(true);
    estado = estadoDe(encerrarTorneio(estado));

    expect(podio(estado)).toEqual({ campeao: final.segundo, vice: final.primeiro, terceiro: null });
    expect(campeoes(estado)).toEqual([final.segundo]);
  });

  it("com disputa: encerrar exige a disputa com placar, e o pódio tem o 3º lugar", () => {
    let estado = estadoDe(decidirDisputaDoTerceiro(semifinaisJogadas(), true));
    const final = partida(estado, 3);
    const terceiro = situacaoDoTerceiroLugar(estado).partida!;
    estado = jogar(estado, 3, [2, 0]);
    expect(podeEncerrar(estado)).toBe(false);
    const recusa = encerrarTorneio(estado);
    expect(recusa).toMatchObject({ ok: false, erro: { codigo: "nao-pode-encerrar" } });
    if (!recusa.ok) expect(recusa.erro.mensagem).toMatch(/3º lugar/);

    estado = estadoDe(lancarPlacarDoMataMata(estado, terceiro.id, 0, 0, { primeiro: 5, segundo: 4 }));
    expect(podeEncerrar(estado)).toBe(true);
    estado = estadoDe(encerrarTorneio(estado));
    expect(podio(estado)).toEqual({ campeao: final.primeiro, vice: final.segundo, terceiro: terceiro.primeiro });
  });

  it("estados guardados antes da disputa de 3º lugar continuam sendo lidos e encerrados", () => {
    // Uma chave de antes: sem a decisão, com a final já jogada.
    const antigo = JSON.parse(JSON.stringify(semifinaisJogadas()));
    delete antigo.chave.disputaDoTerceiro;
    antigo.chave.partidas[2].placar = { primeiro: 1, segundo: 0 };
    const estado = lerEstado(antigo);
    expect(situacaoDoTerceiroLugar(estado)).toMatchObject({ decisao: "indisponivel", partida: null });
    expect(podeEncerrar(estado)).toBe(true);
    const encerrado = estadoDe(encerrarTorneio(estado));
    expect(podio(encerrado)).toMatchObject({ terceiro: null });
  });
});
