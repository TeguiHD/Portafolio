# ¿La llegada calculada de la onda S calza con la que midieron las estaciones? Meta (planes/lo-descartado.md): error mediano <= 2 s.
import glob,re,sys,numpy as np,xml.etree.ElementTree as E,datetime as D
sys.path.insert(0,'/p2')
import importlib.util
src=open('/p2/p2lib.py',encoding='utf8').read(); i=src.index('class Viaje'); j=src.index('def intensidad'); ns={'np':np}; exec(src[i:j],ns); V=ns['Viaje']('/p2/tablas.npz')
q='{http://quakeml.org/xmlns/bed/1.2}'; t=lambda s:D.datetime.fromisoformat(s.replace('Z','')[:26]).timestamp(); F=[]; SP=[]
for f in sorted(glob.glob('/p2/fases/*.xml')):
    ev=E.parse(f).getroot().find('.//'+q+'event'); pick={p.get('publicID'):p for p in ev.iter(q+'pick')}
    pref=(ev.findtext(q+'preferredOriginID') or '').strip(); os_=[o for o in ev.iter(q+'origin')]; o=next((x for x in os_ if x.get('publicID')==pref),os_[0]); t0=t(o.find(q+'time').findtext(q+'value')); h=float(o.find(q+'depth').findtext(q+'value'))/1000; por={}
    for a in o.iter(q+'arrival'):
        fa=(a.findtext(q+'phase') or '').strip(); d=a.findtext(q+'distance'); p=pick.get((a.findtext(q+'pickID') or '').strip())
        if not d or p is None or float(d)*111.195>1000 or fa[:1] not in 'PS' or fa not in('P','Pg','Pn','Pb','S','Sg','Sn','Sb'): continue
        w=p.find(q+'waveformID'); k=(w.get('networkCode'),w.get('stationCode')); por.setdefault(k,{})[fa[0]]=(t(p.find(q+'time').findtext(q+'value'))-t0,float(d)*111.195)
    for k,x in por.items():
        for o_ in x: F.append((o_=='S',x[o_][1],x[o_][0],float(V.t(o_,h,x[o_][1]))))
        if 'P' in x and 'S' in x: SP.append((x['S'][1],x['S'][0]-x['P'][0],float(V.t('S',h,x['S'][1])-V.t('P',h,x['P'][1]))))
SP=np.array(SP); e=np.abs(SP[:,2]-SP[:,1]); print('S menos P: n',len(SP),'mediano',round(float(np.median(e)),2),'p90',round(float(np.percentile(e,90)),1))
T=np.array(F); e=np.abs(T[T[:,0]==0][:,3]-T[T[:,0]==0][:,2]); print('P: n',len(e),'mediano',round(float(np.median(e)),2),'p90',round(float(np.percentile(e,90)),1))
F=[(0,)+x[1:] for x in F if x[0]]
F=np.array(F); e=F[:,3]-F[:,2]
print('llegadas S medidas',len(F)); print('error mediano',round(float(np.median(np.abs(e))),2),'s; sesgo',round(float(np.median(e)),2),'; 90 % bajo',round(float(np.percentile(np.abs(e),90)),1))
for a,b in((0,100),(100,200),(200,400),(400,1000)):
    m=(F[:,1]>=a)&(F[:,1]<b)
    if m.any(): print(a,b,'km',int(m.sum()),'mediano',round(float(np.median(np.abs(e[m]))),2),'p90',round(float(np.percentile(np.abs(e[m]),90)),1))
