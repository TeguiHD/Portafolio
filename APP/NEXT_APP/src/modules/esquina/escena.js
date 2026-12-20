// Una esquina de Chile · devnico.cl
// Y es la altura, la vereda está en cero. Las fachadas locales miran a +Z.
export function crearEsquina(lienzo,op){
  let {ancho:W,alto:H,dpr,noche,tema,temporada}=op
  const {modesto,alPerder}=op
  const gl=lienzo.getContext('webgl2',{alpha:true,antialias:!modesto,preserveDrawingBuffer:true})
  if(!gl)throw Error('Esta maqueta necesita WebGL2')

  const {sin,cos,PI,max,min,abs,ceil,floor} = Math, T = 2*PI
  let seed = 815
  function rnd(){ seed = Math.imul(1664525,seed)+1013904223 >>> 0; return seed / 4294967296 }
  const add = (a,b,t=1) => [a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t]
  const sub = (a,b) => add(a,b,-1)
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const mul = (a,t) => [a[0]*t,a[1]*t,a[2]*t]
  const largo = a => Math.sqrt(dot(a,a))
  const unit = a => mul(a,1/largo(a))
  const mix = (a,b,t) => add(a,sub(b,a),t)
  const rgb = c => [(c>>16)/255,(c>>8&255)/255,(c&255)/255]

  // Cuanto más apaisado, más baja la vista para dar espacio a las fachadas.
  const az=43*PI/180, R=[cos(az),0,-sin(az)]
  let V,U
  const sol = unit([-.66,1,.69])
  const cero=[0,0,0], X=[1,0,0], Y=[0,1,0], Z=[0,0,1]
  let origen=cero, ex=X, ey=Y, ez=Z
  function dir([x,y,z]){
    return [x*ex[0]+y*ey[0]+z*ez[0],x*ex[1]+y*ey[1]+z*ez[1],x*ex[2]+y*ey[2]+z*ez[2]]
  }
  function pos(p){ return add(origen,dir(p)) }
  function local(o,i,j,k,fn){
    const previo = [origen,ex,ey,ez]
    ;[origen,ex,ey,ez]=[pos(o),dir(i),dir(j),dir(k)]
    fn()
    ;[origen,ex,ey,ez]=previo
  }
  function girar(x,y,z,a,fn){ local([x,y,z],[cos(a),0,-sin(a)],Y,[sin(a),0,cos(a)],fn) }

  // Los tres lotes comparten 13 flotantes por vértice. En los dos de efectos,
  // las coordenadas locales del decal ocupan el lugar de la normal.
  let solidos=new Float32Array(18000*39)
  const sombras=[], luces=[]
  let usados=0, grupo=0
  const menta=0x5eead4, miel=0xf6b65b, tinta=0x243143, hierro=0x37485a,
    crema=0xffedc9, cobre=0xc67946, pino=0x146863, oro=0xf3b34c, rojo=0xd64838
  // El tipo distingue vidrio, vitrina, pavimentos, papel y ventana animada.
  const emite = (c,k=1,tipo=0) => [c,k,tipo]
  // Los cambios de hora sólo modifican materiales y pequeños interiores.
  const cambios=[],detalles=[]
  const turno=(dia,luna)=>vox?{dia,luna}:noche?luna:dia
  function detalle(fn){
    const g=grupo,o=origen,i=ex,j=ey,k=ez
    detalles.push(()=>{grupo=g;local(o,i,j,k,fn)})
  }
  function iluminar(){
    for(const [a,b,mat,g] of cambios){
      const [c,e,t]=noche?mat.luna:mat.dia
      const [r,v,z]=rgb(c)
      for(let i=a;i<b;i+=13){
        solidos[i+6]=r;solidos[i+7]=v;solidos[i+8]=z
        solidos[i+9]=e;solidos[i+10]=g+t
      }
    }
  }
  const led = emite(menta), ambar = emite(miel,1,2), vidrio = emite(0x20455e,0,1)

  // Densidad de la maqueta en celdas de 10 cm. Se incluyen las caras ocultas.
  const N=192, A=N*N
  let vox
  function cubrir(a,b,c){
    const u=sub(b,a),v=sub(c,a)
    const densidad=modesto?11:14
    const n=ceil(largo(v)*densidad),m=ceil(largo(u)*densidad)
    const dx=u[0]/m,dy=u[1]/m,dz=u[2]/m
    for(let i=0;i<=n;i++){
      const t=i/n, k=ceil(m*(1-t))
      let x=a[0]+v[0]*t,y=a[1]+v[1]*t,z=a[2]+v[2]*t
      for(let j=0;j<=k;j++){
        vox[(x*10+124|0)+(z*10+124|0)*N+(y*10+9|0)*A]=1
        x+=dx; y+=dy; z+=dz
      }
    }
  }
  // La cámara fija permite descartar las caras posteriores antes de subir el lote.
  function poner(v,n,col,e,t){
    const i=usados,p=solidos
    p[i]=v[0];p[i+1]=v[1];p[i+2]=v[2]
    p[i+3]=n[0];p[i+4]=n[1];p[i+5]=n[2]
    p[i+6]=col[0];p[i+7]=col[1];p[i+8]=col[2]
    p[i+9]=e;p[i+10]=t+grupo;p[i+11]=p[i+12]=1
    usados+=13
  }
  function cara(p,mat,normal){
    const q=origen===cero?p:p.map(pos)
    let n=normal ? dir(normal) : unit(cross(sub(q[1],q[0]),sub(q[2],q[0])))
    const d=dot(n,V)
    if(!normal && d<0) n=mul(n,-1)
    const inicio=usados
    const [color,e,t]=typeof mat==='number' ? [mat,0,0] : mat.dia||mat
    const col=rgb(color)
    for(let i=2;i<q.length;i++){
      if(vox)cubrir(q[0],q[i-1],q[i])
      if(normal && d<=0) continue
      poner(q[0],n,col,e,t)
      poner(q[i-1],n,col,e,t)
      poner(q[i],n,col,e,t)
      // Las dos primeras esquinas ya se hornearon en el triángulo anterior.
      if(vox&&i>2){
        solidos[usados-39+11]=-39
        solidos[usados-26+11]=-26
      }
    }
    if(mat.dia&&usados>inicio)cambios.push([inicio,usados,mat,grupo])
  }
  // Bisel plano de 26 caras, con triángulos de remate en los ocho vértices.
  function caja(x,y,z,w,h,l,c,b=0){
    const a=[x,y,z], r=[w/2,h/2,l/2]
    b=min(b,...r)*.999
    const s=[-1,1]
    function vert(v,i){
      return a.map((o,k)=>o+v[k]*(r[k]-(i===k?0:b)))
    }
    for(let i=0;i<3;i++) for(const u of s){
      const j=(i+1)%3,k=(i+2)%3
      const n=[0,0,0]; n[i]=u
      const v=(f,g)=>{const p=n.slice();p[j]=f;p[k]=g;return p}
      cara([v(-1,-1),v(1,-1),v(1,1),v(-1,1)].map(p=>vert(p,i)),c,n)
      if(!b) continue
      for(const f of s){
        const p=v(f,-1),q=v(f,1)
        cara([vert(p,i),vert(q,i),vert(q,j),vert(p,j)],c,unit(v(f,0)))
        if(i===0) for(const t of [p,q]) cara([0,1,2].map(k=>vert(t,k)),c,unit(t))
      }
    }
  }
  // Conos truncados y perfiles entre dos puntos.
  function tubo(a,b,r,c,lados=8,r2=r,tapas=true,ang=0){
    const n=unit(sub(b,a)), i=unit(cross(n,abs(n[2])>.9?Y:Z)), j=cross(n,i)
    const anillo=Array.from({length:lados},(_,k)=>{
      const t=ang+T*k/lados
      return add(mul(i,cos(t)),j,sin(t))
    })
    const p=anillo.map(u=>add(a,u,r)),q=anillo.map(u=>add(b,u,r2))
    for(let k=0;k<lados;k++){
      const l=(k+1)%lados
      cara([p[k],p[l],q[l],q[k]],c,unit(cross(sub(p[l],p[k]),sub(q[k],p[k]))))
    }
    if(tapas){cara(p,c,mul(n,-1));cara(q,c,n)}
  }
  function cil(x,y,z,r,h,c,n=10,r2=r){ tubo([x,y-h/2,z],[x,y+h/2,z],r,c,n,r2) }
  function viga(a,b,w,h,c){
    const i=unit(sub(b,a)), k=unit(cross(i,abs(i[1])>.99?Z:Y))
    local(mix(a,b,.5),i,cross(k,i),k,()=>caja(0,0,0,largo(sub(b,a)),h,w,c))
  }
  function bola(x,y,z,w,h,l,c,n=7,m=4,ruido=0){
    let prev
    for(let j=0;j<=m;j++){
      const a=PI*(j/m-.5)
      const fila=Array.from({length:n},(_,i)=>{
        const t=T*(i+j*.45)/n, d=1+(rnd()-.5)*ruido
        return [x+w*cos(t)*cos(a)*d,y+h*sin(a)*d,z+l*sin(t)*cos(a)*d]
      })
      if(j===0||j===m)fila.fill([x,y+(j===0?-h:h),z])
      if(j)for(let i=0;i<n;i++){
        const k=(i+1)%n
        function tri(a,b,d){
          cara([a,b,d],c,unit(cross(sub(b,a),sub(d,a))))
        }
        if(j>1)tri(prev[i],fila[i],prev[k])
        if(j<m)tri(fila[i],fila[k],prev[k])
      }
      prev=fila
    }
  }
  // Quads orientados al suelo o a cámara. Alfa premultiplicado para los contactos.
  function decal(lista,p,i,j,c,fuerza,tipo){
    const col=rgb(c)
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])
      lista.push(...add(add(p,i,u),j,v),u,v,tipo,...col,fuerza,grupo,0,0)
  }
  function sombra(x,z,w,l,a=.55,y=.008,tipo=0){
    decal(sombras,pos([x,y,z]),mul(ex,w),mul(ez,l),0x100f23,a,tipo)
  }
  function brillo(x,y,z,r,c,k){
    decal(luces,add(pos([x,y,z]),V,.12),mul(R,r),mul(U,r),c,k,2)
  }
  function luz(x,z,w,l,c,k,y=.014){
    decal(luces,pos([x,y,z]),mul(ex,w),mul(ez,l),c,k,3)
  }

  // Calzada recortada a la salida de cada calle, y doble canto de la maqueta.
  function borde(p,y,h,c){
    const a=p.map(([x,z])=>[x,y,z])
    const b=p.map(([x,z])=>[x,h,z])
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      cara([a[i],a[j],b[j],b[i]],c)
    }
  }
  function plano(p,y,c){cara(p.map(([x,z])=>[x,y,z]),c,Y)}
  const arco=r=>Array.from({length:9},(_,j)=>[.42+r*cos(j*PI/16),.42+r*sin(j*PI/16)])
  const fondo=[[-10.4,-9.55],[-4.87,-9.55],[-4.87,-11.7]]
  function vereda(){
    const losa=emite(0xd6c7b3,0,4)
    const frente=[[2.2,-11.7],...arco(1.78),[-10.4,2.2]]
    borde([...fondo,...frente],-.17,0,0x918f8e)
    plano([[-10.4,-9.55],[-4.87,-9.55],[-4.87,2.2],[-10.4,2.2]],0,losa)
    plano([[-4.87,-11.7],...frente.slice(0,-1),[-4.87,2.2]],0,losa)
    for(const a of [0,PI/2])girar(0,0,0,a,()=>{
      const s=a?1:-1,f=a?11.7:10.4
      const n=Math.round(f-.45), paso=(f+.42)/n
      for(let j=0;j<n;j++){
        const x=s*((j+.5)*paso-.42)
        caja(x,-.065,2.095,paso-.018,.172,.22,j<2?oro:0xebe0c8,.018)
      }
    })
    for(let i=0;i<8;i++){
      const a=arco(1.56),b=arco(1.793)
      const q=[a[i],b[i],b[i+1],a[i+1]]
      plano(q,.021,oro)
      borde(q,.021,-.17,0xe59c31)
    }
  }
  function calzada(recorte){
    const asfalto=emite(0x586071,0,3)
    // Se corta el tablero, manteniendo todo el canto a la vista. La esquina
    // achaflanada quita asfalto en primer plano al bajar la cámara.
    const fin=5.58-.68*recorte, bisel=2.1+1.57*recorte
    const corte=[[fin,fin-bisel],[fin-bisel,fin]]
    const contorno=[...fondo,[2.2,-11.7],
      [2.2,-11.12],[fin-.2,-11.12],[fin,-10.92],...corte,
      [-9.56,fin],[-9.78,fin-.22],[-9.78,2.2],[-10.4,2.2]]
    borde(contorno,-.17,-.235,0x596479)
    borde(contorno,-.235,-.55,0x344053)
    borde(contorno,-.55,-.646,0xc28d54)
    borde(contorno,-.646,-.86,0x283345)
    plano([[2.2,-11.12],...contorno.slice(5,8),[2.2,2.2]],-.17,asfalto)
    plano([[2.2,2.2],...contorno.slice(7,11),[-9.78,2.2]],-.17,asfalto)
    // La media luna asfáltica cierra el encuentro con la solera.
    plano([[2.2,2.2],...arco(1.78)],-.17,asfalto)
    for(const a of [0,PI/2])girar(0,0,0,a,()=>{
      const s=a?1:-1,f=a?11.7:10.4
      for(let j=0;j<3;j++)caja(s*(3.45+j*2.56),-.165,3.91-.36*recorte,1.28,.005,.09,crema)
      for(const x of [4,8.7]){
        caja(s*x,-.163,2.51,.66,.012,.36,tinta)
        for(let i=-3;i<=3;i++)caja(s*x+i*.084,-.154,2.51,.032,.008,.33,0x8e8880)
      }
      sombra(s*(f*.5-.25),2.235,f*.6,.28,.46,-.155,1)
    })
    for(let j=0;j<6;j++)caja(2.5+j*(fin-2.79)/5,-.163,-1.19,.29-.057*recorte,.008,1.48,0xf7efdc)
    caja(3.05,-.163,-2.32,1.45,.008,.14,crema)
    const tapa=fin-.86, z=fin-bisel-.26
    cil(tapa,-.167,z,.37,.012,0x384453,16)
    cil(tapa,-.16,z,.304,.01,0x697282,16)
    for(let j=-2;j<=2;j++)caja(tapa,-.151,z+j*.075,.39,.01,.033,tinta)
    sombra(-2.1,-2,12,11.9,.575,-.92,4)
  }

  // Oficina de tres pisos. Los paños y celosías están separados de las losas.
  function oficinas(){
    const w=5.1, pared=0x41617b, piedra=0xeee3ca
    girar(-7.49,0,-6.83,0,()=>{
      caja(0,3.83,0,w,7.66,w,pared,.08)
      for(let i=0;i<=3;i++){
        const y=.14+i*2.48
        caja(0,y-.11,0,5.58,.15,5.58,tinta,.04)
        caja(0,y+.05,0,5.72,.26,5.72,i===2?emite(piedra,0,7):piedra,.052)
      }
      for(const a of [0,PI/2])girar(0,0,0,a,()=>{
        for(let i=0;i<3;i++){
          const y=1.435+i*2.48
          for(let j=0;j<5;j++){
            const x=(j-2)*1.01
            const encendida= (a?[1,4,6,7,10,13,14]:[2,4,5,7,8,12]).includes(5*i+j)
            const color=!encendida?vidrio:(!a&&i===2&&j===2?emite(miel,1,6):ambar)
            caja(x,y,2.56,1.01,2.11,.045,encendida?turno(vidrio,color):vidrio)
            if(encendida)detalle(()=>{
              if(!noche)return
              brillo(x,y,2.79,1.49,miel,.145)
              caja(x,y-.85,2.6,.94,.38,.035,0xaa6740)
              caja(x-.16,y-.46,2.612,.51,.34,.05,hierro)
              caja(x+.20,y+.53,2.63,.42,.047,.08,emite(0xffefb8))
            })
            if((j+2*i)%4===0){
              for(let k=0;k<5;k++)caja(x,y+.93-k*.095,2.61,.96,.063,.04,encendida?turno(emite(0x6a8996,0),emite(0xe4a74b,0)):0x6a8996)
            }
          }
          for(let j=0;j<=5;j++)caja((j-2.5)*1.01,y,2.594,.065,2.16,.115,tinta)
          caja(0,y+.55,2.603,5.11,.056,.083,tinta)
          caja(0,y-.91,2.64,5.18,.12,.115,hierro)
          for(let k=0;k<6;k++)caja((a?2.44:-2.44)+(a?-1:1)*k*.215,y,2.756,.095,2.15,.37,0xc1814f)
        }
        caja(0,7.98,2.61,5.45,.42,.18,0x9cabb1)
        caja(0,8.21,2.61,5.51,.072,.235,piedra)
      })
      // Monograma construido con trazos de sección circular y su punto.
      caja(1.78,6.39,2.76,1.73,1.98,.25,0x112534,.06)
      const blanco=turno(emite(0xf5f8fa,.78,7),emite(0xf5f8fa,.91,7))
      const trazo=(x,y)=>[1.78+x,6.36+y,2.932]
      const nodo=(x,y)=>bola(...trazo(x,y),.11,.11,.11,blanco,8)
      tubo(trazo(-.32,-.34),trazo(-.32,.27),.11,blanco)
      tubo(trazo(.32,-.34),trazo(.32,.04),.11,blanco)
      for(let i=0;i<7;i++){
        const p=k=>trazo(.32*cos(k*PI/7),.04+.32*sin(k*PI/7))
        tubo(p(i),p(i+1),.11,blanco)
      }
      nodo(-.32,-.34);nodo(.32,-.34);nodo(-.32,.27)
      bola(...trazo(.46,.43),.098,.098,.098,led)
      brillo(...trazo(.46,.43),.5,menta,.38)
      // Equipos en la azotea y jardinera corrida.
      caja(0,7.78,0,5.3,.12,5.3,0x627380)
      for(const x of [-2.61,2.61]){
        caja(x,8,0,.17,.36,5.35,piedra)
        caja(0,8,x,5.32,.36,.17,piedra)
      }
      sombra(-.8,-.8,1.96,1.86,.74,7.85,1)
      caja(-.83,8.3,-.8,2.38,1.06,1.94,0xbbac93,.04)
      caja(-.83,8.89,-.8,2.55,.16,2.1,piedra,.04)
      caja(-.83,8.972,-.8,2.292,.029,1.871,0xcebe9f)
      for(let i=-2;i<=2;i++)caja(-.83+i*.429,9.013,-.8,.047,.048,1.895,piedra)
      for(let i=0;i<5;i++)caja(-.83,8.54-.116*i,.18,1.48,.083,.045,hierro)
      for(const z of [-1.5,-.18]){
        sombra(1.42,z,1.04,.943,.66,7.85,1)
        caja(1.42,8.12,z,1.17,.59,1.09,0xbdc7c6,.055)
        cil(1.42,8.42,z,.41,.045,hierro,14)
        cil(1.42,8.46,z,.12,.05,0x8998a3)
        for(let i=-2;i<=2;i++)caja(1.42,8.46,z+i*.126,.79-abs(i)*.095,.022,.035,0x96a2a2)
      }
      caja(-.47,8,1.78,3.92,.36,.71,0xa56247)
      for(let j=0;j<9;j++)bola(-2.22+.44*j,8.2,1.78,.43,.26+rnd()*.32,.36,j%2?0x809f48:0x4b8955)
    })
    sombra(-7.37,-4.23,3.5,1.55,.76,.011,1)
  }

  // Rótulos a pincel. Cada par de dígitos marca un punto del trazo en
  // una cuadrícula, con curvas cuadráticas para los remates y los ojos.
  const tipos={
   L:'0008 0858', C:'51q200204q0818q3857', F:'080050 0444',
   a:'5358 54q2304q0506q0818q3857', e:'05q5544q5313q0305q0818q3857',
   i:'1318 1010', í:'1318 0130', l:'1016q1828',
   m:'0308 04q2334 3438 35q5364 6468', o:'23q0305q0818q4856q5323',
   r:'0308 05q2343', s:'53q1304q0515q5757q4718q0807',
   B:'080030q5143q3424 0424q5547q4808', ó:'23q0305q0818q4856q5323 1130',
   n:'0308 05q2354 5458', 0:'20q0004q0828q5844q5020', 7:'005018', 2:'01q4042q43160858', 4:'4048 400555'
  }
  function rotulo(texto,x,y,z,w,h,c){
    const ancho=l=>l===' '?4.4:'ilí'.includes(l)?3.8:l==='m'?8.8:7.55
    const sx=w/[...texto].reduce((v,l)=>v+ancho(l),0),sy=h/8
    let ox=x-w/2
    for(const l of texto){
      ox+=ancho(l)*sx/2
      if(l!==' ')for(const trazo of tipos[l].split(' ')){
        let k=0
        const p=()=>{
          const u=+trazo[k++], v=4-trazo[k++]
          return [ox+(u-(ancho(l)-2.55)/2+v*.115)*sx,y+v*sy,z]
        }
        const puntos=[p()]
        while(k<trazo.length){
          if(trazo[k]!=='q'){puntos.push(p());continue}
          k++
          const a=puntos.at(-1),b=p(),d=p()
          for(let j=1;j<=4;j++){
            const t=j/4
            puntos.push(mix(mix(a,b,t),mix(b,d,t),t))
          }
        }
        let previo
        for(let j=1;j<puntos.length;j++){
          const a=puntos[j-1],b=puntos[j],v=sub(b,a)
          const dir=dot(v,v)>0?unit(v):X
          const r=mul(dir,min(sy,sx)*(.69+.15*abs(dir[1]))),d=[r[1],-r[0],0]
          const fin=j===puntos.length-1?add(b,r,.73):b
          const ini=j===1?sub(a,mul(r,.73)):a
          const par=[sub(fin,d),add(fin,d)]
          const antes=previo||[sub(ini,d),add(ini,d)]
          cara([antes[0],antes[1],par[1],par[0]],c,Z)
          previo=par
        }
      }
      ox+=ancho(l)*sx/2
    }
  }
  function margarita(x,y,z,r){
    for(let j=0;j<6;j++){
      const a=j*T/6
      bola(x+cos(a)*r*.58,y+sin(a)*r*.58,z,.39*r,.39*r,.14*r,turno(emite(crema,.05),emite(crema,.8)),6,3)
    }
    bola(x,y,z+.044,r*.36,r*.36,r*.2,emite(oro,.7))
  }
  const flores=[0xff4662,0xffad18,0xffecbb,0xe35194,0xff682e]
  function ramo(x,y,z,r,color,n=7){
    bola(x,y,z,r*1.06,r*.76,r*.94,0x42853c,7,4,.42)
    for(let i=0;i<n;i++){
      const a=i*2.4,d=i?r*(.54+.42*rnd()):0,k=r*(.28+.2*rnd())
      bola(x+d*cos(a),y+r*(1.04-.78*d/r+rnd()*.38),z+d*sin(a),k,k,k,turno(emite(i%4?color:crema,0,9),emite(i%4?color:crema,.19,9)),5,3)
    }
  }
  function balde(x,z,r,h,c,maceta){
    sombra(x,z,r*1.79,r*1.5,.75)
    cil(x,h*.5,z,r*.54,h,maceta,8,r*.84)
    cil(x,h*.94,z,r*.9,h*.135,crema,8)
    tubo([x,h,z],[x,h+.25,z],r*.33,0x427536,5,r*.78)
    ramo(x,h+.19,z,r,c)
  }
  // Cada paño del toldo termina en una onda de lona.
  function toldo(w,n){
    for(let i=0;i<n;i++){
      const d=w/n,x=-w/2+i*d
      const c=i%2?0xffefcf:0xe84436
      cara([[x,2.78,.07],[x+d,2.78,.07],[x+d,2.32,1.04],[x,2.32,1.04]],c)
      const p=[[x,2.32,1.04],[x+d,2.32,1.04]]
      for(let j=0;j<=5;j++)p.push([x+d*.5*(1+cos(j*PI/5)),2.21-.135*sin(j*PI/5),1.04])
      cara(p,c)
    }
    for(const x of [-w/2,w/2]){
      cara([[x,2.78,.07],[x,2.32,1.04],[x,2.32,.07]],rojo)
      tubo([x,1.87,.07],[x,2.31,1.02],.023,cobre,5)
    }
  }
  function vitrina(w,n){
    caja(0,1.81,0,w,3.62,.15,0x32988b)
    const vidrioTibio=turno(emite(0xe9a75f,.49,2),ambar)
    caja(0,1.45,.086,w-.42,1.99,.04,vidrioTibio)
    for(const i of [-1,1]){
      caja(i*(w*.5-.125),1.56,.099,.18,3.16,.116,0x135855)
      caja(i*(w*.5-.18),1.43,.16,.078,2.12,.07,crema)
      caja(i*(w*.5-.17)*.36,1.43,.16,.068,2.12,.078,pino)
    }
    for(const y of [.12,.43,1.98,2.55,2.89,3.47])
      caja(0,y,.122,w,y===.43 ? .135 : .07,.16,y===.12?cobre:crema)
    caja(0,1.05,.157,w-.46,.06,.14,cobre)
    for(let j=0;j<5;j++){
      const x=(j-2)*(w-.95)/5,h=.24+.18*rnd()
      cil(x,1.07+h*.5,.176,.105,h,j%2?0xad4534:pino,7,.135)
      bola(x,1.07+h,.173,.164,.185,.13,0x656d37,5,3)
      bola(x+.037,1.14+h,.225,.109,.109,.11,flores[j],5,3)
    }
    caja(0,3.207,.163,w-.04,.658,.111,0x114e4c)
    toldo(w+.047,n)
    sombra(0,.06,w*.62,.77,.79,.007,1)
    detalle(()=>{
      if(!noche)return
      luz(0,.37,w*.77,1.94,miel,.38)
      brillo(0,1.37,.29,2.26,miel,.135)
    })
  }
  function techoFlores(){
    // Cubierta de zinc pintado. Las costillas se cortan en las limatesas.
    const teja=0xc45037,claro=0xe8724a
    const f=[-5.78,3.75,.25],a=[-1.29,3.75,.25],b=[.25,3.75,-1.29],
      d=[.25,3.75,-4.68],e=[-5.78,3.75,-4.68],s=[-5.78,5.03,-2.22],t=[-2.08,5.03,-2.22]
    cara([f,a,t,s],teja)
    cara([a,b,t],teja)
    cara([b,d,t],teja)
    cara([d,e,s,t],teja)
    cara([f,e,s],pino)
    const reborde=(a,b,w,c)=>viga(a,b,w,w,c)
    for(let j=0;j<11;j++){
      const x=-5.72+j*.413
      reborde([x,3.77,.25],x<t[0]?[x,5.05,t[2]]:mix(a,t,(x-a[0])/(t[0]-a[0])),.041,claro)
    }
    for(let j=1;j<8;j++){
      const z=-1.29-j*.418,v=z>t[2]?b:d
      reborde([.25,3.77,z],mix(v,t,(z-v[2])/(t[2]-v[2])),.045,claro)
    }
    for(const q of [a,b,d,s])tubo(q,t,.088,claro,7)
    const bordeTecho=[f,a,b,d,e]
    for(let i=0;i<4;i++){
      const q=bordeTecho[i],r=bordeTecho[i+1]
      viga(add(q,Y,-.098),add(r,Y,-.098),.15,.184,emite(crema,0,7))
      viga(q,r,.136,.083,0x9e3827)
    }
    caja(-4.62,4.94,-2.72,.54,1.31,.55,0xa04932,.028)
    for(let i=0;i<3;i++)caja(-4.62,5.15+i*.16,-2.72,.55,.024,.56,0xcf7752)
    caja(-4.62,5.62,-2.72,.69,.15,.7,crema,.034)
    caja(-4.62,5.71,-2.72,.39,.04,.4,tinta)
  }
  function floreria(){
    caja(-3.47,1.8,-2.21,4.14,3.6,4.4,pino)
    caja(-.69,1.81,-2.91,1.38,3.62,3.02,pino)
    girar(-3.47,0,0,0,()=>{
      vitrina(4.14,11)
      rotulo('Las Camelias',0,3.216,.227,3.74,.446,turno(emite(crema,.46,7),emite(crema,.93,7)))
      for(const [i,x] of [-1.62,-1,-.4,.33,1.07,1.68].entries())
        balde(x,.47,.342,.37+i%3*.102,flores[i%5],i%2?hierro:cobre)
      for(let j=0;j<3;j++)balde(-1.48+j*.55,1.01,.285,.28,flores[2-j],0x588da1)
    })
    girar(0,0,-2.91,PI/2,()=>{
      vitrina(3.02,9)
      for(let j=0;j<4;j++)balde(-.98+j*.59,.5,.33,.38+.1*(j%2),flores[4-j],j%2?0x9eb0b1:cobre)
      rotulo('Florería',0,3.216,.227,2.54,.448,turno(emite(crema,.51,7),emite(crema,.93,7)))
    })
    girar(-.7,0,-.7,PI/4,()=>{
      caja(0,1.8,-.113,1.98,3.6,.38,0x176d62)
      caja(0,1.36,.091,1.47,2.7,.135,crema,.023)
      caja(0,1.38,.183,1.236,2.56,.086,0x934331)
      caja(0,1.57,.235,.97,1.81,.031,turno(emite(0xffc574,.64,2),ambar))
      for(const y of [1.98,.63])caja(0,y,.26,1.1,.08,.075,cobre)
      caja(0,1.59,.26,.066,1.82,.066,cobre)
      for(const s of [-1,1]) tubo([0,1.967,.317],[s*.24,1.582,.31],.014,cobre,5)
      caja(0,1.463,.31,.61,.295,.048,pino,.021)
      for(const x of [-.15,-.05,.05,.15])caja(x,1.464,.341,.057,.095,.024,crema)
      caja(0,.43,.23,.93,.259,.057,cobre,.02)
      cil(.459,1.075,.32,.044,.36,oro)
      caja(0,2.81,.142,1.87,.136,.44,crema,.033)
      caja(0,.085,.34,1.76,.17,.51,0xecce9b,.038)
      caja(0,.018,.82,1.13,.027,.44,0x9e5e37)
      sombra(0,.33,1.43,.86,.66)
      tubo([0,3.19,.15],[0,3.19,.28],.436,crema,20)
      tubo([0,3.19,.28],[0,3.19,.32],.38,0x0a514e,20)
      margarita(0,3.19,.367,.339)
      detalle(()=>{
        if(!noche)return
        brillo(0,1.64,.39,1.74,miel,.182)
        luz(0,.9,1.43,2.06,miel,.404)
      })
    })
    techoFlores()
  }

  // Llave de punta y corona recortada en el frontón del taller.
  function llave(x,y,z,s,c){
    const p=(u,v)=>[x+s*u,y+s*v,z]
    function pieza(a,b){ tubo(p(a,b),add(p(a,b),Z,.038),s*.196,c,10) }
    pieza(-.62,0)
    tubo(p(-.62,.0),add(p(-.62,0),Z,.061),s*.101,tinta,8)
    caja(x+.005*s,y,z+.022,s*.984,s*.169,.064,c)
    const q=[[.25,.094],[.448,.258],[.702,.26],[.835,.128],[.57,.128],[.478,0]]
    for(const f of [-1,1]){
      const r=q.map(([u,v])=>p(u,v*f))
      cara([r[0],r[1],r[4],r[5]],c)
      cara([r[1],r[2],r[3],r[4]],c)
      cara([p(.25,0),r[0],r[5]],c)
    }
  }
  function taller(){
    const ocre=emite(0xff9826,.47), marco=0x234966, zinc=0x3976a1, marcoClaro=0x84a8b8
    // Ondas de zinc pintado. Arriba se recortan siguiendo el frontón.
    function calamina(x,w,base,alto,n){
      const p=(k,y)=>[x+w*(k/n-.5),y,.103+(k%2)*.046]
      for(let k=0;k<n;k++){
        const h=i=>alto-abs(i/n-.5)*(w>1?2.92:0)
        cara([p(k,base),p(k+1,base),p(k+1,h(k+1)),p(k,h(k))],
          k%2?ocre:emite(0xffbc35,.61))
      }
    }
    girar(.08,0,-7.69,PI/2,()=>{
      caja(0,1.75,-3.05,5.39,3.5,3.14,ocre)
      caja(0,1.69,-1.47,5.22,3.37,.07,0x4f3023)
      caja(0,.05,-.74,5.1,.1,1.67,0x7d7270)
      for(const s of [-1,1]){
        caja(s*2.35,1.78,-.73,.725,3.56,1.64,ocre,.044)
        calamina(s*2.35,.586,.55,3.26,8)
        caja(s*2.35,.287,.127,.728,.574,.102,marco)
        caja(s*2.019,1.63,.13,.144,3.24,.194,marco)
        for(let i=0;i<5;i++){
          const y=.315+i*.211
          cara([[-.077,y],[.077,y+.084],[.077,y+.184],[-.077,y+.1]].map(([x,h])=>[s*2.019+x,h,.229]),oro,Z)
        }
        caja(s*2.631,1.89,.148,.122,3.22,.15,emite(crema,.39))
      }
      sombra(0,.176,3.57,.83,.64,.005,1)
      // Plano de trabajo, cajonera, tablero perforado y prensa.
      caja(0,.62,-.612,3.74,1.06,1.15,0x412e2b)
      caja(0,1.43,-.493,3.72,1.68,.1,0xa45b32)
      caja(0,.94,-.128,3.68,.153,.973,0xd78a48,.035)
      for(const x of [-1.62,-.28,1.6])caja(x,.492,.119,.102,.84,.112,marco)
      caja(1.02,.49,.089,1.06,.752,.392,0xbc3025,.035)
      for(let i=0;i<3;i++){
        caja(1.02,.25+i*.216,.292,.954,.17,.052,0xf55330)
        caja(1.02,.28+i*.216,.334,.475,.048,.048,crema)
      }
      caja(-.95,.34,.133,.81,.475,.326,0x395977)
      caja(-.95,.554,.133,.834,.08,.37,0x7b9a9b)
      caja(-1.13,1.119,.109,.581,.176,.359,marco)
      caja(-1.28,1.255,.109,.279,.191,.288,hierro)
      caja(-.94,1.256,.109,.16,.165,.283,hierro)
      tubo([-.82,1.25,.267],[-.82,1.03,.267],.024,crema,6)
      for(let i=0;i<5;i++){
        const x=-.75+i*.323
        caja(x,1.39,-.213,.075,.548-i*.043,.082,crema)
        if(i<2)caja(x,1.615,-.213,.27,.154,.12,marco)
        else caja(x,1.24,-.22,.107,.246,.106,i===3?marco:rojo)
      }
      for(const x of [.75,1.1,1.413]){
        cil(x,1.21,.088,.108,.38,x===1.1?crema:rojo)
        cil(x,1.427,.088,.066,.071,hierro)
      }
      caja(0,1.94,-.287,3.19,.098,.14,emite(0xffe8a5))
      // Láminas solapadas y listón de cierre con dos tiradores.
      caja(0,2.686,-.038,4.16,1.26,.162,0x53667a)
      for(let j=0;j<8;j++){
        caja(0,2.154+j*.151,.013,4,.127,.11,0xa0b1b4)
        caja(0,2.203+j*.151,.074,4,.024,.036,0xd2d7ca)
      }
      caja(0,2.083,.058,4.024,.122,.155,emite(marco,0,7))
      for(const x of [-1.18,1.18])caja(x,2.104,.155,.342,.047,.061,tinta)
      caja(0,3.369,.008,5.28,.304,.5,ocre,.032)
      cara([[-2.71,3.51,.093],[2.71,3.51,.093],[0,4.97,.093]],ocre,Z)
      calamina(0,5.42,3.48,4.97,58)
      caja(0,3.515,.136,5.48,.094,.126,crema)
      caja(0,3.788,.279,2.86,1.024,.204,0x14354f,.081)
      caja(0,3.279,.335,2.73,.053,.13,ocre)
      llave(0,3.8,.406,1.465,turno(emite(crema,.82,7),emite(crema,.95,7)))
      for(const s of [-1,1]){
        const i=unit([1,-s*.531,0]),j=cross(Z,i)
        local([s*1.497,4.239,-2.214],i,j,Z,()=>{
          caja(0,0,0,3.41,.172,5.13,zinc,.03)
          for(let k=-5;k<=5;k++)caja(k*.315,.095,0,.054,.068,5.112,0x689cba)
          caja(0,-.08,2.551,3.49,.264,.168,marco)
          caja(0,.031,2.634,3.49,.079,.048,emite(0xa3bcc4,0,7))
          caja(1.677*s,-.121,0,.175,.2,5.23,marco)
        })
      }
      tubo([0,5.078,-4.88],[0,5.078,.47],.12,marcoClaro,8)
      // Extractor y salida de humos.
      cil(-1.6,4.58,-3.45,.18,1.23,marco)
      cil(-1.6,5.162,-3.45,.249,.1,marcoClaro)
      cil(-1.6,5.32,-3.45,.156,.239,tinta)
      cil(-1.6,5.481,-3.45,.376,.162,marcoClaro,10,.136)
      for(let i=0;i<3;i++){
        cil(2.38,.149+i*.285,.654,.437,.269,0x263142,12)
        cil(2.38,.238+i*.285,.654,.442,.039,0x495060,12)
      }
      cil(2.38,.869,.654,.236,.008,0x151926)
      sombra(2.38,.654,.8,.72)
      caja(-2.43,.323,.175,.233,.244,.12,0xf8c464)
      for(const x of [-2.3,-1.69]){
        caja(x,.04,.72,.51,.08,.512,tinta)
        cil(x,.32,.72,.235,.579,0xff6128,8,.061)
        cil(x,.374,.72,.157,.143,crema,8,.115)
        sombra(x,.72,.56,.54)
      }
      detalle(()=>{
        if(!noche)return
        luz(0,.26,2.69,2.41,miel,.508)
        for(const x of [-1,0,1])brillo(x,1.44,.14,1.54,miel,.189)
      })
    })
  }

  // Colectivo de barrio. El recorrido va en una caja de luz transversal.
  function colectivo(){
    girar(-5.03,-.17,3.32,0,()=>{
      const negro=0x141b25, laca=0x2b3845, goma=0x0c101c, cromo=0xc4d5d7
      const cristal=emite(0x235071,.08,1)
      sombra(0,0,3.07,1.41,.84,.009,1)
      sombra(0,0,2.83,1.5,.54)
      caja(0,.41,0,4.29,.25,1.57,goma,.09)
      caja(0,.682,0,4.48,.556,1.81,negro,.131)
      caja(-.063,.932,0,4.293,.226,1.766,laca,.104)
      caja(1.54,1.023,0,1.152,.091,1.66,negro,.041)
      caja(-1.801,1.026,0,.77,.115,1.66,negro,.05)
      // Techo y pilares del sedán, con reflejos en ambos vidrios.
      caja(-.206,1.704,0,1.72,.127,1.506,negro,.062)
      caja(-.206,1.759,0,1.52,.037,1.33,laca,.015)
      const bajo=(x,s)=>[x,1.043,.862*s], alto=(x,s)=>[x,1.677,.732*s]
      for(const s of [-1,1]){
        const a=s>0?1.263:-1.667,b=s>0?.576:-.996
        cara([bajo(a,-1),bajo(a,1),alto(b,1),alto(b,-1)],cristal)
        for(const t of [-1,1])viga(bajo(a,t),alto(b,t),s>0?.084:.167,.094,negro)
        cara([bajo(-1.667,s),bajo(1.263,s),alto(.576,s),alto(-.996,s)],cristal)
        viga(bajo(-.297,s),alto(-.365,s),.085,.112,negro)
        viga(bajo(-1.113,s),alto(-.916,s),.047,.047,laca)
        caja(-.2,1.044,s*.866,2.985,.048,.044,cromo)
        caja(-.032,.563,s*.907,3.98,.047,.038,hierro)
        caja(-.048,.791,s*.899,2.211,.009,.021,0x587486)
        caja(-.277,.738,s*.906,.021,.54,.015,goma)
        for(const x of [-.974,-.106])caja(x,.907,s*.887,.222,.042,.05,cromo)
        viga([.93,1.08,s*.837],[.898,1.16,s*1.019],.056,.055,negro)
        caja(.935,1.175,s*1.015,.162,.148,.225,laca,.052)
        for(const x of [-1.42,1.41]){
          const p=[x,.396,s*.817], n=mul(Z,s)
          const disco=(a,b,r,c,l=12)=>tubo(add(p,n,a),add(p,n,b),r,c,l)
          disco(-.12,.103,.46,negro,14)
          disco(-.078,.158,.391,goma,16)
          disco(.161,.178,.241,cromo)
          disco(.18,.193,.186,hierro)
          disco(.194,.201,.109,cromo,8)
          if(s>0)for(let i=0;i<5;i++){
            const dir=[cos(T*i/5),sin(T*i/5),0]
            viga(add(add(p,Z,.201),dir,.08),add(add(p,Z,.201),dir,.206),.024,.053,cromo)
          }
          sombra(x,s*.774,.69,.4,.97)
        }
        caja(-2.229,.788,s*.599,.072,.243,.378,emite(0xfa3521,.84),.03)
        caja(2.219,.797,s*.565,.089,.224,.481,turno(emite(0xfaf7de,0),emite(0xffefbb)),.041)
        caja(2.206,.79,s*.784,.093,.152,.084,oro)
        detalle(()=>{
          if(!noche)return
          brillo(-2.296,.787,s*.657,.522,0xff3c21,.56)
          brillo(2.31,.827,s*.57,.88,miel,.64)
          luz(2.88,s*.57,1.49,.632,miel,.29)
        })
      }
      caja(2.238,.773,0,.081,.261,.711,goma,.03)
      for(let j=0;j<3;j++)caja(2.284,.691+j*.074,0,.018,.024,.69,cromo)
      for(const x of [-2.184,2.184])caja(x,.496,0,.216,.199,1.758,laca,.07)
      caja(2.303,.51,0,.024,.169,.528,0xffb735)
      for(let i=-2;i<=2;i++)caja(2.32,.51,i*.08,.013,.084,.04,negro)
      girar(.146,1.776,0,PI/2,()=>{
        caja(0,.029,0,1.513,.114,.436,goma,.048)
        caja(0,.304,0,1.576,.534,.391,turno(emite(0xfff6d7,.52),emite(0xfff6d7,.94)),.048)
        const azul=emite(0x184599,.71)
        caja(-.501,.299,.206,.501,.51,.022,emite(0xe6312f,.88))
        caja(.247,.11,.206,.984,.112,.019,azul)
        rotulo('24',-.5,.296,.226,.443,.29,emite(0xfffbe3))
        rotulo('Barón',.26,.35,.224,.942,.256,0x132240)
        for(const s of [-1,1]){
          caja(s*.791,.119,0,.02,.111,.344,azul)
          caja(s*.791,.435,0,.02,.093,.344,emite(rojo,.66))
        }
      })
    })
  }

  // Mobiliario del barrio.
  const farol=[2.755,3.104,-2.769]
  function luminaria(){
    girar(1.74,0,farol[2],0,()=>{
      const poste=0x1d3740, bronce=0xc58f49
      sombra(0,0,.556,.513,.86)
      cil(0,.066,0,.204,.131,poste)
      cil(0,.327,0,.154,.424,poste,8,.113)
      cil(0,.542,0,.133,.07,bronce)
      cil(0,2.042,0,.077,3.057,poste,8,.059)
      cil(0,3.359,0,.091,.144,bronce)
      for(let j=0;j<7;j++){
        const p=k=>[.5075-.5075*cos(PI*k/7),3.56+.351*sin(PI*k/7),0]
        tubo(p(j),p(j+1),.066,poste,7)
      }
      tubo([0,3.048,0],[.42,3.89,0],.034,poste,6)
      cil(1.015,3.55,0,.11,.184,bronce)
      cil(1.015,3.413,0,.398,.177,poste,12,.137)
      cil(1.015,3.329,0,.392,.04,led,12)
      bola(1.015,3.104,0,.351,.377,.351,led,12,7)
      detalle(()=>brillo(1.015,3.107,0,noche?1.76:1.05,menta,noche ? .578 : .32))
      detalle(()=>{
        if(!noche)return
        brillo(1.015,3.12,0,2.721,menta,.165)
        luz(.083,.11,1.78,2.09,menta,.426)
        luz(1.03,.045,2.381,2.219,menta,.436,-.147)
      })
    })
  }
  // Alambre con flecha parabólica y grosor mínimo en proyección.
  function cable(a,b,f,r,c=turno(emite(0x435467,.06),emite(0x435467,.59)),n=14){
    const p=t=>add(mix(a,b,t),Y,-4*f*t*(1-t))
    for(let i=0;i<n;i++){
      const x=p(i/n),y=p((i+1)/n),v=mul(unit(cross(sub(y,x),V)),r)
      cara([add(x,v),add(y,v),sub(y,v),sub(x,v)],c)
    }
    return p
  }
  function poste(x,z,h,a){
    girar(x,0,z,a,()=>{
      sombra(0,0,.53,.58)
      cil(0,h/2,0,.133,h,0xaf987b,9,.079)
      cil(0,.39,0,.153,.779,0xd6c9ae,9,.134)
      caja(0,h-.375,0,1.634,.143,.163,0x6a4832)
      for(const s of [-1,1])viga([0,h-.936,0],[s*.62,h-.353,0],.061,.067,hierro)
      for(const t of [-.68,.28,.68]){
        cil(t,h-.193,0,.049,.27,0x523b31,6)
        cil(t,h-.152,0,.084,.151,0x477175,7)
        cil(t,h-.083,0,.091,.044,crema,7)
      }
      for(const y of [h-1.75,h-1.48,h-.968,2.18])cil(0,y,0,.147,.087,hierro,8)
      caja(.181,h-1.577,.018,.254,.498,.24,0x485468,.031)
      caja(0,1.68,.154,.28,.44,.052,crema)
      caja(0,1.727,.183,.168,.124,.022,rojo)
    })
  }
  let nudo
  function tendido(){
    poste(-9.72,1.48,6.98,0)
    poste(1.903,-11.111,6.69,PI/2)
    poste(-4.15,-10.79,6.97,PI/2)
    for(const i of [-.68,.28,.68]){
      const tramo=cable([-9.72+i,6.9,1.48],[-9.7+i,7.49,-4.04],.9+i*.18,.021)
      if(i===-.68)nudo=tramo(.53)
      cable([1.903,6.61,-11.111-i],[-4.15,6.89,-10.79-i],.74+i*.23,.023)
    }
    cable([-9.72,5.54,1.48],[-9.94,5.15,-4.12],.676,.032)
    cable([-9.72,5.23,1.48],[-5.38,3.632,.11],.73,.023)
    cable([1.903,5.19,-11.111],[-4.15,5.38,-10.79],.58,.032)
    cable([1.903,4.913,-11.111],[.12,3.371,-10.23],.39,.026)
  }
  // El nudo queda en el primer alambre. La arista central del papel
  // sobresale de las esquinas y la cola lleva tres amarras.
  function volantin(){
    const giro=.262, i=add(mul(R,cos(giro)),U,-sin(giro)), j=cross(V,i)
    const papel=c=>turno(emite(c,.22,5),emite(c,.65,5))
    const lacre=papel(0xfc3025), azul=papel(0x1879dd), blanco=papel(0xfff5ce)
    local(add(nudo,V,.066),i,j,V,()=>{
      const a=[0,2.08,0],b=[1.04,1.04,-.13],c=[0,0,0],d=[-1.04,1.04,-.13],o=[0,1.04,.235]
      for(const [k,l] of [[a,b],[b,c],[c,d],[d,a]]){
        const u=mix(k,o,.49),v=mix(l,o,.49)
        cara([k,l,v,u],k===a||l===a?lacre:azul)
        cara([u,v,mix(l,o,.72),mix(k,o,.72)],blanco)
        cara([mix(k,o,.72),mix(l,o,.72),o],k===a||l===a?azul:lacre)
      }
      for(const p of [a,b,c,d])tubo(p,o,.011,papel(0xffcd89),4,.013,false)
      // Una tira de papel doblada por el viento.
      const cola=t=>[-.253*sin(5.3*t)-.32*t,-2.228*t,.11+.142*sin(7*t)]
      for(let k=0;k<18;k++){
        const p=cola(k/18),q=cola((k+1)/18)
        const v=mul(unit(cross(sub(q,p),Z)),.036)
        cara([add(p,v),add(q,v),sub(q,v),sub(p,v)],blanco)
      }
      for(let k=0;k<3;k++){
        const p=cola(.22+.335*k)
        for(const s of [-1,1]){
          const q=add(p,[.194,k===1?.115:-.058,.022],s)
          cara([p,add(q,Y,.09),add(q,Y,-.095)],k===1?papel(oro):lacre)
        }
      }
    })
  }
  function reja(){
    const muro=0xdfb881
    caja(-7.892,.203,-.031,4.552,.403,.239,muro)
    caja(-7.892,.411,-.031,4.603,.117,.316,crema)
    for(const x of [-10.05,-8.3,-5.79]){
      caja(x,.84,-.032,.252,1.68,.274,muro,.04)
      caja(x,1.71,-.032,.354,.111,.356,crema,.02)
    }
    for(let i=0;i<22;i++)caja(-9.99+i*.199,1.012,0,.051,1.216,.055,tinta)
    for(const h of [.57,1.394])caja(-7.926,h,0,4.305,.069,.083,tinta)
    sombra(-7.89,0,2.714,.57,.78,.007,1)
  }
  function arbol(x,z,h,r,tonos){
    girar(x,0,z,0,()=>{
      const cafe=0x764633
      sombra(.122,0,r*1.81,r*1.47,.56,x<0 ? .122 : .009)
      sombra(0,0,.624,.651,.84)
      const tronco=[-.045,h*.51,.112]
      tubo([0,0,0],tronco,r*.129,cafe,8,r*.078)
      tubo(tronco,[.126,h*.852,-.031],r*.089,cafe,7,r*.043)
      for(let i=0;i<5;i++){
        const t=i*2.431
        const rama=[cos(t)*r*.537,h*(.567+i*.041),sin(t)*r*.51]
        tubo([-.023,h*(.385+i*.051),.078],rama,r*.064,cafe,6,r*.041)
        tubo(rama,add(rama,Y,.49),r*.041,cafe,6,r*.022)
      }
      for(let i=0;i<20;i++){
        const t=i*2.405,d=r*(.775-i*.023)*(.75+rnd()*.51)
        const a=cos(t)*d,b=sin(t)*d,c=r*(.279+rnd()*.239)
        const col=tonos[min(tonos.length-1,floor((i+rnd()*4)*tonos.length/24))]
        bola(a,h*(.595+i*.017),b,c,c*(.89+rnd()*.31),c,emite(col,0,8),8,5,.48)
      }
      bola(-.096,h*.926,.02,r*.438,h*.137,r*.457,emite(tonos.at(-1),0,8),8,4,.35)
    })
  }
  function follaje(){
    caja(-8.078,.056,-1.608,4.184,.112,2.804,0x657337,.029)
    for(let j=0;j<5;j++)caja(-6.843,.131,-.706-j*.429,.867,.052,.315,0xd7c4a5,.017)
    arbol(-8.44,-1.54,4.931,1.798,[0x2d6a4a,0x38895a,0x779e44,0x99b649,0xc0c845])
    arbol(.116,-10.946,4.562,1.249,[0x225352,0x377751,0x588f48,0x8aae40])
    for(const x of [-3.6,-2.42]){
      const h=x===-3.6?5.46:4.605
      cil(x,1.64,-10.972,.136,3.28,0x633d31)
      bola(x,h*.59,-10.972,.665,h*.328,.797,0x2b6652,8,6,.26)
      bola(x-.043,h*.856,-10.972,.473,h*.204,.531,0x528957,8,5,.28)
    }
    for(let i=0;i<6;i++){
      bola(-9.61+i*.59,.612,-.625,.591,.584,.521,i%2?0x65853d:0x4c864f,7,4,.27)
    }
  }

  // Navidad de verano. Las ampolletas recorren ambos paños y la ochava.
  function fiesta(){
    const dorado=emite(0xffc039,.94), luzEstrella=emite(0xffeb87)
    girar(-2.56,5.864,-2.22,az,()=>{
      cil(0,-.493,0,.047,.794,cobre)
      function punta(i){
        const a=i*PI/5,r=i%2 ? .346 : .786
        return [sin(a)*r,cos(a)*r,0]
      }
      for(let i=0;i<10;i++){
        const a=punta(i),b=punta(i+1)
        cara([a,b,[0,0,.23]],i%2?dorado:luzEstrella)
        tubo(a,b,.027,dorado,5)
      }
      brillo(0,0,.32,1.782,miel,noche ? .328 : .192)
      brillo(0,0,.36,1.049,oro,.276)
    })
    function guia(w,h,z,n,caida){
      const p=i=>[w*(i/n-.5),h-caida*abs(sin(PI*i/(n<=6?n:n/2))),z]
      for(let i=0;i<n;i++){
        tubo(p(i),p(i+1),.076,0x164731,5)
        const [x,y,v]=p(i+.5),c=[0xff3b39,0xffbc3c,menta,0xffde8b][i%4]
        bola(x,y-.084,v+.042,.089,.1,.089,emite(c),6,3)
        brillo(x,y-.084,v+.083,noche ? .485 : .39,c,noche ? .385 : .269)
      }
    }
    girar(-3.47,0,0,0,()=>guia(4.21,2.315,1.095,14,.216))
    girar(0,0,-2.91,PI/2,()=>guia(3.096,2.315,1.095,10,.205))
    girar(-.7,0,-.7,PI/4,()=>{
      guia(1.964,2.91,.386,6,.15)
      const cinta=emite(0xffca54,.65)
      girar(.764,0,.935,.192,()=>{
        sombra(0,0,.79,.69,.79)
        caja(0,.332,0,.709,.651,.678,emite(0xe92238,.361),.032)
        caja(0,.591,0,.76,.149,.728,emite(0xff3343,.335),.028)
        caja(0,.344,0,.15,.677,.739,cinta)
        caja(0,.344,0,.772,.683,.137,cinta)
        for(const s of [-1,1]){
          bola(.121*s,.75,0,.138,.104,.114,cinta)
          bola(.142*s,.75,.055,.071,.061,.081,0xba6325)
        }
        bola(0,.752,0,.076,.097,.114,cinta)
      })
    })
  }

  // Un grifo rojo, la pizarra de la florería y un par de chincoles.
  function barrio(){
    girar(-1.183,0,1.646,.16,()=>{
      const esmalte=turno(emite(0xef261c,.19),emite(0xef261c,.38))
      sombra(0,0,.55,.52,.89)
      cil(0,.099,0,.224,.195,0x444854)
      cil(0,.468,0,.136,.727,esmalte)
      for(const h of [.216,.695])cil(0,h,0,.199,.073,esmalte)
      bola(0,.784,0,.192,.127,.197,esmalte,9,4)
      cil(0,.943,0,.069,.114,0xe69c28,6)
      tubo([-.236,.534,0],[.241,.534,0],.115,esmalte,8)
      for(const s of [-1,1])tubo([s*.23,.534,0],[s*.301,.534,0],.127,oro,8)
      tubo([0,.474,0],[0,.474,.191],.094,esmalte,8)
    })
    girar(1.203,0,-.942,.935,()=>{
      sombra(0,0,.77,.676,.655)
      for(const s of [-1,1])for(const j of [-1,1])
        viga([s*.364,0,j*.282],[s*.364,1.092,0],.081,.081,cobre)
      const e=unit([0,1,-.257])
      local([0,.637,.138],X,e,cross(X,e),()=>{
        caja(0,0,0,.796,.934,.073,cobre,.024)
        caja(0,0,.041,.684,.806,.023,0x143d42)

        caja(0,-.165,.061,.479,.034,.022,crema)
        caja(0,-.257,.061,.321,.034,.022,crema)
      })
    })
    function ave(x,y,z,a){
      girar(x,y,z,a,()=>{
        tubo([0,0,0],[0,.164,0],.02,tinta,5)
        bola(0,.198,0,.21,.149,.149,0xb3845b,6,4)
        bola(.134,.33,0,.134,.126,.112,hierro,6,4)
        bola(-.073,.228,.087,.166,.095,.088,0x834536,6,3)
        tubo([.198,.332,0],[.362,.323,0],.057,oro,5,.01)
        tubo([-.103,.17,0],[-.411,.24,0],.077,hierro,5,.045)
      })
    }
    ave(-9.438,6.91,1.48,.05)
    ave(-10.38,6.95,1.48,2.54)
  }

  // El extremo de cada lote se reserva para adornos desmontables.
  function decorar(){
    const amor=temporada==='san-valentin', patria=temporada==='fiestas-patrias'
    const blanco=emite(0xfff6de,.8), dorado=emite(0xffc038,.98)
    const perfil=(p,c,z)=>cara(p.map(([x,y])=>[x,y,z]),c,Z)
    girar(1.203,0,-.942,.935,()=>{
      const e=unit([0,1,-.257])
      local([0,.637,.138],X,e,cross(X,e),()=>{
        if(amor){
          for(const j of [-1,1])perfil([[0,.21],[.1*j,.31],[.23*j,.275],[.27*j,.15],[0,-.11]],emite(0xff304e),.08)
        }else if(patria){
          perfil([[-.29,0],[-.24,.19],[0,.31],[.24,.19],[.29,0]],dorado,.08)
          perfil([[-.22,.03],[0,.22],[.22,.03]],blanco,.09)
        }else margarita(0,.116,.072,.194)
      })
    })
    grupo=10
    if(temporada==='navidad')fiesta()
    if(patria||temporada==='anio-nuevo'){
      grupo=0
      // Las tiras cuelgan de los aisladores, con la misma flecha del cable.
      const p=cable([-4.15,6.7,-10.08],[1.903,6.42,-10.43],.99,.024,blanco)
      for(let i=0;i<10;i++){
        const a=p((i+.06)/10),b=p((i+.94)/10),c=mix(a,b,.5)
        if(patria)cara([a,b,add(c,Y,-.67)],[emite(0x125dcc,.86),blanco,emite(0xff302c,.93)][i%3])
        else{
          bola(...c,.112,.154,.112,i%2?blanco:dorado,6,3)
          brillo(...c,.69,oro,.44)
          if(i%3===0){
            const q=k=>add(c,[.097*cos(k),-.086*k,.1*sin(k)])
            for(let k=0;k<10;k++)viga(q(k),q(k+1),.046,.063,dorado)
          }
        }
      }
      grupo=20
      if(patria){
        girar(-5.32,7.83,-8.68,az,()=>{
          cil(0,1.03,0,.042,2.08,blanco,6)
          bola(0,2.1,0,.087,.087,.087,dorado)
          const q=(i,j)=>[i*.581,2-j*.577+.059*sin(i*2),.113*sin(i*2.4)]
          for(let i=0;i<3;i++)for(let j=0;j<2;j++)
            cara([q(i,j),q(i+1,j),q(i+1,j+1),q(i,j+1)],j?emite(0xf5282c,.86):i?blanco:emite(0x1648a3,.8))
          for(let i=0;i<10;i++){
            const p=k=>{
              const r=k%2 ? .096 : .247
              return [.29+r*sin(k*PI/5),1.73+r*cos(k*PI/5)]
            }
            perfil([p(i),p(i+1),[.29,1.73]],blanco,.121)
          }
        })
      }else{
        girar(-4.73,6.3,-6.3,PI/2,()=>{
          caja(0,0,0,3.03,1.31,.12,0x0e2542,.054)
          rotulo('2027',0,0,.079,2.84,.864,dorado)
          brillo(0,0,.19,1.99,oro,.165)
        })
        grupo=10
        for(const x of [-3.69,-3.29]){
          cil(x,1.47,.34,.027,.64,blanco,6)
          cil(x,1.18,.34,.142,.026,blanco)
          cil(x,1.79,.34,.065,.36,dorado,8,.171)
          cil(x,1.968,.34,.179,.048,blanco)
        }
      }
    }
    if(amor){
      grupo=0
      // Dos marcos esmaltados contra la reja.
      for(const j of [0,1])girar(-8.57+j*1.82,0,.54+j*.26,-.17,()=>{
        const marco=emite(j?0xff5348:menta,.81)
        sombra(0,0,1.34,.46,.72)
        const a=[-.59,.413,0],b=[.59,.413,0],c=[0,.381,0],d=[-.21,.956,0],e=[.396,.88,0]
        for(const [u,v] of [[a,c],[a,d],[d,c],[c,e],[d,e],[b,e]])
          tubo(u,v,.043,marco,5)
        viga(d,[-.24,1.116,0],.048,.048,crema)
        caja(-.239,1.134,0,.294,.083,.167,tinta)
        viga(e,[.33,1.19,0],.062,.069,crema)
        caja(.33,1.19,0,.057,.058,.56,tinta)
        for(const x of [-.59,.59]){
          const p=(k,r)=>[x+r*cos(T*k/16),.412+r*sin(T*k/16),.044]
          for(let k=0;k<16;k++){
            cara([p(k,.41),p(k+1,.41),p(k+1,.333),p(k,.333)],tinta)
            if(!(k%2))viga(p(k,.338),p(k,0),.019,.016,0xb8c7c0)
          }
        }
      })
    }
    if(temporada==='pascua'){
      // Canasto de huevos con franjas de azúcar.
      for(const [x,z,c] of [[-2.06,1.07,0x69deee],[-2.49,1.11,0xff8db7],[.88,-1.83,0xf8c23c],[1.12,-2.37,0xb997ef]]){
        sombra(x,z,.44,.42,.71)
        bola(x,.327,z,.244,.332,.244,emite(c,.66),10,6)
        cil(x,.342,z,.249,.11,blanco)
        cil(x,.474,z,.232,.043,dorado)
      }
      girar(.342,0,-.389,az,()=>{
        sombra(0,0,.49,.46,.69)
        bola(0,.279,0,.263,.296,.259,blanco)
        bola(0,.68,0,.308,.27,.269,blanco,9,5)
        for(const s of [-1,1]){
          bola(s*.147,1.044,0,.103,.303,.082,blanco)
          bola(s*.147,1.044,.056,.067,.231,.046,emite(0xfa9388,.68))
          bola(s*.123,.73,.23,.038,.048,.039,tinta)
        }
        bola(0,.652,.267,.05,.034,.037,rojo)
      })
      for(let j=0;j<26;j++){
        const x=rnd()*1.56
        girar(j%2?x:-2.17-rnd()*4,.03,j%2?-1.95-rnd()*4:1.42+rnd()*.52,rnd()*T,()=>{
          cara([[-.16,0,0],[0,.041,.097],[.16,0,0],[0,0,-.091]],emite(j%3?0xe67919:oro,.46))
        })
      }
    }
    if(temporada==='halloween'){
      const fuego=emite(0xffef67)
      for(const [x,z,r] of [[.28,-.248,.421],[-2.198,1.393,.36],[-2.748,1.484,.25]]){
        girar(x,0,z,az,()=>{
          sombra(0,0,r*1.7,r*1.5,.86)
          const p=(u,v)=>[u*r,v*r]
          for(let i=0;i<8;i++){
            const t=i*T/8
            bola(.546*r*cos(t),.84*r,.546*r*sin(t),r*.514,r*.824,r*.505,emite(i%2?0xff6207:0xff8414,.67),6,4)
          }
          cil(0,r*1.71,0,r*.14,r*.39,0x62712e,7)
          const a=V[1],b=U[1]
          local([0,.84*r,0],X,[0,b,-a],[0,a,b],()=>{
            for(const s of [-1,1])perfil([p(.55*s,.39),p(.121*s,.117),p(.55*s,.098)],fuego,r*1.07)
            perfil([p(-.52,-.11),p(0,-.25),p(.52,-.11),p(.29,-.42),p(-.29,-.42)],fuego,r*1.05)
          })
          brillo(0,.95*r,r*1.13,1.15,0xff6807,.26)
        })
      }
      // Telaraña entre la lona y la ménsula del toldo.
      const q=(k,d)=>[-5.5+1.33*cos(k*PI/12)*d,2.325-1.14*sin(k*PI/12)*d,1.078]
      for(let i=0;i<=6;i++){
        viga(q(i,0),q(i,1),.022,.023,blanco)
        if(i)for(const r of [.24,.49,.73,1])viga(q(i-1,r),q(i,r),.017,.019,blanco)
      }
      grupo=20
      girar(-7.71,6.39,-4.074,0,()=>{
        caja(0,0,0,1.96,1.05,.059,0x090d1b)
        for(const s of [-1,1]){
          perfil([[s*.116,0],[s*.819,.279],[s*.676,-.124],[s*.38,-.178]],dorado,.045)
          bola(s*.47,0,.052,.043,.175,.036,tinta)
          brillo(s*.47,0,.128,.74,0xff6600,.32)
        }
      })
    }
  }

  // Filtramos la ocupación en tres escalas. La normal de cada vértice
  // orienta un cono de muestreo hacia el espacio libre sobre su cara.
  function hornear(){
    const niveles=[vox]
    for(let s=N;s>(modesto?48:24);s/=2){
      const src=niveles.at(-1),dst=new Float32Array(src.length/8)
      let k=0
      for(let y=0;y<src.length;y+=2*s*s)for(let z=0;z<s*s;z+=2*s)for(let x=0;x<s;x+=2){
        const a=y+z+x,b=a+s*s
        dst[k++]=min(1,.19*(src[a]+src[a+1]+src[a+s]+src[a+s+1]+src[b]+src[b+1]+src[b+s]+src[b+s+1]))
      }
      niveles.push(dst)
    }
    function campo(x,y,z,l){
      const w=N>>l,r=1/(1<<l),v=niveles[l]
      x=x*r-.5;y=y*r-.5;z=z*r-.5
      const i=floor(x),j=floor(y),k=floor(z)
      if(i<0||k<0||j<0||i>=w-1||k>=w-1||j>=(112>>l)-1)return 0
      const a=i+k*w+j*w*w,b=a+w*w
      x-=i;y-=j;z-=k
      return (1-y)*((1-z)*((1-x)*v[a]+x*v[a+1])+z*((1-x)*v[a+w]+x*v[a+w+1]))+
         y*((1-z)*((1-x)*v[b]+x*v[b+1])+z*((1-x)*v[b+w]+x*v[b+w+1]))
    }
    const p=solidos
    for(let i=0;i<usados;i+=13){
      const previo=p[i+11]
      if(previo<0){
        p[i+11]=p[i+11+previo]
        p[i+12]=p[i+12+previo]
        continue
      }
      const x=p[i]*10+124, y=p[i+1]*10+9,z=p[i+2]*10+124
      const a=p[i+3],b=p[i+4],c=p[i+5]
      let ao=0
      for(let l=1;l<(modesto?3:4);l++){
        const d=(1<<l)*.91
        ao+=campo(x+a*d,y+b*d,z+c*d,l)*(modesto ? .368 : .28)
      }
      p[i+11]=max(.42,1-ao)
      if(p[i+10]===3||p[i+10]===4||p[i+9]===1||a*sol[0]+b*sol[1]+c*sol[2]<-.06)continue
      let luz=1
      for(let t=1.5;t<74 && luz>.04;t=modesto?t*1.39+2.4:t*1.17+1.5){
        luz*=1-min(1,campo(x+a*1.24+t*sol[0],y+b*1.24+t*sol[1],z+c*1.24+t*sol[2],t<12?1:2)*1.45)
      }
      p[i+12]=luz
    }
    // Huella fija de la luz en el piso, proyectada una sola vez al montar la maqueta.
    const mask=new Uint8Array(N*N)
    for(let y=10;y<112;y++){
      const dx=Math.round((9-y)*sol[0]/sol[1]),dz=Math.round((9-y)*sol[2]/sol[1])
      for(let z=max(0,-dz);z<min(N,N-dz);z++)for(let x=0;x<N-dx;x++){
        if(vox[y*A+z*N+x])mask[(z+dz)*N+x+dx]=255
      }
    }
    gl.bindTexture(gl.TEXTURE_2D,textura)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,N,N,0,gl.RED,gl.UNSIGNED_BYTE,mask)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  }

  // Límites proyectados sobre los ejes de la cámara. Sin halos ni sombras.
  function limites(datos=solidos,inicio=0,fin=usados,moviles=false){
    let izq=Infinity,der=-Infinity,abajo=Infinity,arriba=-Infinity
    for(let i=inicio;i<fin;i+=13){
      if(moviles && datos[i+10]!==5 && datos[i+10]!==26)continue
      const x=datos[i],y=datos[i+1],z=datos[i+2]
      const u=x*R[0]+z*R[2],v=x*U[0]+y*U[1]+z*U[2]
      izq=min(izq,u);der=max(der,u);abajo=min(abajo,v);arriba=max(arriba,v)
    }
    return {izq,der,abajo,arriba}
  }
  function construir(){
    // Se mide primero el barrio hasta la solera. Si al ajustarlo por alto
    // sobran laterales, quitamos calzada antes de cerrar el canto.
    vereda()
    const b=limites(solidos)
    const sobra=W/H*(b.arriba-b.abajo)-(b.der-b.izq)
    calzada(max(0,min(1,sobra/3.8)))
    return limites()
  }
  function encuadre({izq,der,abajo,arriba}){
    const margen=min(W,H)*.016
    const zoom=min((W-2*margen)/(der-izq),(H-2*margen)/(arriba-abajo))
    return [(izq+der)/2,(arriba+abajo)/2,2*zoom/W,2*zoom/H]
  }

  // El rectángulo se redondea hacia afuera en píxeles físicos, con espacio
  // para el giro del papel y la ondulación de la cola.
  function zonaMovil([cx,cy,sx,sy]){
    const b=limites(solidos,0,usados,true)
    const x=u=>lienzo.width*.5*(1+(u-cx)*sx), y=v=>lienzo.height*.5*(1+(v-cy)*sy)
    const l=floor(x(b.izq-.46))-1,r=ceil(x(b.der+.46))+1
    const d=floor(y(b.abajo-.46))-1,t=ceil(y(b.arriba+.46))+1
    return {rect:[l,d,r-l,t-d],izq:cx+(2*l/lienzo.width-1)/sx,der:cx+(2*r/lienzo.width-1)/sx,
      abajo:cy+(2*d/lienzo.height-1)/sy,arriba:cy+(2*t/lienzo.height-1)/sy}
  }

  const programa=gl.createProgram(), textura=gl.createTexture()
  for(const [tipo,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
    const s=gl.createShader(tipo)
    gl.shaderSource(s,src)
    gl.compileShader(s)
    gl.attachShader(programa,s)
    gl.deleteShader(s)
  }
  for(const [i,k] of ['punto','normal','color','material'].entries())gl.bindAttribLocation(programa,i,k)
  gl.linkProgram(programa)
  if(!gl.getProgramParameter(programa,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(programa))
  gl.useProgram(programa)
  const u=k=>gl.getUniformLocation(programa,k)
  const modo=u('modo'),brisa=u('brisa'),pesos=u('pesos')
  gl.uniform3fv(u('sol'),sol)
  gl.uniform3fv(u('farol'),farol)
  gl.enable(gl.DEPTH_TEST)
  const lotes=[solidos,sombras,luces].map(datos=>{
    const vao=gl.createVertexArray(),vertices=gl.createBuffer(),indices=gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
    for(let j=0;j<4;j++){
      gl.enableVertexAttribArray(j)
      gl.vertexAttribPointer(j,j===3?4:3,gl.FLOAT,false,52,j*12)
    }
    if(datos===solidos)gl.bufferData(gl.ARRAY_BUFFER,datos.byteLength,gl.STATIC_DRAW)
    return {datos,vao,vertices,indices}
  })
  let zona,marco,base,cotas,aspecto,msConstruir,msHornear,terminado=false
  let activo=true,ultimo,tiempo=0,sel=-1,inicio,desde,valor=[0,0,0]

  // Los índices para el recorte incluyen los objetos que quedan detrás del papel.
  function subir(inicial){
    for(const l of lotes){
      const d=l.datos,fin=d===solidos?usados:d.length
      gl.bindVertexArray(l.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER,l.vertices)
      if(d===solidos){
        const ini=inicial?0:base.s
        gl.bufferSubData(gl.ARRAY_BUFFER,ini*4,d.subarray(ini,fin))
      }else gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW)
      l.total=fin/13
    }
    recortar()
  }
  function recortar(){
    zona=zonaMovil(marco)
    for(const l of lotes){
      gl.bindVertexArray(l.vao)
      const ids=[],d=l.datos
      for(let i=0;i<l.total*13;i+=39){
        const b=limites(d,i,i+39)
        if(b.der<zona.izq||b.izq>zona.der||b.arriba<zona.abajo||b.abajo>zona.arriba)continue
        const j=i/13
        ids.push(j,j+1,j+2)
      }
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ids),gl.STATIC_DRAW)
      l.parcial=ids.length
    }
  }
  function montar(rehacer,hora=rehacer){
    if(rehacer){
      const t=performance.now()
      aspecto=W/H
      const el=(31-11.5*max(0,min(1,(aspecto-1.18)/.48)))*PI/180
      V=[sin(az)*cos(el),sin(el),cos(az)*cos(el)]
      U=cross(V,R)
      usados=sombras.length=luces.length=cambios.length=detalles.length=0
      vox=new Uint8Array(A*112)
      seed=815
      grupo=20
      oficinas()
      realce(-5.71,6.37,-3.75,2.32,.185)
      grupo=10
      floreria()
      realce(-.39,3.16,-.39,1.76,.18)
      realce(-.05,.07,-.05,2.09,.25)
      grupo=30
      taller()
      realce(.69,3.78,-7.69,2.23,.18)
      realce(.76,1.61,-7.69,2.35,.215)
      grupo=0
      colectivo()
      luminaria()
      tendido()
      volantin()
      reja()
      follaje()
      barrio()
      cotas=construir()
      base={s:usados,a:sombras.length,b:luces.length,seed}
      const h=performance.now()
      hornear()
      vox=null
      base.ms=h-t
      msHornear=performance.now()-h
      gl.uniformMatrix3fv(u('cam'),false,[R[0],U[0],V[0], R[1],U[1],V[1], R[2],U[2],V[2]])
      gl.uniform3fv(u('ojo'),V)
      gl.uniform2f(u('ancla'),dot(nudo,R),dot(nudo,U))
    }
    const t=performance.now()
    usados=base.s
    sombras.length=base.a
    luces.length=base.b
    seed=base.seed
    if(hora){
      iluminar()
      gl.uniform1i(u('noche'),+noche)
    }
    for(const fn of detalles)fn()
    grupo=0
    decorar()
    grupo=0
    marco=encuadre(cotas)
    msConstruir=base.ms+(performance.now()-t)
    gl.uniform1i(u('otono'),+(temporada==='pascua'))
    gl.uniform1i(u('rosas'),+(temporada==='san-valentin'))
    gl.uniform1i(u('terror'),+(temporada==='halloween'))
    subir(hora)
  }
  function realce(x,y,z,r,a){
    decal(luces,add([x,y,z],V,1.48),mul(R,r),mul(U,r),menta,a,5)
  }
  function dibujar(parcial){
    if(terminado)return
    const t=tiempo,a=.086*sin(1.76*t)+.036*sin(3.15*t)
    const pulso=max(0,sin(1.16*t))**12
    gl.uniform4f(brisa,cos(a),sin(a),.101*sin(3.42*t),pulso*(.12+.053*sin(11*t)))
    gl.uniform3fv(pesos,valor)
    if(parcial){
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(...zona.rect)
    }
    gl.disable(gl.BLEND)
    gl.depthMask(true)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    for(const [i,l] of lotes.entries()){
      const n=parcial?l.parcial:l.total
      if(!n)continue
      gl.uniform1i(modo,i)
      if(i){
        gl.enable(gl.BLEND)
        gl.depthMask(false)
        gl.blendFunc(gl.ONE,i===1?gl.ONE_MINUS_SRC_ALPHA:gl.ONE)
      }
      gl.bindVertexArray(l.vao)
      if(parcial)gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_SHORT,0)
      else gl.drawArrays(gl.TRIANGLES,0,n)
    }
    if(parcial)gl.disable(gl.SCISSOR_TEST)
  }
  function pintar(){dibujar(false)}
  function dimensionar(ancho,alto,escala){
    if(terminado)return
    W=ancho;H=alto;dpr=escala
    const w=max(1,Math.round(W*dpr)),h=max(1,Math.round(H*dpr))
    if(lienzo.width!==w)lienzo.width=w
    if(lienzo.height!==h)lienzo.height=h
    gl.viewport(0,0,w,h)
    gl.uniform2f(u('lienzo'),w,h)
    if(aspecto!==W/H)montar(true)
    else recortar()
    gl.uniform4f(u('marco'),...marco)
    pintar()
  }
  function temaActual(){
    gl.uniform3fv(u('marca'),rgb(tema==='claro'?0x0d9488:menta))
  }
  function cambiar(op){
    if(terminado)return
    const luz=op.noche!==undefined&&noche!==op.noche
    const fiestaNueva=op.temporada!==undefined&&temporada!==op.temporada
    if(!luz&&!fiestaNueva&&(!op.tema||op.tema===tema))return
    if(luz)noche=op.noche
    if(fiestaNueva)temporada=op.temporada
    if(op.tema)tema=op.tema
    temaActual()
    if(luz||fiestaNueva)montar(false,luz)
    pintar()
  }
  function fundir(t){
    const f=t*t*(3-2*t)
    valor=desde.map((v,i)=>v*(1-f)+(sel===i?f:0))
    if(t===1)desde=null
    pintar()
  }
  function seleccionar(k){
    if(k===sel)return
    sel=k
    inicio=undefined
    desde=valor
    if(!activo)fundir(1)
  }
  function animar(si){
    if(si===activo)return
    activo=si
    ultimo=undefined
    if(!si&&desde)fundir(1)
  }
  function cuadro(ms){
    if(!activo||terminado)return false
    ultimo??=ms
    const dt=ms-ultimo
    if(dt>=50){
      tiempo+=min(dt,100)*.001
      ultimo=ms
    }
    if(desde){
      inicio??=ms
      fundir(min(1,max(0,(ms-inicio)/400)))
    }else if(dt>=50)dibujar(true)
    return true
  }

  // Sólo se lee el búfer cuando se solicitan partículas. El alfa excluye la sombra.
  function silueta(paso){
    if(!(paso>0))throw RangeError('Paso no positivo')
    const w=lienzo.width,h=lienzo.height,p=new Uint8Array(w*h*4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p)
    const x=[],y=[],marca=[]
    for(let j=paso/2;j<H;j+=paso)for(let i=paso/2;i<W;i+=paso){
      const k=4*((h-1-floor(j*h/H))*w+floor(i*w/W))
      if(p[k+3]<230)continue
      x.push(i-W/2);y.push(j-H/2)
      const r=p[k],g=p[k+1],b=p[k+2]
      marca.push(+(g>133&&b>106&&g>1.46*r||r>220&&g>144&&b<151||min(r,g,b)>222))
    }
    return {x:new Float32Array(x),y:new Float32Array(y),marca:new Uint8Array(marca),n:x.length}
  }
  // Proyección de las esquinas visibles de cada inmueble.
  function zonas(){
    const [x,y,s,t]=marco
    return [
      [[-5.8,3.75,.25],[-5.78,5,-2.22],[.25,3.75,-4.68],[.3,0,-4.5],[-.32,0,-.32],[-5.5,0,.5]],
      [[-10.3,8.2,-4],[-9.6,9,-8.7],[-4.7,8.2,-9.6],[-4.7,5.35,-9.6],[-4.7,3.55,-4],[-10.3,3.55,-4]],
      [[-4.5,3.63,-4.95],[-4.7,5.1,-7.69],[.55,3.6,-10.65],[.45,0,-10.3],[.55,0,-5]]
    ].map((l,servicio)=>({servicio,puntos:l.flatMap(p=>[W*.5*(1+(dot(R,p)-x)*s),H*.5*(1-(dot(U,p)-y)*t)])}))
  }
  function medidas(){
    return {triangulos:lotes.reduce((s,l)=>s+l.total/3,0),llamadas:lotes.length,msConstruir,msHornear}
  }
  function destruir(){
    if(terminado)return
    terminado=true
    lienzo.removeEventListener('webglcontextlost',perder)
    gl.bindVertexArray(null)
    for(const l of lotes){
      gl.deleteVertexArray(l.vao)
      gl.deleteBuffer(l.vertices)
      gl.deleteBuffer(l.indices)
    }
    lotes.length=detalles.length=cambios.length=luces.length=sombras.length=0
    solidos=null
    gl.deleteTexture(textura)
    gl.useProgram(null)
    gl.deleteProgram(programa)
  }
  function perder(){
    destruir()
    alPerder()
  }
  lienzo.addEventListener('webglcontextlost',perder)
  temaActual()
  dimensionar(W,H,dpr)
  return {pintar,cuadro,seleccionar,animar,dimensionar,cambiar,silueta,zonas,medidas,destruir}
}

// El dígito de las decenas identifica la fachada, las unidades el material.
const vert=`#version 300 es
in vec3 punto;
in vec3 normal;
in vec3 color;
in vec4 material;
uniform mat3 cam;
uniform vec4 marco,brisa;
uniform vec2 ancla;
uniform vec3 pesos,marca;
uniform bool otono,rosas,terror;
out float elegido;
out vec3 p, n, c;
out vec4 m;
void main(){
  p=punto; n=normal; c=color; m=material;
  int grupo=int(m.y)/10;
  elegido=grupo==0?0.:pesos[grupo-1];
  m.y-=float(grupo*10);
  if(m.y==8. && otono){
    c=mix(vec3(.76,.16,.035),vec3(1.,.78,.16),c.r);
    m.x=.19;
  }
  if(m.y==9. && rosas){
    c=mix(vec3(.84,.008,.08),vec3(1.,.26,.37),c.g);
    m.x=.63;
  }
  if(m.y>=8.)m.y=0.;
  if(terror && grupo==1 && m.y==2.)c=vec3(1.,.35,.033);
  vec3 v=cam*p;
  if(m.y==5.){
    vec2 d=v.xy-ancla;
    v.xy=ancla+mat2(brisa.x,brisa.y,-brisa.y,brisa.x)*d;
    v.x+=brisa.z*smoothstep(0.,2.,-d.y);
  }
  if(m.y==6.){
    m.y=2.;
    m.x-=brisa.w;
  }
  gl_Position=vec4((v.xy-marco.xy)*marco.zw,-v.z*.038,1.);
}`
const frag=`#version 300 es
precision highp float;
uniform sampler2D huella;
uniform vec2 lienzo;
uniform vec3 ojo,sol,farol;
uniform bool noche;
uniform int modo;
uniform vec3 pesos,marca;
in float elegido;
in vec3 p,n,c;
in vec4 m;
out vec4 salida;
float linea(float t,float a,float b){return 1.-smoothstep(a,b,abs(t));}
float grano(vec2 st){return fract(52.982*fract(dot(st,vec2(.06711,.00584))))-.5;}
float foco(vec3 l,vec3 escala){
  vec3 d=(p-l)*escala;
  return exp(-dot(d,d));
}
void main(){
  float resto=pesos.x+pesos.y+pesos.z-elegido;
  if(modo!=0){
    float r=length(n.xy);
    float f=1.-smoothstep(.0,1.,r);
    if(round(n.z)==1.) f=(1.-smoothstep(.67,1.,abs(n.x)))*(1.-smoothstep(.28,1.,abs(n.y)));
    if(round(n.z)==2.) f=exp(-r*r*6.)+.5*exp(-r*r*53.)-.0025;
    // La sombra del tablero se desvanece antes de tocar el borde del lienzo.
    if(round(n.z)==4.){
      vec2 d=min(gl_FragCoord.xy,lienzo-gl_FragCoord.xy);
      f*=smoothstep(1.,max(2.,.075*min(lienzo.x,lienzo.y)),min(d.x,d.y));
    }
    float a=m.x*max(0.,f);
    vec3 tinta=c;
    if(round(n.z)==5.){
      a*=elegido;
      tinta=mix(marca,vec3(.45,1.,.91),.48);
    }else if(modo==2)a*=1.-.35*resto;
    salida=vec4(tinta*a,modo==1?a:0.);
    return;
  }
  float ao=m.z, directa=m.w, em=m.x;
  vec3 base=c;
  float g=grano(gl_FragCoord.xy);
  // Variaciones sutiles de la pintura y del corte de las piezas.
  if(m.y<.5){
    float veta=sin(p.y*47.+sin(3.*(p.x+p.z)))+sin(p.z*73.+p.x*31.+3.*sin(p.y));
    base+=.005*veta;
  }
  if(m.y>2.5 && m.y<4.5){
    if(!noche){
      vec2 uv=(p.xz*10.+124.)/192.;
      float s=0.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)
        s+=texture(huella,uv+vec2(i,j)*.0056).r;
      directa=1.-s/9.;
    }
    ao=1.;
    base+=g*.034;
    if(m.y>3.5){
      vec2 d=abs(fract((p.xz+.19)/1.08)-.5);
      float k=min(d.x,d.y);
      base*=1.-.16*linea(k,.0,.058);
      base+=.021*linea(k-.045,.0,.035)+.042*grano(floor((p.xz+.19)/1.08+.5));
    }
  }
  vec3 acento=vec3(.369,.918,.831);
  vec3 calido=vec3(1.,.53,.17);
  float ll=foco(farol,vec3(.59,.45,.59));
  float tienda=foco(vec3(-2.84,1.24,.56),vec3(.40,.61,.78))
     +foco(vec3(.32,1.24,-2.38),vec3(.84,.65,.57));
  float taller=foco(vec3(.1,1.12,-7.8),vec3(.79,.61,.45));
  vec3 luz;
  float rim=pow(1.-clamp(dot(ojo,n),0.,1.),2.8);
  if(noche){
    float luna=max(0.,dot(n,normalize(vec3(.52,1.,-.6))));
    float local=foco(vec3(-3.5,2.14,1.5),vec3(.32,.53,.47))
               +foco(vec3(-.6,1.96,-.54),vec3(.48,.5,.54));
    float pisos=foco(vec3(-7.5,5.15,-3.5),vec3(.41,.39,.95))
               +foco(vec3(-4.46,6.64,-7.5),vec3(.86,.65,.43));
    luz=vec3(.294,.385,.613)+vec3(.15,.25,.29)*luna;
    luz+=calido*(local*.37+pisos*.39);
    luz+=acento*ll*.91+calido*(tienda*.52+taller*.91);
  }else{
    float nl=dot(n,sol);
    float tono=smoothstep(-.05,.24,nl)*(.5+.5*max(nl,0.))*directa;
    luz=vec3(.648,.712,.81)+.066*n.y+vec3(.55,.408,.21)*tono;
    luz+=vec3(.115,.068,.02)*max(0.,-n.y);
    luz+=calido*(tienda*.2+taller*.53);
    luz+=vec3(.09,.031,.002)*max(0.,n.z)*directa;
  }
  vec3 pintura=base*luz*ao+vec3(.64,.85,1.)*rim*(noche ? .25 : .16)*ao;
  if(noche){
    float cielo=smoothstep(.4,5.4,p.y);
    pintura+=vec3(.037,.081,.132)*cielo*(.56+.59*n.y)*ao;
    pintura+=vec3(.116,.062,.024)*tienda*ao;
    pintura+=vec3(.37,.65,.68)*ll*.128*ao;
    pintura+=vec3(.065,.109,.15)*foco(vec3(-5.,.81,3.72),vec3(.42,1.19,1.))*ao;
  }else{
    pintura-=.485*max(pintura-.85,vec3(0.));
  }
  if(m.y>.5 && m.y<1.5){
    float v=p.y*.36+dot(p,vec3(n.z,0.,-n.x))*.52;
    float reflejo=linea(fract(v*.63)-.5,.025,.088)+.6*linea(fract(v*.63)-.34,.0,.027);
    float alto=fract((p.y-.17)/2.48);
    vec3 cielo=mix(vec3(.04,.125,.15),vec3(.35,.75,1.),alto*.66);
    pintura+=cielo*(.28+.15*n.z+.28*reflejo+.1*sin(v))*mix(.66,1.,ao)*(noche ? .52 : 1.);
  }
  if(m.y>1.5 && m.y<2.5){
    base+=vec3(.015,.11,.15)*cos(p.y*3.+p.x+p.z);
    base*=.76+.24*ao;
  }
  pintura=mix(pintura,base,em);
  // Letreros y luminarias de alero, con un reflejo en el vidrio.
  pintura=mix(pintura,vec3(dot(pintura,vec3(.27,.62,.11))),.24*resto);
  pintura*=1.-.225*resto;
  pintura+=elegido*(pintura*.112+vec3(.016,.05,.045)*ao);
  if(round(m.y)==7.){
    vec3 acento=m.x>0.?mix(marca,vec3(.88,1.,.94),.55):marca;
    pintura=mix(pintura,acento,elegido*(1.-.57*max(0.,n.y)));
  }
  if(m.y>.5 && m.y<2.5){
    float banda=.23+.18*fract((p.y-.17)/2.48);
    pintura=mix(pintura,marca*1.17,elegido*(m.y<1.5?banda:.16));
  }
  salida=vec4(pintura+g*.012,1.);
}`
