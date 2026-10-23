import { formatCnpj, onlyDigits } from './cnpj'

/**
 * Máscaras dos dados cadastrais brasileiros usados pelo Comercial
 * (CPF/CNPJ, telefone e CEP). O backend sempre recebe apenas dígitos.
 */

const CPF_LENGTH = 11
const CNPJ_LENGTH = 14
const PHONE_LENGTH = 11
const ZIP_CODE_LENGTH = 8

export const formatCpf = (value: string): string => {
  const digits = onlyDigits(value).slice(0, CPF_LENGTH)

  return digits
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2')
}

export const formatDocument = (value: string, personType: 'pf' | 'pj'): string =>
  personType === 'pf' ? formatCpf(value) : formatCnpj(value)

export const formatPhone = (value: string): string => {
  const digits = onlyDigits(value).slice(0, PHONE_LENGTH)

  if (digits.length <= 2) return digits
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`

  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

export const formatZipCode = (value: string): string => {
  const digits = onlyDigits(value).slice(0, ZIP_CODE_LENGTH)
  return digits.replace(/^(\d{5})(\d)/, '$1-$2')
}

export const formatDocumentByLength = (value: string): string =>
  onlyDigits(value).length > CPF_LENGTH ? formatCnpj(value) : formatCpf(value)

export { CNPJ_LENGTH, CPF_LENGTH, onlyDigits }
