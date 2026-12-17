# Barbearia Premium — Documentação do projeto

Atualizado em 13/12/2026 · Versão online: https://claude.ai/artifact/NkCmxQaDoPf6Mo7baPY1Pd

## Visão geral

O Barbearia Premium é uma aplicação web de agendamento online e gestão de uma barbearia: site público, área do cliente, painel do barbeiro e painel administrativo. Ela fica na pasta `BARBEARIA` e roda como site estático na Hostinger, com todo o backend no Supabase.

| Camada | Tecnologia |
| --- | --- |
| Interface | React 18, Vite 6, TypeScript 5, Tailwind CSS 3, Lucide Icons, Sonner (toasts), date-fns |
| Rotas | React Router DOM 6, com proteção por papel |
| Banco de dados | Supabase PostgreSQL, com RLS em todas as tabelas |
| Login | Supabase Auth: e-mail e senha, com Google OAuth preparado |
| Imagens | Supabase Storage: buckets `avatars`, `gallery` e `catalog` |
| Tempo real | Supabase Realtime na tabela `appointments` |
| Pagamentos | Edge Function `payment-webhook` (Asaas, Mercado Pago, Stripe), ainda não publicada |
| Hospedagem | Hostinger: a pasta `dist/` com `.htaccess` para SPA |

### Perfis de acesso

| Papel | O que acessa |
| --- | --- |
| `cliente` | Agendamento, histórico, avaliações, Clube VIP, cartão fidelidade, perfil |
| `barbeiro` | Agenda do dia e da semana, atendimento na cadeira, bloqueios, comissões, perfil |
| `admin` | Tudo do barbeiro, mais visão geral, agenda global, equipe, serviços, VIP, produtos e PDV, caixa, galeria e configurações |

Todo cadastro nasce como `cliente`. O papel `admin` é dado por SQL; o admin promove barbeiros pelo painel.

## Estrutura de pastas

O código do site fica em `src/`, o banco em `supabase/` e a configuração de hospedagem em `public/.htaccess`.

| Caminho | Conteúdo |
| --- | --- |
| `supabase/schema.sql` | Banco completo: tabelas, índices, RLS, triggers, funções RPC, buckets do Storage e dados iniciais |
| `supabase/functions/payment-webhook/index.ts` | Edge Function que recebe webhooks de pagamento e ativa, marca inadimplente ou cancela assinaturas |
| `public/.htaccess` | Rotas da SPA, HTTPS forçado, cache dos assets e cabeçalhos de segurança; é copiado para `dist/` no build |
| `src/main.tsx`, `src/App.tsx` | Entrada do app, provedores (rotas, login, toasts) e mapa de rotas com carregamento por área |
| `src/contexts/AuthContext.tsx` | Sessão, perfil e papel do usuário; login, cadastro, Google, recuperação de senha |
| `src/hooks/` | `useAuth`, `useAppointments`, `useVipClub`, `useStorage`, `useShopData`, `useQuery` |
| `src/lib/` | Cliente Supabase e mensagens de erro, cálculo de horários livres (`slots.ts`), status da loja, WhatsApp, formatação, utilitários de horário |
| `src/types/database.ts` | Tipos TypeScript de todas as tabelas |
| `src/components/ui/` | Botão, campos, modal, skeleton, empty state, badges, avatar, cartão de indicador, upload de imagem |
| `src/components/layout/` | Layout público, layout dos painéis (menu lateral por papel), proteção de rotas, aviso de configuração |
| `src/components/landing/` | Seções da página inicial: hero, serviços, profissionais, galeria, Clube VIP |
| `src/components/booking/AppointmentDetails.tsx` | Janela do atendimento: iniciar, extras, finalizar, no-show, cancelar, reagendar |
| `src/components/charts/StackedBarChart.tsx` | Gráfico de barras empilhadas do faturamento, com tooltip e visão em tabela |
| `src/pages/public/` | Landing, agendamento (`Booking.tsx`), login, cadastro, 404 |
| `src/pages/client/` | Agendamentos, Clube VIP, fidelidade, perfil (compartilhado com a equipe) |
| `src/pages/barber/` | Agenda, bloqueios, comissões |
| `src/pages/admin/` | Visão geral, agenda global, equipe, serviços, VIP, produtos e PDV, caixa, galeria, configurações |
| `docs/DOCUMENTACAO.md` | Este documento |
| `.env` | Variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (fora do Git; crie em cada ambiente) |
| `README.md` | Passo a passo de instalação e deploy |

## Banco de dados (Supabase)

Tudo está em `supabase/schema.sql`, que pode ser executado de novo sem apagar dados: as tabelas usam `if not exists`, as políticas são recriadas e os dados iniciais só entram em tabelas vazias.

### Tabelas

| Tabela | Guarda |
| --- | --- |
| `profiles` | Perfil 1:1 com `auth.users`: nome, telefone, foto, papel, especialidade, % de comissão (serviço e produto), ativo, selos e recompensas de fidelidade |
| `shop_settings` | Linha única (id = 1): dados da loja, fuso, horário por dia da semana (JSON), intervalo da grade, antecedências, janela de dias, dias extras VIP, regra de fidelidade |
| `shop_secrets` | Chaves de API (chave e valor), só para admin |
| `services` | Serviços e combos: categoria (cabelo, barba, combo, tratamento), duração, preço, imagem, ativo, ordem |
| `barber_schedules` | Jornada semanal por barbeiro: início, fim, almoço, folga (uma linha por dia) |
| `schedule_blocks` | Bloqueios manuais com início, fim e motivo |
| `vip_plans` | Planos: preço, benefícios, categorias cobertas, dias permitidos, créditos/mês (vazio = ilimitado), % de desconto em produtos, destaque |
| `user_subscriptions` | Assinaturas: status (pendente, ativa, inadimplente, cancelada), ciclo atual, créditos usados, dados do gateway; no máximo uma em aberto por cliente |
| `subscription_invoices` | Faturas: valor, status, vencimento, pagamento, link, id no gateway |
| `products` | Produtos: categoria, preço, custo, estoque, estoque mínimo, imagem |
| `appointments` | Agendamentos: cliente, barbeiro, início e fim, status, total, desconto, duração, observações, pagamento, uso de VIP e fidelidade, prioridade |
| `appointment_items` | Itens do atendimento (serviços e produtos): preço de tabela, preço cobrado, total, % e valor de comissão |
| `transactions` | Fluxo de caixa: entrada ou saída, categoria, valor, forma de pagamento, vínculos |
| `reviews` | Avaliações de 1 a 5, uma por atendimento concluído |
| `gallery_items` | Fotos do lookbook: URL, título, barbeiro, ordem |

A view `public_barbers` mostra ao público só nome, foto, especialidade, bio e nota média dos profissionais, sem e-mail nem telefone.

### Funções chamadas pelo site (RPC)

| Função | Quem usa | O que faz |
| --- | --- | --- |
| `get_busy_slots` | Todos, inclusive visitantes | Lista horários ocupados e bloqueados sem dados pessoais |
| `create_booking` | Cliente e equipe | Valida e cria o agendamento com seus itens; escolhe o barbeiro em "sem preferência"; aplica VIP e fidelidade |
| `cancel_appointment` | Cliente, barbeiro, admin | Cancela respeitando a antecedência mínima (só para clientes) |
| `reschedule_appointment` | Barbeiro e admin | Remarca horário e/ou barbeiro, validando disponibilidade |
| `add_appointment_item` / `remove_appointment_item` | Barbeiro do atendimento e admin | Lança ou retira extras, com baixa e devolução de estoque e desconto VIP |
| `sell_products` | Equipe | Venda avulsa no balcão (PDV) |
| `request_subscription` | Cliente | Cria assinatura pendente e a primeira fatura |
| `activate_subscription` | Admin ou webhook | Confirma pagamento, ativa ou renova o ciclo, quita a fatura e lança no caixa |
| `is_barber_available` | Interna | Checa loja, jornada, almoço, bloqueios e conflitos |
| `is_admin`, `is_staff`, `current_user_role` | Interna | Usadas pelas políticas de acesso |

### Triggers

- `on_auth_user_created`: cria o perfil no cadastro (e-mail ou Google).
- `trg_protect_profile`: impede que quem não é admin altere papel, comissão, status ativo ou fidelidade.
- `trg_barber_schedule`: cria a jornada padrão quando alguém vira barbeiro ou admin.
- `trg_appointment_status`: na mudança de status, registra horários, lança o caixa, soma selos e devolve créditos no cancelamento.

### Políticas de acesso (RLS)

- Cliente vê apenas os próprios agendamentos, assinaturas, faturas e perfil.
- Barbeiro vê os próprios agendamentos, os perfis dos clientes deles e os bloqueios da equipe.
- Admin vê e altera tudo; caixa (`transactions`) e chaves são só dele.
- Serviços, planos, produtos ativos, jornadas, avaliações, galeria e configurações da loja são públicos para leitura.
- Clientes não inserem agendamentos direto na tabela: só pela função `create_booking`.

### Storage

| Bucket | Uso | Quem envia |
| --- | --- | --- |
| `avatars` | Fotos dos profissionais | Barbeiro e admin |
| `gallery` | Lookbook do site | Barbeiro e admin |
| `catalog` | Imagens de serviços, produtos e banner | Barbeiro e admin |

Os três buckets têm leitura pública, limite de 5 MB e aceitam só JPG, PNG e WEBP. Cada profissional grava apenas na própria pasta (`{id do usuário}/...`); o barbeiro apaga o que enviou e o admin apaga qualquer arquivo.

## Regras de negócio

As regras valem no banco, não só na tela: mesmo que alguém chame a API direto, o Postgres recusa o que não for permitido.

### Agendamento

Um horário só é aceito quando passa por todas estas checagens, nesta ordem:

1. Cliente logado e pelo menos um serviço ativo escolhido; a duração é a soma dos serviços.
2. Antecedência mínima (`min_advance_min`, padrão 60 min) e janela máxima (`max_advance_days`, padrão 30 dias; VIP ganha `vip_extra_days`, padrão 15). A equipe não tem essas duas limitações nos encaixes.
3. Loja aberta no dia e no horário inteiro do serviço (fuso da loja, padrão `America/Sao_Paulo`).
4. Dentro da jornada do barbeiro, fora do almoço e fora de qualquer bloqueio.
5. Sem conflito com outro agendamento do mesmo barbeiro. Além da checagem, uma restrição `exclude using gist` impede sobreposição mesmo com dois pedidos simultâneos.

Em "sem preferência", o banco escolhe o barbeiro disponível com menos atendimentos no dia. A tela mostra só horários livres (`src/lib/slots.ts`), mas o banco revalida tudo na confirmação.

O cliente cancela até `cancel_advance_min` antes (padrão 120 min); depois disso, só pelo WhatsApp. Barbeiro e admin cancelam a qualquer momento.

### Clube VIP

- O cliente solicita um plano pelo site: a assinatura fica pendente e ele é levado ao WhatsApp para pagar.
- O admin confirma o pagamento no painel (ou o webhook confirma sozinho): o ciclo de 1 mês começa, os créditos zeram, a fatura é quitada e a entrada vai para o caixa.
- Ao agendar com VIP, os serviços das categorias cobertas saem a R$ 0, desde que o dia seja permitido e haja crédito. Cada agendamento VIP gasta 1 crédito.
- Assinante ativo tem prioridade (marcado com coroa na agenda), mais dias de antecedência e desconto automático em produtos, na cadeira e no balcão.

### Fidelidade

- Cada atendimento concluído vale 1 selo. Ao chegar em `loyalty_goal` (padrão 10), os selos zeram e o cliente ganha 1 recompensa.
- No agendamento, a recompensa deixa grátis o serviço mais caro escolhido.
- Cancelar um agendamento devolve o crédito VIP e a recompensa usados nele.

### Atendimento, estoque e caixa

- Barbeiro inicia o atendimento, lança extras (produtos ou serviços) e finaliza escolhendo a forma de pagamento.
- Lançar um produto baixa o estoque na hora; retirar devolve. Não é possível vender acima do estoque.
- Ao finalizar, o banco lança no caixa uma entrada de serviços e outra de produtos (serviços cobertos pelo VIP não geram entrada; o desconto da fidelidade é abatido).
- A venda no balcão (PDV) baixa o estoque e lança a entrada de produtos.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Agendado: create_booking
    Agendado --> EmAtendimento: iniciar (grava started_at)
    EmAtendimento --> Concluido: finalizar
    Agendado --> NaoCompareceu: no-show (libera o horário)
    Agendado --> Cancelado: cancelar
    EmAtendimento: Em atendimento
    NaoCompareceu: Não compareceu
    Concluido: Concluído
    note right of Concluido
        Entradas de serviço e produto no caixa
        +1 selo de fidelidade ao cliente
    end note
    note right of Cancelado
        Libera o horário e devolve
        crédito VIP e recompensa
    end note
```

Todo agendamento nasce como Agendado; só dele saem as outras mudanças, e só a conclusão gera dinheiro no caixa e selo de fidelidade. As ações ficam no trigger `on_appointment_status_change`.

### Comissões

- Cada item guarda o % de comissão do barbeiro no momento do lançamento: serviços sobre o preço de tabela (inclusive os cobertos pelo VIP), produtos sobre o preço cobrado.
- O barbeiro vê quanto gerou no dia, na semana e no mês. No caixa, o admin vê o devido por barbeiro e registra o pagamento como saída da categoria `comissao`.

## Frontend

Cada área (público, cliente, barbeiro, admin) é carregada sob demanda, então o cliente não baixa o código dos painéis. O build atual gera cerca de 33 KB (gzip) para o app principal, mais 54 KB do React e 61 KB do Supabase.

### Rotas

| Rota | Tela | Acesso |
| --- | --- | --- |
| `/` | Página inicial | Público |
| `/agendar` | Agendamento em 4 passos (aceita `?servico=` e `?barbeiro=`) | Público; login pedido só na confirmação |
| `/entrar`, `/cadastro` | Login e cadastro | Público |
| `/cliente`, `/cliente/vip`, `/cliente/fidelidade`, `/cliente/perfil` | Área do cliente | `cliente` |
| `/barbeiro`, `/barbeiro/bloqueios`, `/barbeiro/comissoes`, `/barbeiro/perfil` | Painel do barbeiro | `barbeiro`, `admin` |
| `/admin`, `/admin/agenda`, `/admin/equipe`, `/admin/servicos`, `/admin/vip`, `/admin/produtos`, `/admin/caixa`, `/admin/galeria`, `/admin/configuracoes` | Painel administrativo | `admin` |

Quem tenta abrir uma rota de outro papel é levado para a própria área; quem não está logado vai para `/entrar` e volta depois do login. O rascunho do agendamento fica salvo no navegador (`sessionStorage`) durante o login.

### Hooks

| Hook | Arquivo | Para que serve |
| --- | --- | --- |
| `useAuth` | `hooks/useAuth.ts` | Sessão, perfil, papel, login, cadastro, Google, sair, atualizar perfil |
| `useAppointments` | `hooks/useAppointments.ts` | Lista agendamentos com filtros e tempo real; `useBusySlots`; `appointmentActions` (criar, cancelar, status, reagendar, extras, avaliar) |
| `useVipClub` | `hooks/useVipClub.ts` | Assinatura e faturas do cliente, créditos restantes, solicitar plano |
| `useStorage` | `hooks/useStorage.ts` | Envia imagem (reduz para 1920 px e converte para WebP) e remove arquivo pela URL |
| `useShopData` | `hooks/useShopData.ts` | Configurações, serviços, barbeiros públicos, jornadas, planos, produtos, galeria, equipe |
| `useQuery` | `hooks/useQuery.ts` | Base dos demais: carregamento, erro e recarregar, sem piscar a tela |

### Design

| Item | Valor |
| --- | --- |
| Fundo | `#0F1115` (`ink`) |
| Cards | `#181B20` (`ink-700`) |
| Destaque | `#D4AF37` (`gold`) |
| Fontes | Inter (texto) e Playfair Display (títulos), via Google Fonts |
| Gráfico de faturamento | Serviços `#b8922a`, Produtos `#338ced`, Assinaturas `#00a888`, validadas para daltonismo e contraste sobre `#181B20` |

As cores ficam em `tailwind.config.js` e as classes base (`card`, `input`, `label`, `eyebrow`, `gold-text`) em `src/index.css`. Toasts usam Sonner; carregamentos usam `Skeleton`; listas vazias usam `EmptyState`.

## Configuração, comandos e deploy

Para rodar são necessários Node.js (testado na versão 24) e um projeto no Supabase.

### Primeira configuração

1. No Supabase, abra o SQL Editor e execute `supabase/schema.sql` inteiro.
2. Em Authentication → URL Configuration, defina o Site URL como o domínio e adicione `https://seudominio.com.br/**` e `http://localhost:5173/**` em Redirect URLs.
3. Para login com Google, ative o provedor em Authentication → Providers → Google. A URL de retorno é `https://<projeto>.supabase.co/auth/v1/callback`.
4. Na raiz do projeto, crie o `.env` com os dados de Project Settings → API:

   ```env
   VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-anon-key-publica
   ```

5. Cadastre-se no site e torne-se admin pelo SQL Editor:

   ```sql
   update public.profiles set role = 'admin' where email = 'seu@email.com';
   ```

6. Barbeiros criam conta no site; o admin promove cada um em Admin → Equipe → Adicionar profissional.

### Comandos

| Comando | Para que serve |
| --- | --- |
| `npm install` | Instala as dependências |
| `npm run dev` | Modo desenvolvimento em http://localhost:5173 |
| `npm run typecheck` | Procura erros de TypeScript |
| `npm run build` | Gera a pasta `dist/` para publicar |
| `npm run preview` | Abre o `dist/` em http://localhost:4173 para testar antes de publicar |

### Publicação na Hostinger

1. Rode `npm run build`.
2. Envie o conteúdo de `dist/` para `public_html/`, incluindo o arquivo oculto `.htaccess`.
3. Confira que atualizar a página em uma rota interna (por exemplo `/admin/agenda`) não dá erro 404.

### Pagamentos automáticos (opcional)

A Edge Function `payment-webhook` recebe avisos de Asaas, Mercado Pago ou Stripe e ativa, marca como inadimplente ou cancela a assinatura. Para ligar:

```bash
supabase functions deploy payment-webhook --no-verify-jwt
supabase secrets set WEBHOOK_SECRET=um-segredo-longo MP_ACCESS_TOKEN=...
```

URL a cadastrar no gateway: `https://<projeto>.supabase.co/functions/v1/payment-webhook?provider=asaas&secret=<WEBHOOK_SECRET>` (troque `asaas` por `mercadopago` ou `stripe`). Ao criar a cobrança, envie o id da assinatura (`user_subscriptions.id`) como referência externa.

## Histórico de alterações

| Data | Alteração | Arquivos |
| --- | --- | --- |
| 13/12/2026 | Documentação do projeto adicionada em `docs/` | `docs/DOCUMENTACAO.md` |
| 11/12/2026 | Imagens migradas para o Supabase Storage: criados os buckets `avatars`, `gallery` e `catalog` com políticas e o hook `useStorage`; removidos o `upload.php`, a pasta `hostinger/`, a variável `VITE_UPLOAD_URL` e a exceção de `/api` e `/uploads` no `.htaccess`. Upload de foto passou a ser só da equipe. Excluir foto da galeria também apaga o arquivo | `schema.sql`, `useStorage.ts`, `ImageUpload.tsx`, `Profile.tsx`, `AdminGallery.tsx`, `supabase.ts`, `README.md` |
| 11/12/2026 | Removida a opção `baseUrl` do `tsconfig.app.json`, marcada como obsoleta pelo TypeScript 6 do VS Code; `paths` passou a usar `./src/*` | `tsconfig.app.json` |
| 11/12/2026 | Versão inicial: banco com RLS e funções, site público, agendamento em 4 passos, área do cliente, painel do barbeiro, painel admin, upload em PHP na Hostinger e webhook de pagamento | Projeto inteiro |

## Decisões, limitações e testes

O banco foi testado num Postgres local (PGlite) com uma simulação do Supabase; ainda falta rodar num projeto Supabase real e testar as telas no navegador.

### Decisões tomadas

| Decisão | Motivo | Como mudar |
| --- | --- | --- |
| Barbeiro cria a própria conta e o admin o promove pelo e-mail | Criar contas pelo painel exigiria a chave secreta do Supabase no site | Edge Function com a chave `service_role` |
| O admin também é profissional e aparece na vitrine e na agenda | Dono que também atende | Marcar todos os dias como folga em Equipe → Jornada |
| Só a equipe envia imagens; cliente não troca a foto | Regra do enunciado para o Storage | Liberar o bucket `avatars` para a pasta do próprio usuário e mostrar o botão em `Profile.tsx` |
| Assinatura VIP começa pendente e o pagamento é confirmado pelo admin | Webhook ainda não publicado | Publicar `payment-webhook` |
| Recompensa de fidelidade = serviço mais caro do agendamento grátis | Interpretação de "a cada 10 cortes, 1 grátis" | `create_booking` em `schema.sql` (variável `v_discount`) |
| Cada agendamento VIP gasta 1 crédito, mesmo com vários serviços | Regra simples de contar | `create_booking` (atualização de `credits_used`) |
| Comissão de serviço sobre o preço de tabela, mesmo no VIP | O barbeiro não perde comissão por atender assinante | `create_booking` e `add_appointment_item` |
| O cliente pede o cancelamento da assinatura pelo WhatsApp | Cancelamento depende do gateway | Botão em `ClientVip.tsx` + função no banco |

### Testado

- `npm run typecheck` e `npm run build` sem erros.
- No banco: agendamento válido; recusa de sobreposição, almoço, fora do expediente e bloqueio; "sem preferência"; isolamento entre clientes; bloqueio de troca de papel; estoque, comissões, caixa e selos; VIP a R$ 0 e devolução do crédito no cancelamento; PDV; políticas do Storage; execução repetida do script.

### Ainda não testado

- [ ] Rodar o `schema.sql` num projeto Supabase real
- [ ] Navegar por todas as telas com dados reais
- [ ] Login com Google
- [ ] Envio de imagens para o Storage pelo site
- [ ] Publicação na Hostinger e o `.htaccess`
- [ ] Webhook de pagamento (no Stripe, falta validar a assinatura `stripe-signature` antes de usar em produção)

### Limitações conhecidas

- A tela calcula horários no fuso do navegador e o banco no fuso da loja; clientes em outro fuso podem ver horários deslocados.
- Ao trocar a imagem de um serviço, produto ou banner, a imagem antiga continua no Storage.
- Não há lembretes automáticos por WhatsApp ou e-mail; o contato é por link do WhatsApp.

## Guia de ajustes futuros

Mudanças de texto e configuração da loja se fazem pelo painel admin; mudanças de regra exigem editar o `schema.sql` e executá-lo de novo no Supabase.

| Quero mudar | Onde mexer |
| --- | --- |
| Nome, contato, endereço, Instagram, horário de funcionamento, antecedências, meta de fidelidade, banner | Admin → Configurações (tabela `shop_settings`); nada de código |
| Serviços, planos VIP, produtos, galeria, jornadas e comissões | Telas do painel admin |
| Cores e fontes | `tailwind.config.js` e `index.html` (link das fontes) |
| Textos da página inicial | `src/components/landing/` (`Hero.tsx`, `ServicesSection.tsx`, `VipSection.tsx` e outras) |
| Itens do menu lateral dos painéis | Lista `groups` em `src/components/layout/DashboardLayout.tsx` |
| Nova página | Criar em `src/pages/...`, registrar em `src/App.tsx` e, se for de painel, adicionar ao menu |
| Como os horários livres são calculados na tela | `src/lib/slots.ts` |
| Validação do agendamento no servidor | `create_booking` e `is_barber_available` em `schema.sql` |
| Regra do VIP ou da fidelidade | `create_booking` e o trigger `on_appointment_status_change` em `schema.sql` |
| O que vai para o caixa ao concluir | Trigger `on_appointment_status_change` |
| Quem pode ver ou alterar uma tabela | Bloco "ROW LEVEL SECURITY" em `schema.sql` |
| Quem pode enviar imagens, tamanho e formatos | Bloco "SUPABASE STORAGE" em `schema.sql` e as constantes em `src/hooks/useStorage.ts` |
| Nova coluna numa tabela | `alter table ... add column` no Supabase, o tipo em `src/types/database.ts` e a tela que a usa |
| Mensagens de erro em português | `friendlyError` em `src/lib/supabase.ts` |
| Mensagens do WhatsApp | `Booking.tsx` (comprovante), `ClientAppointments.tsx`, `ClientVip.tsx`, `AppointmentDetails.tsx` |
| Gateway de pagamento | `supabase/functions/payment-webhook/index.ts` |

### Cuidados ao alterar

- Depois de mudar o `schema.sql`, execute-o inteiro de novo; ele preserva os dados. Colunas novas em tabelas que já existem pedem um `alter table`, porque o `create table if not exists` não altera tabelas existentes.
- Toda regra nova de negócio deve ficar no banco (função ou trigger), não só na tela.
- Antes de publicar, rode `npm run typecheck` e `npm run build`.
- Ao fazer uma alteração, acrescente uma linha no topo da tabela "Histórico de alterações".
