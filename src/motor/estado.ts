// Parte interna do motor: construtores de Resultado e consultas básicas sobre o estado do
// torneio, comuns à entrada pública (torneio.ts) e aos modules de cada formato.
// Não é importada fora do motor. Só importa tipos de torneio.ts, para não criar dependência circular.

import type { CodigoDeErro, EstadoTorneio, Partida, Resultado } from "./torneio";

export function falha(codigo: CodigoDeErro, mensagem: string): Resultado {
  return { ok: false, erro: { codigo, mensagem } };
}

export function sucesso(estado: EstadoTorneio): Resultado {
  return { ok: true, estado };
}

/** Todas as partidas do torneio, de todas as rodadas, na ordem das rodadas. */
export function todasAsPartidas(estado: EstadoTorneio): Partida[] {
  return estado.rodadas.flatMap((r) => r.partidas);
}

/** Se o torneio tem partidas em rodadas e todas já têm placar. */
export function todasComPlacar(estado: EstadoTorneio): boolean {
  const partidas = todasAsPartidas(estado);
  return partidas.length > 0 && partidas.every((p) => p.placar !== null);
}
