import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  classificacao,
  criarTorneio,
  escolherDesempate,
  iniciarTorneio,
  lancarPlacar,
  lancarPlacarDoDesempate,
  lerEstado,
  rodadas,
  situacaoDoDesempate,
  sortearDesempate,
  sorteioDoDesempate,
  type EstadoTorneio,
  type PartidaDeDesempate,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

/** Aleatoriedade fixa: com () => 0, o embaralhamento (Fisher-Yates) gira a lista uma posição. */
const sementeFixa = () => 0;

function id(estado: EstadoTorneio, nome: string): string {
  return estado.participantes.find((p) => p.nome === nome)!.id;
}

function nome(estado: EstadoTorneio, participanteId: string): string {
  return estado.participantes.find((p) => p.id === participanteId)!.nome;
}

/**
 * Todos os participantes empatados em tudo no 1º lugar: todas as partidas terminam 1 x 1.
 * Partida de desempate já escolhida.
 */
function empatadosAguardandoSorteio(...nomes: string[]): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Torneio"));
  for (const n of nomes) estado = estadoDe(adicionarParticipante(estado, n));
  estado = estadoDe(iniciarTorneio(estado, sementeFixa));
  for (const partida of rodadas(estado).flatMap((r) => r.partidas)) {
    estado = estadoDe(lancarPlacar(estado, partida.id, 1, 1));
  }
  return estadoDe(escolherDesempate(estado, "partida-de-desempate"));
}

function partidasDoDesempate(estado: EstadoTorneio): readonly PartidaDeDesempate[] {
  const situacao = situacaoDoDesempate(estado);
  if (situacao.tipo !== "em-disputa" && situacao.tipo !== "resolvido") throw new Error(`desempate em ${situacao.tipo}`);
  return situacao.partidas;
}

/** As partidas como "Primeiro x Segundo", para comparar com legibilidade. */
function partidasLegiveis(estado: EstadoTorneio): string[] {
  return partidasDoDesempate(estado).map((p) => `${nome(estado, p.primeiro)} x ${nome(estado, p.segundo)}`);
}

/** Lança a vitória de `vencedor` (2 x 0) na partida de desempate entre os dois nomes dados. */
function vence(estado: EstadoTorneio, vencedor: string, perdedor: string): EstadoTorneio {
  const [v, p] = [id(estado, vencedor), id(estado, perdedor)];
  const partida = partidasDoDesempate(estado).find(
    (x) => (x.primeiro === v && x.segundo === p) || (x.primeiro === p && x.segundo === v),
  );
  if (!partida) throw new Error(`não há partida de desempate entre ${vencedor} e ${perdedor}`);
  const vPrimeiro = partida.primeiro === v;
  return estadoDe(lancarPlacarDoDesempate(estado, partida.id, vPrimeiro ? 2 : 0, vPrimeiro ? 0 : 2));
}

describe("sorteio de desempate com três empatados", () => {
  it("o sorteado espera na final e os outros dois disputam a outra vaga", () => {
    // Com a semente fixa, a ordem sorteada é Bruno, Carla, Ana: Ana fica sem par e espera na final.
    const estado = estadoDe(sortearDesempate(empatadosAguardandoSorteio("Ana", "Bruno", "Carla"), sementeFixa));

    expect(situacaoDoDesempate(estado)).toMatchObject({ tipo: "em-disputa" });
    expect(partidasLegiveis(estado)).toEqual(["Bruno x Carla"]);
  });
  it("quem espera enfrenta na final o vencedor da outra partida, e o vencedor da final é o campeão", () => {
    let estado = estadoDe(sortearDesempate(empatadosAguardandoSorteio("Ana", "Bruno", "Carla"), sementeFixa));
    estado = vence(estado, "Carla", "Bruno");

    expect(situacaoDoDesempate(estado)).toMatchObject({ tipo: "em-disputa" });
    expect(partidasLegiveis(estado)).toEqual(["Bruno x Carla", "Ana x Carla"]);

    estado = vence(estado, "Ana", "Carla");
    expect(situacaoDoDesempate(estado)).toMatchObject({ tipo: "resolvido", campeoes: [id(estado, "Ana")] });
    expect(classificacao(estado).map((l) => [l.posicao, l.nome])).toEqual([
      [1, "Ana"],
      [2, "Bruno"],
      [2, "Carla"],
    ]);
  });
});

describe("sorteio de desempate com quatro empatados", () => {
  it("forma duas semifinais e os vencedores fazem a final", () => {
    // Com a semente fixa, a ordem sorteada é Bruno, Carla, Davi, Ana.
    let estado = estadoDe(sortearDesempate(empatadosAguardandoSorteio("Ana", "Bruno", "Carla", "Davi"), sementeFixa));
    expect(partidasLegiveis(estado)).toEqual(["Bruno x Carla", "Davi x Ana"]);

    estado = vence(estado, "Bruno", "Carla");
    // A final só aparece quando as duas semifinais têm vencedor.
    expect(partidasLegiveis(estado)).toEqual(["Bruno x Carla", "Davi x Ana"]);
    estado = vence(estado, "Ana", "Davi");
    expect(partidasLegiveis(estado)).toEqual(["Bruno x Carla", "Davi x Ana", "Bruno x Ana"]);
    expect(situacaoDoDesempate(estado)).toMatchObject({ tipo: "em-disputa" });

    estado = vence(estado, "Bruno", "Ana");
    expect(situacaoDoDesempate(estado)).toMatchObject({ tipo: "resolvido", campeoes: [id(estado, "Bruno")] });
  });
});

describe("sorteio de desempate com cinco empatados", () => {
  it("quem sobra sem par espera na fase seguinte, até a final", () => {
    // Com a semente fixa, a ordem sorteada é Bruno, Carla, Davi, Eva, Ana: Ana fica sem par.
    let estado = estadoDe(
      sortearDesempate(empatadosAguardandoSorteio("Ana", "Bruno", "Carla", "Davi", "Eva"), sementeFixa),
    );
    expect(partidasLegiveis(estado)).toEqual(["Bruno x Carla", "Davi x Eva"]);

    estado = vence(estado, "Carla", "Bruno");
    estado = vence(estado, "Eva", "Davi");
    // Ana, que esperou, entra na fase seguinte; agora quem sobra sem par é Eva, que espera na final.
    expect(partidasLegiveis(estado)).toEqual(["Bruno x Carla", "Davi x Eva", "Ana x Carla"]);

    estado = vence(estado, "Ana", "Carla");
    expect(partidasLegiveis(estado)).toEqual(["Bruno x Carla", "Davi x Eva", "Ana x Carla", "Eva x Ana"]);
    expect(situacaoDoDesempate(estado)).toMatchObject({ tipo: "em-disputa" });

    estado = vence(estado, "Eva", "Ana");
    expect(situacaoDoDesempate(estado)).toMatchObject({ tipo: "resolvido", campeoes: [id(estado, "Eva")] });
  });
});

describe("resultado do sorteio de desempate", () => {
  it("fica guardado no estado e é mostrado fase a fase, com quem espera", () => {
    let estado = estadoDe(sortearDesempate(empatadosAguardandoSorteio("Ana", "Bruno", "Carla"), sementeFixa));
    // Guardado: sobrevive a ser gravado e lido de novo.
    estado = lerEstado(JSON.parse(JSON.stringify(estado)));
    const [ana, bruno, carla] = [id(estado, "Ana"), id(estado, "Bruno"), id(estado, "Carla")];

    expect(sorteioDoDesempate(estado)).toEqual({
      ordem: [bruno, carla, ana],
      fases: [{ numero: 1, partidas: [expect.objectContaining({ primeiro: bruno, segundo: carla })], espera: ana }],
    });

    estado = vence(estado, "Bruno", "Carla");
    expect(sorteioDoDesempate(estado)?.fases).toEqual([
      expect.objectContaining({ numero: 1, espera: ana }),
      { numero: 2, partidas: [expect.objectContaining({ primeiro: ana, segundo: bruno })], espera: null },
    ]);
  });

  it("não é refeito: um segundo sorteio é recusado e o primeiro continua valendo", () => {
    const estado = estadoDe(sortearDesempate(empatadosAguardandoSorteio("Ana", "Bruno", "Carla"), sementeFixa));
    const outraSemente = () => 0.99;
    expect(sortearDesempate(estado, outraSemente)).toMatchObject({ ok: false, erro: { codigo: "sem-sorteio-pendente" } });
    expect(partidasLegiveis(estado)).toEqual(["Bruno x Carla"]);
  });

  it("sem desempate esperando sorteio, não há sorteio a fazer nem a mostrar", () => {
    let estado = estadoDe(criarTorneio("Torneio"));
    for (const n of ["Ana", "Bruno"]) estado = estadoDe(adicionarParticipante(estado, n));
    estado = estadoDe(iniciarTorneio(estado, sementeFixa));
    for (const partida of rodadas(estado).flatMap((r) => r.partidas)) {
      estado = estadoDe(lancarPlacar(estado, partida.id, 1, 1));
    }
    expect(sortearDesempate(estado, sementeFixa)).toMatchObject({ ok: false, erro: { codigo: "sem-sorteio-pendente" } });
    // Com dois empatados, a partida de desempate é direta, sem sorteio.
    estado = estadoDe(escolherDesempate(estado, "partida-de-desempate"));
    expect(sortearDesempate(estado, sementeFixa)).toMatchObject({ ok: false, erro: { codigo: "sem-sorteio-pendente" } });
    expect(sorteioDoDesempate(estado)).toBeNull();
  });
});

describe("partidas do mata-mata do sorteio", () => {
  it("seguem as regras da partida de desempate: pênaltis no empate e nada muda na classificação", () => {
    const antes = estadoDe(sortearDesempate(empatadosAguardandoSorteio("Ana", "Bruno", "Carla"), sementeFixa));
    const estatisticasAntes = classificacao(antes).map(({ posicao: _, ...resto }) => resto);
    const semifinal = partidasDoDesempate(antes)[0]!;

    expect(lancarPlacarDoDesempate(antes, semifinal.id, 1, 1)).toMatchObject({
      ok: false,
      erro: { codigo: "penaltis-obrigatorios" },
    });
    expect(lancarPlacarDoDesempate(antes, semifinal.id, 1, 1, { primeiro: 3, segundo: 3 })).toMatchObject({
      ok: false,
      erro: { codigo: "penaltis-empatados" },
    });

    // Bruno 1 (3) x (4) 1 Carla: Carla vence nos pênaltis e vai à final contra Ana.
    const estado = estadoDe(lancarPlacarDoDesempate(antes, semifinal.id, 1, 1, { primeiro: 3, segundo: 4 }));
    expect(partidasLegiveis(estado)).toEqual(["Bruno x Carla", "Ana x Carla"]);
    const estatisticasDepois = classificacao(estado).map(({ posicao: _, ...resto }) => resto);
    expect(estatisticasDepois).toEqual(expect.arrayContaining(estatisticasAntes));
  });

  it("corrigir o placar de uma fase anterior refaz a fase seguinte, sem placar", () => {
    let estado = estadoDe(sortearDesempate(empatadosAguardandoSorteio("Ana", "Bruno", "Carla"), sementeFixa));
    estado = vence(estado, "Carla", "Bruno");
    estado = vence(estado, "Ana", "Carla");
    expect(situacaoDoDesempate(estado)).toMatchObject({ tipo: "resolvido" });

    // Na verdade Bruno venceu a primeira partida: a final passa a ser Ana x Bruno, ainda por jogar.
    estado = vence(estado, "Bruno", "Carla");
    expect(partidasLegiveis(estado)).toEqual(["Bruno x Carla", "Ana x Bruno"]);
    expect(partidasDoDesempate(estado)[1]!.placar).toBeNull();
    expect(situacaoDoDesempate(estado)).toMatchObject({ tipo: "em-disputa" });
  });
});

describe("torneio guardado antes do sorteio de desempate", () => {
  it("é lido sem sorteio, e o desempate entre dois continua como estava", () => {
    let estado = estadoDe(criarTorneio("Torneio"));
    for (const n of ["Ana", "Bruno"]) estado = estadoDe(adicionarParticipante(estado, n));
    estado = estadoDe(iniciarTorneio(estado, sementeFixa));
    for (const partida of rodadas(estado).flatMap((r) => r.partidas)) {
      estado = estadoDe(lancarPlacar(estado, partida.id, 1, 1));
    }
    estado = estadoDe(escolherDesempate(estado, "partida-de-desempate"));
    const { sorteio: _, ...desempateAntigo } = estado.desempate!;

    const lido = lerEstado(JSON.parse(JSON.stringify({ ...estado, desempate: desempateAntigo })));
    expect(lido.desempate?.sorteio).toBeNull();
    expect(situacaoDoDesempate(lido)).toMatchObject({ tipo: "em-disputa", partidas: [{ id: "d1" }] });
    const decidido = estadoDe(lancarPlacarDoDesempate(lido, "d1", 2, 0));
    expect(situacaoDoDesempate(decidido)).toMatchObject({ tipo: "resolvido" });
  });
});
