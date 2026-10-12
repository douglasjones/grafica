export const formatCurrencyMask = (value: string) => {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(digits) / 100)
}

export const numberToCurrencyMask = (value?: number | string | null) => {
  if (value == null || value === '') return ''

  const normalized =
    typeof value === 'string'
      ? Number(value.replace(',', '.'))
      : Number(value)

  if (!Number.isFinite(normalized) || normalized <= 0) return ''

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(normalized)
}

export const parseCurrencyMask = (value: string) => {
  const digits = value.replace(/\D/g, '')
  if (!digits) return 0
  return Number(digits) / 100
}

export const computeTotalValueMask = (quantity: number, unitValue: string) => {
  const amount = quantity * parseCurrencyMask(unitValue)
  return amount > 0 ? numberToCurrencyMask(amount) : ''
}

export const describeCollaborators = (quantity: number) =>
  `${quantity} ${quantity === 1 ? 'colab.' : 'colab.'}`
