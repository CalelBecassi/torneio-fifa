# 05: W.O. e correções no mata-mata

Status: ready-for-agent
Blocked by: 03

**O que construir:** o organizador marca **W.O.** numa partida do mata-mata e o adversário de quem não jogou avança, sem pênaltis; pode desmarcar o W.O. ou apagar um placar. Pode corrigir livremente um placar que não muda o vencedor. Uma correção que troca o vencedor só é aceita se a partida seguinte dele ainda não tem placar, e então o novo vencedor ocupa o lugar; se a partida seguinte já tem placar, a correção é recusada com uma mensagem pedindo para apagar aquele placar antes.

- [ ] W.O. no mata-mata segue o W.O. atual (placar padrão ajustável) e faz o adversário avançar
- [ ] Desmarcar W.O. e apagar placar tiram o vencedor da partida seguinte quando ela ainda não tem placar
- [ ] Correção que mantém o vencedor é sempre aceita
- [ ] Correção que troca o vencedor coloca o novo vencedor na partida seguinte, se ela não tiver placar
- [ ] Correção que troca o vencedor é recusada, com mensagem clara, se a partida seguinte já tiver placar
- [ ] Testes do motor cobrem cada um desses casos
