/**
 * Mensagem de retorno entre navegações (SPEC GRAF-ESTAB-01 §5).
 *
 * O aviso precisa sobreviver ao redirecionamento que acontece depois de salvar
 * um registro (ou de a sessão ser encerrada). Guardar o texto em
 * `sessionStorage` e consumi-lo na tela de destino mantém a confirmação visível
 * até o usuário fechá-la — sem `setTimeout` que apagava o aviso antes da leitura.
 *
 * Cada escopo usa uma chave própria para que um aviso de sessão expirada nunca
 * apareça como confirmação de cadastro (e vice-versa).
 */
export type FlashScope = 'app' | 'auth';

const FLASH_KEYS: Record<FlashScope, string> = {
  app: 'gpros_flash_message',
  auth: 'gpros_auth_flash',
};

type FlashPayload = { message: string };

export function setFlashMessage(message: string, scope: FlashScope = 'app'): void {
  if (typeof window === 'undefined' || !message) return;

  try {
    const payload: FlashPayload = { message };
    window.sessionStorage.setItem(FLASH_KEYS[scope], JSON.stringify(payload));
  } catch {
    // sessionStorage indisponível (modo privado/cota cheia): o aviso é perdido,
    // mas o fluxo que o originou não deve falhar por causa disso.
  }
}

/**
 * Lê e remove o aviso. O consumo é único: um recarregamento da tela de destino
 * não repete a mensagem.
 */
export function consumeFlashMessage(scope: FlashScope = 'app'): string | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.sessionStorage.getItem(FLASH_KEYS[scope]);
    if (!raw) return null;

    window.sessionStorage.removeItem(FLASH_KEYS[scope]);
    const parsed = JSON.parse(raw) as FlashPayload | null;
    return typeof parsed?.message === 'string' && parsed.message ? parsed.message : null;
  } catch {
    return null;
  }
}
