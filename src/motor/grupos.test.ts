import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  alterarEscolhas,
  criarTorneio,
  formatoDoTorneio,
  formatoTemRodadas,
  lerEstado,
  gruposDoTorneio,
  apagarPlacar,
  iniciarTorneio,
  lancarPlacar,
  marcarWO,
  rodadasDosGrupos,
  numeroDeGruposDoTorneio,
  participantes,
  statusDoTorneio,
  type Aleatorio,
  type Modalidade,
  type NumeroDeGrupos,
  type EstadoTorneio,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

describe("escolha de grupos e mata-mata", () => {
  it("o organizador cria um torneio de grupos e mata-mata escolhendo o número de grupos", () => {
    const estado = estadoDe(criarTorneio("Copa", { formato: "grupos-e-mata-mata", numeroDeGrupos: 4 }));
    expect(formatoDoTorneio(estado)).toBe("grupos-e-mata-mata");
    expect(numeroDeGruposDoTorneio(estado)).toBe(4);
  });

  it("sem escolher, são 2 grupos", () => {
    const estado = estadoDe(criarTorneio("Copa", { formato: "grupos-e-mata-mata" }));
    expect(numeroDeGruposDoTorneio(estado)).toBe(2);
  });

  it("grupos e mata-mata tem rodadas: a modalidade se aplica", () => {
    expect(formatoTemRodadas("grupos-e-mata-mata")).toBe(true);
  });

  it("um número de grupos diferente de 2, 4 ou 8 é recusado", () => {
    const resultado = criarTorneio("Copa", { formato: "grupos-e-mata-mata", numeroDeGrupos: 3 as never });
    expect(resultado).toMatchObject({ ok: false, erro: { codigo: "numero-de-grupos-invalido" } });
  });

  it("nas inscrições, o número de grupos pode ser alterado", () => {
    let estado = estadoDe(criarTorneio("Copa", { formato: "grupos-e-mata-mata" }));
    estado = estadoDe(adicionarParticipante(estado, "Ana"));
    estado = estadoDe(alterarEscolhas(estado, { numeroDeGrupos: 8 }));
    expect(numeroDeGruposDoTorneio(estado)).toBe(8);
    expect(alterarEscolhas(estado, { numeroDeGrupos: 5 as never })).toMatchObject({
      ok: false,
      erro: { codigo: "numero-de-grupos-invalido" },
    });
  });

  it("o formato e o número de grupos sobrevivem à leitura do estado guardado", () => {
    const estado = estadoDe(criarTorneio("Copa", { formato: "grupos-e-mata-mata", numeroDeGrupos: 8 }));
    const lido = lerEstado(JSON.parse(JSON.stringify(estado)));
    expect(formatoDoTorneio(lido)).toBe("grupos-e-mata-mata");
    expect(numeroDeGruposDoTorneio(lido)).toBe(8);
  });
});

/** Aleatoriedade repetível para os testes (gerador congruencial linear). */
function sementeFixa(semente: number): Aleatorio {
  let s = semente;
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32;
    return s / 2 ** 32;
  };
}

function torneioDeGrupos(quantidade: number, numeroDeGrupos: NumeroDeGrupos, modalidade?: Modalidade): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Copa", { formato: "grupos-e-mata-mata", numeroDeGrupos, modalidade }));
  for (let i = 1; i <= quantidade; i++) estado = estadoDe(adicionarParticipante(estado, `P${i}`));
  return estado;
}

function iniciadoComGrupos(
  quantidade: number,
  numeroDeGrupos: NumeroDeGrupos,
  semente = 1,
  modalidade?: Modalidade,
): EstadoTorneio {
  return estadoDe(iniciarTorneio(torneioDeGrupos(quantidade, numeroDeGrupos, modalidade), sementeFixa(semente)));
}

describe("mínimo de participantes nos grupos", () => {
  it.each([
    [2, 5],
    [4, 11],
    [8, 23],
  ] as const)("com %i grupos, iniciar com %i participantes é recusado com mensagem clara", (grupos, quantidade) => {
    const resultado = iniciarTorneio(torneioDeGrupos(quantidade, grupos), sementeFixa(1));
    expect(resultado).toMatchObject({ ok: false, erro: { codigo: "participantes-insuficientes" } });
    if (!resultado.ok) expect(resultado.erro.mensagem).toMatch(new RegExp(`${quantidade + 1} participantes`));
    if (!resultado.ok) expect(resultado.erro.mensagem).toMatch(/3 por grupo/);
  });

  it.each([
    [2, 6],
    [4, 12],
    [8, 24],
  ] as const)("com %i grupos, %i participantes bastam", (grupos, quantidade) => {
    expect(statusDoTorneio(iniciadoComGrupos(quantidade, grupos))).toBe("em-andamento");
  });
});

describe.each([
  [2, 6],
  [2, 7],
  [2, 11],
  [4, 12],
  [4, 14],
  [4, 19],
  [8, 24],
  [8, 29],
] as const)("sorteio de %i grupos com %i participantes", (numeroDeGrupos, quantidade) => {
  const estado = iniciadoComGrupos(quantidade, numeroDeGrupos);
  const grupos = gruposDoTorneio(estado);

  it("os grupos são identificados por letra, a partir de A", () => {
    expect(grupos.map((g) => g.letra)).toEqual(["A", "B", "C", "D", "E", "F", "G", "H"].slice(0, numeroDeGrupos));
  });

  it("cada participante está em exatamente um grupo", () => {
    const todos = grupos.flatMap((g) => g.participantes);
    expect([...todos].sort()).toEqual(participantes(estado).map((p) => p.id).sort());
  });

  it("os tamanhos dos grupos diferem em no máximo 1", () => {
    const tamanhos = grupos.map((g) => g.participantes.length);
    expect(Math.max(...tamanhos) - Math.min(...tamanhos)).toBeLessThanOrEqual(1);
  });
});

describe("o sorteio dos grupos", () => {
  it("usa a aleatoriedade injetada: sementes diferentes dão grupos diferentes", () => {
    const deUm = gruposDoTorneio(iniciadoComGrupos(12, 4, 1)).map((g) => g.participantes);
    const deOutro = gruposDoTorneio(iniciadoComGrupos(12, 4, 7)).map((g) => g.participantes);
    expect(deUm).not.toEqual(deOutro);
  });

  it("a mesma semente dá os mesmos grupos", () => {
    const deUm = gruposDoTorneio(iniciadoComGrupos(12, 4, 3)).map((g) => g.participantes);
    const deOutro = gruposDoTorneio(iniciadoComGrupos(12, 4, 3)).map((g) => g.participantes);
    expect(deUm).toEqual(deOutro);
  });

  it("fica guardado: sobrevive à leitura do estado e não é refeito", () => {
    const estado = iniciadoComGrupos(12, 4, 5);
    const lido = lerEstado(JSON.parse(JSON.stringify(estado)));
    expect(gruposDoTorneio(lido)).toEqual(gruposDoTorneio(estado));
    expect(iniciarTorneio(lido, sementeFixa(9))).toMatchObject({ ok: false, erro: { codigo: "torneio-ja-comecou" } });
  });

  it("antes de iniciar, não há grupos", () => {
    expect(gruposDoTorneio(torneioDeGrupos(6, 2))).toEqual([]);
  });
});

function chaveDoPar(a: string, b: string): string {
  return [a, b].sort().join("|");
}

describe.each([
  [2, 6, "turno-unico"],
  [2, 7, "turno-unico"],
  [4, 14, "turno-unico"],
  [4, 13, "turno-e-returno"],
  [8, 24, "turno-unico"],
  [8, 27, "turno-e-returno"],
] as const)("rodadas de %i grupos com %i participantes em %s", (numeroDeGrupos, quantidade, modalidade) => {
  const estado = iniciadoComGrupos(quantidade, numeroDeGrupos, 1, modalidade);
  const grupos = gruposDoTorneio(estado);
  const rodadas = rodadasDosGrupos(estado);
  const todas = rodadas.flatMap((r) => r.partidas);
  const vezes = modalidade === "turno-e-returno" ? 2 : 1;
  const grupoDe = new Map(grupos.flatMap((g) => g.participantes.map((id) => [id, g.letra] as const)));

  it("cada par de um mesmo grupo se enfrenta uma vez por turno", () => {
    for (const grupo of grupos) {
      const ids = grupo.participantes;
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const jogos = todas.filter((p) => chaveDoPar(p.primeiro, p.segundo) === chaveDoPar(ids[i]!, ids[j]!));
          expect(jogos).toHaveLength(vezes);
        }
      }
    }
  });

  it("nenhuma partida entre grupos diferentes, e cada partida traz a letra do seu grupo", () => {
    for (const p of todas) {
      expect(grupoDe.get(p.primeiro)).toBe(grupoDe.get(p.segundo));
      expect(p.grupo).toBe(grupoDe.get(p.primeiro));
    }
  });

  it("as rodadas são numeradas em conjunto, a partir de 1", () => {
    expect(rodadas.map((r) => r.numero)).toEqual(rodadas.map((_, i) => i + 1));
    // Todos os grupos jogam na 1ª rodada: elas não são separadas por grupo.
    expect(new Set(rodadas[0]!.partidas.map((p) => p.grupo)).size).toBe(numeroDeGrupos);
  });

  it("cada participante joga no máximo uma vez por rodada", () => {
    for (const rodada of rodadas) {
      const jogam = rodada.partidas.flatMap((p) => [p.primeiro, p.segundo]);
      expect(new Set(jogam).size).toBe(jogam.length);
    }
  });

  it("os ids das partidas são únicos no torneio", () => {
    expect(new Set(todas.map((p) => p.id)).size).toBe(todas.length);
  });

  it("cada grupo ímpar tem uma folga em cada rodada em que joga, e só eles têm folga", () => {
    for (const rodada of rodadas) {
      for (const grupo of grupos) {
        const joga = rodada.partidas.some((p) => p.grupo === grupo.letra);
        const folgas = rodada.folgas.filter((f) => f.grupo === grupo.letra);
        const esperadas = joga && grupo.participantes.length % 2 === 1 ? 1 : 0;
        expect(folgas).toHaveLength(esperadas);
        for (const folga of folgas) {
          expect(grupo.participantes).toContain(folga.participanteId);
          expect(rodada.partidas.some((p) => p.primeiro === folga.participanteId || p.segundo === folga.participanteId)).toBe(false);
        }
      }
    }
  });
});

describe("classificação de cada grupo", () => {
  function partidaEntre(estado: EstadoTorneio, a: string, b: string) {
    const partida = rodadasDosGrupos(estado)
      .flatMap((r) => r.partidas)
      .find((p) => chaveDoPar(p.primeiro, p.segundo) === chaveDoPar(a, b));
    if (!partida) throw new Error(`sem partida entre ${a} e ${b}`);
    return partida;
  }

  /** Lança o placar com os gols de `a` e de `b`, qualquer que seja a ordem na partida. */
  function lancar(estado: EstadoTorneio, a: string, b: string, golsA: number, golsB: number): EstadoTorneio {
    const partida = partidaEntre(estado, a, b);
    const [primeiro, segundo] = partida.primeiro === a ? [golsA, golsB] : [golsB, golsA];
    return estadoDe(lancarPlacar(estado, partida.id, primeiro, segundo));
  }

  it("antes de qualquer placar, todos do grupo dividem a 1ª posição, e só eles aparecem", () => {
    const estado = iniciadoComGrupos(7, 2);
    for (const grupo of gruposDoTorneio(estado)) {
      expect(grupo.classificacao.map((l) => l.participanteId).sort()).toEqual([...grupo.participantes].sort());
      expect(grupo.classificacao.every((l) => l.posicao === 1 && l.pontos === 0)).toBe(true);
    }
  });

  it("usa os pontos e os critérios de desempate atuais, contando só as partidas do grupo", () => {
    let estado = iniciadoComGrupos(6, 2);
    const [a, b, c] = gruposDoTorneio(estado)[0]!.participantes as [string, string, string];
    estado = lancar(estado, a, b, 2, 0);
    estado = lancar(estado, b, c, 1, 1);
    estado = lancar(estado, a, c, 0, 1);
    // a: 3 pts, saldo +1; c: 4 pts; b: 1 pt.
    const grupoA = gruposDoTorneio(estado)[0]!;
    expect(grupoA.classificacao.map((l) => [l.participanteId, l.posicao, l.pontos])).toEqual([
      [c, 1, 4],
      [a, 2, 3],
      [b, 3, 1],
    ]);
    // O outro grupo não foi afetado.
    expect(gruposDoTorneio(estado)[1]!.classificacao.every((l) => l.jogos === 0)).toBe(true);
  });

  it("confronto direto e posição dividida valem dentro do grupo", () => {
    let estado = iniciadoComGrupos(6, 2);
    const [a, b, c] = gruposDoTorneio(estado)[1]!.participantes as [string, string, string];
    estado = lancar(estado, a, b, 1, 1);
    estado = lancar(estado, b, c, 1, 1);
    estado = lancar(estado, a, c, 1, 1);
    expect(gruposDoTorneio(estado)[1]!.classificacao.every((l) => l.posicao === 1 && l.pontos === 2)).toBe(true);
  });

  it("W.O. e apagar placar funcionam nas partidas dos grupos como nos pontos corridos", () => {
    let estado = iniciadoComGrupos(6, 2);
    const [a, b] = gruposDoTorneio(estado)[0]!.participantes as [string, string];
    const partida = partidaEntre(estado, a, b);
    estado = estadoDe(marcarWO(estado, partida.id, a));
    const linhaDeB = () => gruposDoTorneio(estado)[0]!.classificacao.find((l) => l.participanteId === b)!;
    expect(linhaDeB()).toMatchObject({ pontos: 3, golsPro: 3, posicao: 1 });
    expect(partidaEntre(estado, a, b).wo).toBe(a);
    estado = estadoDe(apagarPlacar(estado, partida.id));
    expect(linhaDeB()).toMatchObject({ pontos: 0, jogos: 0 });
  });
});
