// Parte interna do motor: a geração das rodadas de pontos corridos (turno e returno),
// usada pelos pontos corridos e por cada grupo dos grupos e mata-mata.
// Não é importada fora do motor: tudo passa pela entrada pública, torneio.ts.
// Só importa tipos de torneio.ts, para não criar dependência circular.

import type { Modalidade, Partida, Rodada } from "./torneio";

/**
 * As rodadas de pontos corridos entre os participantes dados (ids, já na ordem sorteada):
 * um turno ou, em turno e returno, o turno seguido do returno.
 */
export function gerarRodadas(ids: readonly string[], modalidade: Modalidade): Rodada[] {
  const turno = gerarTurno(ids);
  return modalidade === "turno-e-returno" ? [...turno, ...gerarReturno(turno)] : turno;
}

/**
 * Gera um turno de pontos corridos pelo método do círculo: o primeiro fica fixo e os
 * demais giram. Com número ímpar, uma vaga vazia vira a folga de cada rodada, então
 * cada participante folga exatamente uma vez.
 */
function gerarTurno(ids: readonly string[]): Rodada[] {
  const vagas: (string | null)[] = ids.length % 2 === 0 ? [...ids] : [...ids, null];
  const total = vagas.length;
  const rodadas: Rodada[] = [];
  for (let r = 0; r < total - 1; r++) {
    const partidas: Partida[] = [];
    let folga: string | null = null;
    for (let i = 0; i < total / 2; i++) {
      const a = vagas[i]!;
      const b = vagas[total - 1 - i]!;
      if (a === null || b === null) {
        folga = a ?? b;
        continue;
      }
      // Alterna quem aparece primeiro, para ninguém ficar sempre do mesmo lado.
      const [primeiro, segundo] = (r + i) % 2 === 0 ? [a, b] : [b, a];
      partidas.push({ id: `r${r + 1}-${partidas.length + 1}`, primeiro, segundo, placar: null, wo: null });
    }
    rodadas.push({ numero: r + 1, partidas, folga });
    // Gira todos menos o primeiro.
    vagas.splice(1, 0, vagas.pop()!);
  }
  return rodadas;
}

/**
 * O segundo turno: repete as partidas do primeiro, na mesma ordem, depois dele.
 * Os lados se invertem, para quem apareceu primeiro aparecer em segundo.
 */
function gerarReturno(turno: readonly Rodada[]): Rodada[] {
  return turno.map((rodada) => {
    const numero = rodada.numero + turno.length;
    return {
      numero,
      folga: rodada.folga,
      partidas: rodada.partidas.map((partida, i) => ({
        id: `r${numero}-${i + 1}`,
        primeiro: partida.segundo,
        segundo: partida.primeiro,
        placar: null,
        wo: null,
      })),
    };
  });
}
