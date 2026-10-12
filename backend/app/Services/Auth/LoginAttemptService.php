<?php

namespace App\Services\Auth;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Cache;

class LoginAttemptService
{
    public function ensureNotBlocked(string $email): void
    {
        if (Cache::get($this->blockedKey($email))) {
            throw new AuthorizationException(
                'Conta bloqueada por ' . (int) config('security.login_block_minutes') . ' minutos'
            );
        }
    }

    public function recordFailedAttempt(string $email): void
    {
        $attemptsKey = $this->attemptsKey($email);
        $ttl = now()->addMinutes((int) config('security.login_block_minutes'));

        Cache::add($attemptsKey, 0, $ttl);

        $attempts = (int) Cache::increment($attemptsKey);
        Cache::put($attemptsKey, $attempts, $ttl);

        if ($attempts >= (int) config('security.login_block_threshold')) {
            Cache::put(
                $this->blockedKey($email),
                true,
                $ttl
            );
        }
    }

    public function clear(string $email): void
    {
        Cache::forget($this->attemptsKey($email));
        Cache::forget($this->blockedKey($email));
    }

    private function attemptsKey(string $email): string
    {
        return 'login_attempts:' . $this->normalizeEmail($email);
    }

    private function blockedKey(string $email): string
    {
        return $this->attemptsKey($email) . ':blocked';
    }

    private function normalizeEmail(string $email): string
    {
        return mb_strtolower(trim($email));
    }
}
