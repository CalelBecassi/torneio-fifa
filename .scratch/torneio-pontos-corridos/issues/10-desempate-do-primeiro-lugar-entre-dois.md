# 10: Desempate do 1º lugar entre dois participantes

Status: ready-for-agent
Blocked by: 08

**O que construir:** quando todas as partidas têm placar e dois participantes continuam empatados em todos os critérios no 1º lugar, o organizador escolhe entre partida de desempate e posição dividida. A partida de desempate tem placar e, se empatar, pênaltis. Ela aparece separada e não altera pontos nem estatísticas.

- [ ] O aviso de empate no 1º lugar só aparece quando todas as partidas do torneio têm placar
- [ ] O organizador escolhe entre partida de desempate e posição dividida
- [ ] A partida de desempate aceita placar e, se empatar, placar dos pênaltis; pênaltis empatados são recusados
- [ ] A partida de desempate aparece separada (ex.: "Desempate: Ana 2 (4) x (3) 2 Bruno")
- [ ] A partida de desempate não altera pontos nem estatísticas da classificação; só define o 1º lugar
- [ ] Com posição dividida, os dois aparecem empatados no 1º lugar
- [ ] Testes do motor cobrem as duas escolhas, pênaltis e a recusa de pênaltis empatados
