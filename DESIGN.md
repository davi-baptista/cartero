---
name: Cartero
description: Controle financeiro pessoal com temas claro e escuro e painéis de métricas
colors:
  background: "#f4f4f1"
  sidebar: "#fcfbfd"
  surface: "#ffffff"
  surface-muted: "#efedf0"
  foreground: "#25202b"
  foreground-muted: "#534b5b"
  primary: "#5236b6"
  primary-foreground: "#ffffff"
  destructive: "#a7344c"
  positive: "#23654d"
  status-open: "{colors.primary}"
  status-closed: "#895411"
  border: "#e1dce5"
  input-bg: "#ffffff"
  metric: "#241833"
  metric-foreground: "#fbf8ff"
  metric-muted: "#d2c5e2"
  metric-bar-muted: "#776e83"
typography:
  hero:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.4
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.4
  mono:
    fontFamily: "Geist Mono, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  panel: "18px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    height: "32px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    padding: "20px"
  metric-card:
    backgroundColor: "{colors.metric}"
    textColor: "{colors.metric-foreground}"
    rounded: "{rounded.panel}"
    padding: "20px"
  input:
    backgroundColor: "{colors.input-bg}"
    rounded: "{rounded.lg}"
    height: "32px"
---

# Design do Cartero

## Leitura e cor

O tema claro usa fundo mineral, painéis brancos e texto em tinta escura. O tema escuro usa grafite neutro no fundo, na navegação, nos formulários e nos painéis de métricas. Os botões preenchidos usam a mesma cor de ação nos dois temas. Texto, foco e seleção usam uma variação da mesma cor com contraste no fundo escuro. Os gráficos preservam a paleta de categorias.

Use verde para receitas, valores recebidos ou balanço positivo. Use âmbar para prazos próximos e vermelho para atrasos, erros ou saldo negativo. Combine cores de estado com texto. Categorias personalizadas mantêm os próprios ícones e cores nas listas.

Manrope é a família principal. Use peso 500 para texto corrido e metadados, 600 para títulos de linhas e rótulos de controles e 700 para os valores das listas. Os valores usam numerais tabulares. Use BRL formatado em pt-BR. Empregue Geist Mono quando a apresentação de uma referência ou código justificar uma fonte monoespaçada.

## Início

O Início apresenta os gastos, vencimentos e valores a receber do mês. Na área de gastos, o total considera a competência da fatura para compras no cartão, a data para lançamentos diretos e o efeito dos estornos. O gráfico exibe até cinco categorias com saldo de gasto positivo. As alturas representam o valor relativo à maior categoria. Selecionar uma barra anima o valor até a quantia da categoria, intensifica a cor correspondente e suaviza as demais em cinza. Tocar na mesma barra novamente devolve o total e as cores originais.

O calendário e a agenda ocupam a coluna direita em telas largas. No celular, o gráfico vem antes do calendário e a lista de categorias fecha a tela. O calendário continua acompanhando o mês escolhido e as pendências continuam ligadas à data atual da conta.

## Orçamento

O balanço registrado é o destaque. O resultado após pendências aparece dentro do mesmo painel, com rótulo próprio. Entradas e saídas ficam juntas em um painel claro. Os valores mostrados são os totais e subgrupos fornecidos pela API Budget V2. Os detalhes abrem a partir das linhas de composição.

## Componentes compartilhados

- A navegação lateral destaca a rota atual com fundo, ícone e rótulo. A barra superior mantém o seletor de competência nas páginas que o usam.
- A barra superior oferece um botão de tema no celular e no desktop. A interface começa no modo claro e guarda a escolha por navegador.
- A barra inferior mobile mantém Início, Movimentos, Bancos e Pessoas visíveis. A aba atual usa ícone e rótulo coloridos com um traço embaixo. Passar o mouse ou pressionar um item dá retorno em toda a área do atalho. O botão com sinal de adição abre o painel de criação, e o ícone de menu abre as outras áreas. Reserve espaço para a área segura inferior do dispositivo.
- Use linhas e divisórias para listas longas. Use cartões para grupos que se beneficiam de uma superfície separada.
- Formulários contextuais usam os painéis ou diálogos existentes. Estados de carregamento e erro têm tratamento dentro da superfície afetada.
- Formulários financeiros começam pelo valor, seguido do nome ou título. Campos opcionais que só complementam o registro ficam em Mais detalhes. Campos dos formulários de cadastro têm pelo menos 44 px de altura e a ação principal fica no rodapé, ao lado de Cancelar.
- A criação de um lançamento mostra o progresso do salvamento e confirma o sucesso com um pulso de partículas. A exclusão de parcelas em aberto usa um botão que preenche enquanto pressionado. Pelo teclado, duas ativações distintas confirmam a ação. O diálogo continua mostrando quais parcelas serão afetadas.
- Garanta foco visível em datas, barras, filtros e ações. A transição curta na leitura do cartão respeita `prefers-reduced-motion`.

Referências desta direção. [Metric Card do Kokonut UI](https://kokonutui.com/docs/cards/metric-card) e [React Bits](https://reactbits.dev/get-started/index).
