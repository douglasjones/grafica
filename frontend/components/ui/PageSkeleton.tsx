/**
 * Esqueleto de carregamento padrão de módulo (SPEC GRAF-ESTAB-01 §4).
 *
 * Mantém a trilha e o cabeçalho da tela estáveis enquanto os dados chegam, no
 * lugar do texto solto centralizado ("Carregando ...") que fazia o layout
 * "pular" a cada troca de módulo. Reutiliza as classes `skeleton*` de
 * `styles/ui-kit.css`, já usadas nas telas de detalhe.
 */
type PageSkeletonProps = {
  /** Trilha de navegação exibida durante o carregamento (opcional). */
  breadcrumb?: string;
  /** Título do módulo que está sendo carregado. */
  title?: string;
  /** Linha auxiliar do cabeçalho. */
  description?: string;
  /** Quantidade de blocos de conteúdo simulados abaixo do cabeçalho. */
  blocks?: number;
};

export default function PageSkeleton({
  breadcrumb,
  title = 'Carregando...',
  description = 'Aguarde enquanto preparamos as informações.',
  blocks = 3,
}: PageSkeletonProps) {
  return (
    <div role="status" aria-busy="true" aria-live="polite">
      {breadcrumb ? <div className="breadcrumb">{breadcrumb}</div> : null}

      <div className="page-header">
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>

      <div className="form-card">
        <div className="form-card-body">
          <div className="skeleton skeleton-text short" />
          {Array.from({ length: blocks }).map((_, index) => (
            <div key={`skeleton-block-${index}`} className="skeleton skeleton-box" />
          ))}
        </div>
      </div>
    </div>
  );
}
