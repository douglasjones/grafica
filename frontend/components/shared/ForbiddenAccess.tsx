'use client';

export default function ForbiddenAccess() {
  return (
    <>
      <div className="breadcrumb">
        Sistema / Segurança
      </div>

      <div className="page-header">
        <div>
          <h1>403</h1>
          <p>
            Acesso restrito. Este ambiente do Cpainel e exclusivo para superadmin.
          </p>
        </div>
      </div>

      <div className="form-card">
        <div className="form-card-header">
          <div>
            <h3>Acesso nao autorizado</h3>
            <p>Seu usuario nao possui permissao para visualizar esta rota.</p>
          </div>
        </div>

        <div className="form-card-body">
          <div className="alert alert-danger">
            Seu usuario nao possui permissao para visualizar esta rota.
          </div>
        </div>
      </div>
    </>
  );
}
