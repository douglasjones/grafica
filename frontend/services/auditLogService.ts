import { api } from './api';

export interface AuditLogItem {
  id: number;
  tenant_cnpj: string;
  user_id: number;
  action: string;
  entity: string;
  entity_id: number | null;
  origin: string | null;
  created_at: string;
}

export const auditLogService = {
  async listRecent(limit = 15): Promise<AuditLogItem[]> {
    const response = await api.get<AuditLogItem[]>('/audit-log/recent', { params: { limit } });
    return response.data;
  },
};
