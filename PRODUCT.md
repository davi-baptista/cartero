# Product

## Users

Primary user: the developer themselves, managing personal finances daily. Power user who built the tool — familiar with financial concepts (faturas, parcelas, PIX, boletos), comfortable with dense information. Potentially expanded to other individuals in the future, but the baseline is a single person who trusts the interface because they built it.

Usage context: on a laptop at a desk, with responsive access on a phone. The user wants to log a transaction quickly, check an invoice or verify a due date in a short session.

Job to be done: get in, find or record the right financial data, get out. Minimize cognitive overhead. No hand-holding needed.

## Product Purpose

Cartero tracks personal finances across transactions, credit card invoices (faturas), external debts, and receivables. Its focus is on expense tracking and awareness — not balance management or investment advice.

Success means: the user opens the app, sees exactly where their money is going, logs something in under 30 seconds, and never wonders what state an invoice is in.

Not a banking app. Not a budgeting app in the mint.com sense. A precise personal ledger.

## Brand Personality

Moderno, leve e minimalista. Cartero deve ter a precisão de uma ferramenta de uso diário e a clareza de um app pessoal. Títulos dão ritmo à leitura, números importantes aparecem primeiro e a cor indica onde agir ou o que merece atenção.

As referências desta rodada são os cartões do Kokonut UI, em especial o Metric Card, e as transições do React Bits. O Cartero usa essas referências para apresentar os próprios dados com clareza e dar retorno visual ao explorar valores.

## Anti-references

- **Generic SaaS cream/beige**: warm-neutral light bg, rounded-everything, soft pastels — the Framer/Webflow template default. Avoid.
- **Fintech green (Nubank/Robinhood/Revolut)**: heavy brand-color saturation, purple or money-green as a dominant surface, feels like a marketing landing page inside a product.
- **Banking blue (navy + gold)**: corporate trust-signal palette, dated, feels like an institution not a tool.
- **Gamified / colorful (Splitwise, Spendee)**: bright category icons, social-app energy, cheerful illustrations. Cartero is serious about your money.

## Design Principles

1. **Clarity over decoration** — every visual element earns its place by making financial data faster to scan. If a visual choice doesn't aid comprehension, remove it.
2. **Leitura em primeiro lugar**. Fundo, painéis e texto precisam se distinguir de imediato. A interface web usa uma base clara com superfícies escuras reservadas aos números principais.
3. **Data is first-class content** — monetary values, dates, invoice statuses, and transaction types are the primary content. Typography hierarchy and spacing serve them.
4. **Cor com função**. Violeta identifica ações e seleção. Verde, âmbar e vermelho ajudam a reconhecer dinheiro recebido, proximidade do prazo e atraso.
5. **Earned density** — information is compact enough to scan without scrolling, airy enough that nothing feels cramped. Tables over cards where lists are long; cards only where spatial separation matters.

## Accessibility & Inclusion

- WCAG AA como mínimo. Priorize 7:1 para o texto corrido quando a composição permitir.
- All interactive states (hover, focus, active, disabled, loading, error) must be visually distinct without relying on color alone.
- Motion: prefer reduced-motion safe defaults; any animation must have a `prefers-reduced-motion` fallback.
- Portuguese (pt-BR) throughout; no English labels in the UI.
