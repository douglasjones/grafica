export type CepLookupResult = {
  cep: string;
  logradouro: string;
  complemento: string;
  bairro: string;
  localidade: string;
  uf: string;
};

const onlyDigits = (value: string): string => value.replace(/\D+/g, '');

export async function lookupCep(rawCep: string): Promise<CepLookupResult | null> {
  const cep = onlyDigits(rawCep);
  if (cep.length !== 8) {
    throw new Error('Formato de CEP inválido.');
  }

  const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error('Falha ao consultar o CEP.');
  }

  const data = (await response.json()) as Partial<CepLookupResult> & { erro?: boolean };
  if (data.erro) {
    return null;
  }

  return {
    cep: data.cep || cep,
    logradouro: data.logradouro || '',
    complemento: data.complemento || '',
    bairro: data.bairro || '',
    localidade: data.localidade || '',
    uf: data.uf || '',
  };
}

