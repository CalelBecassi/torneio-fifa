# 07: Generalizar o desempate para qualquer posição (preparação)

Status: ready-for-agent
Blocked by: 01

**O que construir:** a **partida de desempate** e o **sorteio de desempate**, hoje presos ao 1º lugar dos pontos corridos, passam a funcionar para uma posição qualquer de uma classificação, para que os grupos possam usá-los no ticket 09. É uma preparação sem mudança visível: o desempate do 1º lugar nos pontos corridos continua exatamente como hoje, inclusive a escolha entre partida de desempate e posição dividida e a perda de validade quando um placar corrigido desfaz o empate.

- [ ] O mecanismo de desempate recebe a classificação e a posição a decidir, em vez de assumir o 1º lugar
- [ ] O desempate do 1º lugar dos pontos corridos continua igual na página
- [ ] Torneios já guardados com desempate em andamento ou resolvido continuam abrindo corretamente
- [ ] Todos os testes existentes de desempate passam sem mudança de comportamento
