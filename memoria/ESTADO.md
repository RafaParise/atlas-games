# Estado do Atlas Games

Ramo de trabalho: **`versao-0.2.0`** (garfo `RafaParise/atlas-games`; o PR vai para `DOOK3DS/atlas-games`).
Regras de quem faz o quê: `AGENTS.md`.

## Quem está trabalhando

`vez ver .` (arquivo `memoria/VEZ.json`). Regras de cada um: `AGENTS.md`.

## Feito (12/12/2026)

- 0.2.0 pronta: tudo o que estava quebrado na 0.1 foi corrigido, sem mudar a essência (Tauri, React, Axum). Lista
  completa no `CHANGELOG.md`.
- Testes: 29 do Rust (`cargo test --workspace --exclude arena-tauri`), a tela conferida com os dados de verdade
  (`testes/teste_tela.py`, 23 pontos), a janela compila para Windows (`x86_64-pc-windows-gnullvm`).
- Ligado ao ARENA: com o ARENA aberto, o Atlas usa a biblioteca e o "Jogar" dele; nunca grava nos dados dele.

## Feito (16/12/2026, Claude Duet, ramo `duet/correcoes-0.2.0`)

- Testes da tela: 66 testes Vitest nas 5 páginas (`cd ui && npm test`), sem janela e sem Rust. Ver `ui/src/test/`.
- Corrigidos 3 defeitos que os testes acharam: o cartão "Nenhum jogo encontrado" do Início nunca aparecia; o
  campo STUN perdia o Enter; Configurações montava a seção aberta 6 vezes.
- Textos das telas revisados: tirado o que prometia o que o programa não faz ("Tudo offline", escaneamento
  automático, latência "0ms") e corrigido o português. Ficaram de fora as trocas de inglês e as de só redação.
- Conferido: `npm test` (66 passam, 1 deles é o `it.fails` do auto_scan), `npx tsc --noEmit`, `npm run build`
  e `cargo test --workspace --exclude arena-tauri` (29 passam).

## Feito (19/12/2026, Claude Duet, ramos `duet/rodada6-capas` e `duet/rodada6-dados`)

Empilhados sobre `duet/correcoes-0.2.0`. Ordem de juntar: `duet/correcoes-0.2.0`, depois `duet/rodada6-capas`,
depois `duet/rodada6-dados`. Cada conserto tem um teste que reprova o código antigo.

- Capas: um `capa.png`, `cover.png` ou `boxart.png` solto numa pasta sem nome de console virava a capa de todos os
  jogos dela. Agora só vale na pasta de um jogo só (teste `capa_generica_so_na_pasta_de_um_jogo`).
- Backup: "Fazer backup" e logo depois "Limpar banco" ou "Configuração de fábrica" no mesmo segundo falhavam
  ("output file already exists") e nada era limpo. A segunda cópia agora vai para `<data>-2`
  (teste `backup_e_limpar_no_mesmo_segundo`).
- Conferido: `cargo test --workspace --exclude arena-tauri`, `npm test`, `npx tsc --noEmit` e `npm run build`.

Achados sem conserto (precisam de decisão ou de arquivo que não pode ir para o repositório):

- BIOS: se já existe em `retroarch/system` um arquivo com a marca (MD5) errada, "Instalar BIOS" diz que instalou e
  não troca nada. Consertar pede um teste com uma BIOS de verdade, que não pode entrar no repositório.
- Ordem da Biblioteca: em "Tempo de jogo", "Avaliação" e "Mais recentes", "Crescente" mostra do maior para o menor.
  Trocar mexe no que a tela faz hoje: decisão do aluno.

## Próximo passo (e quem pode fazer)

| # | Tarefa | Quem |
|---|---|---|
| 1 | Acompanhar o PR no `DOOK3DS/atlas-games`: responder as perguntas do aluno, corrigir o que ele pedir | Claude Code (o professor decide o que entra) |
| 2 | Compilar e abrir a janela no Windows (`cd ui && npm install && npm run tauri build`) e testar: biblioteca, favoritar, jogar, configurações | Claude Code no Windows, ou o professor |
| 3 | Testar `download_core` com internet (Configurações, Emuladores, "Baixar core" do NES) | Claude Code |
| 4 | ~~Revisar os textos da tela~~ feito em 16/12 no ramo `duet/correcoes-0.2.0` (falta o aluno aceitar o PR) | claude-livre (só editar texto; anotar aqui o que mudou) ou Claude Duet |
| 5 | Tema claro e o idioma inglês (hoje só o tema escuro em português; ver `CHANGELOG.md`) | Claude Code, depois de o aluno aceitar a 0.2.0 |
| 6 | Explicar o projeto, achar onde algo está, rodar `estado`, `historico`, `testes` | Hermes e Qwen (`projetos.py rodar atlas ...`) |

## Sem testar

- A janela compilada e aberta (Windows e Linux): só a compilação da parte Rust foi conferida.
- `download_core` com internet.
- As mudanças de 16/12 na janela de verdade: os testes da tela rodam num navegador simulado (jsdom).
- "Escanear automaticamente na inicialização" (`auto_scan`) é salvo e nada usa; o teste dele está como `it.fails`.
  Ligar ou tirar a opção é decisão do aluno. O mesmo vale para grade por padrão, detecção de hardware e pasta de
  assets, que agora dizem "(ainda não funciona)" na tela.
