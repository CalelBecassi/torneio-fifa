# Hospedar no GitHub Pages com dados no Supabase

Os participantes precisam ver a classificação atualizada só com um link, sem criar conta em lugar nenhum, enquanto apenas o organizador edita. Por isso a página é um site estático no GitHub Pages e os dados ficam no Supabase, que permite leitura pública e escrita apenas para a conta do organizador (e-mail e senha, criada à mão, sem cadastro pelo site).

## Opções consideradas

- **Artifact do Claude com banco compartilhado**: mais rápido de montar e sem contas extras para o organizador, mas só quem tem conta no claude.ai e recebeu o compartilhamento consegue ler os dados. Descartado porque os amigos não usam o claude.ai.
- **Arquivo HTML local**: descartado porque não permite que os outros vejam a classificação atualizada.
