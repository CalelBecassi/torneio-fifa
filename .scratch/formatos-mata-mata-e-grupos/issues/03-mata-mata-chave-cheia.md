# 03: Mata-mata com chave cheia (4, 8, 16…)

Status: ready-for-agent
Blocked by: 02

**O que construir:** num torneio Mata-mata com número de participantes potência de 2, ao iniciar o sistema sorteia a chave inteira, sem cabeças de chave, e o caminho até a final fica fixo. A página mostra uma lista por **fase** (oitavas, quartas, semifinal, final…), com os confrontos ainda indefinidos indicados pela origem ("Vencedor do jogo 3 × Vencedor do jogo 4"). O organizador lança o placar de cada partida e, se empatar, os pênaltis; o vencedor ocupa seu lugar na fase seguinte. Quando a final tiver placar, o organizador pode encerrar e o campeão é anunciado.

- [ ] O sorteio da chave usa a aleatoriedade injetada, fica guardado e nunca é refeito
- [ ] Cada participante aparece uma única vez na 1ª fase
- [ ] As fases têm o nome do número de participantes vivos (final, semifinal, quartas de final, oitavas de final, fase de 32…)
- [ ] Confrontos futuros mostram de quais partidas vêm os participantes
- [ ] Placar empatado exige pênaltis, que não podem empatar; pênaltis são ignorados quando o placar não empata
- [ ] O vencedor avança automaticamente para a partida seguinte
- [ ] Encerrar só é possível com a final jogada; o campeão é anunciado e nada mais pode ser alterado
- [ ] Participantes sem login veem tudo em tempo real e nenhum controle de edição
- [ ] Testes do motor cobrem 4, 8 e 16 participantes, pênaltis, avanço e encerramento
