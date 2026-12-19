// Parte interna do motor: o que muda de um formato para outro. Cada module de formato
// (pontos-corridos.ts, mata-mata.ts, grupos-e-mata-mata.ts) exporta as suas regras, e
// torneio.ts as escolhe num mapa Formato -> regras, consultado num lugar só.
// Só importa tipos, para não criar dependência circular.

import type { Aleatorio } from "../sorteio";
import type { EstadoTorneio, Resultado } from "../torneio";

/** O mínimo de participantes para iniciar e a mensagem mostrada enquanto ele não é atingido. */
export interface MinimoDeParticipantes {
  quantidade: number;
  mensagem: string;
}

export interface RegrasDoFormato {
  /** Se o formato é disputado em rodadas, isto é, se a modalidade se aplica a ele. */
  temRodadas: boolean;
  /** Quantos participantes o torneio precisa para iniciar (pode depender das escolhas, como o número de grupos). */
  minimoDeParticipantes(estado: EstadoTorneio): MinimoDeParticipantes;
  /**
   * Sorteia e monta o que o formato disputa e põe o torneio em andamento. Recebe um torneio
   * nas inscrições com o mínimo de participantes (torneio.ts já conferiu).
   */
  iniciar(estado: EstadoTorneio, aleatorio: Aleatorio): Resultado;
  /** Por que o torneio em andamento ainda não pode ser encerrado; null quando pode. */
  motivoParaNaoEncerrar(estado: EstadoTorneio): string | null;
  /** Os campeões (ids) de um torneio encerrado. */
  campeoes(estado: EstadoTorneio): string[];
}
