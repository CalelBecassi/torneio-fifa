# 09: Desempate obrigatório nos grupos

Status: ready-for-agent
Blocked by: 07, 08

**O que construir:** quando todas as partidas de um grupo têm placar e sobra um empate em tudo que decide quem avança (2º e 3º) ou o cruzamento (1º e 2º), ele vai obrigatoriamente para **partida de desempate**, sem a escolha de posição dividida. Com 3 ou mais empatados nessa situação, o sistema faz o **sorteio de desempate**. Empates que não afetam quem avança nem o cruzamento ficam como **posição dividida**. As partidas de desempate não alteram pontos nem estatísticas, e deixam de valer se uma correção de placar desfizer o empate.

- [ ] Empate em tudo entre 2º e 3º de um grupo gera partida de desempate obrigatória
- [ ] Empate em tudo entre 1º e 2º de um grupo gera partida de desempate obrigatória
- [ ] Com 3 ou mais empatados envolvendo essas posições, o sorteio de desempate monta as partidas
- [ ] Os demais empates ficam como posição dividida, sem partida extra
- [ ] Partida de desempate empatada exige pênaltis, como hoje
- [ ] Correção que desfaz o empate faz o desempate deixar de valer
- [ ] A página mostra o desempate pendente e o resultado em cada grupo
- [ ] Testes do motor cobrem empates de 2 e de 3 ou mais nas duas situações, posição dividida fora do corte e perda de validade
