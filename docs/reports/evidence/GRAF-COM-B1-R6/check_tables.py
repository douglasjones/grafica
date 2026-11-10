#!/usr/bin/env python3
"""Verificação estrutural do contrato GRAF-COM-B1-ARQ-02 (R6).

Conta, para cada tabela Markdown do documento, quantas células cada linha tem
e compara com o cabeçalho. Uma célula faltando embaralha a leitura da tabela
inteira — é o tipo de defeito que 2.8 mil linhas de contrato escondem.

Uso:
    python3 docs/reports/evidence/GRAF-COM-B1-R6/check_tables.py [arquivo.md]

Saída: número de tabelas e de linhas divergentes (com a linha de cada uma).
Sai com código 1 se houver divergência.
"""
import re
import sys

DEFAULT = 'docs/reports/GRAF-COM-B1-ARQ-02.md'


def cells(row):
    row = row.strip()
    if row.startswith('|'):
        row = row[1:]
    if row.endswith('|'):
        row = row[:-1]
    return len(re.split(r'(?<!\\)\|', row))


def main(path):
    lines = open(path, encoding='utf-8').read().splitlines()
    tables = 0
    bad = []
    i = 0
    while i < len(lines):
        if lines[i].startswith('|'):
            j = i
            block = []
            while j < len(lines) and lines[j].startswith('|'):
                block.append((j + 1, lines[j]))
                j += 1
            if len(block) >= 2 and re.fullmatch(r'\|[\s:\-|]+\|', block[1][1].strip()):
                tables += 1
                expected = cells(block[0][1])
                for ln, txt in block:
                    if cells(txt) != expected:
                        bad.append((ln, cells(txt), expected))
            i = j
            continue
        i += 1

    print('arquivo:', path)
    print('tabelas:', tables)
    print('linhas divergentes:', len(bad))
    for ln, got, expected in bad[:20]:
        print('  linha %d: %d células (esperado %d)' % (ln, got, expected))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else DEFAULT))
