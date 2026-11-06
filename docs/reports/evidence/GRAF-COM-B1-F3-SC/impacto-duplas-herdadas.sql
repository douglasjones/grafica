SELECT m_child.slug AS escopo_revogado, m_parent.slug AS pai_herdado, COUNT(*) AS duplas
FROM group_module_permissions gmp_child
JOIN modules m_child ON m_child.id = gmp_child.module_id
JOIN modules m_parent ON m_parent.id = m_child.parent_id
JOIN group_module_permissions gmp_parent
  ON gmp_parent.group_id = gmp_child.group_id
 AND gmp_parent.company_id = gmp_child.company_id
 AND gmp_parent.module_id = m_parent.id
 AND gmp_parent.deleted_at IS NULL
WHERE gmp_child.deleted_at IS NOT NULL
  AND (gmp_parent.can_view = 1 OR gmp_parent.can_create = 1 OR gmp_parent.can_update = 1 OR gmp_parent.can_delete = 1)
GROUP BY 1, 2;
Resultado (dev, 2026-11-05): 0 linhas — nenhuma dupla grupo/escopo revogado depende hoje da heranca do pai.
