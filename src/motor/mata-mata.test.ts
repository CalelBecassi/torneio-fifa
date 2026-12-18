import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  campeoes,
  criarTorneio,
  decidirDisputaDoTerceiro,
  encerrarTorneio,
  podeEncerrar,
  fasesDaChave,
  iniciarTorneio,
  lancarPlacarDoMataMata,
  lerEstado,
  situacaoDoTerceiroLugar,
  type Aleatorio,
  type EstadoTorneio,
  type PartidaDaChave,
  type Placar,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

const NOMES = "Ana Bruno Carla Davi Eva Fábio Gabi Hugo Iara João Kátia Leo Mia Nico Olga Paulo".split(" ");

function inscritos(quantos: number): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Copa", { formato: "mata-mata" }));
  for (const nome of NOMES.slice(0, quantos)) estado = estadoDe(adicionarParticipante(estado, nome));
  return estado;
}

function iniciado(quantos: number, aleatorio: Aleatorio = () => 0): EstadoTorneio {
  return estadoDe(iniciarTorneio(inscritos(quantos), aleatorio));
}

describe("chave cheia do mata-mata", () => {
  it("com 4 participantes, a chave tem semifinal e final, e a final vem dos jogos 1 e 2", () => {
    const estado = iniciado(4);
    const fases = fasesDaChave(estado);

    expect(fases.map((f) => f.nome)).toEqual(["Semifinal", "Final"]);
    expect(fases[0]!.partidas.map((p) => p.numero)).toEqual([1, 2]);
    const primeiraFase = fases[0]!.partidas.flatMap((p) => [p.primeiro, p.segundo]);
    expect([...primeiraFase].sort()).toEqual(estado.participantes.map((p) => p.id).sort());
    const [final] = fases[1]!.partidas;
    expect(final).toMatchObject({ numero: 3, primeiro: null, segundo: null, origemDoPrimeiro: 1, origemDoSegundo: 2 });
  });

  it.each([
    [8, ["Quartas de final", "Semifinal", "Final"]],
    [16, ["Oitavas de final", "Quartas de final", "Semifinal", "Final"]],
  ])("com %i participantes, as fases têm o nome do número de vivos e cada um aparece uma vez na 1ª fase", (quantos, nomes) => {
    const estado = iniciado(quantos);
    const fases = fasesDaChave(estado);

    expect(fases.map((f) => f.nome)).toEqual(nomes);
    expect(fases.map((f) => f.partidas.length)).toEqual(nomes.map((_, i) => quantos / 2 ** (i + 1)));
    const primeiraFase = fases[0]!.partidas.flatMap((p) => [p.primeiro, p.segundo]);
    expect(new Set(primeiraFase).size).toBe(quantos);
    expect([...primeiraFase].sort()).toEqual(estado.participantes.map((p) => p.id).sort());
  });

  it("com 8 participantes, as semifinais vêm dos jogos 1×2 e 3×4, e a final dos jogos 5×6", () => {
    const fases = fasesDaChave(iniciado(8));
    const origens = (i: number) => fases[i]!.partidas.map((p) => [p.numero, p.origemDoPrimeiro, p.origemDoSegundo]);

    expect(origens(1)).toEqual([
      [5, 1, 2],
      [6, 3, 4],
    ]);
    expect(origens(2)).toEqual([[7, 5, 6]]);
  });

  it("o sorteio usa a aleatoriedade dada: fontes diferentes dão chaves diferentes", () => {
    const primeiraFase = (aleatorio: Aleatorio) =>
      fasesDaChave(iniciado(8, aleatorio))[0]!.partidas.map((p) => [p.primeiro, p.segundo]);

    expect(primeiraFase(() => 0)).toEqual(primeiraFase(() => 0));
    expect(primeiraFase(() => 0)).not.toEqual(primeiraFase(() => 0.99));
  });

  it("a chave fica guardada: lida de novo, é a mesma, e o torneio não pode ser iniciado outra vez", () => {
    const estado = iniciado(8, () => 0.5);
    const relido = lerEstado(JSON.parse(JSON.stringify(estado)));

    expect(fasesDaChave(relido)).toEqual(fasesDaChave(estado));
    expect(iniciarTorneio(relido, () => 0)).toMatchObject({ ok: false, erro: { codigo: "torneio-ja-comecou" } });
  });

  it("antes de iniciar, ou nos pontos corridos, não há chave", () => {
    expect(fasesDaChave(inscritos(4))).toEqual([]);
    let pontos = estadoDe(criarTorneio("Liga"));
    for (const nome of NOMES.slice(0, 4)) pontos = estadoDe(adicionarParticipante(pontos, nome));
    expect(fasesDaChave(estadoDe(iniciarTorneio(pontos, () => 0)))).toEqual([]);
  });
});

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

describe("placar no mata-mata", () => {
  it("o vencedor avança automaticamente para a partida seguinte", () => {
    let estado = iniciado(4);
    const jogo1 = partida(estado, 1);
    const jogo2 = partida(estado, 2);
    estado = jogar(estado, 1, [2, 0]);
    expect(partida(estado, 3)).toMatchObject({ primeiro: jogo1.primeiro, segundo: null });
    estado = jogar(estado, 2, [1, 3]);
    expect(partida(estado, 3)).toMatchObject({ primeiro: jogo1.primeiro, segundo: jogo2.segundo });
    expect(partida(estado, 1)).toMatchObject({ placar: { primeiro: 2, segundo: 0 }, penaltis: null, vencedor: jogo1.primeiro });
  });

  it("com 16 participantes, o vencedor de cada fase avança até a final", () => {
    let estado = iniciado(16);
    // O primeiro de cada partida sempre vence: o primeiro da chave chega à final.
    for (let numero = 1; numero <= 14; numero++) estado = jogar(estado, numero, [1, 0]);
    const primeiroDaChave = fasesDaChave(estado)[0]!.partidas[0]!.primeiro;
    const final = partida(estado, 15);
    expect(final.primeiro).toBe(primeiroDaChave);
    expect(final.segundo).toBe(partida(estado, 14).primeiro);
  });

  it("placar empatado exige pênaltis, que decidem quem avança", () => {
    let estado = iniciado(4);
    const id = partida(estado, 1).id;
    expect(lancarPlacarDoMataMata(estado, id, 1, 1)).toMatchObject({ ok: false, erro: { codigo: "penaltis-obrigatorios" } });
    expect(lancarPlacarDoMataMata(estado, id, 1, 1, { primeiro: 4, segundo: 4 })).toMatchObject({
      ok: false,
      erro: { codigo: "penaltis-empatados" },
    });
    estado = jogar(estado, 1, [1, 1], { primeiro: 3, segundo: 5 });
    expect(partida(estado, 1)).toMatchObject({ penaltis: { primeiro: 3, segundo: 5 }, vencedor: partida(estado, 1).segundo });
    expect(partida(estado, 3).primeiro).toBe(partida(estado, 1).segundo);
  });

  it("pênaltis são ignorados quando o placar não empata", () => {
    const estado = jogar(iniciado(4), 1, [2, 1], { primeiro: 0, segundo: 5 });
    expect(partida(estado, 1)).toMatchObject({ penaltis: null, vencedor: partida(estado, 1).primeiro });
  });

  it("gols inválidos são recusados", () => {
    const estado = iniciado(4);
    expect(lancarPlacarDoMataMata(estado, partida(estado, 1).id, -1, 0)).toMatchObject({
      ok: false,
      erro: { codigo: "placar-invalido" },
    });
    expect(lancarPlacarDoMataMata(estado, partida(estado, 1).id, 1, 1, { primeiro: 1.5, segundo: 0 })).toMatchObject({
      ok: false,
      erro: { codigo: "placar-invalido" },
    });
  });

  it("uma partida com participante ainda indefinido não recebe placar", () => {
    const estado = jogar(iniciado(4), 1, [2, 0]);
    expect(lancarPlacarDoMataMata(estado, partida(estado, 3).id, 1, 0)).toMatchObject({
      ok: false,
      erro: { codigo: "partida-indefinida" },
    });
  });

  it("partida inexistente e torneio não iniciado são recusados", () => {
    expect(lancarPlacarDoMataMata(iniciado(4), "x9", 1, 0)).toMatchObject({ ok: false, erro: { codigo: "partida-inexistente" } });
    expect(lancarPlacarDoMataMata(inscritos(4), "m1", 1, 0)).toMatchObject({
      ok: false,
      erro: { codigo: "torneio-nao-comecou" },
    });
  });

  it("corrigir o placar trocando o vencedor, com a partida seguinte ainda sem placar, põe o novo vencedor no lugar", () => {
    let estado = jogar(iniciado(4), 1, [2, 0]);
    estado = jogar(estado, 1, [0, 2]);
    expect(partida(estado, 3).primeiro).toBe(partida(estado, 1).segundo);
  });

  it("corrigir trocando o vencedor depois que a partida seguinte tem placar é recusado; mantendo o vencedor, é aceito", () => {
    let estado = jogar(jogar(iniciado(4), 1, [2, 0]), 2, [1, 0]);
    estado = jogar(estado, 3, [1, 0]);
    const id = partida(estado, 1).id;
    const resultado = lancarPlacarDoMataMata(estado, id, 0, 2);
    expect(resultado).toMatchObject({ ok: false, erro: { codigo: "partida-seguinte-jogada" } });
    if (!resultado.ok) expect(resultado.erro.mensagem).toMatch(/jogo 3/);
    estado = jogar(estado, 1, [3, 0]);
    expect(partida(estado, 1).placar).toEqual({ primeiro: 3, segundo: 0 });
    expect(partida(estado, 3).placar).toEqual({ primeiro: 1, segundo: 0 });
  });
});

describe("encerramento do mata-mata", () => {
  /** Joga todas as partidas de uma chave de 4, com o primeiro de cada partida vencendo; a final só se pedido. */
  function semifinaisJogadas(): EstadoTorneio {
    return jogar(jogar(iniciado(4), 1, [2, 0]), 2, [1, 0]);
  }

  it("antes da final ter placar, não pode encerrar", () => {
    const estado = semifinaisJogadas();
    expect(podeEncerrar(estado)).toBe(false);
    expect(encerrarTorneio(estado)).toMatchObject({ ok: false, erro: { codigo: "nao-pode-encerrar" } });
  });

  it("com a final jogada, pode encerrar e o campeão é o vencedor da final", () => {
    let estado = jogar(semifinaisJogadas(), 3, [0, 0], { primeiro: 2, segundo: 4 });
    expect(podeEncerrar(estado)).toBe(true);
    expect(campeoes(estado)).toEqual([]);
    estado = estadoDe(encerrarTorneio(estado));
    expect(campeoes(estado)).toEqual([partida(estado, 3).segundo]);
  });

  it("depois do encerramento, nenhum placar do mata-mata pode ser alterado", () => {
    const estado = estadoDe(encerrarTorneio(jogar(semifinaisJogadas(), 3, [1, 0])));
    expect(lancarPlacarDoMataMata(estado, partida(estado, 3).id, 1, 0)).toMatchObject({
      ok: false,
      erro: { codigo: "torneio-encerrado" },
    });
  });
});
