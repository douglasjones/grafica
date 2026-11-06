#!/usr/bin/env bash
# Reset dos fixtures da rodada R15 no banco isolado (gpros_r15).
# Só remove o que a própria rodada cria: perfis "R15 ..." + matriz + auditoria,
# e devolve o usuário limitado ao grupo Administrador original.
set -euo pipefail
cd "$(dirname "$0")"

PWDV=$(grep R15_MYSQL_APP_PASSWORD env.r15 | cut -d= -f2-)
mysql_r15() {
  docker exec -i -e MYSQL_PWD="$PWDV" gpros_grafica_r15_mysql \
    mysql -N -B -ugpros_r15 gpros_r15
}

# A FK users.group_id -> groups.id obriga soltar o vínculo antes de excluir.
mysql_r15 <<'SQL'
UPDATE users SET group_id = 1 WHERE id = 3;
DELETE p FROM group_module_permissions p
  JOIN `groups` g ON g.id = p.group_id
 WHERE g.name LIKE 'R15 Perfil%';
DELETE FROM audit_log
 WHERE entity IN ('group','group_permissions')
   AND entity_id IN (SELECT id FROM `groups` WHERE name LIKE 'R15 Perfil%');
DELETE FROM `groups` WHERE name LIKE 'R15 Perfil%';
SQL

mysql_r15 <<'SQL'
SELECT 'groups', id, company_id, name FROM `groups` ORDER BY id;
SELECT 'perms', group_id, COUNT(*) FROM group_module_permissions
 WHERE deleted_at IS NULL GROUP BY group_id;
SELECT 'trashed', COUNT(*) FROM group_module_permissions WHERE deleted_at IS NOT NULL;
SELECT 'user3', group_id FROM users WHERE id = 3;
SELECT 'audit', COUNT(*) FROM audit_log;
SQL
