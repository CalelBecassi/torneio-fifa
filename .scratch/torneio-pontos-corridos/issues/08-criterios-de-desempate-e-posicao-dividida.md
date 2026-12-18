# 08: Critérios de desempate e posição dividida

Status: resolved
Blocked by: 06

**O que construir:** quando participantes têm os mesmos pontos, a classificação aplica os critérios de desempate em ordem: vitórias, saldo de gols, gols marcados e confronto direto. Quem continua empatado em tudo aparece em posição dividida.

- [x] Com pontos iguais, a ordem segue vitórias, depois saldo, depois gols marcados, depois confronto direto
- [x] O confronto direto considera só as partidas entre os empatados (inclusive com três ou mais empatados)
- [x] Empatados em todos os critérios aparecem na mesma posição (posição dividida)
- [x] Testes do motor cobrem cada critério isolado, confronto direto entre três empatados e posição dividida
