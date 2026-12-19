// Parte interna do motor: a fonte de aleatoriedade e o embaralhamento usados pelos
// sorteios (da chave do mata-mata, dos grupos e de desempate).
// Não é importada fora do motor: tudo passa pela entrada pública, torneio.ts.

/** Fonte de aleatoriedade: devolve um número em [0, 1), como Math.random. */
export type Aleatorio = () => number;

/** Embaralha uma cópia da lista (Fisher-Yates) com a fonte de aleatoriedade dada. */
export function embaralhar<T>(lista: readonly T[], aleatorio: Aleatorio): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}
