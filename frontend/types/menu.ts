export interface MenuItem {
  id: number
  name: string
  slug: string
  route: string | null
  icon: string | null
  children: MenuItem[]
}
