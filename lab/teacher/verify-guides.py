#!/usr/bin/env python3
"""Check generated handbooks for reproducibility, structural integrity and teacher/student separation."""
from html.parser import HTMLParser
from pathlib import Path
from importlib.util import spec_from_file_location,module_from_spec
import sys,re,hashlib
sys.dont_write_bytecode=True
HERE=Path(__file__).parent
spec=spec_from_file_location('guide_builder',HERE/'build-guides.py')
mod=module_from_spec(spec);spec.loader.exec_module(mod)
class Guide(HTMLParser):
    def __init__(self):
        super().__init__();self.pages=[];self.ids=set();self.links=[];self.articles=0
        self.root={};self.math=0;self.bdi=0;self.styles=0;self.style_depth=0;self.body_text=[]
    def handle_starttag(self,t,a):
        a=dict(a)
        if t=='html':self.root=a
        if t=='section' and a.get('class')=='page':self.pages.append(a['id'])
        if 'id' in a:
            assert a['id'] not in self.ids,a['id']
            self.ids.add(a['id'])
        if t=='a':self.links.append(a['href'])
        if t=='article':self.articles+=1
        if t=='bdi':
            assert a.get('dir')=='ltr'
            self.bdi+=1
            if a.get('class')=='math':self.math+=1
        if t=='style':self.styles+=1;self.style_depth+=1
        assert t not in ['script','img','iframe','object','embed','link'],t
    def handle_endtag(self,t):
        if t=='style':self.style_depth-=1
    def handle_data(self,d):
        if self.style_depth==0:self.body_text.append(d)
for lang in ('ru','en','he'):
    for kind,make in [('guide',mod.guides),('worksheet',mod.worksheet)]:
        file=HERE/f'{kind}.{lang}.html'
        original=file.read_text(encoding='utf-8')
        assert original==make(lang),f'Stale generated file: {file.name}; regenerate and validate after content changes'
        doc=Guide();doc.feed(original)
        assert doc.root=={'lang':lang,'dir':'rtl' if lang=='he' else 'ltr'},doc.root
        assert doc.styles==1
        assert all(href[1:] in doc.ids for href in doc.links if href.startswith('#'))
        text=' '.join(doc.body_text)
        if lang!='ru':assert not re.search(r'[А-ЯЁа-яё]',text),file.name
        if kind=='guide':
            assert len(doc.pages)==18 and doc.articles==22
            assert {'foundation','foundation2','g1','g6','position','position2','transfer1','transfer2','assessment1','assessment3','capstone','rubric'}<=doc.ids
            assert doc.math>=110
        else:
            assert len(doc.pages)==1 and doc.articles==0 and doc.math==0
            assert 'teacher-key' not in original and not doc.links
            assert not any(k in text for k in ['10.050','10,050','24.986','0.1442','0,1442'])
        print(f'{file.name}: {len(doc.pages)} logical print sections, {doc.articles} activities, {doc.math} formulas, {doc.bdi} LTR islands; SHA256 {hashlib.sha256(file.read_bytes()).hexdigest()[:16]}')
print('Reproducible HTML and teacher/learner separation: OK.')
