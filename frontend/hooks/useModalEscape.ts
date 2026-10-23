'use client'

import { useEffect, useRef } from 'react'

/**
 * Empilha o modal aberto, leva o foco **para dentro do diálogo** e devolve o
 * foco ao gatilho ao fechar.
 *
 * SPEC GRAF-UX-03-F4 (P-4.2 / §3.9.1 / CA-UX-17): a pilha tem no máximo dois
 * níveis; `Esc` fecha apenas o nível do topo e o foco retorna ao gatilho que
 * abriu aquele nível. A pilha é de módulo (e não de contexto) porque cada
 * modal pode ser montado por hosts diferentes da mesma árvore.
 */
const modalStack: symbol[] = []

/**
 * Move o foco para o diálogo do topo da pilha.
 *
 * O foco vai para o próprio diálogo (`tabIndex = -1`) e não para o primeiro
 * campo: abrir um formulário longo não deve disparar rolagem nem teclado
 * virtual, e o cabeçalho do diálogo é o ponto de partida previsível para
 * leitores de tela. Se o diálogo ainda não estiver no DOM (montagem tardia do
 * host), nada acontece — o foco continua onde estava.
 */
const focusTopDialog = (): void => {
  const dialogs = document.querySelectorAll<HTMLElement>('.modal-backdrop.show .modal')
  const dialog = dialogs[dialogs.length - 1]

  if (!dialog || dialog.contains(document.activeElement)) return

  if (dialog.tabIndex < 0) {
    dialog.tabIndex = -1
  }

  dialog.focus()
}

/**
 * Fecha o modal do topo com `Esc` e devolve o foco ao elemento que estava
 * focado quando o modal abriu.
 *
 * A escuta é feita na fase de captura (`capture: true`) para que o `Esc`
 * chegue antes dos handlers do React e para poder interromper a propagação
 * quando existir um modal empilhado.
 */
export function useModalEscape(open: boolean, onClose: () => void): void {
  const idRef = useRef<symbol>(Symbol('modal'))
  const onCloseRef = useRef(onClose)

  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return

    const id = idRef.current
    const previouslyFocused = document.activeElement as HTMLElement | null

    modalStack.push(id)

    focusTopDialog()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (modalStack[modalStack.length - 1] !== id) return

      event.preventDefault()
      event.stopPropagation()
      onCloseRef.current()
    }

    document.addEventListener('keydown', handleKeyDown, true)

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)

      const index = modalStack.lastIndexOf(id)

      if (index >= 0) {
        modalStack.splice(index, 1)
      }

      // Só devolve o foco quando o elemento ainda está na tela; se o modal foi
      // fechado porque a página mudou, o foco fica com o novo conteúdo.
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus()
      }
    }
  }, [open])
}
