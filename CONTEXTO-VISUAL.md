# Contexto visual do Cartero

## Direção aprovada

O Cartero acompanha finanças pessoais e é usado para registrar, consultar e conferir valores com rapidez. A revisão de 12 de dezembro de 2026 buscou uma interface mais jovem, fácil de ler e minimalista. O tema escuro anterior aproximava fundo, controles e painéis no mesmo cinza. Na Visão Geral, a grade preenchida dominava o calendário e cortava nomes de categorias. No Orçamento, entradas, saídas e balanço disputavam o mesmo destaque.

A primeira rodada usou grafite azulado. O usuário pediu outra direção porque o conjunto ainda estava difícil de enxergar e liberou alterações em tipografia, textos e ordem. A segunda prévia usa fundo claro, Manrope, títulos mais expressivos e dois painéis de métrica na cor ameixa.

O Início, antes Visão Geral, dá prioridade ao total de gastos próprios. O cartão inspirado no Metric Card permite selecionar uma barra para ver o valor e a participação da categoria. O calendário e a agenda ficam juntos. O Orçamento apresenta o balanço registrado em destaque e consolida entradas e saídas em um painel separado. As regras visuais ficam em [DESIGN.md](DESIGN.md) e a intenção do produto em [PRODUCT.md](PRODUCT.md).

O gráfico usa a própria barra para selecionar e limpar a seleção. O valor sobe ou desce até o novo montante. A barra escolhida ganha saturação e as demais perdem cor suavemente. Todas seguem disponíveis para seleção.

Os padrões Particle e Hold do Kokonut UI passaram para a prévia. O botão de criação de lançamento mostra sucesso depois de a mutação resolver e fecha o formulário após o feedback. A confirmação de exclusão usa o conjunto de parcelas da prévia do servidor e cancela o avanço quando a pressão termina antes do tempo. Undo e Slide to Confirm seguem como referências.

O usuário aprovou a direção de fundo claro e a tipografia Manrope. A prévia web mobile ganhou uma barra inferior com Início, Movimentos, Adicionar, Bancos, Pessoas e um botão de menu. O painel do menu lista Orçamento, Recorrentes, Parcelas, Categorias, Meu perfil e Sair. Bancos e Pessoas têm acesso direto e Movimentos reúne Extrato e A pagar e receber.

A aba atual da barra inferior usa um traço sob o ícone e o rótulo. Os seis atalhos respondem ao passar o mouse, focar ou pressionar. O ícone de menu recebe o traço quando a página atual pertence a uma das áreas dentro dele.

O botão Adicionar abre um painel com Despesa, Receita, Conta a pagar e Valor a receber. Esses fluxos reutilizam o formulário e o serviço existentes e mantêm a tela e o mês ao salvar. Outros cadastros abre o formulário de recorrência, banco, pessoa ou categoria na página correspondente. O atalho de URL é consumido ao abrir para que o botão Voltar preserve a navegação. As ações com ícone têm nomes acessíveis.

Ao criar uma dívida ou um recebível pelo atalho, o frontend atualiza `budget-v2` e seu detalhamento, além das consultas de obrigações e das consultas da pessoa vinculada quando existe. A barra fica fora do contêiner de rolagem do conteúdo. No desktop, a navegação segue pela barra lateral.

Ao abrir Nova despesa pelo fluxo de Movimentações, valor e título aparecem antes da forma de pagamento. PIX mantém banco e descrição em Mais detalhes. Crédito agrupa banco do cartão, parcelamento e a prévia do servidor. Trocar de crédito para PIX conserva os dados básicos e limpa o parcelamento. O rodapé reúne Cancelar e Salvar despesa.

Receita, Conta a pagar, Valor a receber e Recorrentes usam o mesmo campo monetário em destaque e colocam valor e nome antes das demais escolhas. Os detalhes opcionais ficam recolhidos, enquanto vencimento, pessoa e parcelamento permanecem no fluxo principal quando aplicáveis. Bancos, Pessoas e Categorias usam a mesma altura mínima dos campos e o rodapé com a ação principal por extenso. Em Bancos, vencimento e fechamento aparecem no grupo Ciclo da fatura, acima da projeção. O padrão de altura também vale para acesso, perfil e diálogos de registro e acerto.

Em Categorias, o botão de remoção do ícone tem foco próprio e devolve o foco ao seletor. A edição salva a remoção como `null`. A criação sorteia uma cor de uma paleta quando o campo fica vazio, inclusive no cadastro rápido dentro de um lançamento.

A revisão de legibilidade reforça os pesos dos textos, rótulos, títulos e valores nas primitivas compartilhadas e aumenta o contraste da cor secundária. O botão no topo alterna o tema da web. O `ThemeProvider` compartilha a escolha com todas as rotas e mantém a preferência local em `cartero-theme`. O tema escuro usa superfícies neutras e compartilha a cor dos botões preenchidos e a paleta dos gráficos com o tema claro.

Na fatura, a composição usa rótulos e valores de 13 px no desktop. As transações mostram título, categoria, valor e data na lista. A descrição e a pessoa vinculada aparecem nos detalhes.

Na fatura, **Pagar fatura** aparece junto do total quando o pagamento está disponível. **Reabrir fatura** ocupa a mesma posição com estilo secundário depois do pagamento. **Adicionar** fica ao lado de **Transações** quando há lançamentos. O estado vazio oferece **Adicionar transação** logo abaixo da mensagem, quando a fatura permite lançamentos.

Em Pessoas, as ações compactas ficam abaixo do subtítulo e alinhadas à direita, com **Adicionar** em destaque. O cartão de saldo usa o mesmo recuo do total da fatura. **Saldo total a receber** ou **Saldo total a pagar** inclui os atrasos. **A receber** e **A pagar** mostram as pendências ainda a vencer da competência. Havendo atrasos, a linha **Vencidos** mostra o saldo líquido em vermelho, com sinal. As seções mostram suas contagens e saldos, alinhados à direita. A quitação e o extrato abrangem as pendências do mês e os atrasos anteriores.

Em Pessoas e em **Movimentações → A pagar e receber**, as seções têm o mesmo espaçamento compacto e cabeçalhos centralizados na vertical. Os cabeçalhos clicáveis têm uma seta ao lado do título, fundo neutro ao passar o mouse e contorno ao receber foco pelo teclado. **Em aberto** e **Histórico** começam expandidos. **Em atraso** abre automaticamente quando é a única seção com lançamentos ou quando um link em Movimentações aponta para um item atrasado.

Na ficha de Pessoas e em **A pagar e receber**, a data do lançamento usa vermelho quando está em atraso, âmbar quando vence hoje ou nos próximos sete dias e verde quando foi pago ou recebido. Vencimentos mais distantes usam a cor secundária.

No menu **Extrato** de Pessoas, **Baixar PDF** salva o documento do mês no dispositivo. **Compartilhar PDF** abre o seletor de compartilhamento do navegador.

## Mapa das telas

| Área | Rotas e componentes | Contexto para próximas mudanças |
| --- | --- | --- |
| Estrutura web | `cartero-frontend/src/app/(dashboard)/layout.tsx`, `globals.css`, `components/month-nav.tsx` | A barra lateral e o seletor de competência são compartilhados. O painel tem um único contêiner de rolagem. O menu fecha após escolher uma rota no celular. |
| Início | `/overview`, `lib/calendar-events.ts`, `lib/overview-agenda.ts`, `lib/overview-attention.ts` | O calendário acompanha o mês escolhido. Pendências usam a data atual da conta. Gastos próprios excluem compras de terceiros e incluem o efeito dos estornos. |
| Movimentações | `/movements/statement`, `/movements/obligations`, `movements-shell.tsx`, `movements-add-flow.tsx` | Extrato usa filtros próprios. Obrigações segue a competência compartilhada. Detalhes e inclusão usam painéis contextuais. Os atalhos antigos `/transactions`, `/debts` e `/receivables` redirecionam para este grupo. |
| Recorrentes | `/recurring`, `recurring-client.tsx`, painéis de receita, assinatura e despesa manual | `/income` e `/subscriptions` redirecionam para abas de Recorrentes. O tipo de recorrência determina o formulário e as ações disponíveis. |
| Orçamento | `/budget`, `services/budget.service.ts`, `components/budget-drilldown-drawer.tsx` | A API `/budget/v2` fornece valores registrados, pendentes, vencidos e a composição dos totais. O seletor mensal é ocultado na visão de período completo. |
| Parcelas | `/commitments`, `services/commitments.service.ts` | Parcelas próprias, parcelas de terceiros e previsão mensal têm papéis diferentes. |
| Bancos e faturas | `/banks`, `/banks/[id]/invoices`, `lib/invoice-row-presenter.ts` | A lista de bancos acompanha o mês escolhido. O histórico de uma conta usa o ciclo das faturas. O mesmo apresentador descreve status e prazos. |
| Pessoas | `/persons`, `lib/person-month-sections.ts`, `components/person-statement-drawer.tsx` | A tela mensal e o extrato por pessoa mostram relacionamentos, pendências e acertos. Os estados financeiros vêm dos dados da conta. |
| Organização | `/categories`, `/profile`, `/login`, `/register` | Categorias usam os ícones e cores definidos pelo usuário. Perfil reúne dados, fuso, preferências de liquidação e notificações. |
| App nativo | `cartero-mobile/app`, `cartero-mobile/src/ui/theme.ts`, `modules/cartero-widget-snapshot` | O companheiro Expo tem sessão e configurações próprias. O módulo Android já contém os widgets de orçamento e faturas. A revisão visual aplicada nesta etapa foi a da web. |

## Validação

A rodada aprovada passou por 20 rotas web no Chrome em 390 e 1440 pixels, com API e dados de demonstração. O build e a checagem de TypeScript passaram. A suíte do frontend passou com 1.766 testes e o lint terminou com zero erros e três avisos preexistentes. A busca do Extrato teve o envio do filtro verificado no navegador, pois a demonstração devolve a lista sem filtragem.

A rodada dos formulários passou pelo build e pelos 1.768 testes do frontend. A verificação no Chrome usou larguras de 320, 390 e 1440 pixels, nos temas claro e escuro. A API de demonstração recebeu os salvamentos de Receita, Conta a pagar, Valor a receber, Renda recorrente, Pessoa e Categoria. O navegador também confirmou o ciclo projetado em Bancos e a posição do banco obrigatório no crédito e opcional no PIX em despesas recorrentes.

## Retomar em outra sessão

- A apresentação é centralizada nos tokens de `globals.css` e reutiliza `ContextHeading`, `FinancialListRow` e os demais componentes de `src/components/ui`. Use a lógica do domínio nos serviços e nos apresentadores existentes para evoluir um fluxo.
- Graphify indexa o repositório em `graphify-out/graph.json`, grava o relatório em `graphify-out/GRAPH_REPORT.md` e guarda consultas úteis em `graphify-out/memory/`. A pasta é local e regenerável. Rode `graphify extract . --code-only` e `graphify cluster-only . --no-viz --no-label` após mudanças relevantes. Uma consulta inicial é `graphify query "DashboardLayout OverviewPage BudgetPage FinancialListRow"`.
- Ponytail orientou o reaproveitamento dos componentes e o uso de CSS para layout e estados. A persistência do contexto desta rodada fica neste arquivo, em `PRODUCT.md`, `DESIGN.md` e na memória do Graphify.
- Na verificação visual, usar dados fictícios e conferir a tela em desktop e celular. A competência, a seleção do dia, o menu mobile e as ações detalhadas devem continuar acessíveis pelo fluxo normal.
