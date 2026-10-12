export const alertMessages = {
  login: {
    passwordChangeRequired: {
      title: 'Altere sua senha',
      message: 'Senha temporária detectada. Redirecionando.',
    },
    invalidCredentials: {
      title: 'Credenciais inválidas',
      message: 'Login ou senha não reconhecidos.',
    },
  },
  changePassword: {
    sessionInvalid: {
      title: 'Sessão inválida',
      message: 'Sessão expirada ou inválida.',
    },
    userIdMissing: {
      title: 'Erro',
      message: 'ID do usuário não encontrado.',
    },
    mismatch: {
      title: 'Atenção',
      message: 'As senhas não conferem.',
    },
    minLength: {
      title: 'Atenção',
      message: 'Mínimo de 6 caracteres.',
    },
    success: {
      title: 'Sucesso',
      message: 'Senha alterada. Redirecionando.',
    },
    saveError: {
      title: 'Erro',
      message: 'Erro ao alterar a senha.',
    },
  },
  users: {
    loadError: {
      title: 'Erro',
      message: 'Não foi possível carregar o usuário.',
    },
    deleteError: {
      title: 'Erro',
      message: 'Não foi possível excluir o usuário.',
    },
    saveError: {
      title: 'Erro',
      message: 'Erro ao salvar usuário.',
    },
    saveSuccess: (isEditMode: boolean) => ({
      title: 'Sucesso',
      message: `Usuário ${isEditMode ? 'atualizado' : 'criado'}.`,
    }),
  },
  profiles: {
    loadError: {
      title: 'Erro',
      message: 'Não foi possível carregar o perfil.',
    },
    deleteError: {
      title: 'Erro',
      message: 'Não foi possível excluir o perfil.',
    },
    saveError: {
      title: 'Erro',
      message: 'Erro ao salvar perfil.',
    },
    saveSuccess: (isEditMode: boolean) => ({
      title: 'Sucesso',
      message: `Perfil ${isEditMode ? 'atualizado' : 'criado'}.`,
    }),
  },
};
