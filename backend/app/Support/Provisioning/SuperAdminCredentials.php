<?php

namespace App\Support\Provisioning;

use RuntimeException;

/**
 * G-3 / ERR-01 `DG-02` + `I-7` — leitura da senha inicial do ator de plataforma.
 *
 * Canais aprovados pelo contrato (os **únicos**, e ambos sem expor o segredo na
 * linha de comando, que fica visível em `ps` e no histórico do shell):
 *
 *  - `--password-file`: arquivo com modo **0600** e caminho **fora** do
 *    repositório (`I-7` — nenhum segredo versionado);
 *  - `--password-stdin`: leitura de um pipe (`stdin`), sem arquivo.
 *
 * Não existe geração automática de senha nesta fase (`DG-02` não autoriza) e o
 * valor lido nunca é impresso, registrado em `audit_log` ou devolvido em
 * mensagem de erro: as exceções citam apenas **caminho** e **modo**, jamais o
 * conteúdo.
 */
final class SuperAdminCredentials
{
    /**
     * Comprimento mínimo da senha inicial.
     *
     * Não é regra nova: é a regra vigente do produto para senha de usuário
     * (`App\Modules\Auth\Requests\ChangePasswordRequest` — `min:8`), aplicada
     * aqui para que o comando não crie um ator de plataforma abaixo do padrão
     * já exigido na troca de senha.
     */
    public const MIN_LENGTH = 8;

    /** Modo obrigatório do arquivo de senha (`I-7`). */
    public const REQUIRED_FILE_MODE = 0o600;

    private function __construct()
    {
    }

    /**
     * Lê a senha de um arquivo, exigindo modo 0600 e caminho fora do repositório.
     *
     * @throws RuntimeException quando o caminho, o modo ou o conteúdo não são aceitos
     */
    public static function fromFile(string $path, string $repositoryRoot): string
    {
        $absolute = self::absolutePath($path);
        $root = rtrim(self::absolutePath($repositoryRoot), '/');

        if (self::isInsideRepository($absolute, $root)) {
            throw new RuntimeException(sprintf(
                'O arquivo de senha não pode estar dentro do repositório (I-7). Informe um caminho fora de %s; recebido: %s',
                $root,
                $absolute
            ));
        }

        if (! is_file($absolute) || ! is_readable($absolute)) {
            throw new RuntimeException(sprintf('Arquivo de senha ausente ou ilegível: %s', $absolute));
        }

        $mode = fileperms($absolute);

        if ($mode === false || ($mode & 0o777) !== self::REQUIRED_FILE_MODE) {
            throw new RuntimeException(sprintf(
                'O arquivo de senha deve ter modo 0600 (encontrado: %s). Ajuste com `chmod 600` e repita: %s',
                $mode === false ? 'desconhecido' : substr(sprintf('%o', $mode & 0o777), -4),
                $absolute
            ));
        }

        $contents = file_get_contents($absolute);

        if ($contents === false) {
            throw new RuntimeException(sprintf('Não foi possível ler o arquivo de senha: %s', $absolute));
        }

        return self::normalize($contents);
    }

    /**
     * Lê a senha de um stream (pipe `--password-stdin`).
     *
     * @param  resource  $stream
     *
     * @throws RuntimeException quando o stream não é legível ou o conteúdo não é aceito
     */
    public static function fromStream($stream): string
    {
        if (! is_resource($stream)) {
            throw new RuntimeException('STDIN indisponível: use `--password-stdin` apenas com um pipe.');
        }

        $contents = stream_get_contents($stream);

        if ($contents === false) {
            throw new RuntimeException('Não foi possível ler a senha do STDIN.');
        }

        return self::normalize($contents);
    }

    /**
     * Remove **apenas** o terminador de linha da leitura (arquivo/pipe costumam
     * terminar em `\n`) e valida o mínimo. Espaços internos são preservados:
     * senha não é `trim` de campo de formulário.
     *
     * @throws RuntimeException quando a senha está vazia ou abaixo do mínimo
     */
    public static function normalize(string $raw): string
    {
        $password = rtrim($raw, "\r\n");

        if (trim($password) === '') {
            throw new RuntimeException('Senha inicial vazia: informe --password-file ou --password-stdin com conteúdo.');
        }

        if (mb_strlen($password) < self::MIN_LENGTH) {
            throw new RuntimeException(sprintf(
                'Senha inicial curta: mínimo de %d caracteres (regra vigente de ChangePasswordRequest).',
                self::MIN_LENGTH
            ));
        }

        return $password;
    }

    /**
     * Normaliza o caminho recebido para comparação (sem resolver symlink, para
     * que a mensagem de erro cite exatamente o que o operador informou).
     */
    private static function absolutePath(string $path): string
    {
        $path = trim($path);

        if ($path === '') {
            return '';
        }

        if (str_starts_with($path, '/')) {
            return $path;
        }

        return getcwd() . '/' . $path;
    }

    /**
     * `I-7` — o caminho informado está dentro da árvore do repositório?
     */
    private static function isInsideRepository(string $absolute, string $repositoryRoot): bool
    {
        if ($absolute === '' || $repositoryRoot === '' || $repositoryRoot === '/') {
            return false;
        }

        $normalized = self::collapse($absolute);
        $root = self::collapse($repositoryRoot);

        return $normalized === $root || str_starts_with($normalized . '/', $root . '/');
    }

    /**
     * Colapsa `..`/`.` e barras duplicadas sem tocar no filesystem.
     */
    private static function collapse(string $path): string
    {
        $segments = [];

        foreach (explode('/', $path) as $segment) {
            if ($segment === '' || $segment === '.') {
                continue;
            }

            if ($segment === '..') {
                array_pop($segments);

                continue;
            }

            $segments[] = $segment;
        }

        return '/' . implode('/', $segments);
    }
}
