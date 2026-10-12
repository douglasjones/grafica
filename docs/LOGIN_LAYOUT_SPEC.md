# Especificacao Completa para Refatoracao do Layout de Login

## Objetivo

Refatorar a tela de login do projeto para que ela fique visualmente consistente com o design system atual do frontend, responsiva e pronta para uso em producao, sem manter estilos inline isolados.

Esta especificacao deve ser usada por outro agente de IA ou desenvolvedor como guia direto de implementacao.

## Arquivos principais envolvidos

- `frontend/app/(auth)/login/page.tsx`
- `frontend/app/(auth)/change-password/page.tsx`
- `frontend/app/(auth)/esqueci-senha/page.tsx`
- `frontend/styles/ui-kit.css`
- `frontend/styles/globals.css`
- `frontend/styles/tokens.css`
- `frontend/components/ui/Button.tsx`
- `frontend/components/ui/Button.module.css`
- `frontend/public/images/logo_gppros_branco.svg`
- `frontend/contexts/AuthContext.tsx`
- `frontend/services/authService.ts`

## Diagnostico do estado atual

Hoje a tela de login existe, funciona, mas esta desalinhada do padrao oficial do projeto por estes motivos:

- Usa um bloco grande de CSS inline dentro de `login/page.tsx`.
- Usa `Arial, Helvetica, sans-serif`, enquanto o layout global usa fontes institucionais.
- Nao reaproveita o design system central de `ui-kit.css`.
- Repete a mesma abordagem inline em `change-password/page.tsx`.
- A pagina `esqueci-senha` ainda esta praticamente vazia.

## Direcao obrigatoria

O novo layout deve seguir o visual institucional atual do sistema:

- linguagem corporativa
- aparencia limpa
- contraste forte entre area institucional e card de autenticacao
- tipografia do projeto
- cantos arredondados medios
- uso de sombra suave
- destaque claro para o CTA principal
- boa experiencia em desktop e mobile

## Arquitetura visual recomendada

Implementar a tela com duas areas principais em desktop:

1. Painel institucional lateral
2. Painel/formulario de autenticacao

No mobile, empilhar verticalmente:

1. bloco institucional mais compacto no topo
2. card de login abaixo

## Estrutura visual sugerida

### Painel institucional

Deve conter:

- logo `frontend/public/images/logo_gppros_branco.svg`
- nome ou assinatura curta do sistema
- texto institucional curto
- lista curta de beneficios ou capacidades do produto, se quiser enriquecer a experiencia

Exemplos de copy aceitaveis:

- "Gestao comercial, operacional e financeira em um unico ambiente."
- "Centralize processos, acompanhe indicadores e mantenha sua operacao organizada."

### Painel do formulario

Deve conter:

- titulo forte
- subtitulo curto
- campo de login/email
- campo de senha
- toggle para exibir/ocultar senha
- checkbox de lembrar acesso apenas se permanecer visualmente coerente
- link de recuperar senha
- botao principal de entrar
- mensagem de suporte ou ajuda abaixo
- versao do sistema apenas se fizer sentido visualmente

## Comportamentos obrigatorios

- Manter o fluxo de autenticacao atual.
- Nao alterar a logica de `useAuth().login(...)` sem necessidade funcional real.
- Manter redirecionamento para:
  - `/change-password` quando `needsPasswordChange` vier ativo
  - `/main` quando login for concluido
- Manter loading com `LoadingOverlay`
- Manter `AlertDialog` para erros
- Manter warm-up de `/health` se o time considerar necessario

## Componentes e recursos existentes que devem ser reaproveitados

### Logo

- caminho: `frontend/public/images/logo_gppros_branco.svg`

### Botao reutilizavel

- arquivo: `frontend/components/ui/Button.tsx`
- CSS module: `frontend/components/ui/Button.module.css`

Observacao:

- Se o layout de login usar `Button`, preferir `fullWidth` no CTA principal.
- Se o botao atual nao atender completamente ao visual esperado, ajustar o componente compartilhado com cuidado ou criar uma extensao pequena e coerente, sem reinventar outro padrao paralelo.

### Autenticacao

- contexto: `frontend/contexts/AuthContext.tsx`
- servico: `frontend/services/authService.ts`

Payload atual de login:

```ts
{
  email: string
  password: string
  company_id?: number
}
```

### Icones

A tela atual usa Heroicons outline:

- `UserIcon`
- `LockClosedIcon`
- `EyeIcon`
- `EyeSlashIcon`

Pode manter esse padrao.

## Tokens e sistema visual a seguir

## Fonte oficial carregada no layout global

Em `frontend/app/layout.tsx` ja sao carregadas estas fontes:

- `DM Sans`
- `Plus Jakarta Sans`

Uso recomendado:

- titulos: `var(--font-heading)` ou `Plus Jakarta Sans`
- textos e campos: `var(--font-body)` ou `DM Sans`

## Tokens mais confiaveis para esta entrega

O arquivo mais completo do design system atual e `frontend/styles/ui-kit.css`.

Priorize estes tokens:

### Cores base

```css
--bg-body: #f5f6fa;
--bg-card: #ffffff;
--bg-sidebar: #101828;
--border: #e5e7eb;
--border-focus: #3b6cf5;
--text-primary: #111827;
--text-secondary: #6b7280;
--text-tertiary: #9ca3af;
--accent: #3b6cf5;
--accent-hover: #2b5ae0;
--accent-light: #eff3fe;
--accent-glow: rgba(59,108,245,0.12);
```

### Espacamentos

```css
--sp-xs: 4px;
--sp-sm: 8px;
--sp-md: 16px;
--sp-lg: 24px;
--sp-xl: 32px;
--sp-2xl: 48px;
```

### Raios

```css
--r-sm: 6px;
--r-md: 10px;
--r-lg: 14px;
--r-xl: 20px;
--r-full: 9999px;
```

### Sombras

```css
--shadow-sm: 0 1px 3px rgba(0,0,0,0.06);
--shadow-md: 0 4px 12px rgba(0,0,0,0.06);
--shadow-lg: 0 8px 24px rgba(0,0,0,0.08);
--shadow-xl: 0 16px 48px rgba(0,0,0,0.12);
--shadow-focus: 0 0 0 3px var(--accent-glow);
```

### Tipografia

```css
--font-body: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
--font-heading: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
--fs-sm: 12.5px;
--fs-base: 13.5px;
--fs-md: 14px;
--fs-lg: 16px;
--fs-xl: 20px;
--fs-2xl: 26px;
--fs-3xl: 32px;
```

## Observacao importante sobre tokens

Existe tambem `frontend/styles/tokens.css`, mas ele define outra base mais simples, incluindo `Inter`. Para esta refatoracao de login, a referencia visual principal deve ser `ui-kit.css`, pois ele representa melhor o padrao mais novo e mais completo do sistema.

## Regras de implementacao

- Nao manter bloco `<style>` inline dentro da pagina.
- Mover o visual para um CSS Module dedicado, ou adaptar o padrao de estilos existente de forma organizada.
- Nao usar `Arial`.
- Nao criar layout genérico de login sem identidade visual.
- Nao quebrar a logica de autenticacao existente.
- Nao remover estados de erro e loading.
- Nao criar dependencia nova desnecessaria.
- Nao criar um segundo design system.

## Estrutura tecnica recomendada

Opcao recomendada:

- `frontend/app/(auth)/login/page.tsx`
- `frontend/app/(auth)/login/LoginPage.module.css`

Se preferir consolidar o visual das telas de autenticacao:

- `frontend/app/(auth)/auth-layout.module.css`

e reaproveitar esse CSS nas paginas:

- login
- change-password
- esqueci-senha

## Estrutura de markup sugerida

Exemplo de hierarquia recomendada:

```tsx
<main className={styles.authShell}>
  <section className={styles.brandPanel}>
    <div className={styles.brandContent}>
      <img ... />
      <span className={styles.brandEyebrow}>...</span>
      <h1 className={styles.brandTitle}>...</h1>
      <p className={styles.brandDescription}>...</p>
      <ul className={styles.brandHighlights}>...</ul>
    </div>
  </section>

  <section className={styles.formPanel}>
    <div className={styles.formCard}>
      <div className={styles.formHeader}>
        <h2>...</h2>
        <p>...</p>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        ...
      </form>
    </div>
  </section>
</main>
```

## Diretrizes de CSS

### Fundo geral

- Usar `var(--bg-body)` como base.
- Pode aplicar gradiente sutil ou composicao suave no painel institucional.
- Evitar fundo chapado sem profundidade.

### Painel institucional

- Base escura inspirada no sistema lateral:
  - `var(--bg-sidebar)` como ponto de partida
- Pode usar gradiente discreto com azul institucional.
- Pode incluir blur, brilho suave ou shapes abstratos com opacidade baixa.
- Deve parecer premium, mas contido.

### Card do formulario

- Fundo branco
- Borda suave com `var(--border)`
- Sombra `var(--shadow-lg)` ou `var(--shadow-xl)` com moderacao
- Raio entre `var(--r-lg)` e `var(--r-xl)`

### Campos

- Altura confortavel, algo entre 48px e 54px
- Borda 1px suave
- Foco com `var(--border-focus)` e `var(--shadow-focus)`
- Icone alinhado no inicio
- Placeholder discreto com `var(--text-tertiary)`

### Botao primario

- Base em `var(--accent)`
- Hover em `var(--accent-hover)`
- Texto branco
- Largura total
- Peso visual forte

### Links auxiliares

- Usar cor de destaque do sistema
- Hover com sublinhado ou leve realce

## Responsividade

### Desktop

- Painel lateral e painel de formulario lado a lado
- O formulario nao deve ficar largo demais
- Largura ideal do card: entre 420px e 520px

### Tablet

- Pode manter duas colunas se houver espaco real
- Caso contrario, reduzir painel lateral e aumentar legibilidade do formulario

### Mobile

- Empilhar verticalmente
- Reduzir paddings externos
- Garantir toque confortavel em inputs e botao
- Nao comprimir o logo
- Nao deixar o card colado nas bordas

## Consistencia entre telas de autenticacao

Se o outro agente tocar tambem nas telas irmas, o ideal e alinhar visualmente:

- `frontend/app/(auth)/login/page.tsx`
- `frontend/app/(auth)/change-password/page.tsx`
- `frontend/app/(auth)/esqueci-senha/page.tsx`

Pelo menos:

- mesma estrutura macro
- mesma tipografia
- mesmos campos
- mesmos paddings
- mesmos estados de foco
- mesmo card
- mesma area institucional

## Itens de aceite

Considerar a tarefa concluida somente se:

- a tela de login continuar autenticando normalmente
- o layout ficar consistente com o design system atual
- o CSS inline da pagina deixar de ser a base principal
- a tela funcionar bem em desktop e mobile
- o card de login tiver acabamento visual profissional
- o branding institucional estiver presente de forma elegante
- o CTA principal estiver forte e claro
- `change-password` nao parecer uma tela de outro sistema
- `esqueci-senha` deixar de ser uma pagina vazia, se entrar no escopo

## Instrucao pronta para outro agente

Use o texto abaixo como prompt direto:

---

Refatore a tela de login deste projeto com base no codigo real existente. Trabalhe principalmente sobre `frontend/app/(auth)/login/page.tsx` e alinhe o resultado ao design system definido em `frontend/styles/ui-kit.css`.

Regras obrigatorias:

- nao mantenha o layout baseado em `<style>` inline dentro da pagina
- use as fontes ja carregadas no layout global: `DM Sans` e `Plus Jakarta Sans`
- priorize os tokens de `ui-kit.css`, especialmente `--accent`, `--bg-body`, `--bg-card`, `--border`, `--text-primary`, `--text-secondary`, `--shadow-lg`, `--font-body` e `--font-heading`
- reaproveite a logo em `frontend/public/images/logo_gppros_branco.svg`
- preserve a logica atual de autenticacao com `useAuth().login(...)`, `LoadingOverlay`, `AlertDialog` e os redirecionamentos existentes
- mantenha os campos de login e senha, toggle de visibilidade, link de recuperar senha e CTA principal
- entregue um layout moderno, corporativo e responsivo, evitando tela genérica
- em desktop, use composicao em duas areas: painel institucional + card de login
- em mobile, empilhe o conteudo com bom espacamento
- se fizer sentido, alinhe tambem `change-password` e `esqueci-senha` ao mesmo visual

Objetivo visual:

- identidade profissional
- linguagem consistente com o SaaS atual
- destaque claro para o botao de entrar
- boa hierarquia tipografica
- sombras suaves
- bordas e raios consistentes com o projeto
- fundo com alguma profundidade visual sutil, sem exagero

Nao crie um segundo design system e nao use Arial.

---

## Ferramentas de analise usadas para montar esta especificacao

- `mcp__codegraph.codegraph_explore`
- `rg --files`
- `sed`

## Observacao final

O projeto tem dois conjuntos de tokens em paralelo. Para esta entrega, a referencia principal deve ser o sistema mais rico de `frontend/styles/ui-kit.css`. A implementacao ideal tambem deve reduzir a divergencia visual entre login, troca de senha e o restante do produto.
