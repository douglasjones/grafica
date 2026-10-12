import { api } from './api';

// Interfaces para os dados do usuário
export interface User {
  pk: number;
  ds_usuario: string;
  ds_login: string;
  ic_status: number;
  grupos_pk?: number | null;
  ds_grupo?: string | null;
}

// Usado para buscar dados para o formulário de edição
export interface UserFormData extends Omit<User, 'pk'> {
  ds_cel?: string;
  grupos_pk?: number | null;
}

// Usado para enviar dados para criar/atualizar
export interface UserPayload {
  ds_usuario: string;
  ds_login: string;
  ds_senha?: string; // Senha é opcional na atualização
  ds_cel?: string;
  ic_status: number;
  grupos_pk: number;
}

type ApiUserItem = {
  id: number;
  name: string;
  email: string;
  cellphone?: string | null;
  role: string;
  status: string;
  group_id?: number | null;
  group_name?: string | null;
  temporary_credentials?: {
    email: string;
    password: string;
  } | null;
  must_change_password?: boolean;
};

const mapApiUserToLegacy = (user: ApiUserItem): User => ({
  pk: user.id,
  ds_usuario: user.name,
  ds_login: user.email,
  ic_status: user.status === 'active' ? 1 : 0,
  grupos_pk: user.group_id ?? null,
  ds_grupo: user.group_name ?? null,
});

const mapApiUserToLegacyForm = (user: ApiUserItem): UserFormData => ({
  ds_usuario: user.name,
  ds_login: user.email,
  ds_cel: user.cellphone ?? '',
  ic_status: user.status === 'active' ? 1 : 0,
  grupos_pk: user.group_id ?? null,
  ds_grupo: user.group_name ?? null,
});

const mapLegacyPayloadToApi = (data: UserPayload) => ({
  name: data.ds_usuario,
  email: data.ds_login,
  cellphone: data.ds_cel || null,
  password: data.ds_senha,
  group_id: data.grupos_pk,
  status: data.ic_status === 1 ? 'active' : 'inactive',
});

class UserService {
  async getUsers(): Promise<User[]> {
    try {
      const response = await api.get<{ data: ApiUserItem[] }>('/users');
      return Array.isArray(response.data?.data) ? response.data.data.map(mapApiUserToLegacy) : [];
    } catch (error) {
      console.error('Failed to fetch users:', error);
      return [];
    }
  }

  async getUserById(id: number): Promise<UserFormData> {
    try {
      const response = await api.get<{ data: ApiUserItem }>(`/users/${id}`);
      return mapApiUserToLegacyForm(response.data.data);
    } catch (error) {
      console.error(`Failed to fetch user ${id}:`, error);
      throw error;
    }
  }

  async createUser(data: UserPayload): Promise<any> {
    try {
      const response = await api.post('/users', mapLegacyPayloadToApi(data));
      return response.data;
    } catch (error) {
      console.error('Failed to create user:', error);
      throw error;
    }
  }

  async updateUser(id: number, data: UserPayload): Promise<any> {
    try {
      const response = await api.put(`/users/${id}`, mapLegacyPayloadToApi(data));
      return response.data;
    } catch (error) {
      console.error(`Failed to update user ${id}:`, error);
      throw error;
    }
  }

  async deleteUser(id: number): Promise<void> {
    try {
      await api.delete(`/users/${id}`);
    } catch (error) {
      console.error(`Failed to delete user ${id}:`, error);
      throw error;
    }
  }

  async resetPassword(id: number): Promise<{ data: ApiUserItem }> {
    try {
      const response = await api.post<{ data: ApiUserItem }>(`/users/${id}/reset-password`);
      return response.data;
    } catch (error) {
      console.error(`Failed to reset password for user ${id}:`, error);
      throw error;
    }
  }
}

export const userService = new UserService();
