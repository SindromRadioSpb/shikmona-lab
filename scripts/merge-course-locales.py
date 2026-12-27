"""Merge reviewed translation lanes deterministically; refuse conflicting values.
Existing 0.8.1 keys have precedence until an editorial decision explicitly adjudicates a conflict.
This produces a report before modifying any dictionaries. Usage: --apply after review.
"""
import argparse, json, re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]/'lab'
parser=argparse.ArgumentParser()
parser.add_argument('--apply',action='store_true')
parser.add_argument('--resolve',type=Path,help='JSON object {en:{key:value},he:{key:value}} containing reviewed conflicting keys')
args=parser.parse_args()
def read(p):
    d=json.loads(p.read_text('utf8'))
    assert isinstance(d, dict) and all(isinstance(k,str) and isinstance(v,str) and v.strip() for k,v in d.items()),p
    return d
res=json.loads(args.resolve.read_text('utf8')) if args.resolve else {}
merged={};conflicts={};added={}
for lang in ['en','he']:
    main=ROOT/f'{lang}.json'
    base=read(main); result=dict(base); conf={}; new=0
    lanes=sorted(ROOT.glob(f'locale-*.{lang}.json'))
    for lane in lanes:
        for key,value in read(lane).items():
            if key in result and result[key]!=value:
                conf.setdefault(key,{'existing':result[key],'proposals':{}})['proposals'][lane.name]=value
            elif key not in result:
                result[key]=value;new+=1
    for key,c in conf.items():
        if key in res.get(lang,{}):
            value=res[lang][key]
            assert isinstance(value,str) and value.strip()
            result[key]=value
    conflicts[lang]={k:v for k,v in conf.items() if k not in res.get(lang,{})}
    added[lang]=new
    merged[lang]=result
report={'new_keys':added,'unresolved_conflicts':conflicts,'totals':{k:len(v) for k,v in merged.items()},'missing_he':sorted(merged['en'].keys()-merged['he'].keys()),'missing_en':sorted(merged['he'].keys()-merged['en'].keys())}
print(json.dumps(report,ensure_ascii=False,indent=2))
if args.apply:
    if any(conflicts.values()) or report['missing_he'] or report['missing_en']:
        raise SystemExit('Review and resolve language conflicts and key parity first.')
    for lang in ['en','he']:
        (ROOT/f'{lang}.json').write_text(json.dumps(merged[lang],ensure_ascii=False,indent=1)+'\n','utf8')
