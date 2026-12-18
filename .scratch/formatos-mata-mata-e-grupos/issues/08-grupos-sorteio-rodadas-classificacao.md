# 08: Grupos: sorteio, rodadas em conjunto e classificação por grupo

Status: ready-for-agent
Blocked by: 02

**O que construir:** o organizador cria um torneio **Grupos e mata-mata** escolhendo 2, 4 ou 8 grupos e a modalidade, e pode alterar essas escolhas nas inscrições. Iniciar exige pelo menos 3 participantes por grupo. Ao iniciar, o sistema sorteia os participantes em grupos identificados por letra, sem potes, com tamanhos que diferem em no máximo 1. Cada **grupo** é um pontos corridos interno; as rodadas são numeradas em conjunto, com as partidas de todos os grupos identificadas pelo grupo e a folga do grupo ímpar. A página mostra a classificação de cada grupo. Placar, correção e W.O. funcionam como hoje. O mata-mata vem nos tickets 10 e 11.

- [ ] O formato aparece na criação, com escolha de 2, 4 ou 8 grupos, alterável nas inscrições
- [ ] Iniciar com menos de 3 participantes por grupo é recusado com mensagem clara
- [ ] O sorteio dos grupos usa a aleatoriedade injetada, fica guardado e nunca é refeito
- [ ] Os tamanhos dos grupos diferem em no máximo 1
- [ ] Cada par de um mesmo grupo se enfrenta uma vez (turno único) ou duas (turno e returno); nenhuma partida entre grupos diferentes
- [ ] As rodadas são numeradas em conjunto e cada participante joga no máximo uma vez por rodada
- [ ] A classificação de cada grupo usa os pontos e critérios de desempate atuais
- [ ] Testes do motor cobrem 2, 4 e 8 grupos, tamanhos equilibrados, rodadas em conjunto e folga em grupo ímpar
