export type ProposalBuilderItem = {
  tempKey: string
  id?: number
  service_id: number | null
  service_name: string
  quantity: number
  unit_value: string
  total_value: string
  notes: string
  manual_total_override?: boolean
}
