UPDATE usuarios u
INNER JOIN companies c ON c.cnpj = u.cnpj_cpf_contas_clientes
SET u.company_id = c.id
WHERE u.company_id IS NULL;

UPDATE grupos g
INNER JOIN companies c ON c.cnpj = g.cnpj_cpf_contas_clientes
SET g.company_id = c.id
WHERE g.company_id IS NULL;

UPDATE grupo_modulos_permissoes gmp
INNER JOIN grupos g ON g.pk = gmp.grupo_pk
SET gmp.company_id = g.company_id
WHERE gmp.company_id IS NULL
  AND g.company_id IS NOT NULL;

INSERT INTO user_company_access (user_id, company_id, role_id, status)
SELECT u.pk, u.company_id, 1, 1
FROM usuarios u
LEFT JOIN user_company_access uca
    ON uca.user_id = u.pk
   AND uca.company_id = u.company_id
WHERE u.company_id IS NOT NULL
  AND uca.user_id IS NULL;
