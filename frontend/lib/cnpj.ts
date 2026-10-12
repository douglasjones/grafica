const CNPJ_LENGTH = 14

export const onlyDigits = (value: string): string => value.replace(/\D/g, '')

export const formatCnpj = (value: string): string => {
  const digits = onlyDigits(value).slice(0, CNPJ_LENGTH)

  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

export const isValidCnpj = (value: string): boolean => {
  const cnpj = onlyDigits(value)

  if (!/^\d{14}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) {
    return false
  }

  const calculateDigit = (raw: string, weights: number[]) => {
    const sum = weights.reduce((total, weight, index) => total + Number(raw[index]) * weight, 0)
    const rest = sum % 11

    return rest < 2 ? 0 : 11 - rest
  }

  const base = cnpj.slice(0, 12)
  const digit1 = calculateDigit(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  const digit2 = calculateDigit(`${base}${digit1}`, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])

  return cnpj === `${base}${digit1}${digit2}`
}
