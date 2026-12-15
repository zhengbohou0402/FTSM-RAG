"""Export only aggregate v3 metrics for offline presentation. No cloud clients."""
import json
from pathlib import Path
from statistics import mean
from math import comb

ROOT = Path(__file__).resolve().parents[1]

def read(path):
    return json.loads((ROOT/'results/v3_105'/path).read_text(encoding='utf8'))

def rows(path):
    records = read(path)['results']
    index = {r['id']: r for r in records}
    if len(index) != len(records) or len(index) != 105:
        raise ValueError(path)
    return index

def paired(x, y):
    wins = sum(x[i] and not y[i] for i in x)
    losses = sum(y[i] and not x[i] for i in x)
    n = wins + losses
    p = min(1, 2 * sum(comb(n,j) for j in range(min(wins,losses)+1))/2**n)
    return dict(wins=wins, losses=losses, p=p)

def snapshot():
    rag = rows('rag_eval_answer/rag_eval.json')
    bare = rows('no_rag_eval/no_rag_eval.json')
    ids = [i for i,z in rag.items() if not z['expected_no_answer']]
    if len(ids)!=85 or any(z['question']!=bare[i]['question'] for i,z in rag.items()):
        raise ValueError('Unpaired benchmark')
    base = {i:bare[i]['answer_hit'] for i in ids}
    full = {i:rag[i]['answer_hit'] for i in ids}
    body = {}
    for i in ids:
        answer = rag[i]['answer_full'].split('\nSources:')[0].split('\nSource reliability:')[0].lower()
        terms = rag[i]['expected_terms']
        body[i] = sum(t.lower() in answer for t in terms)>=min(2,len(terms))
    ranking = []
    for key,name in [('bm25_only','BM25'),('dense_only','Dense'),('weighted','Weighted'),('rrf','RRF'),('rerank_native','RRF + Ranker')]:
        x = rows('ablation/'+key+'/rag_eval.json')
        if any(x[i]['question']!=z['question'] for i,z in rag.items()):
            raise ValueError(key)
        ranking.append(dict(name=name,hits=sum(x[i]['source_hit'] for i in ids),
            mrr=mean(x[i]['mrr'] for i in ids), multi=mean(x[i]['mrr'] for i in ids if x[i]['category']=='multilingual'),
            latency=mean(z['retrieval_seconds'] for z in x.values())))
    cache=read('cache_eval_latency/cache_eval.json')['summary']
    return dict(ranking=ranking, sweep=read('cache_eval/threshold_sweep.json')['rows'],
        seconds=[cache[k+'_avg_seconds'] for k in ('no_cache','exact_cache','similar_cache')],
        bare=sum(base.values()), body=sum(body.values()), full=sum(full.values()),
        bodyTest=paired(body,base), fullTest=paired(full,base),
        refusals=sum(z['answer_hit'] for z in rag.values() if z['expected_no_answer']))

if __name__ == '__main__':
    dest=ROOT/'desktop/src/pages/v3-demo.json'
    dest.write_text(json.dumps(snapshot(),indent=2)+'\n',encoding='utf8')
