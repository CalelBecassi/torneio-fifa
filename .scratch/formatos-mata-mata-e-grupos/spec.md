Status: ready-for-agent

# Formatos mata-mata e grupos e mata-mata

## Problema

Hoje o site só organiza torneios de pontos corridos. O grupo de amigos também quer disputar torneios eliminatórios, mais curtos e com mais emoção a cada partida. Também quer torneios no estilo da Copa do Mundo, com grupos seguidos de mata-mata. Sem isso, o organizador volta às anotações soltas: sorteia a chave num papel, controla à mão quem avançou, quem está de folga e quem enfrenta quem. Os participantes não têm como acompanhar a chave pelo link.

## Solução

Ao criar um torneio, o organizador escolhe o **formato**: *Pontos corridos* (como hoje), *Mata-mata* ou *Grupos e mata-mata*.

No **Mata-mata**, o sistema sorteia a chave inteira ao iniciar. Quando o número de participantes não é potência de 2, alguns ficam de folga na 1ª fase e avançam direto. Cada confronto é uma partida única, decidida nos pênaltis se empatar. O vencedor avança fase a fase até a final. Quando as semifinais terminam, o organizador decide se haverá disputa de 3º lugar. No encerramento, o pódio é anunciado.

No **Grupos e mata-mata**, o sistema sorteia os participantes em 2, 4 ou 8 grupos. Cada grupo joga um pontos corridos interno, e os 2 primeiros de cada grupo avançam. O mata-mata segue o cruzamento fixo estilo Copa. Empates que decidem quem avança ou o cruzamento vão para partida de desempate. O organizador encerra a fase de grupos quando tudo estiver decidido, e o mata-mata começa.

Tudo continua visível em tempo real para qualquer pessoa com o link.

## Histórias de usuário

### Escolha do formato

1. Como organizador, quero escolher o formato ao criar o torneio, para organizar pontos corridos, mata-mata ou grupos e mata-mata no mesmo site.
2. Como organizador, quero que *Pontos corridos* venha selecionado por padrão, para que o fluxo atual continue igual para quem não quer mudar.
3. Como organizador, quero escolher a modalidade (turno único ou turno e returno) só quando o formato tiver rodadas, para não ver opções que não se aplicam ao mata-mata.
4. Como organizador, quero escolher o número de grupos (2, 4 ou 8) no formato grupos e mata-mata, para ajustar o torneio ao tamanho da turma.
5. Como organizador, quero poder mudar o formato, a modalidade e o número de grupos enquanto o torneio estiver em inscrições, para corrigir uma escolha errada sem recriar o torneio.
6. Como organizador, quero que essas escolhas fiquem fixas depois de iniciar, para que o torneio não mude de regra no meio.
7. Como organizador, quero que o "Criar novo torneio", depois do encerramento, ofereça as mesmas escolhas de formato, para alternar entre formatos de um torneio para o outro.
8. Como participante, quero ver na página qual é o formato do torneio, para entender como ele é disputado.
9. Como organizador, quero que os torneios já guardados continuem abrindo como pontos corridos, para não perder o histórico.

### Mata-mata: início e sorteio

10. Como organizador, quero ser impedido de iniciar um mata-mata com menos de 4 participantes, para que haja pelo menos semifinal.
11. Como organizador, quero que o sistema sorteie a chave inteira ao iniciar, para não precisar fazer o sorteio à mão.
12. Como participante, quero que o sorteio seja aleatório e sem cabeças de chave, para que ninguém seja favorecido.
13. Como participante, quero que a chave fique definida desde o início, com o caminho até a final, para saber contra quem posso jogar nas próximas fases.
14. Como organizador, quero que o sorteio nunca seja refeito depois de iniciado, para que ninguém questione a chave.
15. Como organizador, quero que, com um número de participantes que não é potência de 2, alguns fiquem de folga na 1ª fase e avancem direto, para que a 2ª fase feche certinho.
16. Como participante, quero que quem fica de folga seja decidido pelo sorteio, para que seja justo.
17. Como participante, quero que as folgas sejam espalhadas pela chave, para que, sempre que possível, quem folgou enfrente na 2ª fase o vencedor de uma partida da 1ª e não outro participante de folga.
18. Como participante, quero ver quem está de folga na 1ª fase, para saber que essa pessoa já está na 2ª.

### Mata-mata: partidas e fases

19. Como participante, quero ver o mata-mata como uma lista por fase (oitavas, quartas, semifinal, final), para acompanhar pelo celular.
20. Como participante, quero que cada fase tenha o nome do número de participantes vivos (final, semifinal, quartas de final, oitavas de final, fase de 32…), para reconhecer a etapa.
21. Como participante, quero ver os confrontos futuros indicados pela origem ("Vencedor do jogo 3 × Vencedor do jogo 4"), para saber o que vem pela frente.
22. Como organizador, quero lançar o placar de uma partida do mata-mata, para que o vencedor avance.
23. Como organizador, quero lançar os pênaltis quando o placar empatar, para decidir quem avança.
24. Como organizador, quero ser impedido de deixar uma partida do mata-mata empatada sem pênaltis, ou com pênaltis empatados, para que sempre haja um vencedor.
25. Como organizador, quero que os pênaltis sejam ignorados quando o placar não empatar, para não guardar informação sem sentido.
26. Como organizador, quero que o vencedor ocupe automaticamente seu lugar na fase seguinte, para não montar os jogos à mão.
27. Como organizador, quero marcar W.O. numa partida do mata-mata, para que o adversário de quem não jogou avance sem pênaltis.
28. Como organizador, quero desmarcar um W.O. ou apagar um placar do mata-mata, para corrigir um engano.
29. Como organizador, quero corrigir livremente um placar que não muda o vencedor, para ajustar gols lançados errado.
30. Como organizador, quero poder corrigir um placar que muda o vencedor enquanto a partida seguinte dele ainda não tem placar, para que o novo vencedor ocupe o lugar certo.
31. Como organizador, quero ser impedido de mudar o vencedor quando a partida seguinte já tem placar, com uma mensagem pedindo para apagar aquele placar antes, para que nenhum resultado seja perdido sem eu perceber.
32. Como participante, quero ver o placar, os pênaltis e o W.O. de cada partida do mata-mata, para saber como cada confronto terminou.

### Disputa de 3º lugar

33. Como organizador, quero que a página me pergunte se haverá disputa de 3º lugar assim que as duas semifinais tiverem vencedor, para decidir na hora, conforme o tempo e a vontade da turma.
34. Como organizador, quero ser impedido de lançar o placar da final antes de decidir sobre a disputa de 3º lugar, para não esquecer a decisão.
35. Como organizador, quero poder mudar a decisão enquanto nem a final nem a disputa de 3º lugar tiverem placar, para voltar atrás se a turma mudar de ideia.
36. Como participante, quero ver a disputa de 3º lugar junto da final, com os dois perdedores das semifinais, para acompanhar quem joga.
37. Como organizador, quero que a correção de uma semifinal que muda o vencedor atualize quem joga a final e a disputa de 3º lugar, seguindo a mesma regra de correção das outras partidas.
38. Como organizador, quero lançar pênaltis e marcar W.O. na disputa de 3º lugar como em qualquer partida do mata-mata.

### Encerramento e pódio

39. Como organizador, quero poder encerrar o torneio quando a final tiver placar e, se houver, também a disputa de 3º lugar, para fechar o torneio só quando tudo estiver decidido.
40. Como organizador, quero ser impedido de encerrar antes disso, para não anunciar um pódio incompleto.
41. Como participante, quero ver o pódio no encerramento (campeão, vice e, se houve disputa, 3º lugar), para celebrar os melhores.
42. Como organizador, quero que nada mais possa ser alterado depois do encerramento, como já acontece hoje.

### Grupos e mata-mata: início e sorteio

43. Como organizador, quero ser impedido de iniciar se não houver pelo menos 3 participantes por grupo (6 com 2 grupos, 12 com 4, 24 com 8), para que todo grupo tenha disputa de verdade.
44. Como organizador, quero que o sistema sorteie os participantes nos grupos ao iniciar, sem potes, para não fazer isso à mão.
45. Como participante, quero que os grupos tenham tamanhos o mais iguais possível, para que nenhum grupo seja muito diferente dos outros.
46. Como participante, quero ver os grupos identificados por letra (A, B, C…), para falar deles com a turma.
47. Como organizador, quero que o sorteio dos grupos nunca seja refeito depois de iniciado, para que ninguém questione a divisão.

### Grupos e mata-mata: fase de grupos

48. Como participante, quero que cada grupo seja um pontos corridos interno, com as mesmas regras de pontos e critérios de desempate de hoje, para não precisar aprender regras novas.
49. Como organizador, quero que a modalidade escolhida (turno único ou turno e returno) valha para todos os grupos, para que sejam disputados do mesmo jeito.
50. Como participante, quero ver as rodadas numeradas em conjunto, com as partidas de todos os grupos e cada uma identificada pelo grupo, para saber o que jogar a cada rodada.
51. Como participante, quero ver a folga de cada grupo quando o grupo tiver número ímpar de participantes, como já acontece nos pontos corridos.
52. Como participante, quero ver a classificação de cada grupo, para saber quem está avançando.
53. Como organizador, quero lançar, corrigir e apagar placares e marcar W.O. nas partidas dos grupos como já faço hoje.
54. Como participante, quero ver uma chave provisória do mata-mata, com quem estaria classificado se a fase de grupos acabasse agora, para acompanhar a disputa pelas vagas.

### Grupos e mata-mata: desempate nos grupos

55. Como organizador, quero que um empate em tudo entre o 2º e o 3º de um grupo vá obrigatoriamente para partida de desempate, para decidir em campo quem avança.
56. Como organizador, quero que um empate em tudo entre o 1º e o 2º de um grupo também vá para partida de desempate, para decidir o cruzamento.
57. Como organizador, quero que, com 3 ou mais empatados numa posição que precisa ser decidida, o sistema faça o sorteio de desempate que já existe, para montar as partidas entre eles.
58. Como organizador, quero lançar placar e pênaltis das partidas de desempate do grupo como já faço no desempate do 1º lugar.
59. Como participante, quero que as partidas de desempate do grupo não mudem pontos nem estatísticas da classificação, como já acontece hoje.
60. Como participante, quero que empates que não decidem quem avança nem o cruzamento fiquem como posição dividida, sem partida extra, para não alongar o torneio à toa.
61. Como organizador, quero que uma partida de desempate de grupo deixe de valer se uma correção de placar desfizer o empate, como já acontece no desempate do 1º lugar.

### Grupos e mata-mata: passagem para o mata-mata

62. Como organizador, quero um botão "Encerrar fase de grupos", disponível quando todas as partidas dos grupos tiverem placar e não houver desempate pendente, para começar o mata-mata quando eu quiser.
63. Como organizador, quero ser impedido de encerrar a fase de grupos com partidas sem placar ou com desempate pendente, para não montar uma chave errada.
64. Como organizador, quero que, ao encerrar a fase de grupos, o sistema monte o mata-mata com os 2 primeiros de cada grupo, para não montar os jogos à mão.
65. Como participante, quero que o mata-mata siga o cruzamento fixo estilo Copa (1º do A × 2º do B, 1º do B × 2º do A…), para que ganhar o grupo valha alguma coisa.
66. Como participante, quero que dois participantes do mesmo grupo só possam se reencontrar na final, para não repetir confronto cedo.
67. Como organizador, quero que os placares dos grupos fiquem travados depois que a fase de grupos for encerrada, para que a chave não mude no meio do mata-mata.
68. Como participante, quero continuar vendo as classificações finais dos grupos durante o mata-mata, para lembrar como cada um chegou.
69. Como organizador, quero que o mata-mata do formato grupos e mata-mata tenha as mesmas regras do formato mata-mata (pênaltis, W.O., correções, disputa de 3º lugar, pódio), para não aprender regras diferentes.

### Acesso e tempo real

70. Como participante, quero acompanhar a chave, os grupos e os placares em tempo real só com o link, sem login, como já acontece hoje.
71. Como participante, quero não ver nenhum botão de edição nos novos formatos, como já acontece hoje.

## Decisões de implementação

- **Arquitetura mantida**: GitHub Pages com dados no Supabase (ADR 0001). O torneio continua guardado como um único estado na tabela de torneios. Não há mudança de esquema no banco, só no formato do estado guardado.
- **Motor do torneio**: continua sendo o único lugar com regras do domínio, puro, sem banco, rede nem tela. Pode ser dividido internamente (por exemplo, uma parte de mata-mata e outra de grupos), mas expõe uma única entrada pública, usada pela tela e pelos testes.
- **Estado do torneio**:
  - ganha o **formato** (*pontos corridos*, *mata-mata*, *grupos e mata-mata*);
  - ganha o número de grupos, nos grupos e mata-mata;
  - ganha a decisão sobre a disputa de 3º lugar: ainda não decidida, sim ou não;
  - guarda os resultados dos sorteios (a chave do mata-mata e os grupos), que nunca são recalculados;
  - guarda as partidas do mata-mata com placar, pênaltis e W.O.;
  - guarda, nos grupos e mata-mata, se a fase de grupos já foi encerrada;
  - mantém a modalidade, que vale para pontos corridos e grupos.
- **Leitura de estados antigos**: um estado guardado sem formato é lido como *pontos corridos*, sem disputa de 3º lugar. A versão do estado sobe para permitir essa leitura.
- **Renomeação no motor**: o estado atual do torneio (*inscrições*, *em andamento*, *encerrado*) hoje se chama "fase" no código. Ele precisa de outro nome, porque **Fase** passa a ser a etapa do mata-mata, conforme o glossário.
- **Operações novas ou ampliadas**:
  - criar torneio (e criar novo torneio) recebendo formato, modalidade e número de grupos;
  - alterar essas escolhas durante as inscrições;
  - iniciar, que sorteia a chave ou os grupos conforme o formato;
  - lançar, corrigir e apagar placar e pênaltis de partida do mata-mata;
  - marcar e desmarcar W.O. no mata-mata;
  - decidir sobre a disputa de 3º lugar;
  - encerrar a fase de grupos;
  - encerrar o torneio, com a regra ampliada para o mata-mata.
- **Erros de regra novos**: participantes insuficientes para o formato, número de grupos inválido, pênaltis obrigatórios ou empatados no mata-mata, correção que muda o vencedor com a partida seguinte já jogada, final lançada antes da decisão do 3º lugar, fase de grupos com pendências, alteração de placar de grupo depois do encerramento da fase de grupos.
- **Consultas novas**:
  - fases do mata-mata em ordem, cada uma com nome, partidas, participantes de folga e a origem dos confrontos ainda indefinidos;
  - situação da disputa de 3º lugar (ainda não cabe, aguardando decisão, decidida);
  - pódio;
  - grupos com sua classificação;
  - rodadas dos grupos numeradas em conjunto;
  - situação do desempate de cada grupo;
  - chave provisória;
  - se a fase de grupos pode ser encerrada;
  - se o torneio pode ser encerrado.
- **Montagem da chave**: o número de vagas da chave é a menor potência de 2 maior ou igual ao número de participantes. A diferença vira folgas na 1ª fase. Os participantes de folga são sorteados e espalhados pela chave, de modo a enfrentarem na 2ª fase vencedores da 1ª sempre que possível.
- **Correção no mata-mata**: uma correção que mantém o vencedor sempre é aceita. Uma que troca o vencedor só é aceita se a partida seguinte dele ainda não tem placar; nesse caso o novo vencedor ocupa o lugar. Isso vale também para a final e a disputa de 3º lugar a partir das semifinais.
- **Grupos**: distribuição aleatória com tamanhos que diferem em no máximo 1. Cada grupo reaproveita a geração de rodadas (método do círculo, com folga quando ímpar), a classificação e os critérios de desempate atuais.
- **Desempate nos grupos**: o mecanismo atual de desempate do 1º lugar (partida de desempate, sorteio de desempate com 3 ou mais e perda de validade quando o empate se desfaz) é generalizado para qualquer posição que precise ser decidida. Nos grupos, a partida de desempate é obrigatória, sem a escolha de posição dividida, quando o empate envolve o 1º/2º ou o 2º/3º lugar. Nos demais casos, a posição fica dividida automaticamente. O desempate do 1º lugar dos pontos corridos continua como hoje.
- **Cruzamento**: chave fixa estilo Copa. Com 2 grupos: 1A×2B e 1B×2A nas semifinais. Com 4 e 8 grupos, os pares de grupos se cruzam (A com B, C com D…) e os dois classificados de cada grupo ficam em metades opostas da chave.
- **Camada de dados**: sem mudanças de responsabilidade. Continua gravando e lendo o estado inteiro e assinando o tempo real.
- **Interface**: tela de criação com a escolha de formato e das opções que dependem dele. Mata-mata em lista por fase. Grupos com classificação por grupo, rodadas em conjunto e chave provisória. Pergunta da disputa de 3º lugar no momento em que ela cabe. Pódio no encerramento. Controles de edição continuam escondidos sem organizador logado.

## Decisões de teste

- **Um único ponto de teste**: os testes automatizados exercitam só a entrada pública do motor do torneio, como hoje. Um bom teste cria um torneio no formato desejado, inicia com uma fonte de aleatoriedade fixa, aplica operações e confere apenas as consultas: fases e folgas, classificação de grupos, chave provisória, situação da disputa de 3º lugar, pódio. Não confere estruturas internas nem partes internas do motor.
- **Arte prévia**: os testes existentes do motor, como os de encerramento, sorteio de desempate e rodadas, com seus auxiliares para montar estados iniciados e achar partidas entre dois participantes.
- **Cenários que devem ser cobertos**:
  - mata-mata com 4, 8 e 16 participantes (chave cheia);
  - mata-mata com 5, 6 e 7 participantes (folgas, folgas espalhadas, cada participante aparece uma única vez na chave);
  - mínimo de participantes por formato;
  - avanço do vencedor;
  - pênaltis obrigatórios e não empatados;
  - W.O. no mata-mata;
  - correção que mantém o vencedor;
  - correção que troca o vencedor, com a partida seguinte vazia e com ela já jogada;
  - decisão do 3º lugar: bloqueio da final, mudança de ideia, efeito da correção de uma semifinal;
  - encerramento com e sem disputa de 3º lugar, e pódio correspondente;
  - grupos com 2, 4 e 8 grupos, tamanhos equilibrados, rodadas em conjunto, folga em grupo ímpar;
  - empates entre 1º/2º e entre 2º/3º, com 2 e com 3 ou mais empatados;
  - posição dividida fora do corte;
  - chave provisória;
  - bloqueio do encerramento da fase de grupos com pendências;
  - cruzamento, com o mesmo grupo em metades opostas;
  - placares dos grupos travados depois do encerramento da fase de grupos;
  - leitura de estado antigo sem formato;
  - alteração das escolhas só durante as inscrições.
- **Fora dos testes automatizados**: a camada do Supabase e a interface continuam sendo verificadas à mão no navegador.

## Fora do escopo

- Mata-mata com ida e volta ou placar agregado.
- Cabeças de chave, potes ou qualquer sorteio dirigido.
- Avanço dos melhores terceiros colocados, ou mais de 2 classificados por grupo.
- Número de grupos diferente de 2, 4 ou 8.
- Desenho da chave em colunas (chaveamento gráfico); fica a lista por fase.
- Refazer um sorteio depois do início.
- Apagar em cascata os placares das fases seguintes ao corrigir uma partida.
- Classificação geral dos eliminados no mata-mata.
- Os itens que já estavam fora do escopo no torneio de pontos corridos (histórico de torneios, mais de um organizador, times de futebol, pontuação configurável, estatísticas individuais).

## Observações

- O vocabulário segue o `GLOSSARY.md`, atualizado nesta conversa: Formato, Pontos corridos, Mata-mata, Grupos e mata-mata, Grupo, Fase, Folga (ampliada), Disputa de 3º lugar, Pódio, Partida de desempate e Sorteio de desempate (generalizados), Posição dividida.
- A ordem sugerida das issues: primeiro o formato Mata-mata completo (escolha de formato, sorteio, folgas, fases, correções, 3º lugar, pódio); depois o Grupos e mata-mata em cima dele (grupos, rodadas em conjunto, desempate nos grupos, encerramento da fase de grupos, cruzamento).
