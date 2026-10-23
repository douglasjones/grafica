import PageSkeleton from '@/components/ui/PageSkeleton';

/**
 * Fallback de navegação da área autenticada (SPEC GRAF-ESTAB-01 §4).
 *
 * Antes deste arquivo, a troca de módulo pelo menu não dava nenhum sinal de
 * progresso: a tela anterior ficava congelada até o chunk da rota carregar.
 * Com o `loading.tsx`, o Next renderiza este esqueleto no slot de `children`
 * no instante do clique, sem bloquear o menu lateral nem a barra superior.
 */
const MainLoading = () => <PageSkeleton />;

export default MainLoading;
