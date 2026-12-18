# 05: Iniciar o torneio e gerar as rodadas (turno único)

Status: resolved
Blocked by: 03

**O que construir:** com pelo menos 2 participantes, o organizador inicia o torneio. O sistema sorteia a ordem dos confrontos e gera todas as partidas em rodadas, pelo método do círculo, com folga quando o número de participantes é ímpar. A lista de participantes trava. Todos veem as rodadas.

- [x] Iniciar com menos de 2 participantes é recusado
- [x] Em turno único, cada par de participantes tem exatamente uma partida
- [x] Em cada rodada, cada participante joga no máximo uma vez
- [x] Com número ímpar, cada rodada mostra quem está de folga, e cada participante folga exatamente uma vez
- [x] A ordem dos confrontos é sorteada no início e o resultado fica guardado (não é recalculado)
- [x] Depois do início, adicionar, renomear ou remover participantes é recusado
- [x] Quem abre o link vê todas as rodadas, partidas e folgas
- [x] Testes do motor usam uma fonte de aleatoriedade fixa e cobrem número par e ímpar de participantes
