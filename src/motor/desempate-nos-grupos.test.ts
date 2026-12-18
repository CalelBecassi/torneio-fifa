import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  chaveProvisoria,
  criarTorneio,
  desempatesDosGrupos,
  gruposDoTorneio,
  haDesempatePendenteNosGrupos,
  iniciarTorneio,
  lancarPlacar,
  lancarPlacarDoDesempateDoGrupo,
  lerEstado,
  rodadasDosGrupos,
  sortearDesempateDoGrupo,
  type Aleatorio,
  type DesempateDoGrupo,
  type EstadoTorneio,
  type PartidaDeDesempate,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

/** Aleatoriedade fixa: com () => 0, o embaralhamento (Fisher-Yates) gira a lista uma posição. */
const sementeFixa: Aleatorio = () => 0;

/** Um torneio de 2 grupos iniciado, com `quantidade` participantes. */
function iniciado(quantidade: number): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Copa", { formato: "grupos-e-mata-mata", numeroDeGrupos: 2 }));
  for (let i = 1; i <= quantidade; i++) estado = estadoDe(adicionarParticipante(estado, `P${i}`));
  return estadoDe(iniciarTorneio(estado, sementeFixa));
}

function membros(estado: EstadoTorneio, indice: number): string[] {
  return [...gruposDoTorneio(estado)[indice]!.participantes];
}

function chaveDoPar(a: string, b: string): string {
  return [a, b].sort().join("-");
}

/** Lança o placar com os gols de `a` e de `b`, qualquer que seja a ordem na partida. */
function lancar(estado: EstadoTorneio, a: string, b: string, golsA: number, golsB: number): EstadoTorneio {
  const partida = rodadasDosGrupos(estado)
    .flatMap((r) => r.partidas)
    .find((p) => chaveDoPar(p.primeiro, p.segundo) === chaveDoPar(a, b));
  if (!partida) throw new Error(`sem partida entre ${a} e ${b}`);
  const [primeiro, segundo] = partida.primeiro === a ? [golsA, golsB] : [golsB, golsA];
  return estadoDe(lancarPlacar(estado, partida.id, primeiro, segundo));
}

function desempatesDoGrupo(estado: EstadoTorneio, letra: string): DesempateDoGrupo[] {
  return desempatesDosGrupos(estado).filter((d) => d.grupo === letra);
}

function partidasDe(desempate: DesempateDoGrupo): PartidaDeDesempate[] {
  const { situacao } = desempate;
  if (situacao.tipo !== "em-disputa" && situacao.tipo !== "resolvido") throw new Error(`desempate em ${situacao.tipo}`);
  return situacao.partidas;
}

function empatadosDe(desempate: DesempateDoGrupo): string[] {
  const { situacao } = desempate;
  return situacao.tipo === "sem-empate" ? [] : [...situacao.empatados].sort();
}

/** Lança o placar de uma partida de desempate com os gols de quem deve vencer na frente. */
function venceDesempate(estado: EstadoTorneio, partida: PartidaDeDesempate, vencedor: string): EstadoTorneio {
  const [primeiro, segundo] = partida.primeiro === vencedor ? [2, 0] : [0, 2];
  return estadoDe(lancarPlacarDoDesempateDoGrupo(estado, partida.id, primeiro, segundo));
}

function posicoes(estado: EstadoTorneio, indice: number): [string, number][] {
  return gruposDoTorneio(estado)[indice]!.classificacao.map((l) => [l.participanteId, l.posicao]);
}

/** Grupo A de 3: a vence os dois; b e c empatam em tudo no 2º lugar. */
function empateNo2(estado: EstadoTorneio): EstadoTorneio {
  const [a, b, c] = membros(estado, 0) as [string, string, string];
  estado = lancar(estado, a, b, 1, 0);
  estado = lancar(estado, a, c, 1, 0);
  return lancar(estado, b, c, 1, 1);
}

describe("desempate obrigatório entre o 2º e o 3º de um grupo", () => {
  it("com o grupo todo jogado, dois empatados em tudo no 2º lugar vão para a partida de desempate", () => {
    const estado = empateNo2(iniciado(6));
    const [, b, c] = membros(estado, 0) as [string, string, string];
    const [desempate, ...outros] = desempatesDoGrupo(estado, "A");
    expect(outros).toEqual([]);
    expect(desempate).toMatchObject({ grupo: "A", posicao: 2, situacao: { tipo: "em-disputa" } });
    expect(empatadosDe(desempate!)).toEqual([b, c].sort());
    expect(partidasDe(desempate!).map((p) => chaveDoPar(p.primeiro, p.segundo))).toEqual([chaveDoPar(b, c)]);
  });

  it("enquanto a partida de desempate não tem placar, os dois dividem o 2º lugar e o desempate está pendente", () => {
    const estado = empateNo2(iniciado(6));
    const [a, b, c] = membros(estado, 0) as [string, string, string];
    expect(new Map(posicoes(estado, 0))).toEqual(new Map([[a, 1], [b, 2], [c, 2]]));
    expect(haDesempatePendenteNosGrupos(estado)).toBe(true);
  });

  it("o vencedor da partida de desempate fica em 2º e o outro em 3º, sem mudar pontos nem estatísticas", () => {
    let estado = empateNo2(iniciado(6));
    const [a, b, c] = membros(estado, 0) as [string, string, string];
    const antes = gruposDoTorneio(estado)[0]!.classificacao.map(({ posicao: _, ...resto }) => resto);
    estado = venceDesempate(estado, partidasDe(desempatesDoGrupo(estado, "A")[0]!)[0]!, c);
    expect(posicoes(estado, 0)).toEqual([[a, 1], [c, 2], [b, 3]]);
    const depois = gruposDoTorneio(estado)[0]!.classificacao.map(({ posicao: _, ...resto }) => resto);
    expect(depois).toEqual(expect.arrayContaining(antes));
    expect(desempatesDoGrupo(estado, "A")[0]!.situacao).toMatchObject({ tipo: "resolvido", campeoes: [c] });
    expect(haDesempatePendenteNosGrupos(estado)).toBe(false);
  });

  it("partida de desempate empatada exige pênaltis, que não podem empatar", () => {
    let estado = empateNo2(iniciado(6));
    const [, b] = membros(estado, 0) as [string, string];
    const partida = partidasDe(desempatesDoGrupo(estado, "A")[0]!)[0]!;
    expect(lancarPlacarDoDesempateDoGrupo(estado, partida.id, 1, 1)).toMatchObject({
      ok: false,
      erro: { codigo: "penaltis-obrigatorios" },
    });
    expect(lancarPlacarDoDesempateDoGrupo(estado, partida.id, 1, 1, { primeiro: 3, segundo: 3 })).toMatchObject({
      ok: false,
      erro: { codigo: "penaltis-empatados" },
    });
    const penaltis = partida.primeiro === b ? { primeiro: 5, segundo: 4 } : { primeiro: 4, segundo: 5 };
    estado = estadoDe(lancarPlacarDoDesempateDoGrupo(estado, partida.id, 1, 1, penaltis));
    expect(desempatesDoGrupo(estado, "A")[0]!.situacao).toMatchObject({ tipo: "resolvido", campeoes: [b] });
  });

  it("antes de o grupo terminar, um empate em tudo não gera desempate", () => {
    let estado = iniciado(6);
    const [a, b, c] = membros(estado, 0) as [string, string, string];
    estado = lancar(estado, a, b, 1, 0);
    estado = lancar(estado, a, c, 1, 0);
    expect(desempatesDosGrupos(estado)).toEqual([]);
    expect(haDesempatePendenteNosGrupos(estado)).toBe(false);
  });
});

describe("desempate obrigatório entre o 1º e o 2º de um grupo", () => {
  /** Grupo A de 3: a e b empatam entre si e vencem c pelo mesmo placar. */
  function empateNo1(estado: EstadoTorneio): EstadoTorneio {
    const [a, b, c] = membros(estado, 0) as [string, string, string];
    estado = lancar(estado, a, b, 1, 1);
    estado = lancar(estado, a, c, 1, 0);
    return lancar(estado, b, c, 1, 0);
  }

  it("dois empatados em tudo no 1º lugar vão para a partida de desempate, que decide o cruzamento", () => {
    let estado = empateNo1(iniciado(6));
    const [a, b, c] = membros(estado, 0) as [string, string, string];
    const desempates = desempatesDoGrupo(estado, "A");
    expect(desempates.map((d) => [d.posicao, d.situacao.tipo])).toEqual([[1, "em-disputa"]]);
    expect(empatadosDe(desempates[0]!)).toEqual([a, b].sort());
    estado = venceDesempate(estado, partidasDe(desempates[0]!)[0]!, b);
    expect(posicoes(estado, 0)).toEqual([[b, 1], [a, 2], [c, 3]]);
    expect(haDesempatePendenteNosGrupos(estado)).toBe(false);
  });
});

describe("três ou mais empatados nas posições que decidem algo", () => {
  /** Todas as partidas do grupo A terminam 1 x 1. */
  function todosEmpatados(estado: EstadoTorneio): EstadoTorneio {
    const doGrupo = membros(estado, 0);
    for (let i = 0; i < doGrupo.length; i++) {
      for (let j = i + 1; j < doGrupo.length; j++) estado = lancar(estado, doGrupo[i]!, doGrupo[j]!, 1, 1);
    }
    return estado;
  }

  it("três empatados no 1º lugar esperam o sorteio de desempate, que monta as partidas", () => {
    let estado = todosEmpatados(iniciado(6));
    expect(desempatesDoGrupo(estado, "A").map((d) => [d.posicao, d.situacao.tipo])).toEqual([[1, "aguardando-sorteio"]]);
    expect(haDesempatePendenteNosGrupos(estado)).toBe(true);
    estado = estadoDe(sortearDesempateDoGrupo(estado, "A", 1, sementeFixa));
    const [desempate] = desempatesDoGrupo(estado, "A");
    expect(desempate!.situacao.tipo).toBe("em-disputa");
    expect(desempate!.sorteio!.ordem.sort()).toEqual(membros(estado, 0).sort());
    expect(partidasDe(desempate!)).toHaveLength(1);
  });

  it("depois que o 1º é decidido, os dois que sobram disputam o 2º lugar em outra partida de desempate", () => {
    let estado = estadoDe(sortearDesempateDoGrupo(todosEmpatados(iniciado(6)), "A", 1, sementeFixa));
    const [x, y, z] = desempatesDoGrupo(estado, "A")[0]!.sorteio!.ordem as [string, string, string];
    // Sorteio x, y, z: x enfrenta y e z espera; o vencedor enfrenta z.
    estado = venceDesempate(estado, partidasDe(desempatesDoGrupo(estado, "A")[0]!)[0]!, x);
    estado = venceDesempate(estado, partidasDe(desempatesDoGrupo(estado, "A")[0]!)[1]!, z);
    const [primeiro, segundo] = desempatesDoGrupo(estado, "A");
    expect(primeiro!.situacao).toMatchObject({ tipo: "resolvido", campeoes: [z] });
    expect(segundo).toMatchObject({ posicao: 2, situacao: { tipo: "em-disputa" } });
    expect(empatadosDe(segundo!)).toEqual([x, y].sort());
    expect(new Map(posicoes(estado, 0))).toEqual(new Map([[z, 1], [x, 2], [y, 2]]));
    estado = venceDesempate(estado, partidasDe(segundo!)[0]!, y);
    expect(posicoes(estado, 0)).toEqual([[z, 1], [y, 2], [x, 3]]);
    expect(haDesempatePendenteNosGrupos(estado)).toBe(false);
  });

  it("três empatados no 2º lugar: o sorteio monta as partidas, o vencedor fica em 2º e os outros dividem o 3º", () => {
    let estado = iniciado(8);
    const [a, ...resto] = membros(estado, 0) as [string, string, string, string];
    for (const outro of resto) estado = lancar(estado, a, outro, 1, 0);
    const [b, c, d] = resto as [string, string, string];
    estado = lancar(estado, b, c, 1, 1);
    estado = lancar(estado, b, d, 1, 1);
    estado = lancar(estado, c, d, 1, 1);
    expect(desempatesDoGrupo(estado, "A").map((x) => [x.posicao, x.situacao.tipo])).toEqual([[2, "aguardando-sorteio"]]);
    estado = estadoDe(sortearDesempateDoGrupo(estado, "A", 2, sementeFixa));
    const [x, y, z] = desempatesDoGrupo(estado, "A")[0]!.sorteio!.ordem as [string, string, string];
    estado = venceDesempate(estado, partidasDe(desempatesDoGrupo(estado, "A")[0]!)[0]!, y);
    estado = venceDesempate(estado, partidasDe(desempatesDoGrupo(estado, "A")[0]!)[1]!, y);
    expect(desempatesDoGrupo(estado, "A")).toHaveLength(1);
    expect(new Map(posicoes(estado, 0))).toEqual(new Map([[a, 1], [y, 2], [x, 3], [z, 3]]));
    expect(haDesempatePendenteNosGrupos(estado)).toBe(false);
  });

  it("não há sorteio a fazer com dois empatados, nem numa posição sem empate", () => {
    const estado = empateNo2(iniciado(6));
    expect(sortearDesempateDoGrupo(estado, "A", 2, sementeFixa)).toMatchObject({
      ok: false,
      erro: { codigo: "sem-sorteio-pendente" },
    });
    expect(sortearDesempateDoGrupo(estado, "B", 1, sementeFixa)).toMatchObject({
      ok: false,
      erro: { codigo: "sem-sorteio-pendente" },
    });
  });
});

describe("posição dividida fora do corte", () => {
  it("um empate em tudo no 3º lugar fica como posição dividida, sem partida de desempate", () => {
    let estado = iniciado(8);
    const [a, b, c, d] = membros(estado, 0) as [string, string, string, string];
    estado = lancar(estado, a, b, 1, 0);
    estado = lancar(estado, a, c, 1, 0);
    estado = lancar(estado, a, d, 1, 0);
    estado = lancar(estado, b, c, 1, 0);
    estado = lancar(estado, b, d, 1, 0);
    estado = lancar(estado, c, d, 1, 1);
    expect(desempatesDosGrupos(estado)).toEqual([]);
    expect(new Map(posicoes(estado, 0))).toEqual(new Map([[a, 1], [b, 2], [c, 3], [d, 3]]));
    expect(haDesempatePendenteNosGrupos(estado)).toBe(false);
  });
});

describe("perda de validade e vários grupos", () => {
  it("uma correção que desfaz o empate faz o desempate deixar de valer; se o empate voltar, recomeça", () => {
    let estado = empateNo2(iniciado(6));
    const [a, b, c] = membros(estado, 0) as [string, string, string];
    estado = venceDesempate(estado, partidasDe(desempatesDoGrupo(estado, "A")[0]!)[0]!, b);
    estado = lancar(estado, b, c, 1, 2);
    expect(desempatesDosGrupos(estado)).toEqual([]);
    expect(posicoes(estado, 0)).toEqual([[a, 1], [c, 2], [b, 3]]);
    estado = lancar(estado, b, c, 1, 1);
    const [desempate] = desempatesDoGrupo(estado, "A");
    expect(desempate!.situacao.tipo).toBe("em-disputa");
    expect(partidasDe(desempate!)[0]!.placar).toBeNull();
  });

  it("cada grupo tem o seu desempate, com partidas de ids únicos no torneio", () => {
    let estado = empateNo2(iniciado(6));
    const [a, b, c] = membros(estado, 1) as [string, string, string];
    estado = lancar(estado, a, b, 1, 0);
    estado = lancar(estado, a, c, 1, 0);
    estado = lancar(estado, b, c, 1, 1);
    const [doA, doB] = desempatesDosGrupos(estado);
    expect([doA!.grupo, doB!.grupo]).toEqual(["A", "B"]);
    const idA = partidasDe(doA!)[0]!.id;
    const idB = partidasDe(doB!)[0]!.id;
    expect(idA).not.toBe(idB);
    estado = venceDesempate(estado, partidasDe(doB!)[0]!, c);
    expect(desempatesDoGrupo(estado, "A")[0]!.situacao.tipo).toBe("em-disputa");
    expect(desempatesDoGrupo(estado, "B")[0]!.situacao).toMatchObject({ tipo: "resolvido", campeoes: [c] });
  });

  it("os desempates dos grupos sobrevivem à leitura do estado guardado", () => {
    let estado = empateNo2(iniciado(6));
    const [, b] = membros(estado, 0) as [string, string];
    estado = venceDesempate(estado, partidasDe(desempatesDoGrupo(estado, "A")[0]!)[0]!, b);
    const lido = lerEstado(JSON.parse(JSON.stringify(estado)));
    expect(desempatesDosGrupos(lido)).toEqual(desempatesDosGrupos(estado));
  });

  it("uma partida de desempate inexistente é recusada", () => {
    const estado = empateNo2(iniciado(6));
    expect(lancarPlacarDoDesempateDoGrupo(estado, "d1", 1, 0)).toMatchObject({
      ok: false,
      erro: { codigo: "partida-inexistente" },
    });
  });

  it("um estado guardado antes do desempate nos grupos é lido sem desempates guardados", () => {
    const estado = empateNo2(iniciado(6));
    const { desempatesDosGrupos: _, ...antigo } = JSON.parse(JSON.stringify(estado));
    expect(desempatesDosGrupos(lerEstado(antigo))).toEqual(desempatesDosGrupos(estado));
  });
});

describe("desempate e chave provisória", () => {
  it("a chave provisória usa o resultado da partida de desempate do grupo", () => {
    let estado = empateNo2(iniciado(6));
    const [, b, c] = membros(estado, 0) as [string, string, string];
    estado = venceDesempate(estado, partidasDe(desempatesDoGrupo(estado, "A")[0]!)[0]!, c);
    const vagas = chaveProvisoria(estado)[0]!.partidas.flatMap((p) => [p.primeiro, p.segundo]);
    expect(vagas).toContainEqual({ grupo: "A", posicao: 2, participanteId: c });
    expect(vagas.some((v) => v?.participanteId === b)).toBe(false);
  });
});
