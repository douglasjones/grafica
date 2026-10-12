# GPROS UI Kit — Instruções para o Codex

## 1. Arquivos

| Arquivo | Propósito |
|---------|-----------|
| `ui-kit.css` | CSS completo — fonte única de verdade do design system |
| `gpros-ui-kit-completo.html` | Referência visual interativa (abrir no browser para consultar) |

---

## 2. Instalação

### Passo 1 — Copiar o CSS
```bash
cp ui-kit.css frontend/styles/ui-kit.css
```

### Passo 2 — Importar globalmente no layout.tsx
```tsx
// frontend/app/layout.tsx
import './styles/ui-kit.css'
```

### Passo 3 — Adicionar fontes no `<head>` (ou via next/font)
```html
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
```

### Passo 4 — Remover CSS local conflitante
Qualquer `styles.module.css` ou CSS inline de layouts anteriores que conflite
com as classes do ui-kit deve ser removido.

---

## 3. Regras Obrigatórias

1. **NUNCA** criar CSS local para componentes cobertos pelo ui-kit
2. **NUNCA** usar cores hardcoded — sempre usar variáveis (`var(--accent)`, etc.)
3. **NUNCA** inventar classes — se não existe no kit, PERGUNTAR antes de criar
4. **SEMPRE** seguir a estrutura de página: `breadcrumb → page-header → conteúdo`
5. **SEMPRE** usar as classes de botão corretas para cada contexto (ver seção 5)

---

## 4. Estrutura Padrão de Página

### Tela de Listagem (Pesquisa + Grid)
```html
<div class="breadcrumb">
  <a href="#">Módulo</a>
  <span class="sep">/</span>
  <span class="current">Entidade</span>
</div>

<div class="page-header">
  <div>
    <h1>Título</h1>
    <p>Descrição curta</p>
  </div>
  <div class="header-actions">
    <button class="btn btn-secondary">
      <!-- ícone --> Exportar
    </button>
    <button class="btn btn-primary">
      <!-- ícone + --> Novo Item
    </button>
  </div>
</div>

<!-- KPIs (opcional) -->
<div class="stats-row">
  <div class="stat-card">...</div>
</div>

<!-- Tabela -->
<div class="table-card">
  <div class="table-toolbar">
    <div class="search-box">...</div>
    <div class="filter-group">...</div>
  </div>
  <table>...</table>
  <div class="table-footer">...</div>
</div>
```

### Tela de Formulário (Novo/Editar)
```html
<div class="breadcrumb">
  <a href="#">Módulo</a>
  <span class="sep">/</span>
  <a href="#">Entidade</a>
  <span class="sep">/</span>
  <span class="current">Novo / Editar</span>
</div>

<div class="page-header">
  <div>
    <h1>Novo Item / Editar Item</h1>
    <p>Descrição</p>
  </div>
  <div class="header-actions">
    <button class="btn btn-secondary">← Voltar</button>
  </div>
</div>

<!-- Seções em cards separados -->
<div class="form-card">
  <div class="form-card-header">
    <div><h3>Seção</h3><p>Descrição</p></div>
  </div>
  <div class="form-card-body">
    <div class="form-grid">
      <!-- campos -->
    </div>
  </div>
</div>

<!-- Último card com footer de ações -->
<div class="form-card">
  ...
  <div class="form-footer">
    <div class="form-footer-hint">Campos com * são obrigatórios</div>
    <div class="form-footer-actions">
      <button class="btn btn-ghost">Cancelar</button>
      <button class="btn btn-primary">Salvar</button>
    </div>
  </div>
</div>
```

### Dashboard
```html
<div class="stats-row"><!-- 4 stat-cards --></div>

<div class="dash-grid">
  <div class="chart-card"><!-- gráfico principal --></div>
  <div class="chart-card"><!-- atividade recente --></div>
</div>

<div class="table-card"><!-- tabela resumo --></div>
```

---

## 5. Mapa de Botões por Contexto

| Ação | Classe | Quando Usar |
|------|--------|-------------|
| Incluir / Novo | `.btn .btn-primary` | Ação principal da página (header) |
| Salvar | `.btn .btn-primary` | Submit de formulário |
| Editar | `.btn .btn-secondary` | Ação secundária ou header |
| Cancelar | `.btn .btn-ghost` | Footer de formulário |
| Salvar rascunho | `.btn .btn-secondary` | Footer de formulário |
| Voltar | `.btn .btn-secondary` | Header de formulário |
| Excluir | `.btn .btn-danger-outline` | Ação destrutiva (header/inline) |
| Confirmar exclusão | `.btn .btn-danger` | Dentro de modal |
| Exportar | `.btn .btn-secondary` | Header de listagem |
| Atualizar/Refresh | `.btn .btn-secondary` | Header |
| Editar (tabela) | `.btn-icon-only` | Coluna de ações |
| Visualizar (tabela) | `.btn-icon-only` | Coluna de ações |
| Excluir (tabela) | `.btn-icon-only .danger` | Coluna de ações |

---

## 6. Mapa de Badges

| Uso | Classe |
|-----|--------|
| Status Ativo | `.badge .badge-active` |
| Status Inativo | `.badge .badge-inactive` |
| Status Suspenso | `.badge .badge-suspended` |
| Perfil Admin | `.badge .badge-admin` |
| Perfil Gerente | `.badge .badge-manager` |
| Perfil Usuário | `.badge .badge-user` |
| Info genérico | `.badge .badge-info` |
| Urgente/Erro | `.badge .badge-danger` |

---

## 7. Componentes de Form por Tipo

| Tipo | Classe | Observações |
|------|--------|-------------|
| Texto | `.form-input` | Sempre com placeholder |
| Texto + ícone | `.input-wrap > .icon-l + .form-input.has-icon` | Ícone SVG à esquerda |
| Select | `.form-select` | Chevron automático via CSS |
| Textarea | `.form-textarea` | min-height: 100px |
| Checkbox | `.form-check > input + .form-check-label` | accent-color automático |
| Toggle | `.toggle > input + .toggle-track` | Envolver em `.toggle-row` |
| File upload | `.file-zone` | Zona de drag & drop |
| Campo obrigatório | `.form-label > .req` | `<span class="req">*</span>` |
| Hint/ajuda | `.form-hint` | Abaixo do input |
| Erro | `.form-group.has-error` + `.form-error` | Display automático |
| Sucesso | `.form-group.has-success` + `.form-success` | Display automático |

---

## 8. Feedback e Estados

| Componente | Classe | Quando Usar |
|------------|--------|-------------|
| Alerta Info | `.alert .alert-info` | Informação contextual |
| Alerta Sucesso | `.alert .alert-success` | Operação bem-sucedida |
| Alerta Warning | `.alert .alert-warning` | Atenção necessária |
| Alerta Erro | `.alert .alert-danger` | Erro ou falha |
| Modal | `.modal-backdrop.show > .modal` | Confirmações destrutivas |
| Toast | `.toast-container > .toast.toast-success` | Feedback temporário |
| Empty state | `.empty-state` | Tabela sem dados |
| Loading | `.skeleton` / `.skeleton-text` / `.skeleton-circle` | Carregando dados |
| Botão loading | `.btn.loading` | Salvando/processando |

---

## 9. Variáveis CSS Disponíveis (Referência Rápida)

```
CORES:     --accent, --accent-hover, --accent-light, --accent-glow
           --success, --warning, --danger, --info (+ -bg, -border)
           --text-primary, --text-secondary, --text-tertiary
           --bg-body, --bg-card, --bg-hover, --bg-selected
           --border, --border-light, --border-focus

SPACING:   --sp-xs(4) --sp-sm(8) --sp-md(16) --sp-lg(24) --sp-xl(32) --sp-2xl(48)

RADIUS:    --r-xs(4) --r-sm(6) --r-md(10) --r-lg(14) --r-xl(20) --r-full(9999)

SHADOWS:   --shadow-xs, --shadow-sm, --shadow-md, --shadow-lg, --shadow-xl
           --shadow-btn, --shadow-focus

FONTS:     --font-body ('DM Sans'), --font-heading ('Plus Jakarta Sans')
           --fs-xs(11) --fs-sm(12.5) --fs-base(13.5) --fs-md(14)
           --fs-lg(16) --fs-xl(20) --fs-2xl(26) --fs-3xl(32)
```
