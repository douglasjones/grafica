'use client';

import { useRouter, useParams } from 'next/navigation';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { userService, UserPayload } from '@/services/userService';
import { groupService, GroupListItem } from '@/services/groupService';
import { alertMessages } from '@/lib/alertMessages';
import { setFlashMessage } from '@/lib/flashMessage';
import TemporaryCredentialsModal from '@/components/users/TemporaryCredentialsModal';

export default function UsuarioFormPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const perfilRef = useRef<HTMLSelectElement | null>(null);
  const nomeRef = useRef<HTMLInputElement | null>(null);
  const loginRef = useRef<HTMLInputElement | null>(null);
  const celularRef = useRef<HTMLInputElement | null>(null);

  const isEditMode = id !== 'novo';
  const [formData, setFormData] = useState<Omit<UserPayload, 'ds_senha'> & { grupos_pk: number | null }>({
    ds_usuario: '',
    ds_login: '',
    ds_cel: '',
    ic_status: 1,
    grupos_pk: null,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [groups, setGroups] = useState<GroupListItem[]>([]);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [formError, setFormError] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);

  const fetchUser = useCallback(async (userId: number) => {
    try {
      const userData = await userService.getUserById(userId);
      setFormData({
        ds_usuario: userData.ds_usuario,
        ds_login: userData.ds_login,
        ds_cel: formatPhoneNumber(userData.ds_cel || ''),
        ic_status: userData.ic_status,
        grupos_pk: userData.grupos_pk ?? null,
      });
    } catch (error) {
      setFormError(alertMessages.users.loadError.message);
      window.setTimeout(() => {
        router.push('/usuarios');
      }, 1200);
    } finally {
      setIsFetching(false);
    }
  }, [router]);

  useEffect(() => {
    if (isEditMode) {
      const userId = parseInt(id, 10);
      if (!isNaN(userId)) {
        fetchUser(userId);
      } else {
        setFormError(alertMessages.users.loadError.message);
        setIsFetching(false);
      }
    } else {
      setIsFetching(false);
    }
  }, [id, isEditMode, fetchUser]);

  useEffect(() => {
    const fetchGroups = async () => {
      const fetchedGroups = await groupService.getGroups();
      setGroups(fetchedGroups);
    };

    void fetchGroups();
  }, []);

  // SPEC GRAF-ESTAB-01 §5 — a confirmação permanece visível até ser fechada
  // pelo usuário (WCAG 2.2.1: nada desaparece sozinho antes de ser lido).

  const formatPhoneNumber = (value: string) => {
    if (!value) return value;
    const cleaned = value.replace(/\D/g, '');
    const maxLength = 11;

    let formattedValue = cleaned;
    if (cleaned.length > 0) {
      formattedValue = `(${cleaned.substring(0, 2)}`;
    }
    if (cleaned.length > 2) {
      formattedValue = `(${cleaned.substring(0, 2)}) ${cleaned.substring(2, 7)}`;
    }
    if (cleaned.length > 7) {
      formattedValue = `(${cleaned.substring(0, 2)}) ${cleaned.substring(2, 7)}-${cleaned.substring(7, maxLength)}`;
    }
    
    return formattedValue;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setFormError('');
    if (name === 'ds_cel') {
      const formatted = formatPhoneNumber(value);
      setFormData(prev => ({ ...prev, [name]: formatted }));
    } else {
      setFormData(prev => ({ ...prev, [name]: name === 'ic_status' ? parseInt(value, 10) : value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setFormError('');

    const cleanedPhone = formData.ds_cel.replace(/\D/g, '');
    const payloadBase = {
      ds_usuario: formData.ds_usuario.trim(),
      ds_login: formData.ds_login.trim(),
      ds_cel: cleanedPhone,
      ic_status: formData.ic_status,
    };

    const nextErrors: { [key: string]: string } = {};
    if (!formData.grupos_pk) {
      nextErrors.grupos_pk = 'Selecione um perfil de usuário.';
    }
    if (!payloadBase.ds_usuario) {
      nextErrors.ds_usuario = 'Informe o nome do usuário.';
    }
    if (!payloadBase.ds_login) {
      nextErrors.ds_login = 'Informe o login do usuário.';
    }

    // Validação de formato de e-mail
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (payloadBase.ds_login && !emailRegex.test(payloadBase.ds_login)) {
      nextErrors.ds_login = 'Informe um e-mail válido.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setIsLoading(false);
      const focusOrder: Array<keyof typeof nextErrors> = [
        'grupos_pk',
        'ds_usuario',
        'ds_login',
      ];
      const firstError = focusOrder.find((field) => nextErrors[field]);
      switch (firstError) {
        case 'grupos_pk':
          perfilRef.current?.focus();
          break;
        case 'ds_usuario':
          nomeRef.current?.focus();
          break;
        case 'ds_login':
          loginRef.current?.focus();
          break;
        default:
          break;
      }
      return;
    }

    const finalPayload: UserPayload = {
      ...payloadBase,
      grupos_pk: formData.grupos_pk,
    } as UserPayload;

    try {
      if (isEditMode) {
        await userService.updateUser(parseInt(id, 10), finalPayload);
        const successMessage = alertMessages.users.saveSuccess(isEditMode).message;
        // O aviso é levado para a listagem (flash) em vez de sumir junto com o
        // redirecionamento: permanece visível até o usuário fechá-lo.
        setFlashMessage(successMessage);
        router.push('/usuarios');
      } else {
        const created = await userService.createUser(finalPayload);
        const temporaryCredentials = created?.data?.temporary_credentials;

        if (temporaryCredentials?.email && temporaryCredentials?.password) {
          setCredentials({
            email: temporaryCredentials.email,
            password: temporaryCredentials.password,
          });
          return;
        }

        const successMessage = alertMessages.users.saveSuccess(isEditMode).message;
        setFlashMessage(successMessage);
        router.push('/usuarios');
      }
    } catch (error: any) {
      console.error('Erro ao salvar usuário:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Erro desconhecido ao salvar o usuário.';
      setFormError(errorMessage || alertMessages.users.saveError.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isFetching) {
    return (
      <div>
        <div className="breadcrumb">Administração / Usuários</div>
        <div className="page-header">
          <div>
            <h1>{isEditMode ? 'Editar Usuário' : 'Novo Usuário'}</h1>
            <p>Preencha os dados e vincule o perfil de acesso</p>
          </div>
        </div>
        <div className="form-card">
          <div className="form-card-body">
            <div className="skeleton skeleton-text" />
            <div className="skeleton skeleton-text short" />
            <div className="skeleton skeleton-box" />
            <div className="skeleton skeleton-box" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {toastMessage ? (
        <div className="toast-container">
          <div className="toast toast-success" role="status" aria-live="polite">
            <div>{toastMessage}</div>
            <button
              type="button"
              className="toast-close"
              aria-label="Fechar notificação"
              onClick={() => setToastMessage('')}
            >
              x
            </button>
          </div>
        </div>
      ) : null}

      {credentials ? (
        <TemporaryCredentialsModal
          credentials={credentials}
          onClose={() => {
            setCredentials(null);
            router.push('/usuarios');
          }}
        />
      ) : null}

      <div className="breadcrumb">Administração / Usuários</div>

      <div className="page-header">
        <div>
          <h1>{isEditMode ? 'Editar Usuário' : 'Novo Usuário'}</h1>
          <p>Preencha os dados e vincule o perfil de acesso</p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => router.push('/usuarios')}
          >
            Voltar
          </button>
        </div>
      </div>

      {formError ? <div className="alert alert-danger">{formError}</div> : null}

      <form onSubmit={handleSubmit} noValidate>
        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Dados do Usuário</h3>
              <p>Informações básicas do usuário</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${errors.ds_usuario ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="ds_usuario">
                  Nome <span className="req">*</span>
                </label>
                <input
                  ref={nomeRef}
                  id="ds_usuario"
                  name="ds_usuario"
                  type="text"
                  className="form-input"
                  value={formData.ds_usuario}
                  onChange={handleChange}
                  placeholder="Digite o nome do usuário"
                />
                {errors.ds_usuario ? <div className="form-error">{errors.ds_usuario}</div> : null}
              </div>

              <div className={`form-group${errors.ds_login ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="ds_login">
                  Login <span className="req">*</span>
                </label>
                <input
                  ref={loginRef}
                  id="ds_login"
                  name="ds_login"
                  type="email"
                  className="form-input"
                  value={formData.ds_login}
                  onChange={handleChange}
                  placeholder="usuario@empresa.com"
                />
                {errors.ds_login ? <div className="form-error">{errors.ds_login}</div> : null}
              </div>

              <div className={`form-group${errors.ds_cel ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="ds_cel">
                  Celular
                </label>
                <input
                  ref={celularRef}
                  id="ds_cel"
                  name="ds_cel"
                  type="tel"
                  className="form-input"
                  value={formData.ds_cel || ''}
                  onChange={handleChange}
                  maxLength={15}
                  placeholder="(00) 00000-0000"
                />
                {errors.ds_cel ? <div className="form-error">{errors.ds_cel}</div> : null}
              </div>
            </div>
          </div>
        </div>

        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Perfil e Acesso</h3>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${errors.grupos_pk ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="grupos_pk">
                  Perfil de Usuário <span className="req">*</span>
                </label>
                <select
                  ref={perfilRef}
                  id="grupos_pk"
                  name="grupos_pk"
                  className="form-select"
                  value={formData.grupos_pk ?? ''}
                  onChange={(e) => {
                    const value = e.target.value;
                    setFormData((prev) => ({ ...prev, grupos_pk: value ? parseInt(value, 10) : null }));
                    setErrors((prev) => ({ ...prev, grupos_pk: '' }));
                    setFormError('');
                  }}
                >
                  <option value="">{groups.length ? 'Selecione um perfil' : 'Carregando perfis...'}</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
                {errors.grupos_pk ? <div className="form-error">{errors.grupos_pk}</div> : null}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="ic_status">
                  Status
                </label>
                <select
                  id="ic_status"
                  name="ic_status"
                  className="form-select"
                  value={formData.ic_status}
                  onChange={handleChange}
                >
                  <option value="1">Ativo</option>
                  <option value="0">Inativo</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Observações</h3>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-group full-width">
              <textarea
                className="form-textarea"
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Adicione observações internas"
              />
            </div>
          </div>

          <div className="form-footer">
            <div className="form-footer-hint">Campos com * são obrigatórios</div>

            <div className="form-footer-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => router.push('/usuarios')}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className={`btn btn-primary${isLoading ? ' loading' : ''}`}
                disabled={isLoading}
              >
                <span className="btn-text">Salvar</span>
                <div className="spinner" />
              </button>
            </div>
          </div>
        </div>
      </form>
    </>
  );
}
