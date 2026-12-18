import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  apagarPlacar,
  chaveProvisoria,
  criarTorneio,
  decidirDisputaDoTerceiro,
  podio,
  situacaoDoTerceiroLugar,
  desempatesDosGrupos,
  encerrarFaseDeGrupos,
  fasesDaChave,
  gruposDoTorneio,
  iniciarTorneio,
  lancarPlacar,
  lancarPlacarDoDesempateDoGrupo,
  lerEstado,
  apagarPlacarDoMataMata,
  marcarWODoMataMata,
  type PartidaDaChave,
  faseDeGruposEncerrada,
  campeoes,
  encerrarTorneio,
  lancarPlacarDoMataMata,
  podeEncerrar,
  statusDoTorneio,
  marcarWO,
  desmarcarWO,
  sortearDesempateDoGrupo,
  podeEncerrarFaseDeGrupos,
  rodadasDosGrupos,
  type Aleatorio,
  type EstadoTorneio,
  type NumeroDeGrupos,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

/** Aleatoriedade fixa: com () => 0, o embaralhamento (Fisher-Yates) gira a lista uma posição. */
const sementeFixa: Aleatorio = () => 0;

function iniciado(quantidade: number, numeroDeGrupos: NumeroDeGrupos = 2): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Copa", { formato: "grupos-e-mata-mata", numeroDeGrupos }));
  for (let i = 1; i <= quantidade; i++) estado = estadoDe(adicionarParticipante(estado, `P${i}`));
  return estadoDe(iniciarTorneio(estado, sementeFixa));
}

function membros(estado: EstadoTorneio, indice: number): string[] {
  return [...gruposDoTorneio(estado)[indice]!.participantes];
}

function chaveDoPar(a: string, b: string): string {
  return [a, b].sort().join("-");
}

function partidaDoGrupo(estado: EstadoTorneio, a: string, b: string) {
  const partida = rodadasDosGrupos(estado)
    .flatMap((r) => r.partidas)
    .find((p) => chaveDoPar(p.primeiro, p.segundo) === chaveDoPar(a, b));
  if (!partida) throw new Error(`sem partida entre ${a} e ${b}`);
  return partida;
}

/** Lança o placar com os gols de `a` e de `b`, qualquer que seja a ordem na partida. */
function lancar(estado: EstadoTorneio, a: string, b: string, golsA: number, golsB: number): EstadoTorneio {
  const partida = partidaDoGrupo(estado, a, b);
  const [primeiro, segundo] = partida.primeiro === a ? [golsA, golsB] : [golsB, golsA];
  return estadoDe(lancarPlacar(estado, partida.id, primeiro, segundo));
}

/** Joga um grupo inteiro sem empates: quem vem antes na lista dos membros vence quem vem depois. */
function jogarGrupo(estado: EstadoTorneio, indice: number): EstadoTorneio {
  const lista = membros(estado, indice);
  for (let i = 0; i < lista.length; i++) {
    for (let j = i + 1; j < lista.length; j++) estado = lancar(estado, lista[i]!, lista[j]!, 1, 0);
  }
  return estado;
}

function jogarTodosOsGrupos(estado: EstadoTorneio): EstadoTorneio {
  for (let i = 0; i < gruposDoTorneio(estado).length; i++) estado = jogarGrupo(estado, i);
  return estado;
}

describe("encerrar a fase de grupos: bloqueio com pendências", () => {
  it("com partida dos grupos sem placar, não pode encerrar e a operação é recusada", () => {
    const completo = jogarTodosOsGrupos(iniciado(6));
    const [a, b] = membros(completo, 1) as [string, string];
    const faltando = estadoDe(apagarPlacar(completo, partidaDoGrupo(completo, a, b).id));
    expect(podeEncerrarFaseDeGrupos(faltando)).toBe(false);
    expect(encerrarFaseDeGrupos(faltando)).toMatchObject({ ok: false, erro: { codigo: "fase-de-grupos-com-pendencias" } });
  });
});

/** Grupo A de 3: o 1º vence os dois; os outros dois empatam em tudo no 2º lugar. Grupo B sem empates. */
function empateNo2DoGrupoA(): EstadoTorneio {
  let estado = iniciado(6);
  const [a, b, c] = membros(estado, 0) as [string, string, string];
  estado = lancar(estado, a, b, 1, 0);
  estado = lancar(estado, a, c, 1, 0);
  estado = lancar(estado, b, c, 1, 1);
  return jogarGrupo(estado, 1);
}

function partidaDoDesempate(estado: EstadoTorneio) {
  const situacao = desempatesDosGrupos(estado)[0]!.situacao;
  if (situacao.tipo !== "em-disputa" && situacao.tipo !== "resolvido") throw new Error(situacao.tipo);
  return situacao.partidas[0]!;
}

describe("encerrar a fase de grupos: bloqueio com desempate pendente", () => {
  it("com desempate pendente num grupo, não pode encerrar; depois de resolvido, pode", () => {
    let estado = empateNo2DoGrupoA();
    expect(podeEncerrarFaseDeGrupos(estado)).toBe(false);
    expect(encerrarFaseDeGrupos(estado)).toMatchObject({ ok: false, erro: { codigo: "fase-de-grupos-com-pendencias" } });
    estado = estadoDe(lancarPlacarDoDesempateDoGrupo(estado, partidaDoDesempate(estado).id, 2, 0));
    expect(podeEncerrarFaseDeGrupos(estado)).toBe(true);
  });

  it("não se aplica fora dos grupos e mata-mata nem antes de iniciar", () => {
    let pontosCorridos = estadoDe(criarTorneio("Liga"));
    for (let i = 1; i <= 4; i++) pontosCorridos = estadoDe(adicionarParticipante(pontosCorridos, `P${i}`));
    expect(podeEncerrarFaseDeGrupos(pontosCorridos)).toBe(false);
    expect(encerrarFaseDeGrupos(estadoDe(iniciarTorneio(pontosCorridos, sementeFixa))).ok).toBe(false);
  });
});

/** As partidas de uma fase do mata-mata, como pares de ids. */
function paresDaFase(estado: EstadoTorneio, fase = 0): [string | null, string | null][] {
  return fasesDaChave(estado)[fase]!.partidas.map((p) => [p.primeiro, p.segundo]);
}

function classificados(estado: EstadoTorneio, indice: number): [string, string] {
  const [primeiro, segundo] = gruposDoTorneio(estado)[indice]!.classificacao;
  return [primeiro!.participanteId, segundo!.participanteId];
}

describe("encerrar a fase de grupos: montagem do mata-mata", () => {
  it("com 2 grupos, monta as semifinais no cruzamento: 1A×2B e 1B×2A", () => {
    const estado = estadoDe(encerrarFaseDeGrupos(jogarTodosOsGrupos(iniciado(6))));
    const [a1, a2] = membros(estado, 0) as [string, string];
    const [b1, b2] = membros(estado, 1) as [string, string];
    expect(fasesDaChave(estado).map((f) => f.nome)).toEqual(["Semifinal", "Final"]);
    expect(paresDaFase(estado)).toEqual([
      [a1, b2],
      [b1, a2],
    ]);
  });

  it("o mata-mata usa a classificação com os desempates dos grupos aplicados", () => {
    let estado = empateNo2DoGrupoA();
    const [, b, c] = membros(estado, 0) as [string, string, string];
    const partida = partidaDoDesempate(estado);
    // c vence a partida de desempate e fica com o 2º lugar do grupo A.
    const [golsPrimeiro, golsSegundo] = partida.primeiro === c ? [3, 1] : [1, 3];
    estado = estadoDe(lancarPlacarDoDesempateDoGrupo(estado, partida.id, golsPrimeiro!, golsSegundo!));
    estado = estadoDe(encerrarFaseDeGrupos(estado));
    const ids = paresDaFase(estado).flat();
    expect(ids).toContain(c);
    expect(ids).not.toContain(b);
    expect(paresDaFase(estado)[1]).toEqual([classificados(estado, 1)[0], c]);
  });

  it("com 4 grupos, monta as quartas no cruzamento estilo Copa", () => {
    const estado = estadoDe(encerrarFaseDeGrupos(jogarTodosOsGrupos(iniciado(12, 4))));
    const [A, B, C, D] = [0, 1, 2, 3].map((i) => classificados(estado, i)) as [string, string][];
    expect(fasesDaChave(estado)[0]!.nome).toBe("Quartas de final");
    expect(paresDaFase(estado)).toEqual([
      [A![0], B![1]],
      [C![0], D![1]],
      [B![0], A![1]],
      [D![0], C![1]],
    ]);
  });

  it("depois do encerramento, a chave provisória deixa de existir e as classificações dos grupos continuam", () => {
    const antes = jogarTodosOsGrupos(iniciado(6));
    const estado = estadoDe(encerrarFaseDeGrupos(antes));
    expect(chaveProvisoria(antes)[0]!.partidas).toHaveLength(2);
    expect(chaveProvisoria(estado)).toEqual([]);
    expect(gruposDoTorneio(estado)).toEqual(gruposDoTorneio(antes));
  });

  it("não pode encerrar a fase de grupos de novo", () => {
    const estado = estadoDe(encerrarFaseDeGrupos(jogarTodosOsGrupos(iniciado(6))));
    expect(podeEncerrarFaseDeGrupos(estado)).toBe(false);
    expect(encerrarFaseDeGrupos(estado)).toMatchObject({ ok: false, erro: { codigo: "fase-de-grupos-encerrada" } });
  });

  it("o mata-mata montado continua o mesmo ao ser lido de novo", () => {
    const estado = estadoDe(encerrarFaseDeGrupos(jogarTodosOsGrupos(iniciado(6))));
    expect(fasesDaChave(lerEstado(JSON.parse(JSON.stringify(estado))))).toEqual(fasesDaChave(estado));
  });
});

describe("depois do encerramento da fase de grupos, os grupos ficam travados", () => {
  const TRAVADO = { ok: false, erro: { codigo: "fase-de-grupos-encerrada" } };

  it("recusa lançar, corrigir ou apagar placares e marcar ou desmarcar W.O. nos grupos", () => {
    const estado = estadoDe(encerrarFaseDeGrupos(jogarTodosOsGrupos(iniciado(6))));
    const [a, b] = membros(estado, 0) as [string, string];
    const partida = partidaDoGrupo(estado, a, b);
    expect(lancarPlacar(estado, partida.id, 0, 5)).toMatchObject(TRAVADO);
    expect(apagarPlacar(estado, partida.id)).toMatchObject(TRAVADO);
    expect(marcarWO(estado, partida.id, partida.primeiro)).toMatchObject(TRAVADO);
    expect(desmarcarWO(estado, partida.id)).toMatchObject(TRAVADO);
  });

  it("recusa corrigir a partida de desempate de um grupo", () => {
    let estado = empateNo2DoGrupoA();
    const partida = partidaDoDesempate(estado);
    estado = estadoDe(encerrarFaseDeGrupos(estadoDe(lancarPlacarDoDesempateDoGrupo(estado, partida.id, 2, 0))));
    expect(lancarPlacarDoDesempateDoGrupo(estado, partida.id, 0, 2)).toMatchObject(TRAVADO);
  });

  it("recusa o sorteio de desempate de um grupo", () => {
    const estado = estadoDe(encerrarFaseDeGrupos(jogarTodosOsGrupos(iniciado(6))));
    expect(sortearDesempateDoGrupo(estado, "A", 1, sementeFixa)).toMatchObject(TRAVADO);
  });
});

/** Lança o placar de uma partida do mata-mata dando a vitória a `vencedor`; com `nosPenaltis`, empata e decide nos pênaltis. */
function venceNoMataMata(estado: EstadoTorneio, partidaId: string, vencedor: string, nosPenaltis = false): EstadoTorneio {
  const partida = fasesDaChave(estado).flatMap((f) => f.partidas).find((p) => p.id === partidaId)!;
  const primeiroVence = partida.primeiro === vencedor;
  if (nosPenaltis) {
    const penaltis = primeiroVence ? { primeiro: 5, segundo: 4 } : { primeiro: 4, segundo: 5 };
    return estadoDe(lancarPlacarDoMataMata(estado, partidaId, 1, 1, penaltis));
  }
  return estadoDe(lancarPlacarDoMataMata(estado, partidaId, primeiroVence ? 2 : 0, primeiroVence ? 0 : 2));
}

describe("encerramento do torneio de grupos e mata-mata", () => {
  it("com todas as partidas dos grupos com placar, mas a fase de grupos aberta, o torneio não pode ser encerrado", () => {
    const estado = jogarTodosOsGrupos(iniciado(6));
    expect(podeEncerrar(estado)).toBe(false);
    expect(encerrarTorneio(estado)).toMatchObject({ ok: false, erro: { codigo: "nao-pode-encerrar" } });
  });

  it("com a fase de grupos encerrada, o torneio só pode ser encerrado quando a final tem placar", () => {
    let estado = estadoDe(encerrarFaseDeGrupos(jogarTodosOsGrupos(iniciado(6))));
    expect(podeEncerrar(estado)).toBe(false);
    expect(encerrarTorneio(estado)).toMatchObject({ ok: false, erro: { codigo: "nao-pode-encerrar" } });
    const [semi1, semi2] = fasesDaChave(estado)[0]!.partidas;
    estado = venceNoMataMata(estado, semi1!.id, semi1!.primeiro!);
    estado = venceNoMataMata(estado, semi2!.id, semi2!.primeiro!);
    expect(podeEncerrar(estado)).toBe(false);
  });

  it("torneio completo com 4 grupos: grupos, desempate, quartas, semifinais, disputa de 3º lugar e final até o pódio", () => {
    let estado = iniciado(12, 4);
    // Grupo A com empate em tudo no 2º lugar, decidido na partida de desempate.
    const [a, b, c] = membros(estado, 0) as [string, string, string];
    estado = lancar(estado, a, b, 2, 0);
    estado = lancar(estado, a, c, 2, 0);
    estado = lancar(estado, b, c, 0, 0);
    for (const i of [1, 2, 3]) estado = jogarGrupo(estado, i);
    expect(podeEncerrarFaseDeGrupos(estado)).toBe(false);
    const desempate = partidaDoDesempate(estado);
    estado = estadoDe(
      lancarPlacarDoDesempateDoGrupo(estado, desempate.id, 1, 1, desempate.primeiro === b ? { primeiro: 3, segundo: 2 } : { primeiro: 2, segundo: 3 }),
    );
    expect(classificados(estado, 0)).toEqual([a, b]);

    estado = estadoDe(encerrarFaseDeGrupos(estado));
    expect(fasesDaChave(estado).map((f) => f.nome)).toEqual(["Quartas de final", "Semifinal", "Final"]);

    // Em cada jogo, quem aparece primeiro vence; a final é decidida nos pênaltis pelo segundo.
    for (const nome of ["Quartas de final", "Semifinal"]) {
      for (const partida of fasesDaChave(estado).find((f) => f.nome === nome)!.partidas) {
        estado = venceNoMataMata(estado, partida.id, partida.primeiro!, nome === "Semifinal");
      }
    }
    const final = fasesDaChave(estado).find((f) => f.nome === "Final")!.partidas[0]!;
    // Os dois de um mesmo grupo só podem se encontrar na final: aqui, os 1ºs de A e de B.
    const [A, B] = [classificados(estado, 0), classificados(estado, 1)];
    expect([final.primeiro, final.segundo]).toEqual([A[0], B[0]]);
    expect(podeEncerrar(estado)).toBe(false);
    // A disputa de 3º lugar funciona igual no mata-mata que vem depois dos grupos.
    expect(situacaoDoTerceiroLugar(estado).decisao).toBe("pendente");
    expect(lancarPlacarDoMataMata(estado, final.id, 1, 0)).toMatchObject({ ok: false, erro: { codigo: "decisao-do-terceiro-pendente" } });
    estado = estadoDe(decidirDisputaDoTerceiro(estado, true));
    const disputa = situacaoDoTerceiroLugar(estado).partida!;
    estado = venceNoMataMata(estado, final.id, final.segundo!, true);
    expect(podeEncerrar(estado)).toBe(false);
    estado = estadoDe(lancarPlacarDoMataMata(estado, disputa.id, 2, 0));

    expect(podeEncerrar(estado)).toBe(true);
    expect(campeoes(estado)).toEqual([]);
    estado = estadoDe(encerrarTorneio(estado));
    expect(statusDoTorneio(estado)).toBe("encerrado");
    expect(campeoes(estado)).toEqual([B[0]]);
    expect(podio(estado)).toEqual({ campeao: B[0], vice: A[0], terceiro: disputa.primeiro });
    expect(gruposDoTorneio(estado)[0]!.classificacao.map((l) => l.participanteId)).toEqual([a, b, c]);
  });
});

describe("consulta da fase de grupos encerrada", () => {
  it("é falsa durante a fase de grupos e verdadeira depois do encerramento dela", () => {
    const completo = jogarTodosOsGrupos(iniciado(6));
    expect(faseDeGruposEncerrada(completo)).toBe(false);
    expect(faseDeGruposEncerrada(estadoDe(encerrarFaseDeGrupos(completo)))).toBe(true);
  });
});

describe("as partidas do mata-mata depois dos grupos seguem as regras do mata-mata", () => {
  it("W.O., correção que troca o vencedor com a seguinte jogada e apagar placar", () => {
    let estado = estadoDe(encerrarFaseDeGrupos(jogarTodosOsGrupos(iniciado(6))));
    const [semi1, semi2] = fasesDaChave(estado)[0]!.partidas as [PartidaDaChave, PartidaDaChave];
    estado = estadoDe(marcarWODoMataMata(estado, semi1.id, semi1.segundo!));
    estado = venceNoMataMata(estado, semi2.id, semi2.primeiro!);
    const final = fasesDaChave(estado)[1]!.partidas[0]!;
    expect([final.primeiro, final.segundo]).toEqual([semi1.primeiro, semi2.primeiro]);
    estado = estadoDe(decidirDisputaDoTerceiro(estado, false));
    estado = venceNoMataMata(estado, final.id, final.primeiro!);
    expect(lancarPlacarDoMataMata(estado, semi2.id, 0, 1)).toMatchObject({ ok: false, erro: { codigo: "partida-seguinte-jogada" } });
    estado = estadoDe(apagarPlacarDoMataMata(estado, final.id));
    estado = venceNoMataMata(estado, semi2.id, semi2.segundo!);
    expect(fasesDaChave(estado)[1]!.partidas[0]!.segundo).toBe(semi2.segundo);
  });
});
