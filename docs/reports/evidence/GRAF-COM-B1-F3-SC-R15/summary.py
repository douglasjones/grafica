import json
import sys
from collections import Counter

path = sys.argv[1] if len(sys.argv) > 1 else 'evidence/r15-qa.json'
data = json.load(open(path))
checks = data['checks']


print('summary:', data['summary'])
print('profile:', data['profileId'], 'modules:', data['moduleCount'], 'rows:', data['matrixRowCount'])
print('defects:', [item['id'] for item in data['defects']])
print('observations:', [item['id'] for item in data['observations']])
print('console errors:', len(data['consoleErrors']))
for item in data['consoleErrors']:
    print('  -', item['text'][:130].replace('\n', ' '))
print('http errors:', len(data['httpErrors']))
for kind, count in Counter('{} {} {}'.format(item['status'], item['step'], item['url'].split('?')[0])
                           for item in data['httpErrors']).items():
    print('  {}x {}'.format(count, kind))
print('writes:', len(data['writes']))
print('writes by route:', Counter('{} {}'.format(item['method'], item['url'].split('?')[0]) for item in data['writes']))
print('screenshots:', len(data['screenshots']))
for shot in data['screenshots']:
    print('  -', shot)

print('')
print('CHECKS')
for key, check in checks.items():
    failed = [item['label'] for item in check['assertions'] if not item['ok']]
    print('  {:<9} {:<10} {:<56} {}/{}'.format(
        'APROVADO' if check['passed'] else 'NAO OK', key, check['title'][:56],
        len(check['assertions']) - len(failed), len(check['assertions'])))
    if check.get('blockedBy'):
        print('      bloqueado por:', check['blockedBy'])
    for label in failed:
        print('      FALHOU:', label)

for group, label in (('defects', 'DEFEITOS DE PRODUTO'), ('observations', 'OBSERVACOES (nao bloqueiam)')):
    print('')
    print('{}: {}'.format(label, len(data[group])))
    for item in data[group]:
        print('  {} {}'.format(item['id'], item['title']))
        print('    esperado:', json.dumps(item['expected'], ensure_ascii=False))
        print('    obtido:  ', json.dumps(item['observed'], ensure_ascii=False))
        if item.get('note'):
            print('    nota:    ', item['note'])

