// Parte interna do motor: o formato mata-mata, com a chave sorteada no início.
// As regras da chave (fases, avanço dos vencedores, disputa de 3º lugar) ficam em chave.ts.
// Não é importada fora do motor: tudo passa pela entrada pública, torneio.ts.
// Só importa tipos de torneio.ts, para não criar dependência circular.

import { montarChave, ordemComFolgas, podioDe } from "../chave";
import { sucesso } from "../estado";
import { embaralhar } from "../sorteio";
import type { RegrasDoFormato } from "./regras";

/** 4 participantes, para haver semifinal. */
const MINIMO_NO_MATA_MATA = 4;

export const regras: RegrasDoFormato = {
  temRodadas: false,

  minimoDeParticipantes: () => ({
    quantidade: MINIMO_NO_MATA_MATA,
    mensagem: `Cadastre pelo menos ${MINIMO_NO_MATA_MATA} participantes para iniciar um mata-mata.`,
  }),

  iniciar(estado, aleatorio) {
    // O sorteio decide a ordem e, com ela, quem fica de folga quando o número não é potência de 2.
    const sorteados = embaralhar(
      estado.participantes.map((p) => p.id),
      aleatorio,
    );
    return sucesso({ ...estado, status: "em-andamento", chave: montarChave(ordemComFolgas(sorteados)) });
  },

  motivoParaNaoEncerrar(estado) {
    if (estado.chave && podioDe(estado.chave)) return null;
    return "O mata-mata só pode ser encerrado quando a final e, se houver, a disputa de 3º lugar têm placar.";
  },

  campeoes(estado) {
    const podio = estado.chave ? podioDe(estado.chave) : null;
    return podio ? [podio.campeao] : [];
  },
};
