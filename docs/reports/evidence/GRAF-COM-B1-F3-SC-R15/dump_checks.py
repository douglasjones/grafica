"""Despeja as asserções por cenário do r15-qa.json (para citar no relatório)."""
import json
import sys

path = sys.argv[1] if len(sys.argv) > 1 else 'evidence/r15-qa.json'
data = json.load(open(path))
keys = sys.argv[2].split(',') if len(sys.argv) > 2 else list(data['checks'].keys())

for key in keys:
    check = data['checks'][key]
    print('== {} {} | passed={} blockedBy={}'.format(key, check['title'], check['passed'], check.get('blockedBy')))
    for item in check['assertions']:
        print('   [{}] {} -> {} (esperado {})'.format(
            'ok' if item['ok'] else 'XX', item['label'],
            json.dumps(item['actual'], ensure_ascii=False),
            json.dumps(item['expected'], ensure_ascii=False)))
    for note in check.get('notes') or []:
        print('   nota:', note)
    print('')
