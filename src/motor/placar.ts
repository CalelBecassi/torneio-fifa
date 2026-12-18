// Parte interna do motor: as regras de placar comuns às partidas das rodadas, do
// mata-mata e de desempate (gols válidos, pênaltis, W.O. e vencedor).
// Não é importada fora do motor: tudo passa pela entrada pública, torneio.ts.
// Só importa tipos de torneio.ts, para não criar dependência circular.

import type { CodigoDeErro, Placar } from "./torneio";

/** Uma regra de placar violada; o motor a devolve como erro de regra. */
export interface FalhaNoPlacar {
  codigo: Extract<CodigoDeErro, "placar-invalido" | "penaltis-obrigatorios" | "penaltis-empatados">;
  mensagem: string;
}

export const GOLS_INVALIDOS: FalhaNoPlacar = {
  codigo: "placar-invalido",
  mensagem: "Os gols precisam ser números inteiros, de 0 para cima.",
};

export function golsValidos(gols: number): boolean {
  return Number.isInteger(gols) && gols >= 0;
}

function placarValido(placar: Placar): boolean {
  return golsValidos(placar.primeiro) && golsValidos(placar.segundo);
}

/**
 * Valida o placar de uma partida que precisa de vencedor (mata-mata ou desempate): se o
 * placar empatar, os pênaltis são obrigatórios e não podem empatar; se não empatar, são ignorados.
 * empateSemPenaltis: a mensagem para o empate sem pênaltis, que diz onde a partida está.
 */
export function validarPlacarComPenaltis(
  placar: Placar,
  penaltis: Placar | null,
  empateSemPenaltis: string,
): FalhaNoPlacar | null {
  if (!placarValido(placar)) return GOLS_INVALIDOS;
  if (placar.primeiro !== placar.segundo) return null;
  if (!penaltis) return { codigo: "penaltis-obrigatorios", mensagem: empateSemPenaltis };
  if (!placarValido(penaltis)) {
    return { codigo: "placar-invalido", mensagem: "Os pênaltis precisam ser números inteiros, de 0 para cima." };
  }
  if (penaltis.primeiro === penaltis.segundo) {
    return { codigo: "penaltis-empatados", mensagem: "Os pênaltis não podem terminar empatados: alguém precisa vencer." };
  }
  return null;
}

/** O placar sugerido para um W.O.: 3 x 0 para o adversário de quem não jogou. */
export function placarPadraoDoWO(partida: { primeiro: string | null }, ausenteId: string): Placar {
  return partida.primeiro === ausenteId ? { primeiro: 0, segundo: 3 } : { primeiro: 3, segundo: 0 };
}

/** Num W.O., o placar precisa ter gols válidos e dar a vitória ao adversário de quem não jogou. */
export function validarPlacarDoWO(
  partida: { primeiro: string | null },
  ausenteId: string,
  placar: Placar,
): FalhaNoPlacar | null {
  if (!placarValido(placar)) return GOLS_INVALIDOS;
  const [golsAusente, golsAdversario] =
    partida.primeiro === ausenteId ? [placar.primeiro, placar.segundo] : [placar.segundo, placar.primeiro];
  if (golsAdversario <= golsAusente) {
    return { codigo: "placar-invalido", mensagem: "No W.O., o placar precisa dar a vitória ao adversário de quem não jogou." };
  }
  return null;
}

/**
 * O vencedor de uma partida, no placar ou, se ele empatou, nos pênaltis; null se ainda não
 * foi jogada, se falta algum dos participantes ou se não há quem desempate.
 */
export function vencedorDe(partida: {
  primeiro: string | null;
  segundo: string | null;
  placar: Placar | null;
  penaltis: Placar | null;
}): string | null {
  const { primeiro, segundo, placar, penaltis } = partida;
  if (primeiro === null || segundo === null) return null;
  const decisivo = placar && placar.primeiro === placar.segundo ? penaltis : placar;
  if (!decisivo || decisivo.primeiro === decisivo.segundo) return null;
  return decisivo.primeiro > decisivo.segundo ? primeiro : segundo;
}
