# 05: Iniciar o torneio e gerar as rodadas (turno único)

Status: ready-for-agent
Blocked by: 03

**O que construir:** com pelo menos 2 participantes, o organizador inicia o torneio. O sistema sorteia a ordem dos confrontos e gera todas as partidas em rodadas, pelo método do círculo, com folga quando o número de participantes é ímpar. A lista de participantes trava. Todos veem as rodadas.

- [ ] Iniciar com menos de 2 participantes é recusado
- [ ] Em turno único, cada par de participantes tem exatamente uma partida
- [ ] Em cada rodada, cada participante joga no máximo uma vez
- [ ] Com número ímpar, cada rodada mostra quem está de folga, e cada participante folga exatamente uma vez
- [ ] A ordem dos confrontos é sorteada no início e o resultado fica guardado (não é recalculado)
- [ ] Depois do início, adicionar, renomear ou remover participantes é recusado
- [ ] Quem abre o link vê todas as rodadas, partidas e folgas
- [ ] Testes do motor usam uma fonte de aleatoriedade fixa e cobrem número par e ímpar de participantes
