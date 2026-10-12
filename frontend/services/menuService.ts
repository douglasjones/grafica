import api from './api'
import { MenuItem } from '../types/menu'

export const menuService = {
  async getMenu(): Promise<MenuItem[]> {
    const response = await api.get('/me/modules')
    return response.data.data
  },
}

export default menuService
