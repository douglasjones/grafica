<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

$rows = func02_sql(
    'SELECT
        (SELECT COUNT(*) FROM companies) AS companies,
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM `groups`) AS groups_total,
        (SELECT COUNT(*) FROM user_company_access) AS user_company_access,
        (SELECT COUNT(*) FROM catalog_items) AS catalog_items,
        (SELECT COUNT(*) FROM quote_item_configurations) AS configurations,
        (SELECT COUNT(*) FROM quote_item_configuration_choices) AS choices,
        (SELECT COUNT(*) FROM technical_sheets) AS technical_sheets,
        (SELECT COUNT(*) FROM technical_sheet_versions) AS versions,
        (SELECT COUNT(*) FROM audit_log) AS audit_log,
        (SELECT COUNT(*) FROM personal_access_tokens) AS tokens,
        (SELECT MAX(id) FROM companies) AS max_company_id'
);

fwrite(STDOUT, '[verify] ' . json_encode($rows[0] ?? [], JSON_UNESCAPED_UNICODE) . "\n");
