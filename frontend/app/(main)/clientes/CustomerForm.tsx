'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { MapPinIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import Tabs, { type TabsItem } from '@/components/ui/Tabs';
import { formatDocument, formatPhone, formatZipCode, onlyDigits } from '@/lib/brazilianDocument';
import { lookupCep } from '@/services/cepService';
import {
  customerService,
  type Customer,
  type CustomerAddressPayload,
  type CustomerContactPayload,
  type CustomerPayload,
  type CustomerPersonType,
  type CustomerStatus,
} from '@/services/customerService';

export type CustomerFormMode = 'create' | 'edit';

type FormTab = 'dados' | 'endereco' | 'contatos';

type AddressFormState = CustomerAddressPayload;

type ContactFormState = {
  id?: number;
  name: string;
  role: string;
  email: string;
  phone: string;
  is_primary: boolean;
};

type CustomerFormState = {
  person_type: CustomerPersonType;
  name: string;
  trade_name: string;
  document: string;
  email: string;
  phone: string;
  status: CustomerStatus;
  notes: string;
  has_address: boolean;
  address: AddressFormState;
  contacts: ContactFormState[];
};

type FormErrors = Record<string, string>;

const emptyAddress: AddressFormState = {
  zip_code: '',
  street: '',
  number: '',
  complement: '',
  district: '',
  city: '',
  state: '',
};

const emptyContact = (isPrimary: boolean): ContactFormState => ({
  name: '',
  role: '',
  email: '',
  phone: '',
  is_primary: isPrimary,
});

const emptyForm: CustomerFormState = {
  person_type: 'pj',
  name: '',
  trade_name: '',
  document: '',
  email: '',
  phone: '',
  status: 'active',
  notes: '',
  has_address: false,
  address: emptyAddress,
  contacts: [],
};

const formFromCustomer = (customer: Customer): CustomerFormState => ({
  person_type: customer.person_type,
  name: customer.name,
  trade_name: customer.trade_name || '',
  document: formatDocument(customer.document, customer.person_type),
  email: customer.email,
  phone: formatPhone(customer.phone),
  status: customer.status,
  notes: customer.notes || '',
  has_address: Boolean(customer.address),
  address: customer.address
    ? {
        zip_code: formatZipCode(customer.address.zip_code),
        street: customer.address.street,
        number: customer.address.number,
        complement: customer.address.complement || '',
        district: customer.address.district,
        city: customer.address.city,
        state: customer.address.state,
      }
    : emptyAddress,
  contacts: (customer.contacts || []).map((contact) => ({
    id: contact.id,
    name: contact.name,
    role: contact.role || '',
    email: contact.email,
    phone: formatPhone(contact.phone),
    is_primary: Boolean(contact.is_primary),
  })),
});

const isEmptyContact = (contact: ContactFormState): boolean =>
  !contact.name.trim() && !contact.email.trim() && !contact.phone.trim() && !contact.role.trim();

const errorTab = (key: string): FormTab => {
  if (key.startsWith('address.')) return 'endereco';
  if (key.startsWith('contacts')) return 'contatos';
  return 'dados';
};

const extractFieldErrors = (err: any): FormErrors => {
  const errors = err?.response?.data?.errors;

  if (!errors || typeof errors !== 'object') {
    return {};
  }

  return Object.entries(errors).reduce<FormErrors>((accumulator, [key, value]) => {
    if (Array.isArray(value) && typeof value[0] === 'string') {
      accumulator[key] = value[0];
    }

    return accumulator;
  }, {});
};

const firstErrorMessage = (err: any, fallback: string): string => {
  const fieldErrors = extractFieldErrors(err);
  const firstFieldMessage = Object.values(fieldErrors)[0];

  if (firstFieldMessage) return firstFieldMessage;

  return err?.response?.data?.message || err?.message || fallback;
};

const buildPayload = (form: CustomerFormState): CustomerPayload => ({
  person_type: form.person_type,
  name: form.name.trim(),
  trade_name: form.person_type === 'pj' && form.trade_name.trim() ? form.trade_name.trim() : null,
  document: onlyDigits(form.document),
  email: form.email.trim(),
  phone: onlyDigits(form.phone),
  status: form.status,
  notes: form.notes.trim() ? form.notes.trim() : null,
  address: form.has_address
    ? {
        zip_code: onlyDigits(form.address.zip_code),
        street: form.address.street.trim(),
        number: form.address.number.trim(),
        complement: form.address.complement.trim() ? form.address.complement.trim() : null,
        district: form.address.district.trim(),
        city: form.address.city.trim(),
        state: form.address.state.trim().toUpperCase(),
      }
    : null,
  contacts: form.contacts
    .filter((contact) => !isEmptyContact(contact))
    .slice(0, 10)
    .map<CustomerContactPayload>((contact) => ({
      ...(contact.id ? { id: contact.id } : {}),
      name: contact.name.trim(),
      role: contact.role.trim() ? contact.role.trim() : null,
      email: contact.email.trim(),
      phone: onlyDigits(contact.phone),
      is_primary: Boolean(contact.is_primary),
    })),
});

const tabs: Array<TabsItem<FormTab>> = [
  { key: 'dados', label: 'Dados cadastrais' },
  { key: 'endereco', label: 'Endereço' },
  { key: 'contatos', label: 'Contatos' },
];

type CustomerFormProps = {
  mode: CustomerFormMode;
  customer?: Customer;
};

export default function CustomerForm({ mode, customer }: CustomerFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  const isEditMode = mode === 'edit';

  const [form, setForm] = useState<CustomerFormState>(() =>
    customer ? formFromCustomer(customer) : emptyForm,
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FormTab>('dados');
  const [isSaving, setIsSaving] = useState(false);
  const [isLookingUpCep, setIsLookingUpCep] = useState(false);
  const [cepMessage, setCepMessage] = useState<string | null>(null);
  const [permissionState, setPermissionState] = useState<'loading' | 'allowed' | 'denied'>('loading');
  const [accessError, setAccessError] = useState<string | null>(null);

  const requiredAbility = isEditMode ? 'update' : 'create';

  useEffect(() => {
    let active = true;

    const checkAccess = async () => {
      try {
        const permissions = await customerService.permissions();

        if (!active) return;

        if (permissions[requiredAbility]) {
          setPermissionState('allowed');
          return;
        }

        setPermissionState('denied');
      } catch (err: any) {
        if (!active) return;

        setAccessError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao validar as permissões do cadastro de clientes.',
        );
        setPermissionState('denied');
      }
    };

    void checkAccess();

    return () => {
      active = false;
    };
  }, [requiredAbility]);

  useEffect(() => {
    if (customer) {
      setForm(formFromCustomer(customer));
    }
  }, [customer]);

  const fieldErrors = useMemo(() => errors, [errors]);

  const fieldError = (key: string): string | null => fieldErrors[key] || null;

  const updateField = <Key extends keyof CustomerFormState>(
    key: Key,
    value: CustomerFormState[Key],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key as string]) return current;

      const next = { ...current };
      delete next[key as string];
      return next;
    });
  };

  const updateAddressField = (key: keyof AddressFormState, value: string) => {
    setForm((current) => ({ ...current, address: { ...current.address, [key]: value } }));
    setErrors((current) => {
      const formKey = `address.${key}`;

      if (!current[formKey]) return current;

      const next = { ...current };
      delete next[formKey];
      return next;
    });
  };

  const updateContactField = (index: number, key: keyof ContactFormState, value: string | boolean) => {
    setForm((current) => ({
      ...current,
      contacts: current.contacts.map((contact, contactIndex) =>
        contactIndex === index ? { ...contact, [key]: value } : contact,
      ),
    }));

    const formKey = `contacts.${index}.${key}`;
    setErrors((current) => {
      if (!current[formKey]) return current;

      const next = { ...current };
      delete next[formKey];
      return next;
    });
  };

  const handlePersonTypeChange = (personType: CustomerPersonType) => {
    setForm((current) => ({
      ...current,
      person_type: personType,
      document: '',
      trade_name: personType === 'pf' ? '' : current.trade_name,
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next.document;
      delete next.person_type;
      return next;
    });
  };

  const handleAddContact = () => {
    setForm((current) => ({
      ...current,
      contacts: [...current.contacts, emptyContact(current.contacts.length === 0)],
    }));
  };

  const handleRemoveContact = (index: number) => {
    setForm((current) => ({
      ...current,
      contacts: current.contacts.filter((_, contactIndex) => contactIndex !== index),
    }));
  };

  const handleSetPrimaryContact = (index: number) => {
    setForm((current) => ({
      ...current,
      contacts: current.contacts.map((contact, contactIndex) => ({
        ...contact,
        is_primary: contactIndex === index,
      })),
    }));
  };

  const handleCepLookup = async () => {
    setCepMessage(null);

    try {
      setIsLookingUpCep(true);
      const result = await lookupCep(form.address.zip_code);

      if (!result) {
        setCepMessage('CEP não encontrado.');
        return;
      }

      setForm((current) => ({
        ...current,
        address: {
          ...current.address,
          street: result.logradouro || current.address.street,
          district: result.bairro || current.address.district,
          city: result.localidade || current.address.city,
          state: result.uf || current.address.state,
        },
      }));
      setErrors((current) => {
        const next = { ...current };
        delete next['address.zip_code'];
        delete next['address.street'];
        delete next['address.district'];
        delete next['address.city'];
        delete next['address.state'];
        return next;
      });
      setCepMessage('Endereço preenchido a partir do CEP.');
    } catch (err: any) {
      setCepMessage(err?.message || 'Falha ao consultar o CEP.');
    } finally {
      setIsLookingUpCep(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setFormError(null);
    setSuccessMessage(null);

    const payload = buildPayload(form);

    try {
      setIsSaving(true);

      if (isEditMode) {
        if (!customer) return;

        const updated = await customerService.update(customer.id, payload);

        setErrors({});
        setForm(formFromCustomer(updated));
        setSuccessMessage('Cliente atualizado com sucesso.');
        return;
      }

      await customerService.create(payload);
      router.push('/clientes?status=created');
    } catch (err: any) {
      const nextErrors = extractFieldErrors(err);
      const firstKey = Object.keys(nextErrors)[0];

      setErrors(nextErrors);
      setFormError(firstErrorMessage(err, 'Falha ao salvar o cliente.'));

      if (firstKey) {
        setActiveTab(errorTab(firstKey));
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (permissionState === 'loading') {
    return <div style={{ padding: '80px', textAlign: 'center' }}>Carregando cliente...</div>;
  }

  if (permissionState === 'denied') {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb="Comercial / Clientes" origin={contextualOrigin} />
        {accessError ? <div className="alert alert-danger">{accessError}</div> : null}
        <ForbiddenAccess />
      </>
    );
  }

  const documentLabel = form.person_type === 'pf' ? 'CPF' : 'CNPJ';
  const documentPlaceholder = form.person_type === 'pf' ? '000.000.000-00' : '00.000.000/0000-00';

  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb={
          isEditMode ? 'Comercial / Clientes / Editar cliente' : 'Comercial / Clientes / Novo cliente'
        }
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>{isEditMode ? 'Editar cliente' : 'Novo cliente'}</h1>
          <p>
            {isEditMode
              ? 'Atualize os dados cadastrais, o endereço comercial e os contatos do cliente.'
              : 'Cadastre um cliente pessoa física ou jurídica com endereço e contatos.'}
          </p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={() => router.push('/clientes')}>
            Voltar
          </button>
        </div>
      </div>

      {formError ? <div className="alert alert-danger">{formError}</div> : null}
      {successMessage ? <div className="alert alert-success">{successMessage}</div> : null}

      <form onSubmit={handleSubmit} noValidate>
        <Tabs<FormTab>
          items={tabs}
          activeKey={activeTab}
          onChange={setActiveTab}
          ariaLabel="Seções do cadastro de cliente"
        />

        {activeTab === 'dados' ? (
          <div className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Dados cadastrais</h3>
                <p>Identificação, documento e informações de contato principais.</p>
              </div>
            </div>

            <div className="form-card-body">
              <div className="form-grid">
                <div className={`form-group${fieldError('person_type') ? ' has-error' : ''}`}>
                  <label className="form-label" htmlFor="person_type">
                    Tipo de pessoa <span className="req">*</span>
                  </label>
                  <select
                    id="person_type"
                    className="form-select"
                    value={form.person_type}
                    onChange={(event) =>
                      handlePersonTypeChange(event.target.value as CustomerPersonType)
                    }
                  >
                    <option value="pj">Pessoa jurídica</option>
                    <option value="pf">Pessoa física</option>
                  </select>
                  {fieldError('person_type') ? (
                    <div className="form-error">{fieldError('person_type')}</div>
                  ) : null}
                </div>

                <div className={`form-group${fieldError('status') ? ' has-error' : ''}`}>
                  <label className="form-label" htmlFor="status">
                    Status <span className="req">*</span>
                  </label>
                  <select
                    id="status"
                    className="form-select"
                    value={form.status}
                    onChange={(event) => updateField('status', event.target.value as CustomerStatus)}
                  >
                    <option value="active">Ativo</option>
                    <option value="inactive">Inativo</option>
                  </select>
                  {fieldError('status') ? (
                    <div className="form-error">{fieldError('status')}</div>
                  ) : null}
                </div>

                <div className={`form-group full-width${fieldError('name') ? ' has-error' : ''}`}>
                  <label className="form-label" htmlFor="name">
                    {form.person_type === 'pf' ? 'Nome completo' : 'Razão social'}{' '}
                    <span className="req">*</span>
                  </label>
                  <input
                    id="name"
                    type="text"
                    className="form-input"
                    placeholder={
                      form.person_type === 'pf'
                        ? 'Nome completo do cliente'
                        : 'Razão social do cliente'
                    }
                    value={form.name}
                    onChange={(event) => updateField('name', event.target.value)}
                    maxLength={150}
                  />
                  {fieldError('name') ? <div className="form-error">{fieldError('name')}</div> : null}
                </div>

                {form.person_type === 'pj' ? (
                  <div
                    className={`form-group full-width${fieldError('trade_name') ? ' has-error' : ''}`}
                  >
                    <label className="form-label" htmlFor="trade_name">
                      Nome fantasia
                    </label>
                    <input
                      id="trade_name"
                      type="text"
                      className="form-input"
                      placeholder="Nome fantasia (opcional)"
                      value={form.trade_name}
                      onChange={(event) => updateField('trade_name', event.target.value)}
                      maxLength={150}
                    />
                    {fieldError('trade_name') ? (
                      <div className="form-error">{fieldError('trade_name')}</div>
                    ) : null}
                  </div>
                ) : null}

                <div className={`form-group${fieldError('document') ? ' has-error' : ''}`}>
                  <label className="form-label" htmlFor="document">
                    {documentLabel} <span className="req">*</span>
                  </label>
                  <input
                    id="document"
                    type="text"
                    inputMode="numeric"
                    className="form-input"
                    placeholder={documentPlaceholder}
                    value={form.document}
                    onChange={(event) =>
                      updateField('document', formatDocument(event.target.value, form.person_type))
                    }
                  />
                  {fieldError('document') ? (
                    <div className="form-error">{fieldError('document')}</div>
                  ) : null}
                </div>

                <div className={`form-group${fieldError('phone') ? ' has-error' : ''}`}>
                  <label className="form-label" htmlFor="phone">
                    Telefone <span className="req">*</span>
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    className="form-input"
                    placeholder="(00) 00000-0000"
                    value={form.phone}
                    onChange={(event) => updateField('phone', formatPhone(event.target.value))}
                  />
                  {fieldError('phone') ? (
                    <div className="form-error">{fieldError('phone')}</div>
                  ) : null}
                </div>

                <div className={`form-group${fieldError('email') ? ' has-error' : ''}`}>
                  <label className="form-label" htmlFor="email">
                    E-mail <span className="req">*</span>
                  </label>
                  <input
                    id="email"
                    type="email"
                    className="form-input"
                    placeholder="contato@cliente.com.br"
                    value={form.email}
                    onChange={(event) => updateField('email', event.target.value)}
                    maxLength={150}
                  />
                  {fieldError('email') ? (
                    <div className="form-error">{fieldError('email')}</div>
                  ) : null}
                </div>

                <div className={`form-group full-width${fieldError('notes') ? ' has-error' : ''}`}>
                  <label className="form-label" htmlFor="notes">
                    Observações
                  </label>
                  <textarea
                    id="notes"
                    className="form-input"
                    rows={3}
                    placeholder="Informações complementares sobre o cliente (opcional)"
                    value={form.notes}
                    onChange={(event) => updateField('notes', event.target.value)}
                    maxLength={2000}
                  />
                  {fieldError('notes') ? (
                    <div className="form-error">{fieldError('notes')}</div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {activeTab === 'endereco' ? (
          <div className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Endereço comercial</h3>
                <p>Opcional. Quando informado, todos os campos do endereço são obrigatórios.</p>
              </div>
            </div>

            <div className="form-card-body">
              <div className={`form-group${fieldError('address') ? ' has-error' : ''}`}>
                <label className="form-check">
                  <input
                    type="checkbox"
                    checked={form.has_address}
                    onChange={(event) => updateField('has_address', event.target.checked)}
                  />
                  <div>
                    <div className="form-check-label">Cliente possui endereço comercial</div>
                    <div className="form-check-desc">
                      Ao desmarcar, o endereço atual é removido do cadastro.
                    </div>
                  </div>
                </label>
                {fieldError('address') ? (
                  <div className="form-error">{fieldError('address')}</div>
                ) : null}
              </div>

              {form.has_address ? (
                <div className="form-grid" style={{ marginTop: 20 }}>
                  <div className={`form-group${fieldError('address.zip_code') ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="address_zip_code">
                      CEP <span className="req">*</span>
                    </label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        id="address_zip_code"
                        type="text"
                        inputMode="numeric"
                        className="form-input"
                        placeholder="00000-000"
                        value={form.address.zip_code}
                        onChange={(event) =>
                          updateAddressField('zip_code', formatZipCode(event.target.value))
                        }
                      />

                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => void handleCepLookup()}
                        disabled={isLookingUpCep || onlyDigits(form.address.zip_code).length !== 8}
                        title="Buscar endereço pelo CEP"
                      >
                        <MapPinIcon className="bi" />
                        {isLookingUpCep ? 'Buscando...' : 'Buscar CEP'}
                      </button>
                    </div>
                    {fieldError('address.zip_code') ? (
                      <div className="form-error">{fieldError('address.zip_code')}</div>
                    ) : null}
                    {cepMessage ? <div className="form-hint">{cepMessage}</div> : null}
                  </div>

                  <div className={`form-group${fieldError('address.number') ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="address_number">
                      Número <span className="req">*</span>
                    </label>
                    <input
                      id="address_number"
                      type="text"
                      className="form-input"
                      placeholder="Número"
                      value={form.address.number}
                      onChange={(event) => updateAddressField('number', event.target.value)}
                      maxLength={20}
                    />
                    {fieldError('address.number') ? (
                      <div className="form-error">{fieldError('address.number')}</div>
                    ) : null}
                  </div>

                  <div
                    className={`form-group full-width${fieldError('address.street') ? ' has-error' : ''}`}
                  >
                    <label className="form-label" htmlFor="address_street">
                      Rua <span className="req">*</span>
                    </label>
                    <input
                      id="address_street"
                      type="text"
                      className="form-input"
                      placeholder="Logradouro"
                      value={form.address.street}
                      onChange={(event) => updateAddressField('street', event.target.value)}
                      maxLength={150}
                    />
                    {fieldError('address.street') ? (
                      <div className="form-error">{fieldError('address.street')}</div>
                    ) : null}
                  </div>

                  <div
                    className={`form-group${fieldError('address.complement') ? ' has-error' : ''}`}
                  >
                    <label className="form-label" htmlFor="address_complement">
                      Complemento
                    </label>
                    <input
                      id="address_complement"
                      type="text"
                      className="form-input"
                      placeholder="Sala, andar, bloco..."
                      value={form.address.complement || ''}
                      onChange={(event) => updateAddressField('complement', event.target.value)}
                      maxLength={100}
                    />
                    {fieldError('address.complement') ? (
                      <div className="form-error">{fieldError('address.complement')}</div>
                    ) : null}
                  </div>

                  <div className={`form-group${fieldError('address.district') ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="address_district">
                      Bairro <span className="req">*</span>
                    </label>
                    <input
                      id="address_district"
                      type="text"
                      className="form-input"
                      placeholder="Bairro"
                      value={form.address.district}
                      onChange={(event) => updateAddressField('district', event.target.value)}
                      maxLength={100}
                    />
                    {fieldError('address.district') ? (
                      <div className="form-error">{fieldError('address.district')}</div>
                    ) : null}
                  </div>

                  <div className={`form-group${fieldError('address.city') ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="address_city">
                      Cidade <span className="req">*</span>
                    </label>
                    <input
                      id="address_city"
                      type="text"
                      className="form-input"
                      placeholder="Cidade"
                      value={form.address.city}
                      onChange={(event) => updateAddressField('city', event.target.value)}
                      maxLength={100}
                    />
                    {fieldError('address.city') ? (
                      <div className="form-error">{fieldError('address.city')}</div>
                    ) : null}
                  </div>

                  <div className={`form-group${fieldError('address.state') ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="address_state">
                      UF <span className="req">*</span>
                    </label>
                    <input
                      id="address_state"
                      type="text"
                      className="form-input"
                      placeholder="UF"
                      value={form.address.state}
                      onChange={(event) =>
                        updateAddressField('state', event.target.value.toUpperCase().slice(0, 2))
                      }
                      maxLength={2}
                    />
                    {fieldError('address.state') ? (
                      <div className="form-error">{fieldError('address.state')}</div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {activeTab === 'contatos' ? (
          <div className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Contatos do cliente</h3>
                <p>Até 10 contatos. Registre nome, e-mail e telefone das pessoas de relacionamento.</p>
              </div>

              <div className="form-footer-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleAddContact}
                  disabled={isSaving || form.contacts.length >= 10}
                >
                  <PlusIcon className="bi" /> Adicionar contato
                </button>
              </div>
            </div>

            <div className="form-card-body">
              {fieldError('contacts') ? (
                <div className="form-error" style={{ marginBottom: 16 }}>
                  {fieldError('contacts')}
                </div>
              ) : null}

              {form.contacts.length === 0 ? (
                <div className="empty-state">
                  <h3>Nenhum contato informado</h3>
                  <p>Adicione contatos para registrar as pessoas de relacionamento com o cliente.</p>
                  <button type="button" className="btn btn-secondary" onClick={handleAddContact}>
                    <PlusIcon className="bi" /> Adicionar contato
                  </button>
                </div>
              ) : null}

              {form.contacts.map((contact, index) => (
                <div
                  key={contact.id ?? `novo-${index}`}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: 18,
                    marginTop: index === 0 ? 0 : 16,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      marginBottom: 16,
                      flexWrap: 'wrap',
                    }}
                  >
                    <strong style={{ fontSize: 14 }}>Contato {index + 1}</strong>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <label className="form-check" style={{ padding: 0 }}>
                        <input
                          type="radio"
                          name="primary_contact"
                          checked={contact.is_primary}
                          onChange={() => handleSetPrimaryContact(index)}
                        />
                        <span className="form-check-label">Contato principal</span>
                      </label>

                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => handleRemoveContact(index)}
                        disabled={isSaving}
                        title="Remover contato"
                      >
                        <TrashIcon className="bi" /> Remover
                      </button>
                    </div>
                  </div>

                  <div className="form-grid">
                    <div
                      className={`form-group${fieldError(`contacts.${index}.name`) ? ' has-error' : ''}`}
                    >
                      <label className="form-label" htmlFor={`contact_name_${index}`}>
                        Nome <span className="req">*</span>
                      </label>
                      <input
                        id={`contact_name_${index}`}
                        type="text"
                        className="form-input"
                        placeholder="Nome do contato"
                        value={contact.name}
                        onChange={(event) => updateContactField(index, 'name', event.target.value)}
                        maxLength={150}
                      />
                      {fieldError(`contacts.${index}.name`) ? (
                        <div className="form-error">{fieldError(`contacts.${index}.name`)}</div>
                      ) : null}
                    </div>

                    <div
                      className={`form-group${fieldError(`contacts.${index}.role`) ? ' has-error' : ''}`}
                    >
                      <label className="form-label" htmlFor={`contact_role_${index}`}>
                        Cargo
                      </label>
                      <input
                        id={`contact_role_${index}`}
                        type="text"
                        className="form-input"
                        placeholder="Cargo ou função (opcional)"
                        value={contact.role}
                        onChange={(event) => updateContactField(index, 'role', event.target.value)}
                        maxLength={100}
                      />
                      {fieldError(`contacts.${index}.role`) ? (
                        <div className="form-error">{fieldError(`contacts.${index}.role`)}</div>
                      ) : null}
                    </div>

                    <div
                      className={`form-group${fieldError(`contacts.${index}.email`) ? ' has-error' : ''}`}
                    >
                      <label className="form-label" htmlFor={`contact_email_${index}`}>
                        E-mail <span className="req">*</span>
                      </label>
                      <input
                        id={`contact_email_${index}`}
                        type="email"
                        className="form-input"
                        placeholder="contato@cliente.com.br"
                        value={contact.email}
                        onChange={(event) => updateContactField(index, 'email', event.target.value)}
                        maxLength={150}
                      />
                      {fieldError(`contacts.${index}.email`) ? (
                        <div className="form-error">{fieldError(`contacts.${index}.email`)}</div>
                      ) : null}
                    </div>

                    <div
                      className={`form-group${fieldError(`contacts.${index}.phone`) ? ' has-error' : ''}`}
                    >
                      <label className="form-label" htmlFor={`contact_phone_${index}`}>
                        Telefone <span className="req">*</span>
                      </label>
                      <input
                        id={`contact_phone_${index}`}
                        type="tel"
                        inputMode="numeric"
                        className="form-input"
                        placeholder="(00) 00000-0000"
                        value={contact.phone}
                        onChange={(event) =>
                          updateContactField(index, 'phone', formatPhone(event.target.value))
                        }
                      />
                      {fieldError(`contacts.${index}.phone`) ? (
                        <div className="form-error">{fieldError(`contacts.${index}.phone`)}</div>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="form-footer">
          <div className="form-footer-hint">
            Campos com <span className="req">*</span> são obrigatórios
          </div>

          <div className="form-footer-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => router.push('/clientes')}
              disabled={isSaving}
            >
              Cancelar
            </button>

            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? 'Salvando...' : isEditMode ? 'Salvar alterações' : 'Cadastrar cliente'}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
