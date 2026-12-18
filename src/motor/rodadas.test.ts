import { describe, expect, it } from "vitest";
import {
  adicionarParticipante,
  criarTorneio,
  statusDoTorneio,
  iniciarTorneio,
  lerEstado,
  modalidadeDoTorneio,
  participantes,
  removerParticipante,
  renomearParticipante,
  rodadas,
  type Aleatorio,
  type EstadoTorneio,
  type Modalidade,
  type Resultado,
} from "./torneio";

function estadoDe(resultado: Resultado): EstadoTorneio {
  if (!resultado.ok) throw new Error(`esperava sucesso, veio ${resultado.erro.codigo}`);
  return resultado.estado;
}

/** Aleatoriedade repetível para os testes (gerador congruencial linear). */
function sementeFixa(semente: number): Aleatorio {
  let s = semente;
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32;
    return s / 2 ** 32;
  };
}

function torneioCom(quantidade: number, modalidade?: Modalidade): EstadoTorneio {
  let estado = estadoDe(criarTorneio("Torneio", { modalidade }));
  for (let i = 1; i <= quantidade; i++) estado = estadoDe(adicionarParticipante(estado, `P${i}`));
  return estado;
}

function iniciado(quantidade: number, semente = 1): EstadoTorneio {
  return estadoDe(iniciarTorneio(torneioCom(quantidade), sementeFixa(semente)));
}

function chaveDoPar(a: string, b: string): string {
  return [a, b].sort().join("|");
}

describe("iniciar o torneio", () => {
  it("um torneio novo está em inscrições e sem rodadas", () => {
    const estado = torneioCom(3);
    expect(statusDoTorneio(estado)).toBe("inscricoes");
    expect(rodadas(estado)).toEqual([]);
  });

  it.each([0, 1])("recusa iniciar com %i participante(s)", (quantidade) => {
    const resultado = iniciarTorneio(torneioCom(quantidade), sementeFixa(1));
    expect(resultado.ok || resultado.erro.codigo).toBe("participantes-insuficientes");
  });

  it("passa para em andamento", () => {
    expect(statusDoTorneio(iniciado(4))).toBe("em-andamento");
  });

  it("recusa iniciar de novo", () => {
    const resultado = iniciarTorneio(iniciado(4), sementeFixa(2));
    expect(resultado.ok || resultado.erro.codigo).toBe("torneio-ja-comecou");
  });
});

describe.each([2, 3, 4, 5, 6, 7, 8, 9, 12])("rodadas em turno único com %i participantes", (quantidade) => {
  const estado = iniciado(quantidade);
  const ids = participantes(estado).map((p) => p.id);
  const todas = rodadas(estado).flatMap((r) => r.partidas);

  it("cada par de participantes tem exatamente uma partida", () => {
    const pares = todas.map((p) => chaveDoPar(p.primeiro, p.segundo));
    const esperado = quantidade * (quantidade - 1) / 2;
    expect(pares).toHaveLength(esperado);
    expect(new Set(pares).size).toBe(esperado);
    expect(todas.every((p) => p.primeiro !== p.segundo && ids.includes(p.primeiro) && ids.includes(p.segundo))).toBe(true);
  });

  it("em cada rodada, cada participante joga no máximo uma vez", () => {
    for (const rodada of rodadas(estado)) {
      const quemJoga = rodada.partidas.flatMap((p) => [p.primeiro, p.segundo]);
      expect(new Set(quemJoga).size).toBe(quemJoga.length);
      if (rodada.folga) expect(quemJoga).not.toContain(rodada.folga);
    }
  });

  it("tem o número de rodadas do método do círculo e numeração em sequência", () => {
    const esperado = quantidade % 2 === 0 ? quantidade - 1 : quantidade;
    expect(rodadas(estado).map((r) => r.numero)).toEqual(Array.from({ length: esperado }, (_, i) => i + 1));
  });

  it("folga só com número ímpar, e cada participante folga exatamente uma vez", () => {
    const folgas = rodadas(estado).map((r) => r.folga);
    if (quantidade % 2 === 0) {
      expect(folgas.every((f) => f === null)).toBe(true);
    } else {
      expect([...folgas].sort()).toEqual([...ids].sort());
    }
  });

  it("todas as partidas têm ids diferentes", () => {
    expect(new Set(todas.map((p) => p.id)).size).toBe(todas.length);
  });
});

describe.each([2, 3, 4, 5, 6, 7, 8])("rodadas em turno e returno com %i participantes", (quantidade) => {
  const estado = estadoDe(iniciarTorneio(torneioCom(quantidade, "turno-e-returno"), sementeFixa(3)));
  const ids = participantes(estado).map((p) => p.id);
  const todasAsRodadas = rodadas(estado);
  const rodadasPorTurno = quantidade % 2 === 0 ? quantidade - 1 : quantidade;
  const primeiroTurno = todasAsRodadas.slice(0, rodadasPorTurno);
  const segundoTurno = todasAsRodadas.slice(rodadasPorTurno);
  const todas = todasAsRodadas.flatMap((r) => r.partidas);

  it("cada par de participantes tem exatamente duas partidas", () => {
    const contagem = new Map<string, number>();
    for (const p of todas) {
      const chave = chaveDoPar(p.primeiro, p.segundo);
      contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
    }
    expect(contagem.size).toBe(quantidade * (quantidade - 1) / 2);
    expect([...contagem.values()].every((n) => n === 2)).toBe(true);
  });

  it("tem o dobro de rodadas, numeradas em sequência", () => {
    expect(todasAsRodadas.map((r) => r.numero)).toEqual(Array.from({ length: 2 * rodadasPorTurno }, (_, i) => i + 1));
  });

  it("o segundo turno repete as partidas do primeiro, na mesma ordem, depois dele", () => {
    const partidasPorRodada = (lista: typeof todasAsRodadas) =>
      lista.map((r) => ({ pares: r.partidas.map((p) => chaveDoPar(p.primeiro, p.segundo)), folga: r.folga }));
    expect(partidasPorRodada(segundoTurno)).toEqual(partidasPorRodada(primeiroTurno));
  });

  it("em cada rodada, cada participante joga no máximo uma vez", () => {
    for (const rodada of todasAsRodadas) {
      const quemJoga = rodada.partidas.flatMap((p) => [p.primeiro, p.segundo]);
      expect(new Set(quemJoga).size).toBe(quemJoga.length);
    }
  });

  it("folga só com número ímpar, e cada participante folga exatamente uma vez por turno", () => {
    for (const turno of [primeiroTurno, segundoTurno]) {
      const folgas = turno.map((r) => r.folga);
      if (quantidade % 2 === 0) expect(folgas.every((f) => f === null)).toBe(true);
      else expect([...folgas].sort()).toEqual([...ids].sort());
    }
  });

  it("todas as partidas têm ids diferentes", () => {
    expect(new Set(todas.map((p) => p.id)).size).toBe(todas.length);
  });
});

describe("sorteio das partidas", () => {
  function primeiraRodada(estado: EstadoTorneio): string[] {
    return rodadas(estado)[0]!.partidas.map((p) => chaveDoPar(p.primeiro, p.segundo));
  }

  it("com a mesma fonte de aleatoriedade, gera as mesmas rodadas", () => {
    expect(rodadas(iniciado(6, 42))).toEqual(rodadas(iniciado(6, 42)));
  });

  it("com fontes diferentes, a ordem das partidas muda", () => {
    const primeiras = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => primeiraRodada(iniciado(6, s)).sort().join(",")));
    expect(primeiras.size).toBeGreaterThan(1);
  });

  it("as rodadas guardadas não mudam ao serem lidas de novo", () => {
    const estado = iniciado(5, 7);
    expect(rodadas(lerEstado(JSON.parse(JSON.stringify(estado))))).toEqual(rodadas(estado));
  });
});

describe("lista de participantes depois do início", () => {
  const estado = iniciado(4);
  const id = participantes(estado)[0]!.id;

  it.each([
    ["adicionar", () => adicionarParticipante(estado, "Novo")],
    ["renomear", () => renomearParticipante(estado, id, "Outro nome")],
    ["remover", () => removerParticipante(estado, id)],
  ])("recusa %s", (_nome, operacao) => {
    const resultado = operacao();
    expect(resultado.ok || resultado.erro.codigo).toBe("torneio-ja-comecou");
  });
});

describe("torneio guardado antes desta versão", () => {
  it('guardado com o status no campo antigo "fase", continua com o mesmo status', () => {
    const guardado = (fase: string) =>
      lerEstado({
        versao: 1,
        nome: "Torneio Teste",
        fase,
        participantes: [
          { id: "p1", nome: "Renan" },
          { id: "p2", nome: "Jão" },
        ],
        proximoIdParticipante: 3,
        rodadas: [],
      });

    expect(statusDoTorneio(guardado("inscricoes"))).toBe("inscricoes");
    expect(statusDoTorneio(guardado("em-andamento"))).toBe("em-andamento");
    expect(statusDoTorneio(guardado("encerrado"))).toBe("encerrado");
  });

  it("guardado já nesta versão, é lido de volta com o mesmo status", () => {
    const guardado = JSON.parse(JSON.stringify(iniciado(4)));
    expect(statusDoTorneio(lerEstado(guardado))).toBe("em-andamento");
  });

  it("é lido como em inscrições e pode ser iniciado", () => {
    const antigo = lerEstado({
      versao: 1,
      nome: "Torneio Teste",
      participantes: [
        { id: "p1", nome: "Renan" },
        { id: "p2", nome: "Jão" },
      ],
      proximoIdParticipante: 3,
    });

    expect(statusDoTorneio(antigo)).toBe("inscricoes");
    const depois = estadoDe(iniciarTorneio(antigo, sementeFixa(1)));
    expect(rodadas(depois)).toHaveLength(1);
  });

  it("sem modalidade guardada, é lido como turno único", () => {
    const antigo = lerEstado({
      versao: 1,
      nome: "Torneio Teste",
      fase: "inscricoes",
      participantes: [
        { id: "p1", nome: "Renan" },
        { id: "p2", nome: "Jão" },
        { id: "p3", nome: "Lia" },
      ],
      proximoIdParticipante: 4,
      rodadas: [],
    });

    expect(modalidadeDoTorneio(antigo)).toBe("turno-unico");
    expect(rodadas(estadoDe(iniciarTorneio(antigo, sementeFixa(1))))).toHaveLength(3);
  });
});
