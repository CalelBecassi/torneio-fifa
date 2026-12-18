Status: ready-for-agent

# Torneio de pontos corridos

## Problema

Um grupo de amigos joga torneios de FIFA / EA FC no videogame e precisa de um jeito simples de organizar quem enfrenta quem, registrar os placares e saber a classificação a qualquer momento. Hoje isso depende de anotações soltas: ninguém sabe ao certo quais partidas faltam, as contas de pontos e saldo geram discussão, e quando dois participantes empatam no topo não há regra clara para decidir o campeão. Quem não está com o organizador também não tem como acompanhar a classificação.

## Solução

Uma página web, pensada para o celular, em que o organizador cria um torneio de pontos corridos, cadastra os participantes e inicia a disputa. O sistema sorteia os confrontos e monta as rodadas (com folga quando o número de participantes é ímpar). O organizador lança os placares, marca W.O. quando alguém não joga e corrige o que for preciso. A classificação é calculada automaticamente com os critérios de desempate combinados. Se o 1º lugar continuar empatado, o organizador decide entre partida de desempate e posição dividida, com sorteio feito pelo sistema quando houver três ou mais empatados. Qualquer pessoa com o link acompanha tudo em tempo real, sem login. Ao final, o organizador encerra o torneio e o campeão é anunciado.

## Histórias de usuário

### Acesso

1. Como organizador, quero entrar com e-mail e senha, para que só eu possa alterar o torneio.
2. Como organizador, quero continuar logado no meu celular entre visitas, para não digitar a senha a cada placar.
3. Como organizador, quero poder sair da minha conta, para usar a página num aparelho emprestado com segurança.
4. Como participante, quero abrir a página só com o link, sem criar conta, para acompanhar o torneio sem atrito.
5. Como participante, quero não ver nenhum botão de edição, para não ficar em dúvida sobre o que posso fazer.
6. Como participante, quero que uma tentativa de alteração sem login seja recusada pelo servidor, para que ninguém mude placares mexendo na página.

### Criação do torneio

7. Como organizador, quero criar um torneio com um nome, para identificá-lo no topo da página.
8. Como organizador, quero ser impedido de criar um torneio sem nome, para que a página sempre tenha um título.
9. Como organizador, quero escolher entre turno único e turno e returno ao criar o torneio, para ajustar a duração ao tempo disponível.
10. Como organizador, quero que turno único venha selecionado por padrão, para criar o torneio mais comum com menos cliques.
11. Como organizador, quero adicionar participantes pelo nome, para montar a lista de quem vai jogar.
12. Como organizador, quero remover participantes antes do início, para corrigir a lista se alguém desistir de entrar.
13. Como organizador, quero corrigir o nome de um participante antes do início, para consertar erros de digitação.
14. Como organizador, quero ser avisado quando digitar um nome que já existe (sem diferenciar maiúsculas de minúsculas), para não ter dois participantes indistinguíveis.
15. Como organizador, quero ser impedido de iniciar o torneio com menos de 2 participantes, para não gerar um torneio sem partidas.
16. Como organizador, quero poder cadastrar quantos participantes quiser, para que o sistema sirva para grupos de qualquer tamanho.
17. Como organizador, quero criar um novo torneio quando o atual terminar, para começar outra disputa com o grupo.
18. Como organizador, quero que o torneio anterior fique guardado (apenas escondido) quando eu criar um novo, para não perder o registro dele.
19. Como participante, quero ver sempre o torneio atual ao abrir o link, para não precisar procurar qual é o vigente.

### Início e rodadas

20. Como organizador, quero iniciar o torneio com um botão, para que o sistema gere todas as partidas.
21. Como organizador, quero que a ordem dos confrontos seja sorteada no início, para que ninguém escolha contra quem joga primeiro.
22. Como organizador, quero que em turno único cada par de participantes tenha exatamente uma partida, para que todos se enfrentem uma vez.
23. Como organizador, quero que em turno e returno cada par tenha exatamente duas partidas, para que todos se enfrentem duas vezes.
24. Como organizador, quero que as partidas venham divididas em rodadas em que cada participante joga no máximo uma vez, para organizar a ordem dos jogos na sala.
25. Como organizador, quero que, com número ímpar de participantes, cada rodada indique quem está de folga, para saber quem descansa naquela rodada.
26. Como participante, quero folgar exatamente uma vez por turno quando o número de participantes for ímpar, para que a divisão seja justa.
27. Como participante, quero que a folga não me dê nem me tire pontos, para que ela não influencie a classificação.
28. Como organizador, quero que a lista de participantes fique travada depois do início, para que as partidas geradas continuem válidas.
29. Como participante, quero ver todas as rodadas com suas partidas e placares, para saber o que já foi jogado e o que falta.
30. Como participante, quero ver em destaque as partidas ainda sem placar, para saber quem joga a seguir.

### Placares

31. Como organizador, quero lançar o placar de qualquer partida em qualquer ordem, para não ficar preso à sequência das rodadas.
32. Como organizador, quero lançar placares com empate, para registrar partidas que terminam iguais.
33. Como organizador, quero editar um placar já lançado, para corrigir um erro.
34. Como organizador, quero apagar um placar já lançado, para devolver a partida ao estado de não jogada.
35. Como organizador, quero ser impedido de lançar gols negativos ou não numéricos, para que a classificação não fique inválida.
36. Como organizador, quero lançar placares com poucos toques no celular, para registrar rápido entre uma partida e outra.

### W.O.

37. Como organizador, quero marcar uma partida como W.O. indicando qual participante não jogou, para registrar quando alguém desiste.
38. Como organizador, quero que o placar do W.O. venha preenchido com 3 x 0 para o adversário, para não precisar digitar no caso mais comum.
39. Como organizador, quero alterar o placar do W.O. antes de confirmar, para aplicar o placar combinado com os participantes na hora.
40. Como organizador, quero transformar um W.O. em partida normal e vice-versa, para corrigir uma marcação errada.
41. Como participante, quero que o W.O. conte na classificação como uma vitória do adversário com o placar registrado, para que os pontos e o saldo reflitam a decisão.
42. Como participante, quero ver na lista de partidas que aquela partida foi W.O., para entender por que ela não foi jogada.
43. Como organizador, quero que as partidas já jogadas por quem desistiu continuem valendo, para não apagar resultados que aconteceram.

### Classificação

44. Como participante, quero ver a classificação com Pos, Participante, P, J, V, E, D, GP, GC e SG, para entender a situação de cada um.
45. Como participante, quero que no celular GP e GC fiquem ocultos, para que a classificação caiba na tela.
46. Como participante, quero que a vitória valha 3 pontos, o empate 1 e a derrota 0, para seguir a regra do futebol.
47. Como participante, quero que, com pontos iguais, a ordem seja decidida por vitórias, depois saldo de gols, depois gols marcados, depois confronto direto, para que a classificação seja previsível.
48. Como participante, quero que o confronto direto considere apenas as partidas entre os empatados, para que o critério seja justo.
49. Como participante, quero que participantes empatados em todos os critérios fora do 1º lugar apareçam na mesma posição, para não inventar uma ordem que não existe.
50. Como participante, quero que a classificação mostre todos os participantes desde o início, mesmo sem partidas jogadas, para ver quem está no torneio.
51. Como participante, quero que a classificação seja recalculada sempre que um placar mudar, para que ela esteja sempre certa.

### Desempate do 1º lugar

52. Como organizador, quero ser avisado quando o 1º lugar estiver empatado em todos os critérios ao fim das partidas, para decidir como resolver.
53. Como organizador, quero escolher entre partida de desempate e posição dividida no 1º lugar, para seguir o que o grupo combinar na hora.
54. Como organizador, quero que, com dois empatados, a partida de desempate seja entre os dois, para decidir o campeão em campo.
55. Como organizador, quero lançar o placar da partida de desempate e, se empatar, o placar dos pênaltis, para registrar como o campeão foi decidido.
56. Como organizador, quero ser impedido de registrar pênaltis empatados, para que a partida de desempate sempre tenha um vencedor.
57. Como organizador, quero que, com três ou mais empatados, o sistema faça um sorteio de desempate com um botão, para montar o mata-mata entre eles de forma transparente.
58. Como participante, quero ver o resultado do sorteio de desempate registrado na página, para confiar que ele foi justo.
59. Como organizador, quero que, com três empatados, o sorteado espere na final enquanto os outros dois disputam a outra vaga, para seguir a regra combinada.
60. Como organizador, quero que, com quatro empatados, o sorteio forme duas semifinais e os vencedores façam a final, para resolver o título em campo.
61. Como organizador, quero que, com cinco ou mais empatados, quem sobrar sem par no sorteio espere na fase seguinte, para que a regra funcione com qualquer número.
62. Como participante, quero que as partidas de desempate não mudem pontos nem estatísticas da classificação, para que elas sirvam apenas para decidir o 1º lugar.
63. Como participante, quero ver as partidas de desempate separadas das partidas do torneio (ex.: "Desempate: Ana 2 (4) x (3) 2 Bruno"), para não confundi-las.
64. Como organizador, quero poder escolher posição dividida no 1º lugar, para encerrar com campeões divididos se o grupo preferir.
65. Como participante, quero que, com posição dividida no 1º lugar, todos os empatados apareçam como campeões, para refletir a decisão.

### Encerramento

66. Como organizador, quero ver o botão "Encerrar torneio" apenas quando todas as partidas tiverem placar e o desempate do 1º lugar (se houver) estiver resolvido, para não encerrar algo incompleto.
67. Como organizador, quero encerrar o torneio manualmente, para ter tempo de revisar os placares antes de declarar o campeão.
68. Como organizador, quero que nada possa ser alterado depois do encerramento, para que o resultado final fique estável.
69. Como participante, quero ver o campeão anunciado em destaque quando o torneio for encerrado, para celebrar o resultado.

### Acompanhamento em tempo real

70. Como participante, quero que a classificação e as partidas se atualizem sozinhas quando o organizador lançar um placar, para acompanhar sem recarregar a página.
71. Como participante, quero que a página funcione bem no celular, para acompanhar do sofá enquanto as partidas acontecem.
72. Como participante, quero ver um aviso quando a página não conseguir carregar os dados, para saber que o que vejo pode estar desatualizado.

## Decisões de implementação

- **Hospedagem e dados**: site estático no GitHub Pages; dados no Supabase. Leitura pública dos dados do torneio; escrita permitida apenas à conta do organizador, garantida por regras de acesso no próprio Supabase (não só pela interface). Ver ADR 0001.
- **Tecnologia**: Vite + TypeScript, com build publicado no GitHub Pages.
- **Conta do organizador**: uma única conta de e-mail e senha, criada manualmente no Supabase. Não há tela de cadastro.
- **Módulo "motor do torneio"**: módulo puro em TypeScript, sem dependência de banco, rede ou interface. Concentra todas as regras do domínio. Interface:
  - recebe o estado do torneio (nome, modalidade, participantes, partidas com placar ou W.O., escolha de desempate, resultados de sorteio, situação de encerramento);
  - operações: criar torneio, adicionar/renomear/remover participante, iniciar (sorteia confrontos e gera rodadas com folgas), lançar/editar/apagar placar, marcar/desmarcar W.O., escolher partida de desempate ou posição dividida, executar sorteio de desempate, lançar placar e pênaltis de partida de desempate, encerrar;
  - cada operação devolve o novo estado ou um erro de regra (ex.: nome duplicado, menos de 2 participantes, gols inválidos, alteração após encerramento);
  - consultas derivadas: classificação (posições, colunas, posições divididas), rodadas com folgas, situação do desempate do 1º lugar, se o torneio pode ser encerrado, campeão ou campeões.
- **Aleatoriedade injetada**: os sorteios (ordem dos confrontos no início e sorteio de desempate) recebem a fonte de aleatoriedade como parâmetro, para resultados repetíveis nos testes. O resultado de cada sorteio é guardado no estado, nunca recalculado.
- **Geração das rodadas**: método do círculo; com número ímpar de participantes acrescenta-se uma vaga de folga, de modo que cada participante folga exatamente uma vez por turno. Em turno e returno, o segundo turno repete os confrontos do primeiro.
- **Classificação**: 3/1/0; ordem: pontos, vitórias, saldo de gols, gols marcados, confronto direto (mini-classificação apenas entre os empatados). Empate restante fora do 1º lugar vira posição dividida automaticamente. W.O. entra como partida normal com o placar registrado. Partidas de desempate não entram nas estatísticas.
- **Desempate do 1º lugar**: só é oferecido quando todas as partidas do torneio têm placar. Com 2 empatados: uma partida de desempate. Com 3 ou mais: sorteio de desempate monta um mata-mata; quem fica sem par numa fase espera na seguinte. Partida de desempate empatada é decidida nos pênaltis, que não podem terminar empatados.
- **Camada de dados**: camada fina que lê e grava o estado do torneio no Supabase e assina as mudanças em tempo real. Não contém regras do domínio. Torneios anteriores ficam guardados com uma marcação de que não são o atual.
- **Interface**: lê apenas as consultas do motor e chama suas operações; esconde todos os controles de edição quando não há organizador logado. Valores digitados (nomes) são sempre exibidos como texto, nunca como HTML.

## Decisões de teste

- **Uma costura só**: os testes automatizados exercitam exclusivamente a interface do motor do torneio. Um bom teste monta um estado, aplica operações e verifica as consultas derivadas (classificação, rodadas, desempate, campeão). Não verifica estruturas internas nem a ordem de chamadas.
- **Sorteios determinísticos**: os testes passam uma fonte de aleatoriedade fixa para reproduzir cenários como o empate triplo e verificar a geração de rodadas.
- **Cenários que devem ser cobertos**: geração de rodadas com número par e ímpar (cada par uma vez em turno único, duas em turno e returno; cada participante joga no máximo uma vez por rodada; uma folga por participante por turno); cada critério de desempate isolado; confronto direto entre três empatados; posição dividida fora do 1º lugar; W.O. com placar padrão e alterado; edição e remoção de placar; desempate com 2, 3, 4 e 5 empatados; pênaltis; bloqueio de alterações após encerramento; validações (nome duplicado ignorando maiúsculas, menos de 2 participantes, gols inválidos, alteração da lista após o início).
- **Fora dos testes automatizados**: a camada do Supabase (gravação, leitura, login, tempo real, regras de acesso) e a interface são verificadas manualmente no navegador. As regras de acesso do Supabase devem ser conferidas tentando gravar sem login.
- **Arte prévia**: não há; o repositório está vazio. Usar o executor de testes nativo do ecossistema Vite.

## Fora do escopo

- Outros formatos (fase de grupos, mata-mata puro) e escolha de formato ao criar o torneio.
- Histórico visível de torneios anteriores, ranking geral entre torneios e lista de campeões.
- Mais de um organizador, cadastro pelo site, ou participantes lançando os próprios placares.
- Registro do time de futebol usado por cada participante.
- Entrada ou saída de participantes depois do início.
- Partida de desempate para posições além do 1º lugar.
- Pontuação configurável.
- Estatísticas individuais (artilharia, sequências, etc.).

## Observações

- O vocabulário segue o `GLOSSARY.md` (Participante, Organizador, Partida, Placar, Rodada, Folga, W.O., Classificação, Partida de desempate, Sorteio de desempate, Posição dividida).
- A escolha de hospedagem está registrada no ADR `docs/adr/0001-github-pages-e-supabase.md`.
- Antes da implementação, o organizador precisa criar as contas do GitHub e do Supabase; essas etapas são manuais.
