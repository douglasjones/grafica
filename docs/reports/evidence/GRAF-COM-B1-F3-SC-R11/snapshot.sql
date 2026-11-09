SELECT 'companies', COUNT(*) FROM companies
UNION ALL SELECT 'groups_all', COUNT(*) FROM `groups`
UNION ALL SELECT 'groups_live', COUNT(*) FROM `groups` WHERE deleted_at IS NULL
UNION ALL SELECT 'users_all', COUNT(*) FROM users
UNION ALL SELECT 'users_live', COUNT(*) FROM users WHERE deleted_at IS NULL
UNION ALL SELECT 'gmp_all', COUNT(*) FROM group_module_permissions
UNION ALL SELECT 'gmp_live', COUNT(*) FROM group_module_permissions WHERE deleted_at IS NULL
UNION ALL SELECT 'customers_all', COUNT(*) FROM customers
UNION ALL SELECT 'audit_logs', COUNT(*) FROM audit_log;
