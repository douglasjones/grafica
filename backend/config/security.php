<?php

return [
    'login_rate_limit_per_minute' => (int) env('SECURITY_LOGIN_RATE_LIMIT_PER_MINUTE', 5),
    'login_block_threshold' => (int) env('SECURITY_LOGIN_BLOCK_THRESHOLD', 10),
    'login_block_minutes' => (int) env('SECURITY_LOGIN_BLOCK_MINUTES', 15),
    'force_https' => (bool) env('SECURITY_FORCE_HTTPS', false),
];
