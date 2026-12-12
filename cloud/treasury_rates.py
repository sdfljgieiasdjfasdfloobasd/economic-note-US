"""Daily nominal Treasury constant maturities and same-date curve arithmetic."""
import csv, io, json
from datetime import date
from decimal import Decimal
import expansion as e
YEARS=(1,2,5,7,10,30)
CODES=[f'DGS{n}' for n in YEARS]
URL='https://fred.stlouisfed.org/graph/fredgraph.csv?id='+ '%2C'.join(CODES)
PAIRS=((1,2),(2,5),(5,10),(10,30),(2,10),(5,30))
FLIES=((2,5,10),(5,10,30))
def specs():
    for n in YEARS:yield f'ust:yield:{n}',f'米国債{n}年金利','%',{n:1},f'DGS{n}'
    for a,b in PAIRS:yield f'ust:spread:{a}-{b}',f'米国債カーブ {a}–{b}年','bp',{a:-100,b:100},f'(DGS{b} − DGS{a}) × 100'
    for a,b,c in FLIES:yield f'ust:fly:{a}-{b}-{c}',f'米国債バタフライ {a}–{b}–{c}年','bp',{a:-100,b:200,c:-100},f'(2 × DGS{b} − DGS{a} − DGS{c}) × 100'
def parse(blob):
    reader=csv.DictReader(io.StringIO(blob.decode('utf-8-sig')))
    if not set(CODES).issubset(reader.fieldnames or []):raise ValueError('国債金利CSVの6年限を確認できません')
    dates={}
    for row in reader:
        day=row.get('observation_date',row.get('DATE'));date.fromisoformat(day)
        if day in dates:raise ValueError('国債金利の観測日が重複しています')
        values={}
        for n in YEARS:
            raw=row[f'DGS{n}'].strip();v=e.dec(raw)
            if raw not in ('','.','NA') and v is None:raise ValueError('国債金利に不正な数値があります')
            values[n]=Decimal(v) if v is not None else None
        dates[day]=values
    result=[]
    for sid,label,unit,weights,formula in specs():
        obs=[]
        for day,values in sorted(dates.items()):
            value=sum((values[n]*w for n,w in weights.items()),Decimal(0)) if all(values[n] is not None for n in weights) else None
            obs.append(e.obs(day,value,'published' if unit=='%' else 'calculated'))
        if not any(r['value'] is not None for r in obs):raise ValueError('有効な国債金利がありません: '+sid)
        result.append(dict(id=sid,label=label,page='analysis',category='共通比較・米国債',publicationId='us-treasury',publicationLabel='FRB H.15 / 米国債金利・カーブ・バタフライ',provider='Board of Governors of the Federal Reserve System / FRED',frequency='Daily',seasonal='NSA' if unit=='%' else '非該当',unit=unit,sourceMetric='金利' if unit=='%' else '金利差',source='https://www.federalreserve.gov/releases/h15/',download=URL,sourceSeriesCodes=[f'DGS{n}' for n in weights],definition=f'米国名目国債の固定年限利回り（個別債券の価格・実質金利・政策金利予想ではありません）。計算式: {formula}。1bp=0.01パーセントポイント。同一日の観測値だけで計算し、欠損日は補完しません。30年系列の2002年2月〜2006年2月の中断も空欄。バタフライは中間年限2倍から両端を引く単純金利差で、DV01中立の取引損益ではありません。',attribution='Source: Board of Governors of the Federal Reserve System, H.15, via FRED. Public Domain: Citation Requested. '+ ' '.join('https://fred.stlouisfed.org/series/DGS'+str(n) for n in weights)+'. Calculations by this site: '+formula,observations=obs))
    return result

def update():
    try:
        result=parse(e.get(URL))
        # Validate all six inputs before saving any output; truncated responses must not erase history.
        for s in result:
            p=e.SERIES/e.key(s['id'])
            if p.exists():
                old=json.loads(p.read_text());prior={r['date'] for r in old['observations'] if r['value'] is not None};fresh={r['date'] for r in s['observations'] if r['value'] is not None}
                if not prior.issubset(fresh):raise ValueError('取得履歴が短くなったため保存値を保持します')
        return [e.save(s) for s in result]
    except Exception as error:
        return [e.failure(sid,label,'analysis','共通比較・米国債','https://www.federalreserve.gov/releases/h15/',error,'Board of Governors of the Federal Reserve System / FRED') for sid,label,*_ in specs()]
