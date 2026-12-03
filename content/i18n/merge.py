"""Merge translation batches into hr.json and de.json.

Each batch in batches/ is {"ids": {"<todo id>": [hr, de]}, "extra": {"<English>": [hr, de]}}.
Ids refer to todo-v1.json. Run from anywhere: python3 content/i18n/merge.py
"""
import json, glob, os, re

here = os.path.dirname(os.path.abspath(__file__))
todo = {str(o['i']): o['k'] for o in json.load(open(os.path.join(here, 'todo-v1.json')))}
out = {'hr': {}, 'de': {}}
problems = []
for f in sorted(glob.glob(os.path.join(here, 'batches', '*.json'))):
    b = json.load(open(f))
    pairs = [(todo[i], v) for i, v in b.get('ids', {}).items()] + list(b.get('extra', {}).items())
    for en, (hr, de) in pairs:
        tok = sorted(re.findall(r'</?\d+/?>', en))
        for lang, t in (('hr', hr), ('de', de)):
            if sorted(re.findall(r'</?\d+/?>', t)) != tok:
                problems.append(f'{os.path.basename(f)} {lang}: tags differ in "{en[:60]}"')
            out[lang][en] = t
for lang in out:
    json.dump(out[lang], open(os.path.join(here, lang + '.json'), 'w'), ensure_ascii=False, indent=0, sort_keys=True)
print('hr', len(out['hr']), 'de', len(out['de']))
for p in problems:
    print('CHECK', p)
