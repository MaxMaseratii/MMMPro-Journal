import re,json,io
R='/home/claude/mmmpro-journal/'
h=open(R+'admin/terminal/index.html',encoding='utf-8').read()
D=json.loads(re.search(r'<script id="data"[^>]*>(.*?)</script>',h,re.S).group(1))
def norm(s):
    s=s.lower().replace('&','and')
    s=re.sub(r'@\s*max\s*maserati|\(invite-only copy\)|maxmaserati','',s)
    s=re.sub(r'\b[0-9]\.[0-9]\b|\b3\.\.0\b','',s)
    return re.sub(r'[^a-z0-9]+','',s)
ACC={1:'open source',2:'protected',3:'invite-only'}
S={}
for l in open('scripts.txt',encoding='utf-8').read().strip().split('\n'):
    u,n,a,b,c,v,d,dl,o=l.split('|')
    S[u]={'id':u,'name':n,'access':ACC[int(a)],'boosts':int(b),'comments':int(c),'views':int(v),'published':d,'descLen':int(dl),'open':int(o),
          'url':'https://www.tradingview.com/script/'+u+'/','listed':True,'inbox':[],'bugs':[]}
for l in open('comments.txt',encoding='utf-8').read().strip().split('\n'):
    k,u,cid,user,d,t,r=l.split('|')
    S[u]['inbox'].append({'k':k,'id':cid,'by':user,'d':d,'t':t,'r':r,'chk':cid in {'15250321','15413831','13976499','13770888'}})
    if k=='bug': S[u]['bugs'].append({'d':d,'by':user,'t':t})
# manual links Whop catalogue name -> TradingView id where names differ
MAN={'MMM Pro @MaxMaserati':'kXA1vHXt','MMM PRO c: PO4 Candle Orderflow':None,'Institutional Volume Toolkit & Automatic Wick @ MaxMaserati 2.0':'q9Pan2bl',
 'Institutional Dominance & Trapped Trader @MaxMaserati 3.0':'2NTvAigH','8-Hours Overnight Volume Profile @MaxMaserati 3.0':'mpldf44v','HTF OHLC Candle + 50% @MaxMaserati 3.0':'TCfZcJGV',
 'MMM MARKET CHAOS TO CLARITY INTELLIGENCE @MaxMaserati':'DXgD7Nbl','Volumetric Price Delivery Bias Pro @MaxMaserati':'lL41k4Fq','MMM @MaxMaserati 2.0':'3n1KsAbB',
 'MMM EDGE PRO @MaxMaserati':'8ARGsOOm','MMPD @MaxMaserati 2.0':'v92IWPtc','MMM PRO: Xpander Block Orderflow @MaxMaserati':None,'MMM PRO s: PO4 Swing Orderflow':None,
 'MMM 3.0 Candle Heatmap @MaxMaserati 3.0':None,'MMPD 3.0 @MaxMaserati 3.0':None}
byn={norm(s['name']):u for u,s in S.items()}
extra=[];matched=0
for c in D['catalog']:
    nm=c['name']; u=MAN[nm] if nm in MAN else byn.get(norm(nm))
    info={'whop':'In Pro Tools today' if c['pkg'].startswith('IN PRO TOOLS') else 'Whop can attach it','call':c.get('call',''),'job':c.get('job',''),'does':c.get('does',''),
          'how':c.get('how',''),'verdict':c.get('verdict',''),'test':c.get('test') or '','code':c.get('code',''),'gen':c['gen']}
    if u and u in S and 'call' not in S[u]: S[u].update(info); S[u]['whopName']=nm; matched+=1
    else:
        x={'id':'w'+str(len(extra)),'name':nm.replace(' @MaxMaserati','').replace(' @Max Maserati',''),'access':'invite-only','boosts':None,'comments':None,'views':None,'published':'',
           'descLen':None,'open':0,'url':'','listed':False,'inbox':[],'bugs':[]}; x.update(info); x['whopName']=nm; extra.append(x)
# PUB ids from the terminal archive
pub={norm(i['title']):i.get('sid','') for i in D['indicators'] if i.get('sid')}
ALL=list(S.values())+extra
for s in ALL:
    s['pub']=pub.get(norm(s['name']),'')
    s.setdefault('whop','Not on Whop (free script)'); s.setdefault('call',''); s.setdefault('how',''); s.setdefault('verdict','NOT TESTED'); s.setdefault('test','')
    s.setdefault('code','Not read yet'); s.setdefault('job',''); s.setdefault('does',''); s.setdefault('gen','')
    s['fix']=None
def fix(key,file,ver,what,note,status):
    t=[s for s in ALL if s['id']==key or s.get('whopName')==key]; assert t,key
    t[0]['fix']={'file':file.split('/')[-1],'ver':ver,'what':what,'note':note,'status':status,'code':open(file,encoding='utf-8',newline='').read().replace('\r\n','\n')}
    t[0]['code']='FIX READY · '+ver
fix('q9Pan2bl','/home/claude/pine/Institutional_Vol_Wick_v4.pine','v4',
 ['Volume average worked out on every candle (2 compiler warnings gone)','No more divide by zero when volume is missing','Wick lines drawn only on the last candle (faster)','New alerts: new defense line, defense line broken','New how-to table on the chart'],
 'v4 · Fixed the volume average so defense levels are consistent on every candle. Removed a divide-by-zero on symbols with missing volume. Added alerts for a new defense level and for a broken defense level (closed candle only). Added a small how-to guide table you can turn off. Your saved settings stay.','Compiles: 0 errors, 0 warnings. Not run on a live chart yet.')
fix('Universal Risk Module - Entry/Stats/Risk Tables','/home/claude/pine/Universal_Risk_Module_v2.pine','v2',
 ['ATR was wrong (worked out inside an if block)','Open trades were deleted without being counted: stats lied','Stop + target on the same candle counted as a win: now a loss','"First BC" fired on every BC','Point value was stuck at $50: now follows the chart symbol','New rows: avg RR per trade and t-score','Default target is now 1:2 and max open trades is 1'],
 'v2 · Stats are now one trade at a time. Fixed the ATR stop, the trade counter and same-candle stop/target handling (now counted as a loss). Point value now follows the chart symbol (MNQ, NQ, MES, ES). Added avg RR per trade and t-score to the stats table. Default target changed to 1:2.','Compiles: 0 errors, 0 warnings. Not run on a live chart yet.')
fix('8jhumyAA','/home/claude/pine/Candle_Countdown_Timer_v13.pine','v13',
 ['Alerts fire when the warning starts (they waited for the chart candle to close)','New table size "Large"','Countdown for a timeframe smaller than the chart follows the exchange day, not the UTC clock','Table built once and reused (lighter)'],
 'v13 · Alerts now fire the moment a candle is about to close. Added a "Large" table size. The 2H, 4H and 12H countdowns now follow the exchange day when the chart timeframe is bigger than the countdown timeframe. Lighter table. Thank you to everyone who reported these.','Compiles: 0 errors, 0 warnings. Check the 2H / 4H / 12H rows against real candles before you publish.')
fix('SITF2GX1','/home/claude/uni/MMM_ONE.pine','Dec 2 build',
 ['Goal picker rebuilt from the charter test (Safest = M1 + M4 + M5)','New group 15: Referee · Talk to MMM Pro Edge (4 Log lines)'],
 'Goal presets rebuilt from the latest prop test. New "Referee" group: MMM ONE can read MMM Pro Edge on the same chart (Confirm Only or Edge First).','Delivered Dec 2. Saved settings reset when you paste it.')
fix('8ARGsOOm','/home/claude/uni/MMM_PRO_EDGE.pine','Dec 2 build',
 ['Text-only change (5 labels, 1 tooltip) so it compiles under the size limit','No logic change'],
 'Label and tooltip clean-up. No change to the strategies.','Delivered Dec 2. Under the compiled size limit.')
# bug status
for s in ALL:
    for b in s['bugs']: b['status']='Fix ready (see below)' if s['fix'] else 'Open · code not read yet'
ALL.sort(key=lambda s:(-(s['boosts'] or -1)))
out={'updated':'2026-12-03','scripts':ALL,'totals':{'listed':91,'boosts':23294,'views':551271,'comments':311,'open':123,'older':72}}
json.dump(out,open('hub.json','w',encoding='utf-8'),ensure_ascii=False)
print('scripts',len(ALL),'matched',matched,'private extra',len(extra),'fixes',sum(1 for s in ALL if s['fix']),'bytes',len(json.dumps(out)))
print('unmatched catalog:',[x['name'][:38] for x in extra][:40])
