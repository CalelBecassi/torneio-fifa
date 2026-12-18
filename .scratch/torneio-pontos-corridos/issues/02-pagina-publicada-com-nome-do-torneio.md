# 02: Página publicada com o nome do torneio

Status: ready-for-agent
Blocked by: 01

**O que construir:** o primeiro caminho completo do sistema. O projeto Vite + TypeScript é publicado no GitHub Pages; o organizador entra com e-mail e senha e cria o torneio com um nome; qualquer pessoa com o link vê o nome do torneio no topo, sem login. Estabelece o motor do torneio (módulo puro, testado), a camada fina de dados no Supabase e a interface que só lê o motor. Ver ADR 0001.

- [ ] O build lê `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` do `.env` localmente e das variáveis do repositório (`vars.*`) no GitHub Actions; ambos foram criados pelo ticket 01
- [ ] A página publicada no GitHub Pages abre no celular e no computador
- [ ] O organizador entra com e-mail e senha, continua logado entre visitas e pode sair
- [ ] O organizador cria o torneio com nome obrigatório; criar sem nome é recusado pelo motor
- [ ] Quem abre o link sem login vê o nome do torneio atual no topo e nenhum controle de edição
- [ ] Gravar dados sem login é recusado pelas regras de acesso do próprio Supabase (conferido manualmente)
- [ ] Quando os dados não carregam, a página mostra um aviso
- [ ] Nomes digitados são exibidos sempre como texto, nunca como HTML
- [ ] Testes automatizados exercitam o motor do torneio pela sua interface (criação com e sem nome)
