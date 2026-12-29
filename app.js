/* Ginga · app de teste (MVP). Regras: claude/REGRAS-DO-JOGO.md v1.1 */
{
/* ================= utilidades ================= */
const $=s=>document.querySelector(s);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=(n,c='currentColor',s=20)=>`<svg class="ico" viewBox="0 0 24 24" style="width:${s}px;height:${s}px" aria-hidden="true">${(ASSETS.icons[n]||ASSETS.glyph[n]||'').split('{C}').join(c)}</svg>`;
const fmt=n=>Number(n).toLocaleString('pt-BR');
const plural=(n,a,b)=>n===1?a:b;
const rnd=(a,b)=>a+Math.random()*(b-a);
const LOGO='<span class="logo" aria-label="ginga">'+[['g','0.05em',-5],['i','-0.067em',4],['n','0.033em',-3],['g','-0.05em',5],['a','0.042em',-4]].map(([c,y,r])=>`<span style="transform:translateY(${y}) rotate(${r}deg)">${c}</span>`).join('')+'<b>.</b></span>';
const PILC={aq:'#FFB86B',mob:'#8FD3FF',forca:'#D4FA85',cardio:'#FF7A90',al:'#C6A8FF'};
const PRO='Se a dor continuar, procure um médico ou fisioterapeuta. O Ginga adapta o treino, mas não substitui uma avaliação.';

/* ================= regras (REGRAS-DO-JOGO v1.1) ================= */
const XP={treino:60,leve:20,extra:10,extraDia:30,checkin:5,perfeita:10,comboNivel:3,comboMax:12,seqMax:10,foto:10,duelo:20,empate:10,coletivo:50,tetoDia:100};
const ZONES=[['podio','PÓDIO',1,3,'#F5C84B','#2a2410','Medalha da rodada e baú bônus'],['cola','NA COLA',4,8,'#8FD3FF','#16222b','Pertinho do pódio. Um treino muda tudo'],['ginga','NA GINGA',9,16,'#C6A8FF','#1d1a26','Meio da tabela, mantendo o ritmo'],['aquec','AQUECENDO',17,20,'#E07A4F','#2a1a14','XP em dobro no 1º treino completo da próxima rodada']];
const zoneOf=pos=>ZONES.find(z=>pos>=z[2]&&pos<=z[3])||ZONES[3];
let ligaOk=()=>true; // no site: só depois de carregar a turma

/* ================= estado ================= */
const NET=window.GINGA_NET||null; // site com contas de verdade (Supabase). null = app de teste, com liga simulada
let KEY=NET?'ginga-visitante':'ginga-beta-1';
const fresh=()=>({v:1,at:0,profile:null,account:null,logged:false,introSeen:false,start:null,offset:0,
  days:{},plans:{},checkins:{},painRuns:{},streak:0,best:0,lastDone:null,freezes:0,xp:0,
  weekKey:null,weekXp:0,ligaStart:null,ligaSeen:false,warmX2:false,medals:[],results:[],pending:[],
  sessions:0,perfect:0,combo4:0,levelUps:0,rainUsed:0,early:0,pmin:{aq:0,mob:0,forca:0,cardio:0,al:0},adj:{},log:[],
  baus:{},bauCount:0,bauBig:0,savedByIce:0,lostOnce:false,comeback:0,
  rel:{done:{},seen:{},run:null,force:null},relCount:0,relPark:0,relBike:0,relSkate:0,
  bora:{sent:{},total:0,recv:0,recvDays:{}},photos:0,photoDays:{},feed:[],conq:{},notif:false,ckStreak:0,lastCk:null,
  duel:null,extras:{},fullDays:0,coletivoPaid:{},zoneDay:{},virada:0,duelWins:0,duelRun:0,rodadaSnap:{}});
let S;try{S=Object.assign(fresh(),JSON.parse(localStorage.getItem(KEY))||{})}catch(e){S=fresh()}
let db=null,uid=null,saveT=null;
function save(){S.at=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}clearTimeout(saveT);saveT=setTimeout(pushDb,1200)}
async function pushDb(){if(!db||!uid)return;try{await db.doc(`data/users/${uid}/beta1`).set({json:JSON.stringify(S),at:S.at})}catch(e){}}
(async()=>{try{if(!window.claude?.use)return;const user=await claude.use('user');db=await claude.use('db');if(!db||!user)return;uid=await user.id();if(!uid)return;
  const snap=await db.doc(`data/users/${uid}/beta1`).get();
  if(snap.exists&&!snap.metadata?.fromCache){const d=snap.data();if(d&&d.at>(S.at||0)){try{const o=JSON.parse(d.json);if(o&&typeof o==='object'){S=Object.assign(fresh(),o);localStorage.setItem(KEY,JSON.stringify(S));if(!['play','rel','checkin'].includes(U.scr)){catchUp();render()}}}catch(e){}}else pushDb()}
  else if(!snap.exists)pushDb()}catch(e){}})();

/* motor de treino e ilustrações (vindo do protótipo Evolua) */
/* ---------- datas ---------- */
const dk=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const parse=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d,12)};
const today=()=>{const d=new Date();d.setHours(12,0,0,0);return addD(d,S.offset)};
const monday=d=>addD(d,-((d.getDay()+6)%7));
const dayN=k=>Math.round((parse(k)-parse(S.start))/864e5)+1;
const PAT={3:[0,2,4],4:[0,1,3,4],5:[0,1,2,4,5],6:[0,1,2,3,4,5]};
const isTrain=k=>(PAT[S.profile.days]||[]).includes(((dayN(k)-1)%7+7)%7);

/* ---------- pilares, lugares, dores ---------- */
const PIL={aq:['Aquecimento','var(--aq)','#FFB86B'],mob:['Mobilidade','var(--mob)','#8FD3FF'],forca:['Força','var(--forca)','#D4FA85'],cardio:['Cardio','var(--cardio)','#FF7A90'],al:['Alongamento','var(--al)','#C6A8FF']};
const ORDER=['aq','mob','forca','cardio','al'];
const PLACES=[['casa','Em casa','Sala, quarto ou garagem'],['rua','Rua ou parque, para caminhar e correr','Calçada, praça, orla, pista'],['parque','Parque com barras e paralelas','Equipamentos de ginástica ao ar livre'],['academia','Academia','Completa, de condomínio ou do trabalho']];
const EQUIP=[['halteres','Halteres','Ou anilhas, kettlebell, garrafas pesadas'],['barra','Barra fixa','De porta ou de parede'],['elastico','Elásticos de resistência',''],['bike','Bicicleta ergométrica ou esteira',''],['corda','Corda de pular',''],['none','Nada além do peso do corpo','Tudo bem, dá para treinar muito assim']];
const REG=[['coluna','Coluna ou lombar'],['pescoco','Pescoço'],['ombro','Ombro'],['cotovelo','Cotovelo'],['punho','Punho ou mão','Tendinite, por exemplo'],['quadril','Quadril ou bacia'],['joelho','Joelho'],['tornozelo','Tornozelo, calcanhar ou pé']];
const REGN=Object.fromEntries(REG.map(([a,b])=>[a,b]));
const NOREG={coluna:'na coluna ou lombar',pescoco:'no pescoço',ombro:'no ombro',cotovelo:'no cotovelo',punho:'no punho ou mão',quadril:'no quadril ou bacia',joelho:'no joelho',tornozelo:'no tornozelo, calcanhar ou pé'},noReg=r=>NOREG[r]||'em '+(REGN[r]||r).toLowerCase();
const LVP=[['leve','Leve'],['moderada','Moderada'],['forte','Forte']];
const WHEN=[['alguns','Só em alguns movimentos'],['mov','Quando me mexo em geral'],['sempre','Mesmo parado']];

/* ---------- biblioteca ---------- */
const L={
aq:[['Marcha no lugar','t',60,'Joelhos na altura do quadril, braços acompanhando o ritmo.'],['Rotação de braços','t',30,'Círculos grandes: metade do tempo para frente, metade para trás.'],['Polichinelo leve','t',45,'Ritmo confortável. Sem impacto: troque por passo lateral.'],['Agachamento lento sem peso','r',10,'Desce em 3 segundos, sobe em 1. Aquece joelho e quadril.'],['Rotação de quadril em pé','t',30,'Mãos na cintura, círculos amplos para os dois lados.']],
mob:[['Gato-vaca','r',8,'De quatro apoios, arredonde e afunde a coluna devagar, junto com a respiração.'],['Quadril 90/90','t',60,'Sentado, leve os joelhos de um lado para o outro sem pressa.'],['Rotação torácica no chão','r',8,'Deitado de lado, abra o braço de cima como um livro. Por lado.'],['Tornozelo na parede','r',10,'Leve o joelho em direção à parede sem tirar o calcanhar do chão. Por lado.'],['Agachamento profundo sustentado','t',40,'Segure em algo se precisar. Peito aberto, calcanhares no chão.'],['Ombro com cabo de vassoura','r',8,'Braços estendidos, passe o cabo da frente para trás do corpo.']],
al:[['Posterior de coxa sentado','t',40,'Alcance os pés sem forçar. Respire fundo e solte.'],['Flexor do quadril ajoelhado','t',30,'Leve o quadril à frente com o glúteo contraído. Por lado.'],['Peitoral na parede','t',30,'Braço a 90° na parede, gire o tronco para longe. Por lado.'],['Postura da criança','t',45,'Quadril nos calcanhares, braços lá na frente.'],['Quadríceps em pé','t',30,'Calcanhar no glúteo, joelhos juntos. Segure em algo. Por lado.']]};
const PROG={push:['Flexão na parede','Flexão inclinada','Flexão de braços','Flexão declinada'],pull:['Remada com mochila','Remada unilateral com mochila','Barra fixa negativa','Barra fixa'],legs:['Agachamento até a cadeira','Agachamento livre','Afundo alternado','Agachamento búlgaro'],hinge:['Ponte de glúteos','Ponte de glúteos com pausa','Ponte unilateral','Ponte unilateral com pausa'],core:['Dead bug','Prancha','Hollow hold','Prancha lateral'],dip:['Mergulho no banco, joelhos dobrados','Mergulho no banco','Mergulho no banco, pernas estendidas','Mergulho entre cadeiras']};
const CUE={push:'Corpo em linha reta da cabeça ao calcanhar, cotovelos a uns 45° do tronco.',pull:'Leve as escápulas para trás antes de puxar. Desça controlando.',legs:'Joelhos na direção dos pés e peso no meio do pé.',hinge:'Contraia os glúteos no topo sem arquear a lombar.',core:'Lombar estável e respiração contínua. Não prenda o ar.',dip:'Ombros longe das orelhas. Desça só até onde não houver dor.',calf:'Suba na ponta dos pés devagar e desça controlando. Segure em algo.',bird:'De quatro apoios, estenda braço e perna opostos sem girar o quadril. Por lado.'};
const DAY={A:['Empurrar + pernas',['push','legs','core','dip','hinge']],B:['Puxar + core',['pull','hinge','core','legs','push']],C:['Corpo inteiro',['legs','push','pull','core','dip']]};
const PARAMS=(G,T,lv,care)=>{const has=x=>G.includes(x),fx=has('flex')?1:0,cd=has('gordura')||has('folego');let sets=[2,3,3][lv]+(has('forca')||has('massa')?1:0);if(care)sets=Math.max(2,sets-1);return{rAdj:has('forca')&&!has('massa')?-2:has('massa')&&!has('forca')?2:0,nAq:T===15?2:3,nM:(T===15?1:2)+fx,nA:(T===15?1:2)+fx,nF:{15:3,25:4,40:5}[T]-fx,sets,cmin:(cd?{15:5,25:8,40:12}:{15:3,25:5,40:8})[T]+(has('gordura')&&has('folego')?2:0)}};
const MIX=(G,T,lv)=>{const q=PARAMS(G,T,lv,false);return{aq:q.nAq*.9,mob:q.nM,forca:q.nF*q.sets*75/60,cardio:q.cmin,al:q.nA*.75}};
const FOCUS=[['forca','Dominar movimentos','Primeira barra, flexão completa, agachamento numa perna só','Força de verdade vem de articulações que se mexem bem. Por isso a mobilidade fica.'],['massa','Ganhar músculo','Corpo mais forte e mais definido no espelho','Músculo cresce com força e recuperação. Mobilidade e alongamento fazem parte disso.'],['gordura','Menos gordura','Mais minutos de cardio','O cardio queima, a força segura o músculo. Os dois juntos dão resultado.'],['folego','Mais fôlego','Cardio mais longo','O fôlego sobe com cardio, e a força protege as articulações no impacto.'],['flex','Mais flexibilidade','Mais mobilidade e alongamento','Flexibilidade com força vira mobilidade útil, a que você leva para o dia a dia.'],['saude','Mais disposição','Equilíbrio entre tudo','Um pouco de tudo, todo dia. É assim que a disposição aparece.']];
const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};

/* ---------- montagem do treino v2 ----------
   Regras e referências: claude/COMO-O-GINGA-MONTA-OS-TREINOS.md
   - divisão da semana pela frequência escolhida, sem repetir o mesmo grupo em dias seguidos
   - dias mais pesados e mais leves (volume x intensidade)
   - fases da jornada (Base, Construção, Evolução, Porta de entrada) e semana leve a cada 4
   - idade, IMC, dor e modo cuidado limitam nível, impacto e volume
   - o tempo do treino é ajustado ao tempo escolhido, com o descanso real */
const SIDE_RX=/búlgaro|unilateral|Prancha lateral|Bird dog|Equilíbrio em um pé/i;
const DAYT={COND:'Fôlego e resistência',SUP:'Força: parte de cima',INF:'Força: pernas e quadril',MOB:'Mobilidade e flexibilidade',CA:'Corpo inteiro A',CB:'Corpo inteiro B',SUP2:'Parte de cima: volume',INF2:'Pernas e quadril: volume'};
const DAYS_SUB={COND:'cardio em destaque e core',SUP:'empurrar, puxar e core',INF:'pernas, glúteos e core',MOB:'dia mais leve, articulações soltas',CA:'pernas, empurrar, puxar e core',CB:'quadril, puxar, empurrar e core',SUP2:'mais repetições, menos peso',INF2:'mais repetições, menos peso'};
const ROT={3:['CA','COND','CB'],4:['COND','SUP','INF','MOB'],5:['COND','SUP','INF','MOB','CA'],6:['COND','SUP','INF','MOB','SUP2','INF2']};
const weekNo=k=>Math.max(1,Math.floor((dayN(k)-1)/7)+1);
function phaseOf(k){const w=weekNo(k),f=w<=4?1:w<=8?2:w<=12?3:4;return{w,f,leve:w%4===0,name:['','Base','Construção','Evolução','Porta de entrada'][f]}}
const REPCAP={'Barra fixa negativa':5,'Barra fixa':8,'Mergulho entre cadeiras':12,'Flexão declinada':12,'Agachamento búlgaro':12,'Ponte unilateral com pausa':12,'Remada unilateral com mochila':12,'Mergulho nas paralelas':10};
const CORE2=['Dead bug','Bird dog','Prancha','Prancha lateral'];
const PREF={
 aq:{SUP:['Rotação de braços','Marcha no lugar','Polichinelo leve'],SUP2:['Rotação de braços','Polichinelo leve','Marcha no lugar'],INF:['Marcha no lugar','Rotação de quadril em pé','Agachamento lento sem peso'],INF2:['Rotação de quadril em pé','Marcha no lugar','Agachamento lento sem peso'],COND:['Marcha no lugar','Polichinelo leve','Rotação de quadril em pé'],MOB:['Rotação de braços','Rotação de quadril em pé','Marcha no lugar'],CA:['Marcha no lugar','Agachamento lento sem peso','Rotação de braços'],CB:['Rotação de quadril em pé','Rotação de braços','Marcha no lugar'],REC:['Marcha no lugar','Rotação de braços','Rotação de quadril em pé']},
 mob:{SUP:['Ombro com cabo de vassoura','Rotação torácica no chão','Gato-vaca'],SUP2:['Rotação torácica no chão','Gato-vaca','Ombro com cabo de vassoura'],INF:['Tornozelo na parede','Quadril 90/90','Agachamento profundo sustentado'],INF2:['Quadril 90/90','Agachamento profundo sustentado','Tornozelo na parede'],COND:['Quadril 90/90','Tornozelo na parede','Rotação torácica no chão'],MOB:['Gato-vaca','Quadril 90/90','Rotação torácica no chão','Tornozelo na parede','Ombro com cabo de vassoura','Agachamento profundo sustentado'],CA:['Gato-vaca','Tornozelo na parede','Ombro com cabo de vassoura'],CB:['Quadril 90/90','Rotação torácica no chão','Gato-vaca'],REC:['Gato-vaca','Quadril 90/90','Rotação torácica no chão','Ombro com cabo de vassoura','Tornozelo na parede']},
 al:{SUP:['Peitoral na parede','Postura da criança','Posterior de coxa sentado'],SUP2:['Postura da criança','Peitoral na parede','Flexor do quadril ajoelhado'],INF:['Posterior de coxa sentado','Flexor do quadril ajoelhado','Quadríceps em pé'],INF2:['Quadríceps em pé','Posterior de coxa sentado','Flexor do quadril ajoelhado'],COND:['Posterior de coxa sentado','Quadríceps em pé','Flexor do quadril ajoelhado'],MOB:['Posterior de coxa sentado','Flexor do quadril ajoelhado','Peitoral na parede','Postura da criança','Quadríceps em pé'],CA:['Posterior de coxa sentado','Peitoral na parede','Quadríceps em pé'],CB:['Flexor do quadril ajoelhado','Postura da criança','Peitoral na parede'],REC:['Posterior de coxa sentado','Postura da criança','Flexor do quadril ajoelhado','Peitoral na parede']}};
const MOVES={SUP:['push','pull','dip','core'],SUP2:['pull','push','core2','dip'],INF:['legs','hinge','calf','core2'],INF2:['hinge','legs','core','calf'],CA:['legs','push','pull','core'],CB:['hinge','pull','push','core2'],COND:['core','bird'],MOB:['bird','core2']};
const VOLDAY={SUP2:['push','dip','pull'],INF2:['legs','hinge'],CB:['push']}; // dia de volume: um nível abaixo e mais repetições
const LIBN=Object.fromEntries(['aq','mob','al'].flatMap(p=>L[p].map(x=>[x[0],[p,x]])));
const painLv=(pains,r)=>pains.reduce((m,x)=>x.r===r?Math.max(m,x.lv==='forte'?3:x.lv==='moderada'||x.when==='sempre'?2:1):m,0);
function estSec(items){let t=0;for(const x of items){const f=x.side?2:1,per=x.k==='t'?x.v*f:x.v*f*3,rest=x.rest!=null?x.rest:(x.p==='forca'?60:20);t+=x.s*per+(x.s-1)*rest+(x.side?5*x.s:0)+10}return t}
function build(k,o={}){
  const P=S.profile,T=+P.time||25,G=(P.goals&&P.goals.length?P.goals:[P.goal||'saude']),has=x=>G.includes(x);
  const pains=[...(P.pains||[]),...(o.extra||[]),...healthFlags(k)],pl=r=>painLv(pains,r);
  const care=careOf(P)||(o.extra||[]).some(x=>x.lv==='forte');
  const age=+P.age||0,bmi=P.height&&P.weight?P.weight/((P.height/100)**2):0,ph=phaseOf(k);
  let lv0=Math.max(0,['ini','int','ava'].indexOf(P.level));if(care)lv0=0;if(age>=50)lv0=Math.min(lv0,1);
  const seed=hash(k+(o.indoor?'i':'')),wkend=[0,6].includes(parse(k).getDay());
  const av=pl2=>!o.indoor&&!!P.places[pl2]&&(P.places[pl2]==='any'||wkend);
  const mode=av('academia')?'academia':av('parque')?'parque':'casa';
  const EQ=new Set(P.equip);if(mode!=='casa'){EQ.add('barra');EQ.add('paralela')}if(mode==='academia')['halteres','polia','bike'].forEach(x=>EQ.add(x));
  const OUT=mode==='parque'?'Parque':null,where={casa:'em casa',parque:'no parque',academia:'na academia'}[mode];
  const kn=pl('joelho'),hip=pl('quadril'),ank=pl('tornozelo'),sp=pl('coluna'),nk=pl('pescoco'),sh=pl('ombro'),el=pl('cotovelo'),wr=pl('punho');
  const noJump=kn||hip||ank||sp||age>=50||bmi>=30||care,noRun=kn||ank||care||bmi>=35||age>=65;
  const upper=sh||el||wr,interval=lv0>=1&&!care&&age<65&&!o.low;
  const okN=n=>!((noJump&&/Polichinelo|Burpee|Pular corda/.test(n))||((kn||hip)&&/profundo/.test(n))||(hip>=2&&/90\/90/.test(n))||(kn>=2&&/Agachamento lento|Quadríceps em pé/.test(n))||(ank>=2&&/Tornozelo na parede/.test(n))||((sh||nk>=2)&&/vassoura/.test(n))||(sh>=2&&/Peitoral na parede|Rotação de braços/.test(n))||((wr>=2||el>=2)&&/Gato-vaca|Bird dog/.test(n))||(sp>=2&&/profundo|Burpee/.test(n))||(sp&&/Burpee/.test(n)));
  const yk=dk(addD(parse(k),-1)),yp=S.plans[yk],yN=new Set(yp?yp.items.map(x=>x.n):[]);
  const wristCue=wr||el?' Punho ou cotovelo sensível: apoie com as mãos fechadas ou nos antebraços.':'';
  const mk=(p,[n,kind,val,cue],sets=1,met=MET0[p],out=null,extra={})=>Object.assign({p,n,k:kind,v:val,s:sets,cue:cue+(p==='mob'&&/Gato-vaca/.test(n)?wristCue:''),met,out,side:/por lado/i.test(cue)||SIDE_RX.test(n)},extra);
  const pickL=(p,dt,n)=>{const pref=(PREF[p][dt]||[]).filter(okN),all=L[p].map(x=>x[0]).filter(okN);let pool=[...pref,...all.filter(x=>!pref.includes(x))];
    const fresh=pool.filter(x=>!yN.has(x));if(fresh.length>=n)pool=[...fresh,...pool.filter(x=>yN.has(x))];
    const rot=seed%Math.max(1,Math.min(pool.length,pref.length||1));const out=[];for(let i=0;i<pool.length&&out.length<n;i++){const x=pool[(i+rot)%pool.length];if(!out.includes(x))out.push(x)}
    return out.map(x=>LIBN[x][1])};
  const cardioOpts=soft=>{
    const rua=mode!=='academia'&&(av('rua')||mode==='parque');let o2;
    if(soft)o2=rua?[['Caminhada leve',3,'Rua']]:[['Marcha leve no lugar',2.8]];
    else if(rua)o2=noRun?[['Caminhada rápida',4.3,'Rua']]:[[['Caminhada rápida',4.3,'Rua']],[['Trote leve',7,'Rua'],['Caminhada rápida',4.3,'Rua']],[['Corrida intervalada (1 min forte, 1 leve)',9,'Rua'],['Trote leve',7,'Rua']]][lv0];
    else if(mode==='academia')o2=noRun?[['Bicicleta ergométrica',6.8],['Esteira, caminhada inclinada',5]]:lv0?[['Esteira, corrida intervalada',9],['Bicicleta ergométrica',6.8],['Esteira, caminhada inclinada',5]]:[['Esteira, caminhada inclinada',5],['Bicicleta ergométrica',6.8]];
    else{o2=[];if(EQ.has('bike'))o2.push(['Bicicleta ergométrica',6.8]);if(EQ.has('corda')&&!noJump&&lv0>0)o2.push(['Pular corda intervalado',9]);
      if(noJump)o2.push(...(lv0?[['Dança livre',5.5],['Marcha acelerada no lugar',3.8]]:[['Marcha acelerada no lugar',3.8],['Dança livre',5.5]]));
      else o2.push(...[[['Marcha + polichinelo intervalados',5],['Dança livre',5.5],['Marcha acelerada no lugar',3.8]],[['Polichinelo intervalado',7.5],['Dança livre',5.5],['Marcha + polichinelo intervalados',5]],[upper||sp?['Polichinelo intervalado',7.5]:['Burpee intervalado (30 s / 30 s)',8],['Polichinelo intervalado',7.5],['Dança livre',5.5]]][lv0])}
    if(mode==='parque')o2=o2.map(x=>[x[0],x[1],'Parque']);
    return o2};
  const cardioMk=(min,soft,dt)=>{const o2=cardioOpts(soft),IV=/intervalad|Burpee|Pular corda/;
    let pool=interval||soft?o2:o2.filter(x=>!IV.test(x[0]));if(!pool.length)pool=o2;
    let c=dt==='COND'&&interval?(pool.find(x=>IV.test(x[0]))||pool[0]):pool[(seed+(S.rot||0))%pool.length];
    if(yN.has(c[0])&&pool.length>1)c=pool.find(x=>!yN.has(x[0])&&x!==c)||c;
    let cue='Respiração ofegante, mas ainda dá para falar frases curtas.';if(c[2])cue+=' Leve água.';if(soft)cue='Ritmo leve: dá para conversar sem esforço.';
    return mk('cardio',[c[0],'t',Math.round(min)*60,cue],1,c[1],c[2]||null)};
  const age50=age>=50;
  /* ---------- dia leve (recuperação) ou sessão de cuidado ---------- */
  if(!isTrain(k)||o.gentle){
    const tgt=(o.gentle?{15:12,25:14,40:16}:{15:10,25:12,40:15})[T]*60;
    const items=[...pickL('aq','REC',1).map(x=>mk('aq',x)),...pickL('mob','REC',o.gentle?2:3).map(x=>mk('mob',x)),null,...pickL('al','REC',2).map(x=>mk('al',x))];
    if(age50&&!ank&&!kn)items.splice(items.length-2,0,mk('mob',['Equilíbrio em um pé','t',20,'Segure em algo se precisar. Olhar fixo à frente. Por lado.'],1,2.3));
    let cm=4;const ci=items.indexOf(null);const est=()=>estSec(items.map((x,i)=>i===ci?cardioMk(cm,true):x));
    while(est()<tgt-45&&cm<12)cm++;while(est()>tgt+45&&cm>3)cm--;items[ci]=cardioMk(cm,true);
    return{title:o.gentle?'Sessão leve de cuidado':'Recuperação ativa',train:false,type:'REC',gentle:!!o.gentle,where:'em casa',indoor:!!o.indoor,care,phase:ph,items};
  }
  /* ---------- dia de treino ---------- */
  const R0=ROT[P.days]||ROT[3];let rot=R0.slice();
  if(has('flex')&&!has('folego')&&!has('gordura')&&rot.length===3)rot=['CA','MOB','CB'];
  const dt=rot[(S.rot||0)%rot.length],volMv=VOLDAY[dt]||[];
  const capOf=m=>{let c=3;if(care)c=0;if(age50)c=Math.min(c,1);
    if(['push','pull'].includes(m)&&(upper||nk))c=Math.min(c,1);if(m==='pull'&&sh>=2)c=0;if(m==='pull'&&mode==='academia'&&sh>=2)c=-1;
    if(m==='legs'){if(kn||hip)c=Math.min(c,1);if(ank>=2)c=0}if(m==='hinge'&&(hip||sp))c=Math.min(c,1);return c};
  const blocked=m=>(m==='dip'&&(upper||nk>=2||age>=65))||(m==='pull'&&sh>=3)||(m==='push'&&(sh>=2||wr>=2||el>=2))||(m==='legs'&&(kn>=2||hip>=2))||(m==='calf'&&ank)||(m==='bird'&&(wr>=2||el>=2))||(m==='bal'&&(kn>=2||ank>=2));
  let mv=MOVES[dt].filter(m=>!blocked(m));
  if(age50&&['INF','INF2','CA','CB','MOB'].includes(dt)&&!blocked('bal')&&!mv.includes('bal'))mv.push('bal');
  for(const x of /^SUP/.test(dt)?['bird','core2','bal']:['hinge','bird','core2','calf','bal'])if(mv.length<2&&!mv.includes(x)&&!blocked(x))mv.push(x);
  const rest=care||age>=65?75:has('gordura')&&!has('massa')?45:60;
  const setsBase=()=>{let s=[1,2,3][lv0];if(lv0===0&&ph.w>=3)s=2;if(ph.f>=2)s++;if((has('forca')||has('massa'))&&ph.f>=2)s++;s=Math.min(s,lv0===0?3:4);
    if(care)s--;if(age>=65)s=Math.min(s,2);if(ph.leve)s--;if(o.low)s--;return Math.max(1,s)};
  let sets=setsBase();const light=['COND','MOB'].includes(dt);
  const yF=new Set(yp?yp.items.filter(x=>x.p==='forca').map(x=>x.n):[]);
  const used=new Set();if(mv.includes('bird')&&!blocked('bird'))used.add('Bird dog');
  if(dt==='MOB'&&yF.has('Equilíbrio em um pé'))mv=mv.filter(m=>m!=='bal');
  const mkF=m=>{
    const A=S.adj[m]||{},rr=Math.max(0,Math.min(2,A.r||0)),base=['core','core2'].includes(m)?'core':m;
    let i=Math.max(0,Math.min(Math.max(0,capOf(base)),lv0+((S.adj[base]||{}).l||0)));const vol=volMv.includes(m);if(vol)i=Math.max(0,i-1);
    let n;
    if(capOf(base)<0){i=0;n='Remada com mochila'}else if(m==='push')n=PROG.push[i];
    else if(m==='pull'){if(mode==='academia'&&i===0)n='Puxada na polia alta';else if(EQ.has('barra'))n=i>=2?PROG.pull[i]:mode==='casa'?PROG.pull[i]:'Remada australiana na barra';else if(EQ.has('halteres')&&i>0)n='Remada unilateral com halter';else if(EQ.has('elastico'))n='Remada com elástico';else n=PROG.pull[Math.min(i,1)]}
    else if(m==='legs')n=PROG.legs[i];else if(m==='hinge')n=PROG.hinge[i];
    else if(m==='core'||m==='core2'){let pool=sp||nk?['Dead bug','Bird dog']:(m==='core'?CPOOL:C2POOL)[i];pool=pool.filter(x=>!(x==='Bird dog'&&(wr>=2||el>=2))&&!used.has(x));if(!pool.length)pool=['Dead bug'];n=pool.find(x=>!yF.has(x))||pool[0]}
    else if(m==='dip')n=EQ.has('paralela')&&i>=2?'Mergulho nas paralelas':PROG.dip[i];
    else if(m==='calf')n='Elevação de panturrilha';else if(m==='bird')n='Bird dog';else if(m==='bal')n='Equilíbrio em um pé';
    used.add(n);
    let kind='r',v;
    if(['Prancha','Hollow hold','Prancha lateral'].includes(n)){kind='t';v=Math.min(60,[20,30,40,40][i]+5*rr)}
    else if(n==='Equilíbrio em um pé'){kind='t';v=ph.f>=2?30:20}
    else if(n==='Elevação de panturrilha')v=15+2*rr;
    else if(['Dead bug','Bird dog'].includes(n))v=8+2*rr+(vol?2:0);
    else{v=10+(has('forca')&&!has('massa')?-2:0)+(has('massa')&&!has('forca')?2:0)+(lv0===0&&ph.f===1?2:0)+2*rr+(vol?4:0);v=Math.max(6,Math.min(15,v));if(REPCAP[n])v=Math.min(v,REPCAP[n]);if(n==='Barra fixa negativa')v=Math.min(v,3+rr)}
    const cue=(m==='bal'?'Segure em algo se precisar. Olhar fixo à frente. Por lado.':CUE[base==='core'?'core':m]||CUE.core)+(['push','dip'].includes(m)?wristCue:'');
    const s=light?Math.max(1,Math.min(2,sets-1)):sets;
    return Object.assign(mk('forca',[n,kind,v,cue],s,lv0===2?5:3.8,null,{mv:base==='core'?'core':m,load:/halter|polia|elástico|paralelas|Barra fixa/.test(n),rest:light?30:rest,vol}));
  };
  const F=mv.map(mkF);
  /* volume e tempo: começa pelo padrão e ajusta até ficar perto do tempo escolhido */
  let nAq=T===15?2:3,nM=dt==='MOB'?(T===15?3:4):(T===15?1:2)+(has('flex')?1:0),nA=dt==='MOB'?(T===15?2:3):(T===15?1:2)+(has('flex')?1:0);
  const cBase={15:3,25:5,40:8}[T]+(has('gordura')||has('folego')?2:0);
  let cm=dt==='COND'?Math.round(T*.5):dt==='MOB'?4:cBase,cmin=dt==='COND'?Math.round(T*.35):3,cmax=dt==='COND'?Math.round(T*.7):dt==='MOB'?(T>=40?14:8):(has('gordura')||has('folego')?15:T>=40?15:9);
  const sCap=lv0===0?3:4;let nF=F.length;
  let mobS=1;const xtra=['SUP','SUP2','COND'].includes(dt)?['core2','bird']:['INF','INF2'].includes(dt)?['core2','bal']:['bird','core2','calf','bal','hinge'],yInf=yp&&['INF','INF2','CA','CB'].includes(yp.type),okX=m=>!mv.includes(m)&&!blocked(m)&&!(yInf&&['calf','bal','hinge'].includes(m));
  const assemble=()=>{const FF=F.slice(0,nF).map(x=>({...x,s:x.s}));return[...pickL('aq',dt,nAq).map(x=>mk('aq',x)),...pickL('mob',dt,nM).map(x=>mk('mob',x,mobS)),...FF,cardioMk(cm,dt==='MOB',dt),...pickL('al',dt,nA).map(x=>mk('al',x))]};
  const tgt=T*60;let items=assemble(),guard=0;
  while(guard++<30){const e=estSec(items);
    if(e>tgt*1.08){
      if(cm>cmin)cm--;else if(nM>(dt==='MOB'?3:1))nM--;else if(nA>(dt==='MOB'?2:1))nA--;else if(F.some(x=>x.s>1)){const acc=F.filter(x=>x.s>1&&['calf','bal','bird','core'].includes(x.mv)),pool=acc.length?acc:F.filter(x=>x.s>1);const x=pool.reduce((a,b)=>b.s>a.s?b:a);x.s--}else if(nF>2)nF--;else if(nAq>2)nAq--;else break}
    else if(e<tgt*.9){
      if(cm<cmax)cm++;else if(nM<(dt==='MOB'?6:3))nM++;else if(nA<(dt==='MOB'?5:3))nA++;else if(!light&&F.some(x=>x.s<sCap)){const x=F.reduce((a,b)=>b.s<a.s?b:a);x.s++}else if(F.length<5&&xtra.some(okX)){const m=xtra.find(okX);mv.push(m);const f=mkF(m);if(f.n&&!F.some(z=>z.n===f.n)&&!yF.has(f.n)){F.push(f);nF=F.length}}else if(dt==='MOB'&&mobS<2)mobS=2;else break}
    else break;
    items=assemble()}
  return{title:DAYT[dt],sub:DAYS_SUB[dt],train:true,type:dt,where,indoor:!!o.indoor,care,adapted:!!((o.extra||[]).length||o.low),phase:ph,items};
}
const MET0={aq:3.5,mob:2.5,al:2.3};
const CPOOL=[['Dead bug','Bird dog','Prancha'],['Prancha','Dead bug','Bird dog'],['Hollow hold','Prancha','Bird dog'],['Prancha lateral','Hollow hold','Prancha']];
const C2POOL=[['Bird dog','Dead bug','Prancha'],['Dead bug','Prancha','Bird dog'],['Prancha lateral','Dead bug','Prancha'],['Prancha lateral','Prancha','Hollow hold']];

const itemMin=x=>estSec([x])/60;
const planMin=p=>Math.max(5,Math.round(p.items.reduce((n,x)=>n+itemMin(x),0)));
const planKcal=p=>Math.round(p.items.reduce((n,x)=>n+(x.met||3)*3.5*70/200*itemMin(x),0)/5)*5;
const fmtT=x=>(x.k==='t'?(x.v>=120?`${x.v/60} min`:`${x.v} s`):`${x.v} reps`)+(x.side?' por lado':'');
const target=x=>(x.s>1?`${x.s} × `:'')+fmtT(x);
const hasOut=p=>p.items.some(x=>x.out);


/* ---------- ilustrações: bonecos em pose ---------- */
const K=['h','n','m','p','e1','w1','e2','w2','k1','a1','k2','a2'];
const pose=s=>s.trim().split(/\s+/).map(t=>t.split(',').map(Number));
const ov=(b,s)=>{const c=b.map(x=>[...x]);s.trim().split(/\s+/).forEach(t=>{const[j,v]=t.split(':');c[K.indexOf(j)]=v.split(',').map(Number)});return c};
const ST=pose('60,14 60,23 60,37 60,51 61,37 62,50 59,37 58,50 61,70 61,89 59,70 59,89');
const FWD=ov(ST,'e1:73,25 w1:86,26 e2:72,25 w2:85,26');
const PZ={ST,FWD,
UP:ov(ST,'e1:61,9 w1:62,-4 e2:59,9 w2:58,-4'),
BAL:ov(ST,'k1:73,58 a1:71,76'),
MARCH:ov(ST,'e1:54,36 w1:50,47 e2:66,35 w2:72,42 k1:73,58 a1:72,76'),
SQ:pose('66,32 62,40 55,53 48,66 74,42 86,44 73,42 85,44 66,72 60,89 65,72 59,89'),
DSQ:pose('64,44 60,52 54,64 50,80 70,60 80,64 69,60 79,64 66,70 60,89 65,70 59,89'),
DSQ2:pose('64,41 60,49 54,62 50,77 70,57 80,61 69,57 79,61 66,69 60,89 65,69 59,89'),
FR:pose('60,14 60,23 60,37 60,51 53,36 51,49 67,36 69,49 56,70 55,89 64,70 65,89'),
JACK:pose('60,14 60,23 60,37 60,51 48,15 42,4 72,15 78,4 52,70 45,89 68,70 75,89'),
HIPL:pose('60,14 60,23 58,37 54,51 41,38 47,50 69,38 61,50 52,70 55,89 61,70 65,89'),
HIPR:pose('60,14 60,23 62,37 66,51 51,38 59,50 79,38 73,50 59,70 55,89 68,70 65,89'),
LUNGE:pose('61,25 60,34 59,48 58,62 60,46 61,58 59,46 58,58 72,72 72,89 52,84 36,88'),
BULA:pose('60,14 59,23 58,37 58,51 59,37 60,50 58,37 57,50 62,70 62,89 46,66 30,64'),
BULB:pose('61,27 60,36 59,50 58,64 60,48 61,60 59,48 58,60 72,72 72,89 46,80 30,64'),
PHI:pose('91,58 84,63 66,68 48,73 84,76 84,89 83,76 83,89 31,81 14,89 30,81 13,89'),
PLO:pose('91,77 84,80 66,82 48,84 74,74 84,89 73,74 83,89 31,87 14,89 30,87 13,89'),
IHI:pose('91,44 84,49 66,58 48,67 84,59 85,70 83,59 84,70 31,78 14,89 30,78 13,89'),
ILO:pose('91,58 84,62 66,69 48,75 74,57 85,70 73,57 84,70 31,82 14,89 30,82 13,89'),
WA:pose('80,17 76,25 70,38 64,52 88,27 99,30 87,27 98,30 61,70 58,89 60,70 57,89'),
WB:pose('88,24 83,31 75,43 66,54 86,44 99,32 85,44 98,32 61,71 58,89 60,71 57,89'),
DHI:pose('91,58 84,63 66,66 48,68 84,76 84,89 83,76 83,89 31,66 14,63 30,66 13,63'),
DLO:pose('91,76 84,79 66,77 48,74 74,73 84,89 73,73 83,89 31,69 14,63 30,69 13,63'),
CAT:pose('89,70 80,66 63,56 46,68 80,78 80,89 79,78 79,89 46,89 28,89 45,89 27,89'),
COW:pose('90,60 80,66 63,74 46,68 80,78 80,89 79,78 79,89 46,89 28,89 45,89 27,89'),
QN:pose('89,66 80,66 63,66 46,68 80,78 80,89 79,78 79,89 46,89 28,89 45,89 27,89'),
BIRD:pose('89,64 80,66 63,66 46,68 92,63 105,61 79,78 79,89 46,89 28,89 30,68 13,67'),
CHILD:pose('80,85 72,84 56,80 36,80 86,88 100,89 85,88 99,89 52,89 32,89 51,89 31,89'),
BRD:pose('14,84 22,86 36,87 50,87 32,89 44,89 31,89 43,89 64,70 72,89 63,70 71,89'),
BRU:pose('14,84 22,86 36,79 52,70 32,89 44,89 31,89 43,89 68,66 72,89 67,66 71,89'),
BR1D:pose('14,84 22,86 36,87 50,87 32,89 44,89 31,89 43,89 64,70 72,89 68,84 87,80'),
BR1U:pose('14,84 22,86 36,79 52,70 32,89 44,89 31,89 43,89 68,66 72,89 70,66 88,61'),
DBA:pose('14,84 22,86 36,87 50,87 23,74 24,61 22,74 23,61 52,70 68,70 51,70 67,70'),
DBB:pose('14,84 22,86 36,87 50,87 14,78 3,74 22,74 23,61 52,70 68,70 66,82 84,84'),
PF:pose('88,66 80,71 62,74 44,77 80,89 94,89 79,89 93,89 28,83 12,89 27,83 11,89'),
PF2:pose('88,65 80,70 62,73 44,75 80,89 94,89 79,89 93,89 28,82 12,89 27,82 11,89'),
HOA:pose('30,78 37,82 52,87 66,87 25,76 13,72 24,76 12,72 80,82 96,78 79,82 95,78'),
HOB:pose('30,73 37,78 52,86 66,87 25,71 13,65 24,71 12,65 80,79 96,72 79,79 95,72'),
SPA:pose('88,57 80,62 66,69 52,75 80,89 92,89 80,49 80,37 32,82 12,89 31,81 11,88'),
SPB:pose('88,59 80,63 66,72 52,80 80,89 92,89 80,50 80,38 32,85 12,89 31,84 11,88'),
DIU:pose('47,27 45,36 46,50 47,64 40,49 37,62 39,49 36,62 66,64 66,89 65,64 65,89'),
DID:pose('47,41 45,50 46,63 47,77 31,52 37,62 30,52 36,62 66,68 66,89 65,68 65,89'),
HANG:pose('60,13 60,22 60,36 60,50 64,9 66,-4 56,9 54,-4 62,67 62,84 58,67 58,84'),
CHIN:pose('60,-1 60,8 60,22 60,36 72,8 66,-4 48,8 54,-4 62,53 62,70 58,53 58,70'),
AUA:pose('92,70 84,68 66,74 48,79 84,55 84,42 83,55 83,42 31,84 14,89 30,84 13,89'),
AUB:pose('92,52 84,52 66,60 48,69 72,47 84,42 71,47 83,42 31,79 14,89 30,79 13,89'),
TWA:pose('55,24 59,31 65,44 70,57 74,37 90,43 73,37 89,43 76,73 82,89 75,73 81,89'),
TWB:pose('66,22 68,30 71,43 73,56 60,40 74,36 59,40 73,36 77,73 82,89 76,73 81,89'),
MOCA:pose('82,33 74,37 62,45 50,52 74,50 74,63 75,50 75,63 57,70 54,89 59,70 56,89'),
MOCB:pose('82,33 74,37 62,45 50,52 61.5,34 63,47 62.5,34.5 64,47.5 57,70 54,89 59,70 56,89'),
RWA:pose('86,40 78,44 62,47 46,50 77,57 77,70 82,55 86,66 48,70 46,89 52,70 52,89'),
RWB:ov(pose('86,40 78,44 62,47 46,50 77,57 77,70 82,55 86,66 48,70 46,89 52,70 52,89'),'e1:66,40 w1:73,52'),
BANDB:ov(ST,'e1:50,33 w1:64,31 e2:49,33 w2:63,31'),
POLA:pose('60,40 60,49 60,62 60,76 62,35 63,22 58,35 57,22 76,74 76,90 75,74 75,90'),
POLB:pose('60,40 60,49 60,62 60,76 70,58 64,46 50,58 56,46 76,74 76,90 75,74 75,90'),
WKA:ov(ST,'e1:56,37 w1:52,48 e2:64,36 w2:69,46 k1:66,70 a1:70,89 k2:56,70 a2:50,89'),
WKB:ov(ST,'e1:64,36 w1:69,46 e2:56,37 w2:52,48 k1:56,70 a1:50,89 k2:66,70 a2:70,89'),
RNA:pose('63,14 62,23 61,37 60,51 68,34 74,26 53,38 47,32 74,58 70,74 52,68 40,76'),
RNB:pose('63,14 62,23 61,37 60,51 53,38 47,32 68,34 74,26 52,68 40,76 74,58 70,74'),
BKA:pose('58,16 58,25 56,38 52,50 66,34 76,40 65,34 75,40 66,46 64,64 62,60 56,76'),
BKB:pose('58,16 58,25 56,38 52,50 66,34 76,40 65,34 75,40 62,60 56,76 66,46 64,64'),
RPA:ov(ST,'e1:54,38 w1:50,48 e2:66,38 w2:70,48'),
SEA:pose('41,49 40,58 40,72 40,86 44,70 50,82 43,70 49,82 58,88 78,88 57,88 77,88'),
FOLD:pose('66,62 58,66 47,76 40,86 68,74 78,84 67,74 77,84 58,88 78,88 57,88 77,88'),
HKA:pose('57,35 56,44 56,58 56,72 52,58 58,70 51,58 57,70 74,70 76,89 46,89 30,89'),
HKB:pose('61,36 60,45 61,59 62,74 56,59 62,71 55,59 61,71 76,71 76,89 46,89 30,89'),
AKA:pose('57,35 56,44 56,58 56,72 64,56 72,66 63,56 71,66 74,70 78,89 46,89 30,89'),
AKB:pose('60,36 59,45 59,59 60,73 68,56 78,68 67,56 77,68 84,74 78,89 46,89 30,89'),
QUAD:ov(ST,'e1:55,40 w1:54,56 k1:61,70 a1:54,54'),
PECA:ov(ST,'e1:47,23 w1:33,23'),PECB:ov(ST,'h:64,15 n:63,24 m:62,38 e1:49,23 w1:33,23 e2:70,36 w2:72,48'),
THA:pose('14,80 22,82 36,84 50,85 32,72 44,68 31,76 43,74 62,74 72,86 61,75 71,87'),
THB:pose('14,80 22,82 36,84 50,85 16,70 4,72 31,76 43,74 62,74 72,86 61,75 71,87'),
NNA:pose('60,40 60,49 60,62 60,76 52,62 48,74 68,62 72,74 42,80 40,90 70,74 86,82'),
NNB:pose('60,40 60,49 60,62 60,76 52,62 48,74 68,62 72,74 50,74 34,82 78,80 80,90'),
STA:ov(ST,'e1:64,36 w1:70,47 e2:63,36 w2:69,47'),STB:ov(ST,'e1:58,9 w1:52,-3 e2:57,9 w2:51,-3'),
CALF:pose('60,6 60,15 60,29 60,43 61,29 62,42 59,29 58,42 61,62 61,81 59,62 59,81')};
PZ.RPB=PZ.RPA.map(([x,y])=>[x,y-12]);
const MVTXT={};
const ILL=[
['Marcha','ST','MARCH','k1','<b>Mexe:</b> joelhos e braços, alternando · <b>Tronco:</b> reto'],
['Rotação de braços','FWD','UP','circ:n:16','<b>Mexe:</b> braços inteiros, girando no ombro · <b>Parado:</b> tronco e quadril'],
['Polichinelo','FR','JACK','w2','<b>Mexe:</b> braços e pernas abrem e fecham juntos · <b>Tronco:</b> firme'],
['Agachamento lento','FWD','SQ','p','<b>Mexe:</b> quadril desce para trás · <b>Calcanhares:</b> no chão'],
['Rotação de quadril','HIPL','HIPR','circ:p:11','<b>Mexe:</b> só o quadril, em círculos · <b>Parado:</b> ombros, cabeça e pés'],
['Gato-vaca','CAT','COW','m','<b>Mexe:</b> a coluna arredonda e afunda · <b>Parado:</b> mãos e joelhos'],
['Quadril 90/90','NNA','NNB','k1','<b>Mexe:</b> os dois joelhos tombam juntos de um lado para o outro · <b>Tronco:</b> alto'],
['Rotação torácica','THA','THB','w1','<b>Mexe:</b> braço de cima e peito abrem para trás · <b>Parado:</b> joelhos no chão'],
['Tornozelo na parede','AKA','AKB','k1','<b>Mexe:</b> joelho vai à frente · <b>Parado:</b> calcanhar no chão','wall96'],
['Agachamento profundo','DSQ2','DSQ','','<b>Segure</b> embaixo e respire · <b>Peito</b> aberto, calcanhares no chão'],
['Ombro com cabo','STA','STB','w1','<b>Mexe:</b> braços estendidos sobem e passam para trás · <b>Parado:</b> tronco','stick'],
['Posterior de coxa','SEA','FOLD','n','<b>Mexe:</b> tronco inclina à frente · <b>Joelhos:</b> estendidos sem travar'],
['Flexor do quadril','HKA','HKB','p','<b>Mexe:</b> quadril vai à frente · <b>Tronco:</b> reto e glúteo contraído'],
['Peitoral na parede','PECA','PECB','n','<b>Mexe:</b> tronco gira para longe da parede · <b>Parado:</b> braço apoiado','wallL'],
['Postura da criança','QN','CHILD','p','<b>Mexe:</b> quadril vai aos calcanhares · <b>Braços:</b> lá na frente'],
['Quadríceps','ST','QUAD','a1','<b>Mexe:</b> calcanhar vai ao glúteo · <b>Joelhos:</b> juntos'],
['Flexão na parede','WA','WB','n','<b>Mexe:</b> peito vai à parede · <b>Corpo:</b> reto como uma tábua','wall100'],
['Flexão inclinada','IHI','ILO','n','<b>Mexe:</b> peito desce até o apoio · <b>Corpo:</b> reto como uma tábua','bench'],
['Flexão de braços','PHI','PLO','n','<b>Mexe:</b> peito desce perto do chão · <b>Corpo:</b> reto, sem quadril caído'],
['Flexão declinada','DHI','DLO','n','<b>Mexe:</b> peito desce · <b>Pés:</b> no apoio, corpo reto','chairL'],
['Remada com mochila','MOCA','MOCB','w1','<b>Mexe:</b> cotovelos vão para trás e a mochila sobe até a barriga · <b>Costas:</b> retas e paradas','pack'],
['Remada australiana','AUA','AUB','n','<b>Mexe:</b> peito sobe até o apoio · <b>Corpo:</b> reto, calcanhares no chão','table'],
['Barra fixa negativa','CHIN','HANG','n','<b>Comece</b> lá em cima e <b>desça</b> devagar, em 3 a 5 segundos','bar'],
['Barra fixa','HANG','CHIN','n','<b>Mexe:</b> queixo sobe acima da barra · <b>Pernas:</b> paradas, sem balanço','bar'],
['Puxada na polia','POLA','POLB','w1','<b>Mexe:</b> cotovelos descem ao lado do corpo · <b>Tronco:</b> parado','cable'],
['Remada unilateral com mochila','RWA','RWB','w1','<b>Mexe:</b> cotovelo sobe rente ao corpo e a mochila vem até a cintura · <b>Costas:</b> retas, mão livre apoiada','packrow'],
['Equilíbrio em um pé','ST','BAL','k1','<b>Segure:</b> um pé no chão e o joelho da outra perna no alto · <b>Olhar:</b> fixo à frente',''],
['Remada unilateral','RWA','RWB','w1','<b>Mexe:</b> cotovelo sobe rente ao corpo · <b>Costas:</b> retas e paradas','dbrow'],
['Remada com elástico','FWD','BANDB','w1','<b>Mexe:</b> cotovelos vão para trás · <b>Parado:</b> tronco','band'],
['Agachamento até a cadeira','FWD','SQ','p','<b>Mexe:</b> quadril encosta na cadeira e sobe · <b>Calcanhares:</b> no chão','chairR'],
['Agachamento livre','FWD','SQ','p','<b>Mexe:</b> quadril desce para trás · <b>Calcanhares:</b> no chão'],
['Afundo','ST','LUNGE','k2','<b>Mexe:</b> joelho de trás desce perto do chão · <b>Tronco:</b> reto'],
['Agachamento búlgaro','BULA','BULB','p','<b>Mexe:</b> quadril desce reto · <b>Pé de trás:</b> no apoio','chairL'],
['Ponte unilateral','BR1D','BR1U','p','<b>Mexe:</b> quadril sobe com uma perna só · <b>Outra perna:</b> estendida'],
['Ponte de glúteos','BRD','BRU','p','<b>Mexe:</b> quadril sobe até alinhar com os joelhos · <b>Parado:</b> pés e ombros'],
['Dead bug','DBA','DBB','w1','<b>Mexe:</b> braço e perna opostos se afastam · <b>Parado:</b> lombar colada no chão'],
['Prancha lateral','SPA','SPB','p','<b>Segure</b> o quadril alto, sem deixar cair · <b>Corpo:</b> em linha'],
['Prancha','PF','PF2','','<b>Parado:</b> corpo reto da cabeça aos pés · <b>Firme:</b> abdômen e glúteos'],
['Hollow hold','HOA','HOB','a1','<b>Segure:</b> corpo em "banana" · <b>Lombar:</b> colada no chão'],
['Mergulho','DIU','DID','n','<b>Mexe:</b> corpo desce dobrando os cotovelos · <b>Costas:</b> perto do apoio','benchL'],
['Elevação de panturrilha','ST','CALF','a1','<b>Mexe:</b> calcanhares sobem · <b>Corpo:</b> reto','toes'],
['Bird dog','QN','BIRD','w1','<b>Mexe:</b> braço e perna opostos se estendem · <b>Parado:</b> quadril nivelado'],
['Caminhada','WKA','WKB','','<b>Passos</b> rápidos e braços soltos · <b>Ritmo:</b> dá para conversar'],
['Esteira, caminhada','WKA','WKB','','<b>Inclinação</b> de 5 a 10% · <b>Não</b> se segure nas barras'],
['Trote','RNA','RNB','',"<b>Passadas</b> curtas · <b>Ritmo:</b> confortável"],
['Corrida','RNA','RNB','','<b>1 min forte</b>, 1 min leve · <b>Passadas</b> curtas'],
['Esteira, corrida','RNA','RNB','','<b>1 min forte</b>, 1 min leve'],
['Marcha','ST','MARCH','k1','<b>Joelhos</b> altos e braços ativos'],
['Burpee','SQ','PHI','p','<b>Agacha</b>, leva os pés para trás, volta e fica em pé'],
['Bicicleta','BKA','BKB','','<b>Pedale</b> com carga moderada · <b>Costas:</b> retas','bike'],
['Pular corda','RPA','RPB','','<b>Saltos</b> baixos na ponta dos pés · <b>Pulsos</b> giram a corda','rope'],
['Dança','HIPL','HIPR','','<b>Coloque</b> uma música animada e não pare de se mexer']];
const illOf=n=>{const r=ILL.find(([pre])=>n.startsWith(pre))||ILL.find(([pre])=>n.includes(pre))||['','ST','FWD','',''];return{key:r[0],a:PZ[r[1]],b:PZ[r[2]],arr:r[3],mv:r[4],prop:r[5]||''}};
const P2=(a,b)=>`${a[0]},${a[1]}`;
const lerp=(A,B,t)=>A.map((p,i)=>[p[0]+(B[i][0]-p[0])*t,p[1]+(B[i][1]-p[1])*t]);
function props(prop,J){
  const c='stroke="#4a4a4f" stroke-width="3" fill="none" stroke-linecap="round"';
  const w=J[5];
  return({toes:`<path stroke="#EDEDF0" stroke-width="5" stroke-linecap="round" fill="none" d="M${P2(J[9])}L${J[9][0]+8} 90M${P2(J[11])}L${J[11][0]+8} 90"/>`,chairR:`<path ${c} d="M28 66H48M30 66V91M46 66V91M28 66V42"/>`,chairL:`<path ${c} d="M4 64H28M6 64V91M26 64V91"/>`,wall100:`<rect x="100" y="-8" width="8" height="100" fill="#2e2e32"/>`,wall96:`<rect x="96" y="-8" width="10" height="100" fill="#2e2e32"/>`,wallL:`<rect x="22" y="-8" width="9" height="100" fill="#2e2e32"/>`,
  bench:`<path ${c} d="M78 71H106M81 71V91M103 71V91"/>`,benchL:`<path ${c} d="M14 63H42M17 63V91M39 63V91"/>`,dbrow:`<path ${c} d="M74 67H106M77 67V91M103 67V91"/><rect x="${w[0]-5}" y="${w[1]-2}" width="10" height="4" rx="1.5" fill="#9a9aa0"/>`,
  pack:`<path stroke="#9a9aa0" stroke-width="2" fill="none" d="M${w[0]-3} ${w[1]+3}Q${w[0]} ${w[1]-2} ${w[0]+3} ${w[1]+3}"/><rect x="${w[0]-7}" y="${w[1]+2}" width="14" height="14" rx="4" fill="#5a5a62"/><path stroke="#3a3a40" stroke-width="1.6" stroke-linecap="round" d="M${w[0]-4} ${w[1]+10}H${w[0]+4}"/>`,
  packrow:`<path ${c} d="M74 67H106M77 67V91M103 67V91"/><path stroke="#9a9aa0" stroke-width="2" fill="none" d="M${w[0]-3} ${w[1]+2}Q${w[0]} ${w[1]-2} ${w[0]+3} ${w[1]+2}"/><rect x="${w[0]-6}" y="${w[1]+1}" width="12" height="12" rx="3.5" fill="#5a5a62"/>`,
  table:`<path ${c} d="M66 41H116M70 41V91M112 41V91"/>`,bar:`<path ${c} d="M34 -4H86M36 -6V91M84 -6V91"/>`,door:`<rect x="104" y="-8" width="10" height="100" fill="#2e2e32"/><path stroke="#c9a26b" stroke-width="2.5" d="M${P2(w)}L104 44"/>`,
  stick:`<path stroke="#c9a26b" stroke-width="3" stroke-linecap="round" d="M${w[0]-1} ${w[1]-3}l2 6"/>`,band:`<path stroke="#ff7a90" stroke-width="2" d="M${P2(w)}L116 31"/><rect x="114" y="22" width="4" height="18" fill="#2e2e32"/>`,cable:`<path stroke="#9a9aa0" stroke-width="1.5" d="M${P2(w)}L62 -8"/>`,
  bike:`<path ${c} d="M50 53H58M54 53 62 80M40 91H86M62 80H80M80 80V40M74 40H86"/><circle cx="62" cy="70" r="4" fill="#4a4a4f"/>`,rope:`<path stroke="#ff7a90" stroke-width="1.6" fill="none" d="M${P2(J[5])}C40 96,80 96,${P2(J[7])}"/>`}[prop]||'');
}
const tip=(x,y,a,c)=>{const p=(r,d)=>`${(x+Math.cos(a+d)*r).toFixed(1)},${(y+Math.sin(a+d)*r).toFixed(1)}`;return`<path d="M${p(1.5,0)}L${p(6,2.6)}L${p(6,-2.6)}Z" fill="${c}"/>`};
function figure(il,t,opt={}){
  const J=lerp(il.a,il.b,t),[h,n,m,p,e1,w1,e2,w2,k1,a1,k2,a2]=J,col=opt.col||'#D4FA85';
  const cx=2*m[0]-(n[0]+p[0])/2,cy=2*m[1]-(n[1]+p[1])/2;
  const L=(pts,st)=>`<path d="M${pts.map(q=>q.join(' ')).join('L')}" ${st}/>`;
  const far='fill="none" stroke="#7d7d84" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"',near='fill="none" stroke="#EDEDF0" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"';
  let arr='';
  if(opt.arrow&&il.arr){
    const[kind,j,r]=il.arr.split(':');
    if(kind==='circ'){const q=il.b[K.indexOf(j)],R=+r||10;arr=`<path d="M${q[0]+R} ${q[1]}A${R} ${R} 0 1 1 ${q[0]} ${q[1]-R}" fill="none" stroke="${col}" stroke-width="2.4" stroke-dasharray="4 3"/>`+tip(q[0],q[1]-R,0,col)}
    else{const A=il.a[K.indexOf(kind)],B=il.b[K.indexOf(kind)],dx=B[0]-A[0],dy=B[1]-A[1],len=Math.hypot(dx,dy)||1,ox=-dy/len*7,oy=dx/len*7;
      const qx=(A[0]+B[0])/2+ox*2,qy=(A[1]+B[1])/2+oy*2,ex=B[0]+ox,ey=B[1]+oy;
      if(len>4)arr=`<path d="M${A[0]+ox} ${A[1]+oy}Q${qx} ${qy} ${ex} ${ey}" fill="none" stroke="${col}" stroke-width="2.4" stroke-dasharray="4 3"/>`+tip(ex,ey,Math.atan2(ey-qy,ex-qx),col)}
  }
  return`<path d="M0 91.5H120" stroke="#333" stroke-width="1.5"/>${props(il.prop,J)}${L([n,e2,w2],far)}${L([p,k2,a2],far)}<path d="M${n.join(' ')}Q${cx} ${cy} ${p.join(' ')}" fill="none" stroke="#EDEDF0" stroke-width="7" stroke-linecap="round"/><circle cx="${h[0]}" cy="${h[1]}" r="6.4" fill="#EDEDF0"/>${L([p,k1,a1],near)}${L([n,e1,w1],near)}${arr}`;
}
const figSVG=(il,t,opt,cls='')=>`<svg viewBox="0 -9 120 102" class="${cls}" role="img" aria-label="Ilustração do exercício">${figure(il,t,opt)}</svg>`;


/* ================= datas ================= */
const now=()=>new Date(Date.now()+S.offset*864e5);
const hourNow=()=>now().getHours()+now().getMinutes()/60;
const tk=()=>dk(today());
const blockOf=k=>Math.floor((dayN(k)-1)/7);
const blockDays=b=>[...Array(7)].map((_,i)=>dk(addD(parse(S.start),b*7+i)));
const weekKeyOf=d=>dk(monday(d));
const rodadaN=()=>S.ligaStart?Math.round((parse(weekKeyOf(today()))-parse(S.ligaStart))/(7*864e5))+1:1;
const daysLeftWeek=()=>7-((today().getDay()+6)%7);
const careOf=P=>(P.pains||[]).some(x=>x.lv==='forte'||x.when==='sempre')||!!P.medical;

/* ================= treino do dia ================= */
function planFor(k){
  if(S.plans[k])return S.plans[k];
  const ck=S.checkins[k]||{};
  const extra=(ck.pains||[]).filter(x=>x.lv==='moderada'||x.lv==='forte').map(x=>({...x,tmp:1}));
  const gentle=(ck.pains||[]).some(x=>x.lv==='forte');
  const low=ck.energy&&(ck.energy<=2||ck.cans==='pesado');
  const p=build(k,{extra,gentle,low,indoor:!!ck.rain});
  p.extra=extra.map(x=>x.r);p.low=!!low;
  S.plans[k]=p;save();return p;
}
const planXp=p=>p.train||p.gentle?XP.treino:XP.leve;
function easier(x){
  if(x.p==='forca'&&x.mv&&PROG[x.mv]){const i=PROG[x.mv].indexOf(x.n);if(i>0)return{...x,n:PROG[x.mv][i-1],easy:1};const s2=Math.max(1,(x.s||1)-((x.done||0)<(x.s||1)-1?1:0));if(x.k==='r')return{...x,v:Math.max(4,Math.round(x.v*.6)),s:s2,easy:1};return{...x,v:Math.max(10,Math.round(x.v*.6)),s:s2,easy:1}}
  if(x.p==='cardio')return{...x,n:/Caminhada|Marcha/.test(x.n)?x.n.replace('rápida','leve'):(x.out?'Caminhada leve':'Marcha leve no lugar'),met:3,easy:1};
  return{...x,v:x.k==='t'?Math.max(15,Math.round(x.v*.7)):Math.max(4,Math.round(x.v*.7)),easy:1};
}

/* ================= liga simulada ================= */
const BOTS=['Ana','Rafa','Bia','Thiago','Júlia','Caio','Nanda','Léo','Duda','Vini','Gabi','Marcos','Carol','Igor','Paula','Rodrigo','Aline','Edu','Sofia'];
const AVC=['#FFB86B','#8FD3FF','#C6A8FF','#FF7A90','#7FE3D4','#F5C84B'];
const avc=n=>AVC[hash(n)%AVC.length];
const botP=n=>.45+(hash(n+'p')%53)/100;            // chance de cumprir o dia (45% a 97%)
const botXp=(n,k)=>hash(n+k+'x')%100<12?10:78+hash(n+k+'y')%20; // dia cumprido (78 a 97) ou só "Já me mexi" (10)
const botHour=(n,k)=>6+hash(n+k+'h')%15;           // hora em que treina
const botTrains=(n,k)=>hash(n+k+'t')%100<botP(n)*100;
function botDay(n,k,asOfH){if(!botTrains(n,k))return 0;if(asOfH!==undefined&&botHour(n,k)>asOfH)return 0;return botXp(n,k)}
function botWeek(n,wk,limitK,limitH){let xp=0,tr=0,perf=0,t=0;for(let i=0;i<7;i++){const k=dk(addD(parse(wk),i));if(limitK&&k>limitK)break;const v=botDay(n,k,k===limitK?limitH:undefined);if(v){xp+=v;tr++;if(v>=88)perf++;t=parse(k).getTime()+(botHour(n,k)-12)*36e5}}return{xp,tr,perf,t}}
function botStreak(n,k,h){let s=0,d=parse(k);if(botDay(n,dk(d),h))s=1;else if(h!==undefined&&h<botHour(n,dk(d)))s=0;else return 0;for(let i=1;i<200;i++){const z=dk(addD(d,-i));if(botTrains(n,z))s++;else break}return s}
function table(asK,asH){
  const wk=S.weekKey||weekKeyOf(today()),K=asK||tk(),Hh=asH===undefined?hourNow():asH;
  const rows=BOTS.map(n=>{const w=botWeek(n,wk,K,Hh);return{n,xp:w.xp,tr:w.tr,perf:w.perf,stk:botStreak(n,K,Hh),t:w.t}});
  const W=S.wk&&S.wk.wk===wk?S.wk:{dias:0,perf:0,t:0};
  rows.push({n:S.profile?.name||'Você',xp:S.weekXp,tr:W.dias,perf:W.perf,stk:S.streak,t:W.t||9e15,me:1});
  // desempate: mais dias cumpridos, mais treinos sem pular nada, maior sequência, quem chegou primeiro
  return rows.sort((a,b)=>b.xp-a.xp||b.tr-a.tr||b.perf-a.perf||b.stk-a.stk||a.t-b.t);
}
const myPos=()=>table().findIndex(r=>r.me)+1;
function posYesterday(){const y=dk(addD(today(),-1));if(y<S.weekKey)return null;const t=table(y,24);return Object.fromEntries(t.map((r,i)=>[r.n,i+1]))}

/* ================= relâmpago ================= */
const RELOPTS=[
 {id:'cam',t:'Caminhada na rua',dif:'Leve',min:25,xp:20,ic:'run',tip:'Passo firme, dá para conversar. Vale rua, praça ou orla.'},
 {id:'cor',t:'Corrida na rua',dif:'Médio',min:30,xp:30,ic:'run',tip:'Pode alternar corrida e caminhada. O que conta é sair.'},
 {id:'par',t:'Treino no parque',dif:'Puxado',min:35,xp:50,ic:'tree',tip:'Barras, paralelas ou circuito do parque. Aquece antes.'},
 {id:'bik',t:'Pedal',dif:'Leve',min:25,xp:20,ic:'bike',tip:'Bike na rua, ciclovia ou parque. Capacete sempre.'},
 {id:'ska',t:'Patins ou skate',dif:'Leve',min:25,xp:25,ic:'skate',tip:'Use proteção. Vale pista, praça ou ciclovia.'},
 {id:'cpq',t:'Caminhada no parque',dif:'Leve',min:25,xp:20,ic:'tree',tip:'Respire ar fresco e mantenha o ritmo.'}];
const RELSLOTS=[{d:2,h:17,e:20,t:'Quarta ao ar livre'},{d:5,h:8,e:11,t:'Sábado de rua'}];
function relWindows(){
  const wk=weekKeyOf(today()),out=[];
  RELSLOTS.forEach((s,i)=>{const day=addD(parse(wk),s.d);const id=wk+'-'+i;const seed=hash(id);const pick=[0,1,2,3,4,5].sort((a,b)=>hash(id+a)-hash(id+b)).slice(0,3);if(!pick.includes(1))pick[0]=1;
    out.push({id,title:s.t,k:dk(day),h:s.h,e:s.e,opts:pick.map(j=>RELOPTS[j]).sort((a,b)=>a.xp-b.xp)})});
  if(S.rel.force&&S.rel.force.end>Date.now()+S.offset*864e5){const f=S.rel.force;out.push({id:f.id,title:'Relâmpago surpresa',k:f.k,h:f.h,e:f.e,opts:[RELOPTS[0],RELOPTS[1],RELOPTS[2]],forced:1})}
  return out;
}
const relActive=()=>{const k=tk(),h=hourNow();return relWindows().find(w=>w.k===k&&h>=w.h&&h<w.e&&!S.rel.done[w.id])||null};
const relEndsIn=w=>{const m=Math.max(0,Math.round((w.e-hourNow())*60));return m>=60?`${Math.floor(m/60)}h${String(m%60).padStart(2,'0')}min`:`${m} min`};

/* ================= conquistas ================= */
const CQ=ASSETS.conq,CAT=ASSETS.cats,CCOL=Object.fromEntries(CAT.map(c=>[c.id,c.cor]));
function cqProg(id){
  const s=S,maxBal=Math.min(...ORDER.map(q=>s.pmin[q]||0));
  const M={'primeiro-passo':[s.sessions,1],'corpo-inteiro':[s.sessions,10],'meio-centenario':[s.sessions,50],'sessao-perfeita':[s.perfect,1],'combo-x4':[s.combo4,1],'subiu-nivel':[s.levelUps,1],
   'sete-de-ouro':[s.best,7],'quinzena':[s.best,14],'mes-firme':[s.best,30],'cem-dias':[s.best,100],'salvo-protetor':[s.savedByIce,1],'volta-por-cima':[s.comeback,1],
   'pe-na-rua':[s.relCount,1],'chuva-ou-sol':[s.rainUsed,1],'madrugador':[s.early,1],'rato-de-parque':[s.relPark,5],'pedal':[s.relBike,1],'sobre-rodas':[s.relSkate,1],
   'no-podio':[s.medals.length,1],'campeao':[s.results.filter(r=>r.pos===1).length,1],'virada':[s.virada,1],'duelista':[s.duelWins,1],'invicto':[s.duelRun,3],'time-unido':[Object.keys(s.coletivoPaid).length,1],
   'parceiro':[s.bora.total,10],'animador':[s.bora.total,50],'querido':[s.bora.recv,25],'trouxe-galera':[0,1],'foto-do-dia':[s.photos,1],'album':[s.photos,10],
   'semana-cheia':[s.bauCount,1],'sortudo':[s.bauBig,1],'colecionador':[s.bauCount,10],'escuta-corpo':[s.ckStreak,7],'dia-completo':[s.fullDays,1],'maquina':[s.fullDays,7],'equilibrio':[Math.min(maxBal,60),60],'mobilidade':[Math.min(Math.round(s.pmin.mob||0),100),100]};
  const [v,m]=M[id]||[0,1];return{v:Math.min(v,m),m,done:!!S.conq[id]};
}
function checkConq(){const got=[];for(const c of CQ){if(S.conq[c.id])continue;const p=cqProg(c.id);if(p.v>=p.m){S.conq[c.id]=tk();addXp(c.xp,false);got.push(c);feed(`desbloqueou a conquista "${c.nome}"`)}}if(got.length)save();return got}
// liga: só conta o que vem do plano do dia (teto de 100 por dia). 'rel' (Relâmpago) e 'bonus' (Aquecendo) passam do teto. false = só XP pessoal
function addXp(n,liga=true){S.xp+=n;if(!liga)return;const k=tk();if(!S.ligaDay||S.ligaDay.k!==k)S.ligaDay={k,xp:0};
  const free=liga==='rel'||liga==='bonus',g=free?n:Math.max(0,Math.min(n,XP.tetoDia-S.ligaDay.xp));if(!free)S.ligaDay.xp+=g;S.weekXp+=g;wkStat().t=g?Date.now()+S.offset*864e5:wkStat().t}
function wkStat(){if(!S.wk||S.wk.wk!==S.weekKey)S.wk={wk:S.weekKey,dias:0,perf:0,t:0};return S.wk}
function feed(t){S.feed.unshift({t,at:Date.now()+S.offset*864e5});S.feed=S.feed.slice(0,40)}

/* ================= virada de dia e de rodada ================= */
function catchUp(){
  if(!S.profile)return;
  const t=today(),y=dk(addD(t,-1));
  // sequência e protetores
  if(S.lastDone&&S.streak>0){for(let d=addD(parse(S.lastDone),1);dk(d)<=y;d=addD(d,1)){const k=dk(d);if(S.days[k])continue;if(!isTrain(k))continue; // dia de descanso do plano: não zera, só não soma
    if(S.freezes>0){S.freezes--;S.days[k]={type:'freeze',xp:0};S.savedByIce++;S.lastDone=k;S.pending.push({t:'salva',n:S.streak})}
    else{S.pending.push({t:'perdida',n:S.streak});S.lostOnce=true;S.streak=0;break}}}
  // rodada
  const wk=weekKeyOf(t);
  if(!S.ligaStart)S.ligaStart=wk;
  if(S.weekKey&&S.weekKey!==wk)closeRodada(S.weekKey);
  if(S.weekKey!==wk){S.weekKey=wk;S.weekXp=0;S.duel=null;S.wk={wk,dias:0,perf:0,t:0}}
  if(!S.duel)setDuel();
  // desafio coletivo
  coletivoCheck();
  // zona do dia (para "virada")
  const z=zoneOf(myPos())[0],zi=ZONES.findIndex(q=>q[0]===z);
  if(!ligaOk()){}else if(S.zoneDay.wk!==wk)S.zoneDay={wk,min:zi};else if(zi<S.zoneDay.min){if(S.zoneDay.min<4&&zi<S.zoneDay.min&&!isEstreia(wk))S.virada++;S.zoneDay.min=zi}
  checkConq();save();
}
function closeRodada(wk){
  const end=dk(addD(parse(wk),6));const t=table(end,24);const pos=t.findIndex(r=>r.me)+1,z=zoneOf(pos),me=t[pos-1];
  const r={wk,rodada:Math.round((parse(wk)-parse(S.ligaStart))/(7*864e5))+1,pos,zone:z[0],xp:me.xp,extra:[]};
  if(S.duel&&S.duel.wk===wk){const o=t.find(q=>q.n===S.duel.n);if(o){if(me.xp>o.xp){S.xp+=XP.duelo;r.extra.push(`Venceu o 1x1 contra ${o.n}: +${XP.duelo} XP`);S.duelWins++;S.duelRun++}else if(me.xp===o.xp){S.xp+=XP.empate;r.extra.push(`Empate no 1x1: +${XP.empate} XP`);S.duelRun=0}else{r.extra.push(`${o.n} levou o 1x1 por ${o.xp-me.xp} XP`);S.duelRun=0}}}
  if(isEstreia(wk)){r.estreia=1;r.extra.push('Rodada de estreia: você entrou no meio da semana, então zona, medalha e Aquecendo valem a partir da próxima rodada.');S.results.push(r);S.pending.push({t:'rodada',r});return}
  if(z[0]==='podio'){S.medals.push({wk,pos,rodada:r.rodada});S.baus['liga-'+wk]='ready';r.extra.push('Medalha do Pódio + baú bônus')}
  if(z[0]==='aquec'){S.warmX2=true;r.extra.push('XP em dobro no seu 1º treino completo desta rodada')}
  S.results.push(r);S.pending.push({t:'rodada',r});
}
const isEstreia=wk=>!!S.start&&wk===weekKeyOf(parse(S.start))&&parse(S.start).getDay()!==1;
function setDuel(){const t=table(dk(addD(parse(S.weekKey),-1)),24).filter(r=>!r.me);const last=(S.results||[]).find(r=>r.wk===dk(addD(parse(S.weekKey),-7)));
  const i=last?Math.min(last.pos-1,t.length):hash(S.weekKey+'d')%t.length; // sua posição na rodada anterior (ou sorteio na 1ª)
  const j=i%2===0?i:i-1;const o=t[Math.min(Math.max(j,0),t.length-1)];S.duel={wk:S.weekKey,n:o.n}}
function coletivo(){const wk=S.weekKey;let n=0;BOTS.forEach(b=>n+=botWeek(b,wk,tk(),hourNow()).tr);n+=Object.keys(S.days).filter(k=>k>=wk&&S.days[k].type==='train').length;return{n,goal:60}}
function coletivoCheck(){const c=coletivo();if(c.n>=c.goal&&!S.coletivoPaid[S.weekKey]){S.coletivoPaid[S.weekKey]=1;addXp(XP.coletivo,false);S.pending.push({t:'toast',m:`A liga bateu ${c.goal} treinos! +${XP.coletivo} XP para todo mundo`})}}

/* ================= roteador ================= */
const U={scr:'splash',p:{},stack:[]};
let PLAY=null,toastT=null,ANIM_TRAIL=null;
function go(scr,p={},opt={}){if(!opt.replace&&U.scr&&!['splash'].includes(U.scr))U.stack.push([U.scr,U.p]);U.scr=scr;U.p=p;render();scrollTo(0,0)}
function back(){const b=U.stack.pop();if(b){U.scr=b[0];U.p=b[1]}else{U.scr='home';U.p={}}render();scrollTo(0,0)}
function root(scr,p={}){U.stack=[];U.scr=scr;U.p=p;render();scrollTo(0,0)}
function toast(m,ms=2600){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),ms)}
function goHome(){const pend=nextPending();if(pend)return pend;const r=relActive();if(r&&!S.rel.seen[r.id]){S.rel.seen[r.id]=1;save();return root('tpl',{n:'Relampago-Alerta',w:r.id})}root('home')}
function nextPending(){const x=S.pending.shift();if(!x)return false;save();
  if(x.t==='toast'){toast(x.m);return nextPending()||root('home')||true}
  if(x.t==='perdida'){root('tpl',{n:'Sequencia-Perdida',d:x});return true}
  if(x.t==='salva'){root('tpl',{n:'Sequencia-Salva',d:x});return true}
  if(x.t==='rodada'){root('rodada',{r:x.r});return true}
  if(x.t==='formatura'){root('formatura');return true}
  if(x.t==='alerta'){root('alerta',{id:x.id});return true}
  if(x.t==='checkup'){const d=cuDue();if(d&&d.w===x.w){root('checkup',{w:d.w,m:d.m,a:{}});return true}return nextPending()}
  return false}

/* ================= templates do design (shadow DOM) ================= */
const TPL={};
async function tpl(n){if(!TPL[n]){const r=await fetch('tpl/'+n+'.html');TPL[n]=await r.text()}return TPL[n]}
function mountTpl(n,subs,wire){
  const A=$('#app');A.innerHTML='<div class="tplhost"></div>';const host=A.firstChild;const sh=host.attachShadow({mode:'open'});
  tpl(n).then(h=>{if(!host.isConnected)return;for(const[a,b]of subs||[])h=h.split(a).join(b);sh.innerHTML=h;
    const SEL='button,a,[role=switch],[role=tab]';
    const els=[...sh.querySelectorAll(SEL)].filter(e=>!e.closest('[aria-hidden="true"]')&&!(e.parentElement&&e.parentElement.closest(SEL)));
    const seen={};
    els.forEach(el=>{const k=(el.getAttribute('aria-label')||'')+'|'+(el.textContent||'').replace(/\s+/g,' ').trim();
      const hit=(wire.r||[]).find(([m,f,nth])=>{const ok=k.split('|').some(s=>s.startsWith(m));if(!ok)return false;const c=seen[m]=(seen[m]||0)+1;return nth===undefined||nth===c-1});
      if(hit){el.style.cursor='pointer';if(el.disabled){el.disabled=false}el.addEventListener('click',e=>{e.preventDefault();hit[1](el)})}
      else if(!wire.keep)el.style.display='none'});
    if(wire.tap)sh.addEventListener('click',e=>{if(!e.target.closest(SEL))wire.tap()});
    wire.after&&wire.after(sh);
  }).catch(()=>{if(host.isConnected)A.innerHTML=`<div class="full" style="text-align:center"><div class="grow"></div><h1>Sem internet</h1><p class="mu">Seu progresso está guardado neste aparelho.</p><div class="grow"></div><button class="btn" type="button" data-a="nav:home">Continuar</button></div>`});
}

/* ================= telas ================= */
const R={};
function render(){
  clearTimeout(window.__autoT);
  const A=$('#app');
  const f=R[U.scr]||R.home;
  const out=f(U.p);
  if(typeof out==='string'){A.innerHTML=out;R[U.scr+'_after']?.(U.p)}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.closest('.tplhost'))return;const[a,...x]=b.dataset.a.split(':');const h=ACT[a];if(h){e.preventDefault();h(...x,b)}});
const ACT={};
const nav=on=>`<nav class="nav" aria-label="Menu principal">${[['home','Hoje','home'],['liga','Liga','shield'],['perfil','Perfil','user']].map(([k,t,i])=>`<button type="button" class="${on===k?'on':''}" data-a="nav:${k}" ${on===k?'aria-current="page"':''}><span>${ic(i,on===k?'#D4FA85':'#A0A0A5',24)}</span>${t}</button>`).join('')}</nav>`;
ACT.nav=k=>{if(k==='home')return goHome();if(k==='liga'){if(!S.ligaSeen)return root('tpl',{n:'Liga-Boasvindas'});return root('liga',{tab:'rank'})}root('perfil')};
ACT.back=()=>back();
const topbar=()=>{const pos=myPos();return`<div class="top">${LOGO}<div class="chips"><span class="chip" title="Sequência">${frostLevel()?ic('snow','#8FD3FF',16):ic('fire','#FF9F43',16)}${S.streak}</span><span class="chip" title="XP nesta rodada">${ic('bolt','#D4FA85',16)}${fmt(S.weekXp)}</span><span class="chip" title="Posição na liga">${ic('shield',zoneOf(pos)[4],16)}${ligaOk()?pos+'º':'–'}</span></div></div>`};

/* --------- splash, apresentação, conta --------- */
R.splash=()=>{mountTpl('Abertura',[],{tap:afterSplash});const first=!S.splashSeen;window.__autoT=setTimeout(afterSplash,first?4700:1800);if(first){S.splashSeen=1;save()}};
function afterSplash(){clearTimeout(window.__autoT);if(U.scr!=='splash')return;if(S.profile&&S.logged){catchUp();return goHome()}if(S.profile&&!S.logged)return root('entrar');root('tpl',{n:'Apresentacao1'})}
R.tpl=p=>{const n=p.n,W=TPLW[n]?TPLW[n](p):{r:[]};mountTpl(n,W.subs||[],W);if(W.auto)window.__autoT=setTimeout(W.auto[1],W.auto[0])};
const TPLW={};
for(let i=1;i<=4;i++)TPLW['Apresentacao'+i]=()=>({r:[['Pular',()=>root('tpl',{n:'Apresentacao5'})],['Próximo',()=>root('tpl',{n:'Apresentacao'+(i+1)})],['Já tenho conta',()=>go('entrar')]]});
TPLW.Apresentacao5=()=>({r:[['Criar minha conta',()=>{S.introSeen=true;save();go('criar')}],['Já tenho conta',()=>go('entrar')]]});
const authHead=(on)=>`<div style="text-align:center;display:grid;gap:8px;justify-items:center;padding-top:24px">${LOGO.replace('class="logo"','class="logo" style="font-size:40px"')}<p class="mu">Treino de corpo inteiro, todo dia, como um jogo.</p></div>
<div class="tabs"><button type="button" class="${on==='entrar'?'on':''}" data-a="${on==='entrar'?'':'goto:entrar'}">Entrar</button><button type="button" class="${on==='criar'?'on':''}" data-a="${on==='criar'?'':'goto:criar'}">Criar conta</button></div>`;
ACT.goto=s=>root(s);
R.criar=()=>`<div class="full">${authHead('criar')}
<div class="col16"><label class="col"><span class="sm mu">Seu nome ou apelido (aparece na liga)</span><input class="field" id="cNome" maxlength="18" autocomplete="nickname" value="${esc(S.account?.name||'')}"></label>
<label class="col"><span class="sm mu">E-mail</span><input class="field" id="cMail" type="email" inputmode="email" placeholder="voce@email.com" value="${esc(S.account?.email||'')}"></label>
<label class="col"><span class="sm mu">Código de convite</span><input class="field" id="cCod" placeholder="Ex.: GINGA27" style="text-transform:uppercase"></label>
<label class="row g16" style="align-items:flex-start;padding:16px;border-radius:16px;background:var(--sf);border:1px solid var(--ln)"><input type="checkbox" id="cOk" style="width:24px;height:24px;accent-color:#D4FA85;flex:none;margin:0"><span class="sm mu">Concordo que o Ginga guarde meus dados de treino, dores e saúde para montar meus treinos e para a equipe do Ginga acompanhar, nesta fase de teste, se o app está fazendo bem. Esses dados não aparecem para ninguém da liga: lá só aparecem meu nome, meu XP da semana e minha sequência. Posso pedir para apagar tudo quando quiser.</span></label>
<p class="xs mu">Versão de teste: a conta fica salva neste aparelho e na sua conta do Claude. Não é preciso senha.</p></div>
<div class="grow"></div><div class="col"><button class="btn" type="button" data-a="criar">Criar minha conta</button><button class="link" type="button" data-a="intro">Conhecer o Ginga</button></div></div>`;
ACT.criar=()=>{const n=$('#cNome').value.trim();if(!n)return toast('Escreva seu nome ou apelido.');if(!$('#cOk').checked)return toast('Para continuar, marque que concorda com o uso dos dados.');S.account={name:n,email:$('#cMail').value.trim()};S.introSeen=true;save();OB.start(n)};
ACT.intro=()=>root('tpl',{n:'Apresentacao1'});
R.entrar=()=>`<div class="full">${authHead('entrar')}
<div class="col16">${S.profile?`<div class="card" style="justify-items:center;text-align:center;padding:24px"><span class="av" style="width:64px;height:64px;font-size:28px;background:var(--ac)">${esc(S.profile.name[0].toUpperCase())}</span><h2>${esc(S.profile.name)}</h2><p class="sm mu">${S.account?.email?esc(S.account.email)+' · ':''}conta salva neste aparelho</p></div>`:`<div class="card"><b>Nenhuma conta neste aparelho</b><p class="sm mu">Crie sua conta para começar. Leva 2 minutos.</p></div>`}</div>
<div class="grow"></div><div class="col">${S.profile?`<button class="btn" type="button" data-a="entrar">Entrar</button>`:`<button class="btn" type="button" data-a="goto:criar">Criar conta</button>`}<button class="link" type="button" data-a="intro">Conhecer o Ginga</button></div></div>`;
ACT.entrar=()=>{S.logged=true;save();catchUp();root('tpl',{n:'Carregando'})};
TPLW.Carregando=()=>({r:[],auto:[1500,()=>goHome()]});
TPLW.Notificacao=()=>({r:[['ATIVAR AVISOS',async()=>{S.notif=true;save();try{if('Notification'in window)await Notification.requestPermission()}catch(e){}toast('Avisos ligados. Nesta versão eles aparecem dentro do app.');afterNotif()}],['Agora não',()=>afterNotif()]]});
function afterNotif(){const ios=/iPhone|iPad|iPod/.test(navigator.userAgent),stand=matchMedia('(display-mode: standalone)').matches;if(!stand&&/iPhone|iPad|iPod|Android/.test(navigator.userAgent))return root('tpl',{n:ios?'Instalar-iPhone':'Instalar-Android',first:1});S.logged=true;save();root('tpl',{n:'Carregando'})}
const instW=other=>p=>({r:[['Voltar',()=>p.first?(S.logged=true,save(),root('tpl',{n:'Carregando'})):back()],[other==='Android'?'Android':'iPhone',()=>root('tpl',{n:'Instalar-'+other,first:p.first})],['JÁ INSTALEI',()=>{toast('Boa! Abra o Ginga pelo ícone novo.');p.first?(S.logged=true,save(),root('tpl',{n:'Carregando'})):back()}],['Fazer depois',()=>p.first?(S.logged=true,save(),root('tpl',{n:'Carregando'})):back()]],keep:1});
TPLW['Instalar-iPhone']=instW('Android');TPLW['Instalar-Android']=instW('iPhone');
TPLW['Liga-Boasvindas']=()=>({r:[['Fechar',()=>{S.ligaSeen=true;save();root('liga',{tab:'rank'})}],['BORA PRA LIGA',()=>{S.ligaSeen=true;save();root('liga',{tab:'rank'})}]],subs:[['Você e mais 19 amigos','Você e mais 19 amigos (simulados nesta versão)']]});
TPLW.Erro=()=>({r:[['TENTAR DE NOVO',()=>root('liga',{tab:'rank'})],['Voltar para Hoje',()=>goHome()],['Hoje',()=>goHome()],['Liga',()=>ACT.nav('liga')],['Perfil',()=>root('perfil')]]});
TPLW['Sem-Internet']=()=>({r:[['FAZER O TREINO DE HOJE',()=>startTreino()],['Tentar conectar',()=>{if(navigator.onLine)goHome();else toast('Ainda sem internet.')}],['Hoje',()=>goHome()],['Liga',()=>toast('A liga precisa de internet.')],['Perfil',()=>root('perfil')]]});
addEventListener('offline',()=>{if(!['play','rel'].includes(U.scr)&&S.profile&&S.logged)root('tpl',{n:'Sem-Internet'})});
TPLW['Sequencia-Perdida']=p=>{const n=p.d?.n||0;return{r:[['Fechar',()=>goHome()],['RECOMEÇAR HOJE',()=>startTreino()],['Agora não',()=>goHome()]],subs:[['>12<',`>${n}<`],['Sua sequência de<br>12 dias acabou',`Sua sequência de<br>${n} ${plural(n,'dia','dias')} acabou`],['18 dias seguidos. Ninguém tira.',`${S.best} ${plural(S.best,'dia seguido','dias seguidos')}. Ninguém tira.`],['>18<',`>${S.best}<`]]}};
TPLW['Sequencia-Salva']=p=>{const n=p.d?.n||S.streak;return{r:[['Fechar',()=>goHome()],['TREINAR HOJE',()=>startTreino()],['Ver depois',()=>goHome()]],subs:[['sequência de 12 dias está salva',`sequência de ${n} ${plural(n,'dia','dias')} está salva`],['>0 de 2<',`>${S.freezes} de 2<`]]}};
TPLW['Protetor-Ganho']=()=>({r:[['Fechar',()=>afterFlow()],['CONTINUAR',()=>afterFlow()]],subs:[['>1 de 2<',`>${S.freezes} de 2<`],['Recorde: 18. Faltam 7 pra Quinzena.',`Recorde: ${S.best}. ${S.streak<14?`Faltam ${14-S.streak} pra Quinzena.`:'Quinzena garantida!'}`],['>7<',`>${S.streak}<`],['7 DIAS SEGUIDOS',`${S.streak} DIAS SEGUIDOS`],['Sequência de 7 dias',`Sequência de ${S.streak} dias`]]});
TPLW['Relampago-Alerta']=p=>{const w=relWindows().find(x=>x.id===p.w)||relActive();return{r:[['Fechar e ir para a Home',()=>root('home')],['VER DESAFIOS',()=>go('relesc',{w:w?.id})]],subs:w?[['Sábado de rua',esc(w.title)],['até as 11h',`até as ${w.e}h`]]:[]}};
TPLW['Bau-Fechado']=p=>{const b=p.b;const liga=b.startsWith('liga');const blk=+b.split('-')[1];return{r:[['Fechar',()=>afterFlow()],['Abrir o baú',()=>root('tpl',{n:'Bau-Abrindo',b})],['ABRIR BAÚ',()=>root('tpl',{n:'Bau-Abrindo',b})]],subs:b.startsWith('s-')?[['VOLTA 2 COMPLETA','BAÚ SURPRESA'],['4 de 4 treinos','5 dias sem falhar']]:liga?[['VOLTA 2 COMPLETA','BAÚ BÔNUS DO PÓDIO'],['4 de 4 treinos. O baú é seu!','Você fechou a rodada no Pódio!']]:[['VOLTA 2 COMPLETA',`VOLTA ${blk+1} COMPLETA`],['4 de 4 treinos',`${S.profile.days} de ${S.profile.days} treinos`]]}};
TPLW['Bau-Abrindo']=p=>({r:[],auto:[2400,()=>openBau(p.b)]});

/* --------- fluxo pós-treino --------- */
let FLOW=[];
function afterFlow(){const f=FLOW.shift();if(f)return f();goHome()}

/* --------- baú --------- */
function openBau(b){
  const sur=b.startsWith('s-'),xp=sur?20+5*Math.floor(Math.random()*5):Math.round((50+100*Math.pow(Math.random(),1.7))/5)*5,prot=!sur&&Math.random()<.2&&S.freezes<2;
  addXp(xp,false);if(prot)S.freezes++;S.baus[b]='open';S.bauCount++;if(xp>120)S.bauBig++;feed(`abriu o baú ${b.startsWith('liga')?'bônus do Pódio':sur?'surpresa':'da volta'} e ganhou +${xp} XP`);
  const got=checkConq();save();FLOW.unshift(...conqFlow(got));root('bauPremio',{xp,prot,got,b});
}
R.bauPremio=p=>`<div class="full" style="text-align:center;justify-items:center;background:radial-gradient(70% 45% at 50% 30%,#3a2e0c 0,#101010 70%)">
<div class="grow"></div><div class="col16" style="justify-items:center">
<div style="position:relative;width:160px;height:160px;display:grid;place-items:center"><div style="position:absolute;inset:-24px;border-radius:50%;background:radial-gradient(circle,#F5C84B55,#F5C84B00 70%);animation:pulse 2s infinite"></div>${ic('chest','#F5C84B',120)}</div>
<span class="lbl" style="color:var(--gold)">${p.b.startsWith('liga')?'BAÚ BÔNUS DO PÓDIO':p.b.startsWith('s-')?'BAÚ SURPRESA':'BAÚ DA VOLTA'}</span>
<div class="H" style="font-size:64px;color:var(--gold)">+<span id="bxp">0</span> XP</div>
${p.prot?`<div class="ban gold" style="text-align:left">${ic('lantern','#F5C84B',32)}<div><b>E ainda veio um protetor (lampião)!</b><span>Agora você tem ${S.freezes} de 2.</span></div></div>`:''}
${(p.got||[]).map(c=>`<div class="ban gold" style="text-align:left">${badge(c,40,'done')}<div><b>Conquista: ${esc(c.nome)}</b><span>+${c.xp} XP</span></div></div>`).join('')}
<p class="mu">Com esse XP você está em ${myPos()}º na Liga Cerrado.</p></div><div class="grow"></div>
<button class="btn gold" type="button" data-a="flow">Guardar e continuar</button></div>`;
R.bauPremio_after=p=>countUp($('#bxp'),p.xp,1200);
ACT.flow=()=>afterFlow();
function countUp(el,to,ms){if(!el)return;const t0=performance.now();const f=t=>{const k=Math.min(1,(t-t0)/ms);el.textContent=Math.round(to*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}

/* --------- badges --------- */
function badge(c,size=64,state){
  const color=CCOL[c.g],pts=r=>[...Array(6)].map((_,i)=>{const a=(-90+i*60)*Math.PI/180;return`${(50+r*Math.cos(a)).toFixed(1)},${(50+r*Math.sin(a)).toFixed(1)}`}).join(' ');
  const done=state==='done',ring=done?color:'#2e2e2e',inner=done?'#151515':'#181818',gc=done?color:'#4a4a4a';
  let o=`<svg viewBox="0 0 100 100" style="width:${size}px;height:${size}px;display:block;overflow:visible" aria-hidden="true"><polygon points="${pts(40)}" fill="${ring}" stroke="${ring}" stroke-width="12" stroke-linejoin="round"/><polygon points="${pts(32)}" fill="${inner}" stroke="${inner}" stroke-width="8" stroke-linejoin="round"/><g transform="translate(26 ${c.num?24:26}) scale(2)">${(ASSETS.glyph[c.ic]||'').split('{C}').join(gc)}</g>`;
  if(c.num){const w=14+String(c.num).length*9;o+=`<rect x="${50-w/2}" y="74" width="${w}" height="20" rx="10" fill="${ring}" stroke="#101010" stroke-width="3"/><text x="50" y="88.5" text-anchor="middle" style="font:900 14px Archivo,sans-serif" fill="${done?'#121212':'#777'}">${c.num}</text>`}
  if(state==='locked')o+=`<g transform="translate(70 2)"><circle cx="13" cy="13" r="13" fill="#2e2e2e" stroke="#101010" stroke-width="3"/><g transform="translate(6 6) scale(.58)">${(ASSETS.glyph.lock||'').split('{C}').join('#8a8a90')}</g></g>`;
  return o+'</svg>';
}
const cqState=id=>{const p=cqProg(id);return p.done?'done':p.v>0?'progress':'locked'};


/* ================= questionário ================= */
const HQ=['Algum médico já disse que você tem problema no coração ou pressão alta?','Você sente dor no peito em repouso, no dia a dia ou quando faz esforço?','Nos últimos 12 meses você perdeu o equilíbrio por tontura ou chegou a desmaiar?','Você tem alguma doença crônica (como diabetes ou asma) ou toma remédio de uso contínuo?','Está grávida ou teve bebê nos últimos 6 meses?','Fez alguma cirurgia nos últimos 6 meses?'];
const SQ={level:['Como está seu ritmo hoje?','',[['ini','Estou parado ou começando','Vamos com calma no começo'],['int','Treino às vezes','Algumas vezes por mês'],['ava','Treino com frequência','Já tenho uma base sólida']]],
 days:['Quantos dias de treino completo por semana?','Nos outros dias tem uma recuperação ativa curta e opcional: ela soma na sequência e na liga, mas descansar não zera nada. A meta da sua volta (semana) é esse número.',[['3','3 dias','Dias 1, 3 e 5 de cada volta'],['4','4 dias','Dias 1, 2, 4 e 5'],['5','5 dias','Dias 1, 2, 3, 5 e 6'],['6','6 dias','Só o dia 7 é leve']]],
 time:['Quanto tempo por treino?','',[['15','15 minutos','Rápido e intenso'],['25','25 minutos','O equilíbrio'],['40','40 minutos','Sessão completa']]]};
const OB={st:0,edit:null,a:null,
  start(name){this.st=0;this.edit=null;this.a={name:name||'',age:'',sex:'',height:'',weight:'',goals:[],level:'',days:'',time:'',places:{casa:'any'},equip:[],pains:[],painNone:false,health:{}};root('ob')},
  editSec(sec){const P=S.profile;this.edit=sec;this.st=0;this.a={name:P.name,age:P.age||'',sex:P.sex||'',height:P.height||'',weight:P.weight||'',goals:[...(P.goals||[])],level:P.level,days:P.days,time:P.time,places:{...P.places},equip:P.equip.length?[...P.equip]:['none'],pains:(P.pains||[]).map(z=>({...z})),painNone:!(P.pains||[]).length,health:{...(P.health||{})}};go('ob')},
  steps(){const pd=this.a.pains.length?['paindetail']:[];const E={nome:['name'],corpo:['body'],focos:['focus'],rotina:['level','days','time'],lugares:['places','equip'],dores:['pains',...pd],saude:['health']};return this.edit?E[this.edit]:[...(this.a.name?[]:['name']),'body','level','days','time','focus','places','equip','pains',...pd,'health','base','manifest']}};
const optB=(act,on,t,d)=>`<button type="button" class="opt ${on?'on':''}" data-a="${act}"><b>${t}</b>${d?`<small>${d}</small>`:''}<span class="ck">${on?ic('check','#121212',14):''}</span></button>`;
function obOk(s){const a=OB.a;if(s==='body')return a.age>=16&&a.age<=90&&!!a.sex&&a.height>=120&&a.height<=230&&a.weight>=30&&a.weight<=250;return s==='name'?a.name.trim().length>0:s==='focus'?a.goals.length>0:SQ[s]?!!a[s]:s==='places'?Object.keys(a.places).length>0:s==='equip'?a.equip.length>0:s==='pains'?(a.painNone||a.pains.length>0):s==='health'?HQ.every((_,i)=>a.health[i]!==undefined):s==='paindetail'?a.pains.every(x=>x.lv&&x.when):s==='base'?!!(a.disp&&a.fol&&a.ativ):true}
R.ob=()=>{
  const st=OB.steps(),s=st[OB.st],a=OB.a;
  if(s==='welcome')return`<div class="full" style="text-align:center;justify-items:center;background:radial-gradient(120% 60% at 50% 0%,#1f2a15 0%,#101010 65%)"><div class="grow"></div>${LOGO.replace('class="logo"','class="logo" style="font-size:56px"')}<h1>Bora montar seu treino, ${esc(a.name)}?</h1><p class="mu">São umas perguntas rápidas: ritmo, tempo, onde você treina e se sente alguma dor. Com isso o Ginga monta sua trilha.</p><div class="grow"></div><button class="btn" type="button" data-a="ob:next">Começar</button></div>`;
  const head=(t,d)=>`<div class="row g16"><button type="button" class="iconbtn" aria-label="Voltar" data-a="ob:${OB.edit&&OB.st===0?'cancel':'back'}">${ic('back','#F5F5F7',22)}</button><div class="prog"><i style="width:${(OB.st+1)/st.length*100}%"></i></div></div><div class="col"><h1>${t}</h1>${d?`<p class="mu">${d}</p>`:''}</div>`;
  const last=OB.edit&&OB.st===st.length-1;
  const cont=SQ[s]&&!OB.edit?`<div class="grow"></div><p class="xs mu" style="text-align:center">Toque numa opção para seguir.</p>`:`<div class="grow"></div><button class="btn" type="button" data-a="ob:${last?'save':'next'}" ${obOk(s)?'':'disabled'}>${last?'Salvar':'Continuar'}</button>`;
  let body='';
  if(s==='name')body=head('Como quer ser chamado?','É o nome que aparece na Liga Cerrado.')+`<input class="field" id="obNome" maxlength="18" autocomplete="nickname" value="${esc(a.name)}">`;
  else if(s==='body'){const bmi=a.height&&a.weight?a.weight/((a.height/100)**2):0;
    body=head('Conta um pouco sobre você','Isso ajusta a intensidade do treino. Só você vê esses dados e pode mudar quando quiser.')+`<div class="col16">
    <label class="col"><span class="sm mu">Idade</span><div class="row"><input class="field" id="bAge" type="number" inputmode="numeric" min="16" max="90" placeholder="Ex.: 32" value="${esc(a.age)}" style="flex:1"><span class="mu" style="width:56px">anos</span></div></label>
    <div class="col"><span class="sm mu">Sexo</span><div class="pills" role="radiogroup" aria-label="Sexo">${[['f','Mulher'],['m','Homem'],['n','Prefiro não responder']].map(([v,l])=>`<button type="button" role="radio" aria-checked="${a.sex===v}" class="pill ${a.sex===v?'on':''}" data-a="obs:${v}">${l}</button>`).join('')}</div></div>
    <div class="row g16"><label class="col" style="flex:1"><span class="sm mu">Altura</span><div class="row"><input class="field" id="bH" type="number" inputmode="numeric" min="120" max="230" placeholder="170" value="${esc(a.height)}"><span class="mu">cm</span></div></label>
    <label class="col" style="flex:1"><span class="sm mu">Peso</span><div class="row"><input class="field" id="bW" type="number" inputmode="decimal" min="30" max="250" placeholder="70" value="${esc(a.weight)}"><span class="mu">kg</span></div></label></div>
    <div class="card" id="bInfo"><p class="sm mu">${bodyNote(a)}</p></div></div>`}
  else if(SQ[s]){const[t,d,o]=SQ[s];body=head(t,d)+`<div class="opts">${o.map(([id,tt,dd])=>optB(`obp:${s}:${id}`,a[s]===id,tt,dd)).join('')}</div>`}
  else if(s==='focus'){const lv=Math.max(0,['ini','int','ava'].indexOf(a.level)),mix=MIX(a.goals,+a.time||25,lv),tot=Object.values(mix).reduce((x,y)=>x+y,0);
    body=head('Onde você quer dar um gás extra?','Escolha até 2 focos. Eles só inclinam o treino: os 5 pilares ficam sempre.')+`<div class="opts">${FOCUS.map(([id,t,d])=>optB(`obf:${id}`,a.goals.includes(id),t,d)).join('')}</div>
    <div class="card"><b>Seu treino de ${a.time||25} min fica assim</b><div class="row" style="gap:2px;height:12px;border-radius:6px;overflow:hidden">${ORDER.map(q=>`<i style="flex:${mix[q]};height:100%;background:${PILC[q]}"></i>`).join('')}</div><div class="row" style="flex-wrap:wrap;gap:4px 12px">${ORDER.map(q=>`<span class="xs mu row" style="gap:4px"><i style="width:8px;height:8px;border-radius:4px;background:${PILC[q]}"></i>${PIL[q][0]} ${Math.round(mix[q]/tot*100)}%</span>`).join('')}</div></div>`}
  else if(s==='places')body=head('Onde você pode treinar?','Marque todos os lugares possíveis. Para os que não são todo dia, diga quando.')+`<div class="opts">${PLACES.map(([id,t,d])=>{const v=a.places[id];return`<div class="col">${optB(`obl:${id}`,!!v,t,d)}${v&&id!=='casa'?`<div class="seg">${[['any','Qualquer dia'],['fds','Só no fim de semana']].map(([w,l])=>`<button type="button" class="${v===w?'on':''}" data-a="obw:${id}:${w}">${l}</button>`).join('')}</div>`:''}</div>`}).join('')}</div>`;
  else if(s==='equip')body=head('Quais equipamentos você tem em casa?','O peso do corpo é sempre a base. No parque e na academia o Ginga já conta com os aparelhos de lá.')+`<div class="opts">${EQUIP.map(([id,t,d])=>optB(`obe:${id}`,a.equip.includes(id),t,d)).join('')}</div>`;
  else if(s==='pains')body=head('Sente dor ou tem alguma limitação?','Marque onde. Assim o Ginga adapta os exercícios e evita sobrecarga.')+`<div class="opts">${optB('obd:none',a.painNone,'Não sinto dor','')}${REG.map(([id,t,d])=>optB(`obd:${id}`,a.pains.some(x=>x.r===id),t,d||'')).join('')}</div>`;
  else if(s==='paindetail'){const hot=a.pains.some(x=>x.lv==='forte'||x.when==='sempre');
    body=head('Conta mais sobre essa dor','Quanto mais preciso, melhor o treino se adapta.')+a.pains.map(x=>`<div class="card"><h3>${REGN[x.r]}</h3><span class="sm mu">Intensidade</span><div class="pills">${LVP.map(([v,l])=>`<button type="button" class="pill ${x.lv===v?'on':''} ${v==='forte'?'hot':''}" data-a="obi:${x.r}:${v}">${l}</button>`).join('')}</div><span class="sm mu">Quando dói?</span><div class="pills">${WHEN.map(([v,l])=>`<button type="button" class="pill ${x.when===v?'on':''} ${v==='sempre'?'hot':''}" data-a="obq:${x.r}:${v}">${l}</button>`).join('')}</div></div>`).join('')+
    (hot?`<div class="ban care">${ic('heart','#FF7A90',32)}<div><b>Antes de começar, procure avaliação</b><span>Dor forte ou que aparece mesmo parado precisa ser vista por um médico. Se seguir agora, o Ginga monta tudo no modo cuidado: nível leve, menos séries e sem carregar essa região.</span></div></div>`:`<div class="ban ice">${ic('heart','#8FD3FF',32)}<div><b>A gente se importa</b><span>${PRO}</span></div></div>`)}
  else if(s==='health'){const yes=Object.values(a.health).includes(true);
    body=head('Algumas perguntas de saúde','Elas não impedem você de usar o Ginga. Servem para saber quando é preciso uma liberação médica antes.')+`<button type="button" class="btn ghost" data-a="obhall">${ic('check','#D4FA85',18)}Não para todas</button>`+HQ.map((q,i)=>`<div class="card"><b style="font-size:14px">${q}</b><div class="pills">${[['n','Não'],['s','Sim']].map(([v,l])=>`<button type="button" class="pill ${a.health[i]===(v==='s')?'on':''} ${v==='s'?'hot':''}" data-a="obh:${i}:${v}">${l}</button>`).join('')}</div></div>`).join('')+
    (yes?`<div class="ban care">${ic('heart','#FF7A90',32)}<div><b>Fale com um médico antes de começar</b><span>Com essas respostas, o certo é ter uma liberação médica. Se seguir agora, o Ginga liga o modo cuidado: nível leve e menos séries.</span></div></div>`:'')}
  else if(s==='base'){const opt=(f,list)=>`<div class="pills">${list.map(([v,l])=>`<button type="button" class="pill ${a[f]===v?'on':''}" data-a="obb:${f}:${v}">${l}</button>`).join('')}</div>`;
    body=head('Como você está hoje?','Três perguntas rápidas. Daqui a 4 semanas a gente pergunta de novo, para você ver a diferença.')+
    `<div class="card"><b style="font-size:14px">Sua disposição no dia a dia</b>${opt('disp',[['1','Zerada'],['2','Baixa'],['3','Ok'],['4','Boa'],['5','A mil']])}</div>`+
    `<div class="card"><b style="font-size:14px">Subir dois lances de escada</b>${opt('fol',[['1','Tranquilo'],['2','Cansa um pouco'],['3','Cansa bastante']])}</div>`+
    `<div class="card"><b style="font-size:14px">Hoje, quantos dias por semana você se exercita?</b>${opt('ativ',[['0','Nenhum'],['1','1 ou 2'],['3','3 ou mais']])}</div>`}
  else if(s==='manifest'){const care=a.pains.some(x=>x.lv==='forte'||x.when==='sempre')||Object.values(a.health).includes(true);
    return`<div class="full">${head('Seu corpo inteiro, em 5 pilares.','Todo treino passa pelos cinco. A sessão só conta se todos forem feitos.')}<div class="col16">${ORDER.map(q=>`<div class="row g16" style="align-items:flex-start"><i style="width:12px;height:12px;border-radius:6px;background:${PILC[q]};margin-top:4px;flex:none"></i><div><b>${PIL[q][0]}</b><p class="sm mu">${{aq:'Prepara articulações e coração. Nunca pule.',mob:'Amplitude para os movimentos saírem certos.',forca:'Calistenia com progressões: do fácil ao avançado.',cardio:'Fôlego e saúde do coração.',al:'Fecha a sessão e acelera a recuperação.'}[q]}</p></div></div>`).join('')}</div>${care?`<div class="ban care">${ic('heart','#FF7A90',32)}<div><b>Modo cuidado ligado</b><span>${PRO}</span></div></div>`:''}<div class="grow"></div><button class="btn" type="button" data-a="ob:done">Aceito o desafio</button></div>`}
  return`<div class="full">${body}${cont}</div>`;
};
R.ob_after=()=>{for(const[id,f]of[['bAge','age'],['bH','height'],['bW','weight']]){const el=$('#'+id);if(el)el.addEventListener('input',()=>{OB.a[f]=el.value===''?'':+el.value;const b=$('[data-a="ob:next"],[data-a="ob:save"]');if(b)b.disabled=!obOk('body');const n=$('#bInfo p');if(n)n.textContent=bodyNote(OB.a)})}
  const i=$('#obNome');if(i){i.focus();i.addEventListener('input',()=>{OB.a.name=i.value;const b=$('[data-a="ob:next"],[data-a="ob:save"]');if(b)b.disabled=!i.value.trim()})}};
const obR=()=>{const y=scrollY;render();scrollTo(0,y)};
ACT.ob=a=>{const st=OB.steps(),A=OB.a;
  if(a==='next'){OB.st=Math.min(OB.st+1,OB.steps().length-1);render();scrollTo(0,0)}
  if(a==='back'){if(OB.st===0)return back();OB.st--;render();scrollTo(0,0)}
  if(a==='cancel'){OB.edit=null;back()}
  if(a==='save'){const P=S.profile;if(A.weight&&A.weight!==P.weight){P.weights=P.weights||[];P.weights.push({k:tk(),kg:A.weight})}Object.assign(P,{age:A.age,sex:A.sex,height:A.height,weight:A.weight,name:A.name.trim()||P.name,goals:[...A.goals],level:A.level,days:A.days,time:A.time,places:{...A.places},equip:A.equip.filter(z=>z!=='none'),pains:A.pains.map(z=>({...z})),health:{...A.health},medical:Object.values(A.health).includes(true)});
    const t=tk();for(const k in S.plans)if(k>=t&&!S.days[k])delete S.plans[k];OB.edit=null;save();toast('Salvo. Vale a partir do treino de hoje.');back()}
  if(a==='done'){S.logged=true;S.profile={age:A.age,sex:A.sex,height:A.height,weight:A.weight,weights:[{k:tk(),kg:A.weight}],name:A.name.trim(),goals:[...A.goals],level:A.level,days:A.days,time:A.time,places:{...A.places},equip:A.equip.filter(z=>z!=='none'),pains:A.pains.map(z=>({...z})),health:{...A.health},medical:Object.values(A.health).includes(true)};
    if(!S.start)S.start=tk();if(A.disp){const H0=healthData();H0.base={k:tk(),disp:+A.disp,fol:+A.fol,ativ:+A.ativ,pains:A.pains.map(z=>({r:z.r,lv:z.lv}))}}S.plans={};catchUp();save();root('tpl',{n:'Notificacao'})}
};
ACT.obp=(k,v)=>{OB.a[k]=v;obR();const st=OB.steps();if(OB.st<st.length-1&&st[OB.st]===k)setTimeout(()=>{if(U.scr==='ob'&&OB.steps()[OB.st]===k)ACT.ob('next')},380)};
ACT.obs=v=>{OB.a.sex=v;obR()};
function bodyNote(a){if(a.age&&a.age<16)return'O Ginga é para quem tem 16 anos ou mais.';const bmi=a.height>=120&&a.weight>=30?a.weight/((a.height/100)**2):0;let t=[];
  if(a.age>=50)t.push('A partir dos 50, o Ginga começa com menos impacto (sem saltos) e sobe de nível com calma.');else if(a.age>=40)t.push('Depois dos 40, aquecimento e mobilidade ganham ainda mais importância. Eles ficam sempre no treino.');
  if(bmi)t.push(`IMC ${bmi.toFixed(1).replace('.',',')}${bmi>=30?': o Ginga tira os saltos para poupar as articulações.':bmi<18.5?': abaixo da faixa de referência.':bmi>=25?': um pouco acima da faixa de referência.':': dentro da faixa de referência.'} O IMC é só uma referência e não mostra se o peso é músculo ou gordura. Para isso, procure um nutricionista.`);
  return t.join(' ')||'Usamos idade, altura e peso só para ajustar o treino. Nada de documento.'}
ACT.obf=id=>{const A=OB.a;if(A.goals.includes(id))A.goals=A.goals.filter(z=>z!==id);else if(A.goals.length<2)A.goals.push(id);else toast('Escolha no máximo 2 focos.');obR()};
ACT.obl=id=>{const A=OB.a;if(A.places[id])delete A.places[id];else A.places[id]='any';obR()};
ACT.obw=(id,w)=>{OB.a.places[id]=w;obR()};
ACT.obe=id=>{const A=OB.a;if(id==='none')A.equip=A.equip.includes('none')?[]:['none'];else{A.equip=A.equip.filter(z=>z!=='none');A.equip=A.equip.includes(id)?A.equip.filter(z=>z!==id):[...A.equip,id]}obR()};
ACT.obd=id=>{const A=OB.a;if(id==='none'){A.painNone=!A.painNone;if(A.painNone)A.pains=[]}else{A.painNone=false;A.pains=A.pains.some(z=>z.r===id)?A.pains.filter(z=>z.r!==id):[...A.pains,{r:id,lv:'',when:''}]}obR()};
ACT.obi=(r,v)=>{OB.a.pains.find(z=>z.r===r).lv=v;obR()};
ACT.obq=(r,v)=>{OB.a.pains.find(z=>z.r===r).when=v;obR()};
ACT.obh=(i,v)=>{OB.a.health[i]=v==='s';obR()};
ACT.obhall=()=>{HQ.forEach((_,i)=>OB.a.health[i]=false);obR();setTimeout(()=>{if(U.scr==='ob')ACT.ob('next')},350)};

/* ================= home ================= */
function dayStatus(k){const d=S.days[k],t=tk();if(d)return d.type==='freeze'?'freeze':'done';if(k===t)return'today';if(k<t)return k<S.start?'future':isTrain(k)?'missed':'rest';return'future'}
function voltaInfo(){const k=tk(),b=blockOf(k),days=blockDays(b),goal=+S.profile.days,done=days.filter(z=>S.days[z]?.type==='train').length;return{b,days,goal,done:Math.min(done,goal),bau:S.baus['v-'+b]}}
R.home=()=>{
  if(!S.profile)return R.entrar();
  const k=tk(),p=planFor(k),V=voltaInfo(),h=hourNow(),done=S.days[k]&&S.days[k].type!=='freeze';
  // bora recebido (simulado)
  if(!NET&&!done&&S.streak>=3&&h>=18&&!S.bora.recvDays[k]){S.bora.recvDays[k]=BOTS[hash(k)%BOTS.length];S.bora.recv++;checkConq();save()}
  const B=[];
  if(S.rel.run)B.push([1,`<button type="button" class="ban gold" data-a="relrun">${ic('clock','#F5C84B',32)}<div><b>Relâmpago em andamento</b><span>Toque para voltar ao cronômetro.</span></div></button>`]);
  const rel=relActive();if(rel&&relOk())B.push([2,`<button type="button" class="ban gold" data-a="relgo:${rel.id}">${ic('bolt','#F5C84B',32)}<div><b>Relâmpago ativo: ${esc(rel.title)}</b><span>Até as ${rel.e}h · termina em ${relEndsIn(rel)}. Toque para escolher.</span></div></button>`]);
  HOMEBANS=HOMEBANS.filter(x=>{const m=x.match(/data-exp="([\d-]+)"/);return!m||m[1]>=k});
  HOMEBANS.forEach(x=>{if(done&&/ban fire|lampião guardou/.test(x))return;B.push([x.includes('rodadaver')?4:0,x])});
  healthBans().forEach(x=>B.push(x));
  if(!done&&S.streak>0&&h>=18&&p.train)B.push([3,`<div class="ban fire">${ic('fire','#FF9F43',32)}<div><b>Faltam ${Math.max(1,Math.ceil(24-h))}h para perder ${S.streak} ${plural(S.streak,'dia','dias')} de sequência</b><span>${S.freezes?`Você tem ${S.freezes} protetor${S.freezes>1?'es':''} guardado${S.freezes>1?'s':''}.`:'Sem protetor: se falhar, volta a zero.'}</span></div></div>`]);
  if(S.warmX2&&!done)B.push([5,`<div class="ban" style="background:#2a1a14;border-color:#5a3020">${ic('fire','#E07A4F',32)}<div><b>XP em dobro te esperando</b><span>Você fechou a rodada no Aquecendo: o 1º treino completo desta rodada vale o dobro.</span></div></div>`]);
  if(S.bora.recvDays[k]&&!done)B.push([NET?2.5:6,`<div class="ban">${ic('hand','#D4FA85',32)}<div><b>${esc(S.bora.recvDays[k])} te ${/ e mais /.test(S.bora.recvDays[k])?'mandaram':'mandou'} um Bora!</b><span>Bora treinar hoje? A liga tá esperando.</span></div></div>`]);
  const bans=B.sort((x,y)=>x[0]-y[0]).slice(0,1).map(x=>x[1]);
  // trilha
  const W=Math.min(innerWidth,440),xs=[.5,.72,.3,.68,.32,.7,.36,.62].map(f=>Math.round(W*f)),step=104;
  const tmr=dk(addD(today(),1)),anim=ANIM_TRAIL===k&&done;if(anim)ANIM_TRAIL=null;
  const nodes=V.days.map((z,i)=>{const s0=dayStatus(z),s=(done&&z===tmr)?'next':s0,gold=s0==='done'&&mainDone(z)&&EXDEF.every(([e])=>S.extras[z]?.[e]),tr=isTrain(z),pl=z===k?p:null;
    const icon=s==='next'?(tr?ic('bolt','#FF9F43',24):ic('leaf','#FF9F43',22)):s==='done'?ic('check',gold?'#3a2a00':'#1b2a07',28):s==='freeze'?ic('lantern','#F5C84B',28):s==='missed'?ic('x','#FF6B6B',22):s==='rest'?ic('leaf','#555',22):s==='today'?(frostLevel()?ic('snow','#e8f7ff',32):ic('fire','#3a1a00',34)):tr?ic('bolt','#666',22):ic('leaf','#666',22);
    const title=s==='next'?(tr?build(z).title:'Recuperação ativa'):s==='today'?(pl.train?pl.title:'Recuperação ativa'):S.days[z]?.type==='rec'?'Recuperação':s==='rest'?'Descanso':tr?(S.plans[z]?.title||'Treino completo'):'Recuperação';
    return{x:xs[i],y:56+i*step,html:`<button type="button" class="tn ${s} ${gold?'gold':''} ${anim&&z===k?'popdone':''} ${anim&&s==='next'?'arrive':''}" style="left:${xs[i]}px;top:${56+i*step}px" data-a="${z===k?'today':'day:'+z}" aria-label="Dia ${dayN(z)}, ${esc(title)}"><span class="d" style="position:relative">${icon}${(s==='done'||s==='today')?`<span style="position:absolute;inset:-12px;pointer-events:none">${ringSvg(z,s==='today'?96:80)}</span>`:''}</span><span class="tl ${xs[i]>W/2?'L':'R'}"><b>Dia ${dayN(z)}${s==='today'?' · hoje':s==='next'?' · amanhã':gold?' · dourado':''}</b><small>${esc(title)}${S.days[z]?.xp?` · +${S.days[z].xp} XP`:''}</small></span></button>`}});
  const by=56+7*step,bs=V.bau;nodes.push({x:xs[7],y:by,html:`<button type="button" class="tn bau ${bs==='ready'?'ready':''}" style="left:${xs[7]}px;top:${by}px" data-a="bau:v-${V.b}" aria-label="Baú da volta"><span class="d">${ic('chest',bs==='ready'?'#3a2a00':bs==='open'?'#5c4d1c':'#8a7a3a',30)}</span><span class="tl ${xs[7]>W/2?'L':'R'}"><b>Baú da volta</b><small>${bs==='open'?'aberto':bs==='ready'?'pronto! toque para abrir':`${V.done} de ${V.goal} treinos`}</small></span></button>`});
  const su=surpInfo();let sur='';if(su.st!=='lost'){const sx=xs[4]+(xs[4]<W/2?-76:76),sy=56+4*step;sur=`<button type="button" class="surp ${su.st}" style="left:${sx}px;top:${sy}px" data-a="bausur" aria-label="Baú surpresa do dia ${dayN(su.z)}"><span class="c">${ic('chest',su.st==='open'?'#6b5d2a':'#F5C84B',26)}${su.st==='open-chance'?'<b>?</b>':''}</span><small>${su.st==='open'?'aberto':su.st==='ready'?'abrir!':'baú surpresa'}</small></button>`}
  const pts=nodes.map(n=>[n.x,n.y]);let d=`M${pts[0][0]} ${pts[0][1]}`;for(let i=1;i<pts.length;i++){const[a,b]=pts[i-1],[c,e]=pts[i];d+=` C${a} ${b+step/2} ${c} ${e-step/2} ${c} ${e}`}
  const ti=V.days.indexOf(k);let dd=`M${pts[0][0]} ${pts[0][1]}`;for(let i=1;i<=Math.max(0,ti);i++){const[a,b]=pts[i-1],[c,e]=pts[i];dd+=` C${a} ${b+step/2} ${c} ${e-step/2} ${c} ${e}`}
  const ni=V.days.indexOf(tmr);let seg='';if(done&&ni>0){const[a,b]=pts[ni-1],[c,e]=pts[ni];seg=`M${a} ${b} C${a} ${b+step/2} ${c} ${e-step/2} ${c} ${e}`}
  const trail=`<div class="trail" style="--h:${by+72}px"><svg class="path" aria-hidden="true"><path d="${d}" fill="none" stroke="#2a2a2a" stroke-width="8" stroke-linecap="round"/>${ti>0?`<path d="${dd}" fill="none" stroke="#5b7a2e" stroke-width="8" stroke-linecap="round"/>`:''}${seg?`<path d="${seg}" pathLength="1" fill="none" stroke="#FF9F43" stroke-width="8" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="0" class="${anim?'segdraw':''}"/>`:''}${seg&&anim?`<circle r="10" fill="#D4FA85" stroke="#101010" stroke-width="3" class="trdot"><animateMotion dur="1.2s" begin="0.5s" fill="freeze" path="${seg}" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".4 0 .2 1"/></circle>`:''}</svg>${nodes.map(n=>n.html).join('')}${sur}</div>`;
  const pct=Math.round(V.done/V.goal*100);
  return`<div class="scr">${topbar()}
  ${todayCard(k,p,done,anim)}${bans.join('')}
  <div class="volta"><div class="row sb"><h2>Volta ${V.b+1}</h2><span class="H" style="color:var(--ac)">${pct}%</span></div><div class="bar"><i style="width:${pct}%"></i></div><span class="lbl" style="color:var(--ac)">${V.done} de ${V.goal} treinos · dias ${V.b*7+1} a ${V.b*7+7}${V.bau==='open'?' · baú aberto':''}</span></div>
  <div class="col"><h2>Trilha da volta</h2><p class="sm mu">${done?'Treino de hoje feito! O próximo passo libera amanhã.':'Um passo por dia. Toque no laranja para começar.'}</p></div>${trail}</div>${nav('home')}`;
};
R.home_after=()=>{const n=document.querySelector('.tn.popdone');if(n)n.scrollIntoView({block:'center',behavior:'smooth'})};
ACT.today=()=>sheetToday();
ACT.day=z=>{const s=dayStatus(z),d=S.days[z];toast(s==='done'?`Dia ${dayN(z)}: ${d.type==='rec'?'recuperação feita':'treino feito'} · +${d.xp} XP`:s==='freeze'?`Dia ${dayN(z)}: o protetor salvou sua sequência`:s==='missed'?`Dia ${dayN(z)}: não treinou`:`Dia ${dayN(z)} ainda não chegou`)};
ACT.bau=b=>{const s=S.baus[b];if(s==='ready'){FLOW=[];root('tpl',{n:'Bau-Fechado',b})}else if(s==='open')toast('Você já abriu o baú desta volta.');else{const V=voltaInfo();toast(`Complete ${V.goal-V.done} ${plural(V.goal-V.done,'treino','treinos')} nesta volta para abrir o baú.`)}};
function sheetToday(){
  const k=tk(),p=planFor(k),done=S.days[k]&&S.days[k].type!=='freeze',n=dayN(k);
  const pills=ORDER.filter(q=>p.items.some(x=>x.p===q));
  const el=document.createElement('div');el.className='sheetbg';el.innerHTML=`<div class="sheet" role="dialog" aria-label="Treino do dia"><span class="grab"></span>
  <span class="lbl" style="color:var(--fire)">Dia ${n} · ${p.train?'treino '+p.where:p.gentle?'sessão de cuidado':'dia leve'}</span>
  <h1>${done?'Treino feito!':esc(p.title)}</h1><p class="mu">${planMin(p)} min · ${p.items.length} exercícios · os 5 pilares</p>
  <div class="row" style="gap:4px">${pills.map(q=>`<div style="flex:1;display:grid;gap:4px"><i style="height:6px;border-radius:3px;background:${PILC[q]}"></i><span class="xs mu">${PIL[q][0].slice(0,7)}</span></div>`).join('')}</div>
  <div class="row g16">${done?`<span class="row sm" style="color:var(--ac)">${ic('check','#D4FA85',16)}+${S.days[k].xp} XP hoje</span>`:`<span class="row sm" style="color:var(--ac)">${ic('bolt','#D4FA85',16)}+${planXp(p)} XP</span><span class="row sm" style="color:var(--fire)">${ic('fire','#FF9F43',16)}${S.streak?`mantém ${S.streak} ${plural(S.streak,'dia','dias')}`:'começa sua sequência'}</span>`}</div>
  ${done?extrasBlock(k,null,true):`<button class="btn fire" type="button" data-a="start">Começar treino</button>`}</div>`;
  el.addEventListener('click',e=>{if(e.target===el)el.remove();if(e.target.closest('[data-a]'))el.remove()});document.body.append(el);
}
ACT.start=()=>startTreino();
function startTreino(){const k=tk();if(S.checkins[k])return go('treino');go('checkin',{e:3,c:'',none:false,pains:[]})}

/* ================= check-in ================= */
const BODY={pescoco:[[110,62]],ombro:[[72,84],[148,84]],cotovelo:[[52,140],[168,140]],punho:[[40,192],[180,192]],coluna:[[110,150]],quadril:[[88,206],[132,206]],joelho:[[88,282],[132,282]],tornozelo:[[90,346],[130,346]]};
R.checkin=p=>{
  const c=U.p,sel=c.sel;
  const sk='stroke="#2a2a2a" stroke-linecap="round" stroke-linejoin="round" fill="none"';
  const body=`<svg viewBox="0 0 220 380" style="width:100%;max-width:280px;height:auto;display:block;margin:0 auto" role="group" aria-label="Toque no ponto do corpo que dói"><circle cx="110" cy="30" r="22" fill="#2a2a2a"/><path d="M110 56V70" ${sk} stroke-width="16"/><path d="M76 84h68l-6 70-6 46H88l-6-46z" fill="#2a2a2a" stroke="#2a2a2a" stroke-width="20" stroke-linejoin="round"/><path d="M72 84 52 140 40 192M148 84 168 140 180 192" ${sk} stroke-width="20"/><path d="M90 206 88 282 90 350M130 206 132 282 130 350" ${sk} stroke-width="24"/>${Object.entries(BODY).map(([r,pts])=>{const on=c.pains.find(z=>z.r===r);return pts.map(([x,y])=>`<g data-a="ckr:${r}" style="cursor:pointer" role="button" aria-label="${REGN[r]}"><circle cx="${x}" cy="${y}" r="20" fill="transparent"/><circle cx="${x}" cy="${y}" r="${on?11:8}" fill="${on?'#FF9F43':'#5a5a5f'}" stroke="${sel===r?'#F5F5F7':on?'#ffc27e':'#101010'}" stroke-width="3"/></g>`).join('')}).join('')}</svg>`;
  const pz=c.pains.find(z=>z.r===sel);
  return`<div class="full"><div class="row sb"><button type="button" class="iconbtn" aria-label="Voltar" data-a="back">${ic('back','#F5F5F7',22)}</button><span class="sm mu">Treino de hoje</span><span class="chip">${ic('fire','#FF9F43',16)}${S.streak}</span></div>
  <div class="col"><div class="row sb"><span class="lbl" style="color:var(--ac)">Check-in do corpo · 30 segundos</span><span class="row sm" style="color:var(--ac)">${ic('bolt','#D4FA85',14)}+5 XP</span></div><h1>Como seu corpo chegou hoje?</h1></div>
  <div class="col"><div class="row sb"><b>Energia</b><span class="sm" style="color:var(--ac)">${['','Zerado','Baixa','Ok','Boa','A mil'][c.e]}</span></div><div class="row" role="radiogroup" aria-label="Energia" style="gap:8px;align-items:flex-end">${[1,2,3,4,5].map(i=>`<button type="button" role="radio" aria-checked="${c.e===i}" aria-label="Energia ${i} de 5" data-a="cke:${i}" style="flex:1;height:${24+i*4}px;border-radius:8px;background:${i<=c.e?'var(--ac)':'#2a2a2a'}"></button>`).join('')}</div><div class="row sb xs mu"><span>Zerado</span><span>A mil</span></div></div>
  <div class="col"><b>Cansaço do último treino</b><div class="pills">${[['nenhum','Nenhum'],['leve','Leve'],['pesado','Pesado']].map(([v,l])=>`<button type="button" class="pill ${c.c===v?'on':''}" data-a="ckc:${v}">${l}</button>`).join('')}</div></div>
  <div class="col"><div class="row sb"><div><b>Sente alguma dor agora?</b><p class="sm mu">Toque no ponto do corpo.</p></div><button type="button" class="pill ${c.none?'on':''}" data-a="ckn">Não sinto dor</button></div>
  ${body}<div class="col">${pz?`<div class="card" style="background:#2b2015;border-color:#5a3a17"><b style="color:var(--fire)">${REGN[sel]}</b><div class="pills">${LVP.map(([v,l])=>`<button type="button" class="pill ${pz.lv===v?'on hot':''}" data-a="ckl:${v}">${l}</button>`).join('')}</div><span class="sm mu">Quando dói?</span><div class="pills">${[['mov','Ao me mexer'],['sempre','Parado']].map(([v,l])=>`<button type="button" class="pill ${pz.when===v?'on hot':''}" data-a="ckw:${v}">${l}</button>`).join('')}</div><button type="button" class="link" style="min-height:32px;font-size:13px" data-a="ckx">Tirar esse ponto</button></div>`:c.pains.length?`<p class="sm mu" style="text-align:center">Marcado: ${c.pains.map(z=>REGN[z.r]).join(', ')}. Toque num ponto para ajustar.</p>`:`<p class="sm mu" style="text-align:center">Pescoço, ombros, cotovelos, punhos, coluna, quadril, joelhos e tornozelos.</p>`}</div></div>
  <div class="grow"></div><button class="btn" type="button" data-a="ckgo" ${c.c&&(c.none||c.pains.length&&c.pains.every(z=>z.lv))?'':'disabled'}>Ver meu treino de hoje</button></div>`;
};
const ckR=()=>{const y=scrollY;render();scrollTo(0,y)};
ACT.cke=i=>{U.p.e=+i;ckR()};ACT.ckc=v=>{U.p.c=v;ckR()};
ACT.ckn=()=>{U.p.none=!U.p.none;if(U.p.none){U.p.pains=[];U.p.sel=null}ckR()};
ACT.ckr=r=>{const c=U.p;c.none=false;if(!c.pains.find(z=>z.r===r))c.pains.push({r,lv:'',when:'mov'});c.sel=r;ckR()};
ACT.ckl=v=>{U.p.pains.find(z=>z.r===U.p.sel).lv=v;ckR()};ACT.ckw=v=>{U.p.pains.find(z=>z.r===U.p.sel).when=v;ckR()};
ACT.ckx=()=>{U.p.pains=U.p.pains.filter(z=>z.r!==U.p.sel);U.p.sel=null;ckR()};
ACT.ckgo=()=>{const c=U.p,k=tk();
  const runs={};for(const z of c.pains){runs[z.r]=(S.painRuns[z.r]||0)+1}S.painRuns=runs;
  S.checkins[k]={energy:c.e,cans:c.c,pains:c.pains.map(z=>({...z}))};delete S.plans[k];
  if(S.lastCk!==k){S.ckStreak=S.lastCk===dk(addD(today(),-1))?S.ckStreak+1:1;S.lastCk=k;addXp(XP.checkin);S.checkins[k].xp=XP.checkin}
  checkConq();save();go('resultado',{},{replace:true});
};
R.resultado=()=>{
  const k=tk(),c=S.checkins[k],p=planFor(k);
  let sc=50+c.energy*8-(c.cans==='pesado'?20:c.cans==='leve'?6:0)-c.pains.reduce((n,z)=>n+(z.lv==='forte'?30:z.lv==='moderada'?14:6),0);sc=Math.max(10,Math.min(100,sc));
  const base=build(k,{indoor:!!c.rain});const changes=[];
  if(!p.gentle){const bn=base.items.map(x=>x.n),pn=p.items.map(x=>x.n);const rem=bn.filter(n=>!pn.includes(n)),add=pn.filter(n=>!bn.includes(n));rem.forEach((n,i)=>changes.push([n,add[i]||'Removido']));add.slice(rem.length).forEach(n=>changes.push(['—',n]))}
  if(p.gentle)changes.unshift(['Treino completo','Sessão leve de cuidado']);
  const hard=c.pains.some(z=>z.lv==='forte'),mod=c.pains.some(z=>z.lv==='moderada');
  const title=hard?'Hoje é dia de cuidar.':sc>=75?'Pronto para treinar!':mod||sc<55?'Pronto para treinar, com cuidado.':'Pronto para treinar.';
  const desc=`Energia ${['','zerada','baixa','ok','boa','a mil'][c.energy]}, cansaço ${c.cans}${c.pains.length?` e dor ${c.pains.map(z=>`${z.lv} ${noReg(z.r)}`).join(', ')}`:' e sem dor'}.`;
  const repeat=Object.entries(S.painRuns).filter(([r,n])=>n>=3);
  const R2=56,C=2*Math.PI*R2;
  return`<div class="full"><div class="row sb"><button type="button" class="iconbtn" aria-label="Voltar" data-a="back">${ic('back','#F5F5F7',22)}</button><span class="sm mu">Treino de hoje</span><span class="chip">${ic('fire','#FF9F43',16)}${S.streak}</span></div>
  <span class="lbl" style="color:var(--ice)">Seu corpo hoje</span>
  <div class="row g16"><div style="position:relative;width:128px;height:128px;flex:none"><svg viewBox="0 0 128 128" style="transform:rotate(-90deg)"><circle cx="64" cy="64" r="${R2}" fill="none" stroke="#2a2a2a" stroke-width="12"/><circle cx="64" cy="64" r="${R2}" fill="none" stroke="${sc>=55?'#D4FA85':'#FF9F43'}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-sc/100)}" style="transition:stroke-dashoffset 1s"/></svg><div style="position:absolute;inset:0;display:grid;place-content:center;text-align:center"><span class="H" style="font-size:28px">${sc}%</span><span class="xs mu">pronto</span></div></div>
  <div class="col"><h2>${title}</h2><p class="sm mu">${desc}</p></div></div>
  <div class="col"><b>O treino se ajustou</b>${changes.length?changes.map(([a,b])=>`<div class="card" style="grid-template-columns:1fr auto 1fr;align-items:center;gap:8px"><s class="sm mu">${esc(a)}</s>${ic('refresh','#D4FA85',16)}<b class="sm">${esc(b)}</b></div>`).join(''):`<div class="card"><p class="sm">Nada a mudar: treino completo do jeito que foi montado.</p></div>`}${p.low&&p.train?`<div class="card"><p class="sm">Energia baixa: uma série a menos nos exercícios de força.</p></div>`:''}</div>
  ${repeat.length?`<div class="card" style="background:#16222b;border-color:#24384a">${ic('heart','#8FD3FF',24)}<b style="color:var(--ice)">É o ${repeat[0][1]}º check-in seguido com dor ${noReg(repeat[0][0])}.</b><p class="sm mu">${PRO}</p></div>`:hard||mod?`<div class="card" style="background:#16222b;border-color:#24384a"><p class="sm mu">${PRO}</p></div>`:''}
  <div class="grow"></div><button class="btn" type="button" data-a="libera">${ic('lock','#121212',18)}Liberar treino${c.xp?' · +5 XP':''}</button></div>`;
};
ACT.libera=()=>go('treino',{},{replace:true});

/* ================= treino do dia (visão geral) ================= */
R.treino=()=>{
  const k=tk(),p=planFor(k),ck=S.checkins[k]||{},n=dayN(k),V=voltaInfo(),done=S.days[k]&&S.days[k].type!=='freeze';
  const outs=p.items.filter(x=>x.out),rain=!!ck.rain,canRain=outs.length||rain;
  const by=ORDER.map(q=>[q,p.items.filter(x=>x.p===q)]).filter(z=>z[1].length);
  const xpv=done?XP.extra:planXp(p);
  return`<div class="scr" style="padding-bottom:120px"><div class="row sb"><button type="button" class="iconbtn" aria-label="Voltar" data-a="nav:home">${ic('back','#F5F5F7',22)}</button><b>Treino de hoje</b><span class="chip">${ic('fire','#FF9F43',16)}${S.streak}</span></div>
  <div class="col"><span class="lbl" style="color:var(--fire)">Dia ${n} · volta ${V.b+1} · ${p.where}</span><h1>${esc(p.title)}</h1><div class="row g16 sm mu"><span>${planMin(p)} min · ${p.items.length} exercícios</span><span class="row" style="color:var(--ac)">${ic('bolt','#D4FA85',14)}+${xpv} XP</span></div>
  <div class="segbar">${by.map(([q])=>`<i style="background:${PILC[q]}"></i>`).join('')}</div></div>
  ${p.extra?.length||p.low||p.gentle?`<span class="tag" style="justify-self:start;height:32px;padding:0 12px;border-radius:16px">${ic('heart','#8FD3FF',14)}&nbsp;Adaptado ao seu corpo${p.extra?.length?' · '+p.extra.map(r=>REGN[r].toLowerCase()).join(', ')+' poupado':''}</span>`:''}
  ${canRain?`<div class="card" style="${rain?'background:#16222b;border-color:#24384a':''}">${rain?`<div class="row g16">${ic('rain','#8FD3FF',28)}<div style="flex:1"><b>Plano B ativado</b><p class="sm mu">Tudo em casa, mesmo XP.</p></div><button type="button" class="toggle on" role="switch" aria-checked="true" aria-label="Está chovendo" data-a="rain"><i></i></button></div>`:`<div class="row g16">${ic('target','#FFB86B',28)}<div style="flex:1"><b>${outs.length} ${plural(outs.length,'exercício','exercícios')} ao ar livre</b><p class="sm mu">${outs.map(x=>esc(x.n)).join(' · ')}</p></div></div><div class="row g16" style="border-top:1px solid #2a2a2a;padding-top:8px"><div style="flex:1"><b>Está chovendo aí?</b><p class="sm mu">A gente troca por exercícios em casa.</p></div><button type="button" class="toggle" role="switch" aria-checked="false" aria-label="Está chovendo" data-a="rain"><i></i></button></div>`}</div>`:''}
  <div class="col">${by.map(([q,its])=>`<details class="pilrow" style="display:block;padding:0"><summary class="row g16" style="padding:16px;list-style:none;cursor:pointer"><i class="dot" style="background:${PILC[q]}"></i><div style="flex:1"><b>${PIL[q][0]}</b><p class="sm mu">${its.length} ${plural(its.length,'exercício','exercícios')} · ${Math.round(its.reduce((a,x)=>a+itemMin(x),0))} min</p></div>${its.some(x=>x.out)?`<span class="tag" style="background:#1e2614;color:var(--ac)">${esc(its.find(x=>x.out).out)}</span>`:''}${ic('chev','#555',18)}</summary><div class="col" style="padding:0 8px 8px">${its.map(x=>{const i=p.items.indexOf(x);return`<button type="button" class="exl" data-a="exsee:${i}">${figSVG(illOf(x.n),1,{})}<span><b class="sm" style="display:block">${esc(x.n)}</b><span class="xs mu">${target(x)}</span></span>${ic('chev','#555',16)}</button>`}).join('')}</div></details>`).join('')}</div>
  <div style="position:fixed;left:50%;transform:translateX(-50%);bottom:0;width:100%;max-width:440px;padding:16px 16px max(24px,env(safe-area-inset-bottom));background:linear-gradient(transparent,#101010 30%);z-index:10"><button class="btn" type="button" data-a="start">Começar · +${xpv} XP</button></div></div>`;
};
ACT.rain=()=>{const k=tk(),ck=S.checkins[k]||(S.checkins[k]={});ck.rain=!ck.rain;delete S.plans[k];if(ck.rain&&!S.rainUsed){S.rainUsed=1}save();render();if(ck.rain){toast('Plano B: tudo em casa, mesmo XP.');const g=checkConq();if(g.length)toast(`Conquista desbloqueada: ${g[0].nome} · +${g[0].xp} XP`)}};
ACT.exsee=i=>{const x=planFor(tk()).items[+i];exSheet(x)};
function exSheet(x){const il=illOf(x.n),c=PILC[x.p];const el=document.createElement('div');el.className='sheetbg';
  el.innerHTML=`<div class="sheet"><span class="grab"></span><span class="tag" style="background:${c};color:#121212;justify-self:start">${PIL[x.p][0]}</span><h2>${esc(x.n)}</h2><b style="color:var(--ink)">${target(x)}</b>${frames(il,c,-1)}${il.mv?`<p class="sm mu">${il.mv}</p>`:''}<div class="card"><p class="sm">${esc(x.cue)}</p></div><button class="btn ghost" type="button" data-x="1">Fechar</button></div>`;
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-x]'))el.remove()});document.body.append(el)}
function frames(il,c,on){return`<div class="frames">${[[0,'1 · Início','posição de partida'],[.5,'2 · Meio','no caminho'],[1,'3 · Fim','ponto final']].map(([t,a,b],i)=>`<figure class="${on===i?'on':''}">${figSVG(il,t,i===2?{arrow:1,col:c}:{})}<b>${a}</b><small>${b}</small></figure>`).join('')}</div>`}

/* ================= execução ================= */
ACT.play=()=>{const k=tk(),p=planFor(k);
  PLAY={k,title:p.title,train:p.train,gentle:!!p.gentle,items:p.items.map(x=>({...x,st:'todo',done:0})),q:p.items.map((_,i)=>i),sk:{},side:0,left:0,run:false,end:0,rest:0,restLen:0,combo:1,maxCombo:1,lastAt:Date.now(),t0:Date.now(),rate:false,quit:false,hard:{}};
  const y=PLAY.items[0];PLAY.left=y.k==='t'?y.v:0;wake();root('play')};
let WL=null,AC=null,lastB=-1;
const wake=async()=>{try{WL=await navigator.wakeLock?.request('screen')}catch(e){}};
const unwake=()=>{try{WL?.release()}catch(e){}WL=null};
const beep=(f=880,d=.12)=>sfxBeep(f,d);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&U.scr==='play')wake()});
const curX=()=>PLAY.items[PLAY.q[0]];
const clock=s=>s>=60?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:String(s);
R.play=()=>{
  const P=PLAY,x=curX(),il=illOf(x.n),c=PILC[x.p],timed=x.k==='t';
  const inP=P.items.filter(z=>z.p===x.p),idxP=inP.indexOf(x)+1;
  const segs=ORDER.filter(q=>P.items.some(z=>z.p===q)).map(q=>{const its=P.items.filter(z=>z.p===q),d=its.filter(z=>z.st!=='todo').length;return`<i style="background:linear-gradient(90deg,${PILC[q]} ${d/its.length*100}%,#2a2a2a 0)"></i>`}).join('');
  const nxt=P.q.length>1?P.items[P.q[1]]:null;
  const R2=80,C=2*Math.PI*R2,frac=timed?1-P.left/x.v:(x.done/x.s);
  const ring=`<div class="ring"><svg viewBox="0 0 184 184"><circle cx="92" cy="92" r="${R2}" fill="none" stroke="#2a2a2a" stroke-width="14"/><circle id="rg" cx="92" cy="92" r="${R2}" fill="none" stroke="${c}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-frac)}"/></svg><div class="v"><span id="tl">${timed?clock(P.left):x.v}</span><small>${timed?(x.side?(P.side?'lado esquerdo':'lado direito'):'segundos'):`de ${x.v} reps${x.side?(P.side?'<br>lado esquerdo':'<br>lado direito'):''}`}</small></div></div>`;
  const xpNow=P.items.filter(z=>z.st==='ok'||z.st==='dor').length;
  const main=timed?`<button class="btn" type="button" data-a="ptimer">${P.run?'Pausar':P.left<x.v?'Continuar':'Iniciar'}${x.s>1?` · série ${x.done+1}/${x.s}`:''}</button>`:`<button class="btn" type="button" data-a="pset">${ic('check','#121212',20)}${x.s>1?`Série feita · ${x.done+1}/${x.s}`:'Feito'}</button>`;
  return`<div class="full" style="gap:16px;padding-top:16px"><div class="row g16"><button type="button" class="iconbtn" aria-label="Sair do treino" data-a="pquit">${ic('x','#A0A0A5',20)}</button><div class="segbar" style="flex:1">${segs}</div><span class="sm mu" id="clk">${clock(Math.floor((Date.now()-P.t0)/1000))}</span></div>
  <div class="row sb"><span class="lbl" style="color:${c}">${PIL[x.p][0]} · exercício ${idxP} de ${inP.length}${x.out?' · ao ar livre':''}</span>${P.combo>1?`<span class="combo ${P.bump?'bump':''}">${ic('fire','#FF9F43',14)}COMBO x${P.combo}</span>`:''}</div>
  <div class="col"><h1>${esc(x.n)}${x.easy?' <span class="tag" style="vertical-align:middle">versão leve</span>':''}</h1><p class="sm mu">${target(x)} · ${esc(x.cue)}</p></div>
  ${frames(il,c,-1)}
  ${ring}
  <div class="row sb">${x.s>1?`<div class="sets">${[...Array(x.s)].map((_,i)=>`<i class="${i<x.done?'on':i===x.done?'cur':''}">${i<x.done?ic('check','#121212',16):i+1}</i>`).join('')}</div>`:'<span></span>'}<span class="row sm" style="color:var(--ac)">${ic('bolt','#D4FA85',14)}${xpNow} de ${P.items.length} feitos</span></div>
  ${x.load?`<div class="ban fire" style="padding:12px">${ic('dumb','#FF9F43',20)}<span class="sm">Comece leve. Dor, estalo ou perder a postura: pare na hora.</span></div>`:''}
  ${nxt?`<div class="card" style="grid-template-columns:1fr auto;align-items:center"><div><span class="xs mu">A seguir</span><b class="sm" style="display:block">${esc(nxt.n)} · ${target(nxt)}</b></div></div>`:''}
  <div class="col">${main}<div class="row" style="gap:8px"><button type="button" class="link" style="flex:1;background:#1a1a1a;border-radius:12px" data-a="peasy">Tá pesado</button><button type="button" class="link" style="flex:1;background:#1a1a1a;border-radius:12px;color:#FF7A90" data-a="ppain">Senti dor</button><button type="button" class="link" style="flex:1;background:#1a1a1a;border-radius:12px" data-a="pskip">${P.sk[P.q[0]]?'Pular de vez':'Deixar pro fim'}</button></div></div>
  ${P.rest?`<div class="rest"><span class="lbl mu">Descanse</span><span class="n" id="rl">${Math.max(0,Math.ceil((P.rest-Date.now())/1000))}</span><p class="mu">Próxima: série ${x.done+1} de ${x.s}${x.side?', começando pelo lado direito':''}${P.combo>1?` · segure o combo x${P.combo}`:''}</p><button class="btn ghost" type="button" style="width:240px" data-a="pnorest">Pular descanso</button></div>`:''}
  ${P.rate?`<div class="sheetbg"><div class="sheet"><span class="grab"></span><span class="lbl" style="color:var(--ac)">Feedback rápido</span><h2>Como foi ${esc(x.n)}?</h2><p class="sm mu">Ajusta o nível desse movimento: dois "fácil" seguidos sobem, um "difícil" desce.</p><button class="btn ghost" type="button" data-a="prate:easy">Fácil, dava para mais</button><button class="btn ghost" type="button" data-a="prate:ok">No ponto</button><button class="btn ghost" type="button" data-a="prate:hard">Difícil, quase não terminei</button></div></div>`:''}
  ${P.quit?`<div class="sheetbg"><div class="sheet"><span class="grab"></span><h2>Sair do treino?</h2><p class="mu">O que você fez agora não será salvo e o dia não conta para a sequência.</p><button class="btn" type="button" data-a="pstay">Continuar treinando</button><button class="btn ghost" type="button" data-a="pexit">Sair mesmo assim</button></div></div>`:''}</div>`;
};
function pNext(stt){const P=PLAY,x=curX();x.st=stt;P.q.shift();P.run=false;P.rest=0;P.side=0;P.rate=false;if(!P.q.length)return finishTreino();const y=curX();P.left=y.k==='t'?y.v:0;render()}
function comboTick(){const P=PLAY,gap=(Date.now()-P.lastAt)/1000,allow=Math.max(90,(P.restLen||30)*2+(curX().k==='t'?curX().v*(curX().side?2:1):45));
  if(gap>allow){if(P.combo>1)toast('Pausa longa: combo voltou para x1.');P.combo=1}else{if(P.combo<4){P.combo++;P.bump=1}}
  P.maxCombo=Math.max(P.maxCombo,P.combo);P.lastAt=Date.now()}
function pSetDone(){const P=PLAY,x=curX();const c0=P.combo;comboTick();x.done++;P.side=0;sfx(P.combo>c0?'combo':'set',P.combo);
  if(x.done>=x.s)return pNext('ok'); // avaliação de força agora é só no fim ("Como foi o treino?")
  P.restLen=P.express?(x.p==='forca'?30:20):(x.rest!=null?x.rest:(x.p==='forca'?60:20));P.rest=Date.now()+P.restLen*1000;if(x.k==='t')P.left=x.v;render()}
ACT.pset=()=>pSetDone();
ACT.ptimer=()=>{const P=PLAY;if(P.run){P.left=Math.max(0,Math.ceil((P.end-Date.now())/1000));P.run=false}else{P.end=Date.now()+P.left*1000;P.run=true;beep(1,.01)}render()};
ACT.pnorest=()=>{PLAY.rest=0;PLAY.lastAt=Date.now();render()};
ACT.peasy=()=>{const P=PLAY,i=P.q[0],x=P.items[i];if(x.easy)return toast('Essa já é a versão mais leve. Se doer, use "Senti dor".');const y=easier(x);P.items[i]={...y,st:'todo',done:x.done};if(y.k==='t')P.left=y.v;toast(y.n===x.n?`Mesmo exercício, mais leve: ${y.k==='t'?y.v+' segundos':y.v+' repetições'}${y.s<x.s?' e uma série a menos':''}. O XP continua o mesmo.`:'Trocado pela versão mais leve. O XP continua o mesmo.',3600);render()};
ACT.ppain=()=>{PLAY.lastAt=Date.now();toast('Parar é o certo. Esse exercício conta e não tira pontos. Se a dor continuar, procure um profissional.',3600);pNext('dor')};
ACT.pskip=()=>{const P=PLAY,i=P.q[0];if(P.sk[i])return pNext('skip');P.sk[i]=1;P.q.push(P.q.shift());P.run=false;const y=curX();P.left=y.k==='t'?y.v:0;toast('Ok, fica para o fim da sessão.');render()};
ACT.pquit=()=>{PLAY.quit=true;render()};ACT.pstay=()=>{PLAY.quit=false;render()};
ACT.pexit=()=>{PLAY=null;unwake();goHome()};
ACT.prate=y=>{const P=PLAY,x=curX(),A=S.adj[x.mv]=S.adj[x.mv]||{l:0,e:0};x.rate=y;
  if(y==='easy'){A.e++;if(A.e>=2){A.l=Math.min(3,A.l+1);A.e=0;S.levelUps++;toast('Subiu de nível! No próximo treino esse movimento fica mais desafiador.')}else toast('Anotado. Mais um "fácil" e esse movimento sobe de nível.')}
  else if(y==='hard'){A.l=Math.max(-3,A.l-1);A.e=0;toast('Anotado. No próximo treino esse movimento fica mais leve.')}
  save();pNext('ok')};
setInterval(()=>{
  if(U.scr==='play'&&PLAY){const P=PLAY;const ck=document.getElementById('clk');if(ck)ck.textContent=clock(Math.floor((Date.now()-P.t0)/1000));
    if(P.bump){P.bump=0}
    if(P.rest){const s=Math.ceil((P.rest-Date.now())/1000);if(s<=0){P.rest=0;P.lastAt=Date.now();beep(990,.25);render()}else{const e=document.getElementById('rl');if(e)e.textContent=s}return}
    if(P.run){const x=curX(),s=Math.max(0,Math.ceil((P.end-Date.now())/1000));P.left=s;if(s>0&&s<=3&&s!==lastB){beep(660,.08);lastB=s}const e=document.getElementById('tl'),g=document.getElementById('rg');if(e)e.textContent=clock(s);if(g){const C=2*Math.PI*80;g.setAttribute('stroke-dashoffset',C*(s/x.v))}
      if(s<=0){P.run=false;lastB=-1;if(x.side&&!P.side)pSwap();else{beep(990,.35);try{navigator.vibrate?.(200)}catch(e){}pSetDone()}}}}
  if(U.scr==='rel'&&S.rel.run)relTick();
},250);

/* ================= fim do treino ================= */
function finishTreino(){const wasFrost=frostLevel();
  if(PLAY.extra)return finishExtra();
  const P=PLAY,miss=ORDER.filter(q=>P.items.some(x=>x.p===q)&&!P.items.some(x=>x.p===q&&(x.st==='ok'||x.st==='dor')));
  if(miss.length){unwake();return root('incompleto',{miss})}
  const k=P.k,first=!S.days[k]||S.days[k].type==='freeze',lines=[];let xp=0;
  const posB=myPos(),zB=zoneOf(posB)[0];
  if(first){
    S.streak++;S.best=Math.max(S.best,S.streak);S.lastDone=k;if(P.train&&!P.express)S.sessions++;if(P.train)S.rot=(S.rot||0)+1;const W=wkStat();W.dias++;
    const base=P.express?XP.expressa:P.train||P.gentle?XP.treino:XP.leve;lines.push([P.express?'Treino expresso (10 min)':P.train?'Treino do dia':P.gentle?'Sessão de cuidado (vale o dia de treino)':'Recuperação ativa',base]);xp+=base;
    const cb=Math.round(Math.min(XP.comboMax,P.maxCombo*XP.comboNivel)/(P.express?2:1));lines.push([`Combo máximo x${P.maxCombo}`,cb]);xp+=cb;if(P.maxCombo>=4)S.combo4++;
    if(P.items.every(x=>x.st==='ok'||x.st==='dor')){const pf=P.express?XP.perfeita/2:XP.perfeita;xp+=pf;lines.push(['Treino inteiro, sem pular nada',pf]);S.perfect++;W.perf++}
    const sb=Math.min(S.streak,XP.seqMax);xp+=sb;lines.push([`Sequência de ${S.streak} ${plural(S.streak,'dia','dias')}`,sb]);
    if(S.warmX2&&!P.express){lines.push(['Aquecendo: o dia vale em dobro',base]);xp+=base;var warm=base;S.warmX2=false}
    if(S.lostOnce&&S.streak>=7){S.comeback++;S.lostOnce=false}
    if(new Date(Date.now()+S.offset*864e5).getHours()<7&&P.train)S.early++;
    var gotF=false;if(S.streak%7===0&&S.freezes<2){S.freezes++;gotF=true}
    S.days[k]={type:P.express?'exp':P.train?'train':'rec',xp};
  }else{
    lines.push(['Treino repetido (o XP do dia já foi somado; use os extras)',0]);
  }
  if(S.checkins[k]?.xp&&first)lines.push(['Check-in do corpo (já somado)',S.checkins[k].xp]);
  if(S.checkins[k]?.rain&&first)lines.push(['Faça chuva ou faça sol','✓']);
  const lg0=S.weekXp;addXp(xp-(typeof warm==='number'?warm:0));if(typeof warm==='number')addXp(warm,'bonus');var ligaG=S.weekXp-lg0;P.items.filter(x=>x.st==='ok'||x.st==='dor').forEach(x=>S.pmin[x.p]=(S.pmin[x.p]||0)+itemMin(x));
  S.log.unshift({k,title:P.title,xp,ok:P.items.filter(x=>x.st==='ok').length,tot:P.items.length,combo:P.maxCombo});S.log=S.log.slice(0,90);
  if(first)feed(`completou o treino de hoje e chegou a ${S.streak} ${plural(S.streak,'dia','dias')}`);
  // baú da volta
  const V=voltaInfo();let bau=null;if(V.done>=V.goal&&!S.baus['v-'+V.b]){S.baus['v-'+V.b]='ready';bau='v-'+V.b}
  const got=checkConq();coletivoCheck();
  const posA=myPos(),zA=zoneOf(posA)[0];
  if(ZONES.findIndex(z=>z[0]===zA)<ZONES.findIndex(z=>z[0]===zB)&&!isEstreia(S.weekKey))S.virada++;
  if(first)ANIM_TRAIL=k;if(first&&wasFrost)ANIM_THAW=wasFrost;
  save();unwake();PLAY=null;
  FLOW=[];
  if(posA<posB)FLOW.push(()=>root('subida',{from:posB,to:posA,xp}));
  if(bau)FLOW.push(()=>root('tpl',{n:'Bau-Fechado',b:bau}));
  if(first){const su=surpInfo();if(k===su.z&&su.st==='open-chance'){S.baus[su.key]='ready';save();FLOW.push(()=>root('tpl',{n:'Bau-Fechado',b:su.key}))}}
  FLOW.unshift(...conqFlow(got));
  if(gotF)FLOW.push(()=>root('tpl',{n:'Protetor-Ganho'}));
  root('conclusao',{xp,lines,got,first,posA,posB,liga:typeof ligaG==='number'?ligaG:0});
}
R.incompleto=p=>`<div class="full" style="text-align:center;justify-items:center"><div class="grow"></div>${ic('fire','#555',120)}<h1>Falta pilar.</h1><p class="mu">Corpo inteiro é a regra: o treino só conta com os 5 pilares. Ficou faltando <b style="color:var(--ink)">${p.miss.map(q=>PIL[q][0]).join(', ')}</b>.</p><div class="grow"></div><div class="col" style="width:100%"><button class="btn" type="button" data-a="presume">Voltar e completar</button><button class="btn ghost" type="button" data-a="pexit2">Encerrar sem pontuar</button></div></div>`;
ACT.pexit2=()=>{PLAY=null;goHome()};
ACT.presume=()=>{const P=PLAY;P.items.forEach((z,i)=>{if(z.st==='skip'&&U.p.miss.includes(z.p)){z.st='todo';z.done=0;P.q.push(i)}});P.sk={};const y=curX();P.left=y.k==='t'?y.v:0;wake();root('play')};
R.conclusao=p=>{
  const conf=[...Array(18)].map((_,i)=>`<i style="left:${(i*37)%100}%;top:-20px;background:${['#D4FA85','#FF9F43','#8FD3FF','#C6A8FF','#FF7A90','#F5C84B'][i%6]};animation-delay:${(i%7)*.25}s"></i>`).join('');
  const R2=60,C=2*Math.PI*R2;
  return`<div class="full" style="position:relative;overflow:hidden"><div class="confetti" aria-hidden="true" style="position:absolute;inset:0;pointer-events:none">${conf}</div>
  <div class="col16" style="justify-items:center;text-align:center;padding-top:16px"><div style="position:relative;width:140px;height:140px"><svg viewBox="0 0 140 140" style="transform:rotate(-90deg)">${ORDER.map((q,i)=>`<circle cx="70" cy="70" r="${R2}" fill="none" stroke="${PILC[q]}" stroke-width="10" stroke-dasharray="${C/5-6} ${C}" stroke-dashoffset="${-i*C/5}"/>`).join('')}</svg><div style="position:absolute;inset:0;display:grid;place-items:center">${ic('fire','#FF9F43',56)}</div></div>
  <h1 style="font-size:40px">${p.first?`${S.streak} ${plural(S.streak,'dia','dias')}!`:'Treino extra feito!'}</h1><p class="mu">${p.first?'Treino completo. Os 5 pilares fechados.':'Valeu a dedicação extra.'}</p></div>
  <div class="card">${p.lines.map(([a,b])=>`<div class="xpl"><span>${esc(a)}</span><b style="color:${typeof b==='number'&&b>0?'var(--fire)':'var(--mu)'}">${typeof b==='number'?(b>0?'+'+b:'—'):b}</b></div>`).join('')}${(p.got||[]).map(c=>`<div class="xpl"><span>Conquista: ${esc(c.nome)}</span><b style="color:var(--gold)">+${c.xp}</b></div>`).join('')}<div class="xpl" style="border:0"><b style="font-size:16px">Total</b><b class="row" style="font-size:22px;color:var(--ac)">${ic('bolt','#D4FA85',20)}+<span id="cxp">0</span> XP</b></div>${p.first?`<p class="xs mu" style="margin:0">Na liga: +${p.liga||0} XP. Conquistas, baús, extras e fotos contam só no seu XP, não na liga.</p>`:''}</div>
  ${(p.got||[]).length?`<div class="row g16" style="justify-content:center">${p.got.map(c=>badge(c,56,'done')).join('')}</div>`:''}
  <div class="ban gold">${ic('shield','#F5C84B',28)}<div><b>${p.posA<p.posB?`Você subiu para ${p.posA}º!`:`Você está em ${p.posA}º`}</b><span>Liga Cerrado · ${zoneOf(p.posA)[1].toLowerCase()}</span></div></div>
  <div class="col"><b class="sm">Como foi o treino?</b><div class="pills">${[['facil','Fácil demais'],['ok','No ponto'],['puxado','Puxado']].map(([v,l])=>`<button type="button" class="pill ${p.how===v?'on':''}" data-a="how:${v}">${l}</button>`).join('')}</div></div>
  ${p.first&&p.how?extrasBlock(tk(),p.how):''}
  <div class="grow"></div><button class="btn" type="button" data-a="flow">Continuar</button></div>`;
};
R.conclusao_after=p=>{if(!p.counted){countUp($('#cxp'),p.xp+(p.got||[]).reduce((a,c)=>a+c.xp,0),1400);p.counted=1}else $('#cxp').textContent=p.xp+(p.got||[]).reduce((a,c)=>a+c.xp,0)};
// progressão gradual: cada "Fácil demais" soma +2 repetições; na 3ª vez o movimento sobe de nível. "Puxado" faz o caminho inverso.
const MAINMV=['push','pull','legs','hinge','core','dip'];
function stepMv(m,d){const lv0=careOf(S.profile)?0:Math.max(0,['ini','int','ava'].indexOf(S.profile.level));const A=S.adj[m]=S.adj[m]||{l:0,e:0,r:0};A.r=(A.r||0)+d;let up=0;
  if(A.r>2){if(lv0+(A.l||0)<3){A.l=(A.l||0)+1;A.r=0;up=1}else A.r=2}
  if(A.r<0){if(lv0+(A.l||0)>0){A.l=(A.l||0)-1;A.r=2}else A.r=0}
  return up}
ACT.how=v=>{U.p.how=v;const l=S.log[0];if(l){const prev=l.how;l.how=v;const mvs=[...new Set(planFor(l.k).items.filter(x=>MAINMV.includes(x.mv)).map(x=>x.mv))];const d=v==='facil'?1:v==='puxado'?-1:0,pd=prev==='facil'?1:prev==='puxado'?-1:0;
  if(d!==pd&&!careOf(S.profile)){let up=0;for(const m of mvs){if(pd)stepMv(m,-pd);if(d)up+=stepMv(m,d)}
    if(d>0){if(up){S.levelUps++;toast('Anotado: um movimento sobe de nível no próximo treino.')}else toast('Anotado: +2 repetições nos próximos treinos desses movimentos.')}
    else if(d<0)toast('Anotado: esses movimentos ficam mais leves no próximo treino.');checkFormatura()}}checkConq();save();const y=scrollY;render();scrollTo(0,y)};

/* ================= subida na liga ================= */
R.subida=p=>{
  const t=table(),to=p.to,from=p.from,me=t[to-1];
  const lo=Math.max(1,to-3),hi=Math.min(t.length,to+2);
  const rows=t.slice(lo-1,hi).map((r,i)=>({...r,pos:lo+i}));
  const H=64,zA=zoneOf(to),zB=zoneOf(from),zc=zA[0]!==zB[0];
  const rowsH=rows.map((r,i)=>{const z=zoneOf(r.pos);const passed=!r.me&&r.pos>to&&r.pos<=from;const dy=r.me?Math.min(from-to,hi-to+1)*H:passed?-H:0;
    return`<div class="subr ${r.me?'me':''}" data-dy="${dy}" style="border-left-color:${r.me?'#D4FA85':z[4]};transform:translateY(${dy}px)"><span class="H" style="width:32px;color:${r.me?'#D4FA85':z[4]}">${r.pos}º</span><span class="av" style="background:${r.me?'#D4FA85':avc(r.n)}">${esc(r.n[0])}</span><b style="flex:1;${r.me?'color:#D4FA85':''}">${esc(r.n)}${r.me?' (você)':''}</b><span class="H" style="font-size:14px">${r.me?`<span id="sxp">${r.xp-p.xp}</span>`:r.xp} XP</span></div>`}).join('');
  const above=to>1?t[to-2]:null;
  return`<div class="full" style="${zc?`background:radial-gradient(70% 40% at 50% 40%,${zA[5]} 0,#101010 70%)`:''}"><div class="row g16">${ic('shield',zA[4],32)}<div><h2>Liga Cerrado</h2><p class="sm mu">Rodada ${rodadaN()} · termina em ${daysLeftWeek()} ${plural(daysLeftWeek(),'dia','dias')}</p></div></div>
  <h1 id="stit">${zc?`Você chegou ${zA[0]==='podio'?'ao Pódio':zA[0]==='cola'?'Na Cola':zA[0]==='ginga'?'Na Ginga':'ao Aquecendo'}!`:'Contando seu XP…'}</h1>
  <div class="col" style="gap:8px;position:relative">${rowsH}</div>
  ${above?`<div class="ban">${ic('bolt','#D4FA85',24)}<div><b>Faltam ${above.xp-me.xp+1} XP para passar ${esc(above.n)}</b><span>Um treino completo vale ${XP.treino} XP ou mais.</span></div></div>`:`<div class="ban gold">${ic('medal','#F5C84B',28)}<div><b>Você lidera a Liga Cerrado!</b><span>Segura até domingo para levar a medalha.</span></div></div>`}
  <div class="grow"></div><button class="btn" type="button" data-a="flow">${zc?'Bora!':'Continuar'}</button></div>`;
};
R.subida_after=p=>{setTimeout(()=>{document.querySelectorAll('.subr').forEach(e=>e.style.transform='translateY(0)');const el=$('#sxp'),end=table()[p.to-1].xp,st=end-p.xp,t0=performance.now();const f=t=>{const k=Math.min(1,(t-t0)/900);if(el)el.textContent=Math.round(st+(end-st)*k);if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f);setTimeout(()=>{const t=$('#stit');if(t&&t.textContent.startsWith('Contando'))t.textContent=`Você passou ${p.from-p.to} ${plural(p.from-p.to,'pessoa','pessoas')}!`},950)},400)};

/* ================= liga ================= */
const ligaHead=()=>`<div class="row g16">${ic('shield','#F5C84B',48)}<div><h1>Liga Cerrado</h1><p class="row sm mu" style="gap:4px">${ic('clock','#A0A0A5',14)}Rodada ${rodadaN()} · ${daysLeftWeek()===1?'termina hoje à meia-noite':`termina em ${daysLeftWeek()} dias`}</p></div></div>`;
const ligaTabs=on=>`<div class="tabs" role="tablist">${[['rank','Ranking'],['des','Desafios'],['mural','Mural']].map(([k,l])=>`<button type="button" role="tab" aria-selected="${on===k}" class="${on===k?'on':''}" data-a="ltab:${k}">${l}</button>`).join('')}</div>`;
ACT.ltab=k=>{U.p={tab:k};render();scrollTo(0,0)};
R.liga=p=>{const tab=p.tab||'rank';return`<div class="scr">${topbar()}${ligaHead()}${ligaTabs(tab)}${tab==='rank'?ligaRank():tab==='des'?ligaDes():ligaMural()}<p class="xs mu" style="text-align:center;max-width:340px;margin:0 auto">Na liga conta o plano do dia: até ${XP.tetoDia} XP por dia, mais o Relâmpago. Extras, baús, conquistas e fotos somam só no seu XP. Empate: vale quem cumpriu mais dias, depois mais treinos sem pular nada, depois a maior sequência.</p><p class="xs mu" style="text-align:center">Versão de teste: as outras 19 pessoas da liga são simuladas.</p></div>${nav('liga')}`};
function ligaRank(){
  const t=table(),me=t.findIndex(r=>r.me),py=posYesterday(),above=me>0?t[me-1]:null;
  let h='';
  if(above)h+=`<div class="ban">${ic('bolt','#D4FA85',28)}<div><b>Faltam ${above.xp-t[me].xp+1} XP para passar ${esc(above.n)}</b><span>Um treino completo vale ${XP.treino} XP ou mais.</span></div></div>`;
  else h+=`<div class="ban gold">${ic('medal','#F5C84B',28)}<div><b>Você está em 1º!</b><span>Segura até domingo para levar a medalha.</span></div></div>`;
  h+='<div class="rk">';
  t.forEach((r,i)=>{const pos=i+1,z=zoneOf(pos);
    if(pos===z[2])h+=`<div class="zl"><span class="lbl row" style="color:${z[4]};gap:4px">${ic(pos<=8?'up':pos>=17?'down':'dash',z[4],14)}${z[1]} <span class="mu" style="font-weight:600;letter-spacing:0;text-transform:none">${z[2]}º a ${z[3]}º</span></span></div><div class="xs mu" style="padding:0 16px 8px;background:#141414">${z[6]}</div>`;
    const was=py?.[r.n],arrow=was?was>pos?ic('up','#D4FA85',12):was<pos?ic('down','#FF6B6B',12):ic('dash','#555',12):'';
    const st=r.me?S.streak:r.stk;
    h+=`<div class="rr" style="background:${r.me?'#1e2614':z[5]};border-left-color:${r.me?'#D4FA85':z[4]};${r.me?'outline:2px solid #D4FA85;outline-offset:-2px':''}"><span class="p" style="color:${r.me?'#D4FA85':z[4]}">${pos}</span><span class="av" style="background:${r.me?'#D4FA85':avc(r.n)}">${esc(r.n[0])}</span><div style="flex:1"><b style="${r.me?'color:#D4FA85':''}">${esc(r.n)}${r.me?' (você)':''}</b><div class="row xs mu" style="gap:2px">${ic('fire','#FF9F43',11)}${st} ${plural(st,'dia','dias')}</div></div>${arrow}<span class="xp">${fmt(r.xp)} XP</span></div>`});
  return h+'</div>';
}
function ligaDes(){
  const w=relActive(),c=coletivo(),t=table(),me=t.find(r=>r.me),o=t.find(r=>!r.me&&r.n===S.duel?.n)||(NET?null:t[0]);
  const nextRel=relWindows().filter(x=>!S.rel.done[x.id]&&(x.k>tk()||(x.k===tk()&&hourNow()<x.e))).sort((a,b)=>a.k.localeCompare(b.k)||a.h-b.h)[0];
  const dn=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
  return`${w?`<div class="card" style="background:#2a2410;border:2px solid #F5C84B"><div class="row sb"><span class="lbl row" style="color:var(--gold);gap:4px">${ic('bolt','#F5C84B',14)}Relâmpago ativo</span><span class="row sm" style="color:var(--gold);gap:4px">${ic('clock','#F5C84B',14)}até ${w.e}h</span></div><h2>${esc(w.title)} · escolha 1</h2><div class="row" style="gap:8px">${w.opts.map(o=>`<span class="chip" style="flex:1;justify-content:center;background:#1a1a1a">+${o.xp}</span>`).join('')}</div><button class="btn gold" type="button" data-a="relgo:${w.id}">Escolher desafio</button></div>`
  :S.rel.run?`<button type="button" class="ban gold" data-a="relrun">${ic('clock','#F5C84B',28)}<div><b>Relâmpago em andamento</b><span>Toque para voltar ao cronômetro.</span></div></button>`
  :`<div class="card"><span class="lbl row" style="color:var(--gold);gap:4px">${ic('bolt','#F5C84B',14)}Próximo Relâmpago</span>${nextRel?`<b>${esc(nextRel.title)}</b><p class="sm mu">${nextRel.k===tk()?'Hoje':dn[parse(nextRel.k).getDay()]}, das ${nextRel.h}h às ${nextRel.e}h. Fique de olho: dura poucas horas.</p>`:`<p class="sm mu">Os desta semana já passaram. Na próxima tem mais.</p>`}</div>`}
  <div class="card"><div class="row sb"><span class="lbl" style="color:var(--ice)">Desafio da liga · todos juntos</span><span class="xs mu">até domingo</span></div><h2>${c.goal} treinos completos na semana</h2><div class="row sb"><span class="sm mu">${S.coletivoPaid[S.weekKey]?'Meta batida! +50 XP para todo mundo':'Se a liga bater a meta, todo mundo ganha +50 XP'}</span><span class="H" style="color:var(--ice);font-size:24px">${Math.min(c.n,c.goal)}/${c.goal}</span></div><div class="bar"><i style="width:${Math.min(100,c.n/c.goal*100)}%;background:var(--ice)"></i></div><p class="xs mu">Você fez ${me.tr} ${plural(me.tr,'treino','treinos')} nesta rodada.</p></div>
  <div class="card" style="background:#1d1a26;border-color:#3a2f52"><span class="lbl" style="color:var(--purp)">1x1 da semana</span>${!o?'<p class="sm mu">Seu adversário aparece assim que mais alguém entrar na liga.</p></div>':`<div class="row sb" style="text-align:center"><div style="flex:1;display:grid;justify-items:center;gap:4px"><span class="av" style="width:48px;height:48px;font-size:20px;background:#D4FA85">${esc(me.n[0])}</span><b class="sm">Você</b><span class="H" style="color:var(--ac)">${me.xp}</span></div><span class="H mu">×</span><div style="flex:1;display:grid;justify-items:center;gap:4px"><span class="av" style="width:48px;height:48px;font-size:20px;background:${avc(o.n)}">${esc(o.n[0])}</span><b class="sm">${esc(o.n)}</b><span class="H">${o.xp}</span></div></div><p class="sm mu" style="text-align:center">${me.xp>o.xp?`Você está ${me.xp-o.xp} XP na frente.`:me.xp<o.xp?`Faltam ${o.xp-me.xp+1} XP para virar.`:'Empatados!'} Quem tiver mais XP no domingo ganha +${XP.duelo} XP.</p></div>`}`;
}
function ligaMural(){
  const k=tk(),h=hourNow(),items=[];
  const y=dk(addD(today(),-1));
  BOTS.forEach(n=>{for(const [d,lim] of [[k,h],[y,24]]){if(d<S.weekKey&&d!==y)continue;const x=botDay(n,d,lim);if(x){const st=botStreak(n,d,lim);const at=parse(d).getTime()-12*36e5+botHour(n,d)*36e5;const kind=hash(n+d)%5;items.push({n,at,t:kind===0?`treinou em casa com chuva e ganhou "Faça chuva ou faça sol".`:kind===1&&st>=7?`completou ${st} dias seguidos e ganhou um protetor.`:`completou o treino de hoje e chegou a ${st} ${plural(st,'dia','dias')}.`,bora:hash(n+d+'b')%9})}}});
  S.feed.forEach(f=>items.push({n:S.profile.name,me:1,at:f.at-S.offset*864e5,t:f.t+'.',bora:hash(f.t)%6}));
  items.sort((a,b)=>b.at-a.at);
  const risk=h>=18?BOTS.find(n=>!botDay(n,k,h)&&botStreak(n,y,24)>=3):null;
  const sent=S.bora.sent[k]||{};
  const ago=at=>{const m=Math.max(1,Math.round((Date.now()-at)/6e4));return m<60?`há ${m} min`:m<1440?`há ${Math.round(m/60)} h`:'ontem'};
  return`${risk?`<div class="post" style="background:#2b2015;border-color:#5a3a17"><span class="av" style="background:${avc(risk)}">${esc(risk[0])}</span><div style="flex:1"><b style="color:var(--fire)">${esc(risk)} pode perder ${botStreak(risk,y,24)} dias</b><p class="sm mu">Faltam ${Math.ceil(24-h)}h. Mande uma força.</p></div>${sent[risk]?`<span class="bora sent">Enviado</span>`:`<button type="button" class="bora" style="background:var(--fire)" data-a="bora:${risk}">${ic('hand','#121212',14)}Bora!</button>`}</div>`:''}
  ${items.slice(0,14).map(it=>`<div class="post"><span class="av" style="background:${it.me?'#D4FA85':avc(it.n)}">${esc(it.n[0])}</span><div style="flex:1;display:grid;gap:8px"><p class="sm"><b>${esc(it.me?'Você':it.n)}</b> ${esc(it.t)}</p><span class="xs mu">${ago(it.at)}</span>${it.me?`<span class="xs mu">${it.bora} ${plural(it.bora,'pessoa mandou','pessoas mandaram')} Bora!</span>`:`<div class="row g16">${sent[it.n]?`<span class="bora sent">Bora! enviado</span>`:`<button type="button" class="bora" data-a="bora:${it.n}">${ic('hand','#121212',14)}Bora!</button>`}<span class="xs mu">${it.bora} ${plural(it.bora,'pessoa mandou','pessoas mandaram')}</span></div>`}</div></div>`).join('')||'<div class="card"><p class="mu">Ainda não rolou nada nesta rodada. Que tal ser o primeiro?</p></div>'}
  <p class="xs mu" style="text-align:center">O Mural mostra treinos, baús e conquistas. Dores, check-in e dados de saúde nunca aparecem aqui.</p>`;
}
ACT.bora=n=>{const k=tk();S.bora.sent[k]=S.bora.sent[k]||{};if(S.bora.sent[k][n])return toast('Você já mandou um Bora! para essa pessoa hoje.');S.bora.sent[k][n]=1;S.bora.total++;const g=checkConq();save();toast(`Bora! enviado para ${n}`+(g.length?` · conquista: ${g[0].nome}`:''));const y=scrollY;render();scrollTo(0,y)};
R.rodada=p=>{const r=p.r,z=ZONES.find(q=>q[0]===r.zone);return`<div class="full" style="text-align:center;justify-items:center;background:radial-gradient(70% 40% at 50% 30%,${z[5]} 0,#101010 70%)"><div class="grow"></div>
  <span class="lbl" style="color:${z[4]}">Liga Cerrado · rodada ${r.rodada} encerrada</span>${ic(r.zone==='podio'?'medal':'shield',z[4],120)}
  <h1 style="font-size:36px">Você fechou em ${r.pos}º</h1><p class="mu">${z[1][0]+z[1].slice(1).toLowerCase()} · ${fmt(r.xp)} XP na rodada</p>
  ${r.extra.map(e=>`<div class="card" style="width:100%;text-align:left"><p class="sm">${esc(e)}</p></div>`).join('')}
  <p class="sm mu">A rodada ${r.rodada+1} já começou. Todo mundo volta pro zero.</p><div class="grow"></div>
  <div class="col" style="width:100%">${S.baus['liga-'+r.wk]==='ready'?`<button class="btn gold" type="button" data-a="ligabau:${r.wk}">Abrir baú bônus</button>`:''}<button class="btn ${S.baus['liga-'+r.wk]==='ready'?'ghost':''}" type="button" data-a="nav:home">Continuar</button></div></div>`};
ACT.ligabau=wk=>{FLOW=[];root('tpl',{n:'Bau-Fechado',b:'liga-'+wk})};

/* ================= relâmpago ================= */
ACT.relgo=id=>go('relesc',{w:id,i:1});
ACT.relrun=()=>go('rel');
R.relesc=p=>{const w=relWindows().find(x=>x.id===p.w);if(!w||S.rel.done[w.id])return setTimeout(()=>{toast('Esse relâmpago já fechou.');goHome()}),'';
  const i=p.i??1,o=w.opts[i];
  return`<div class="full"><div class="row sb"><button type="button" class="iconbtn" aria-label="Fechar e ir para a Home" data-a="nav:home">${ic('x','#F5F5F7',20)}</button></div>
  <div class="row g16"><span style="width:64px;height:64px;border-radius:20px;background:var(--gold);display:grid;place-items:center;transform:rotate(-6deg)">${ic('bolt','#2a2000',36)}</span><div><span class="lbl" style="color:var(--gold)">Desafio Relâmpago</span><h1>${esc(w.title)}</h1></div></div>
  <span class="row sm" style="gap:8px;padding:8px 12px;border-radius:12px;background:#2a2410;color:var(--gold);justify-self:start">${ic('clock','#F5C84B',14)}Das ${w.h}h às ${w.e}h · termina em ${relEndsIn(w)}</span>
  <p class="sm mu">Escolha <b style="color:var(--ink)">1 opção</b>. Deslize para ver as outras.</p>
  <div class="snap" id="relsnap">${w.opts.map((x,j)=>`<div class="relcard ${j===i?'on':''}" data-j="${j}"><span style="width:64px;height:64px;border-radius:18px;background:#3a2e0c;display:grid;place-items:center">${ic(x.ic,'#FF9F43',36)}</span><h2>${esc(x.t)}</h2><span class="chip" style="justify-self:start;background:#262626;gap:6px">${[1,2,3].map(l=>`<i style="width:6px;height:${6+l*3}px;border-radius:2px;background:${l<=({Leve:1,'Médio':2,Puxado:3})[x.dif]?'#FF9F43':'#444'}"></i>`).join('')} ${x.dif}</span><div class="row" style="gap:8px"><div class="card" style="flex:1;padding:12px"><span class="xs mu">Mínimo</span><b class="H">${x.min} min</b></div><div class="card" style="flex:1;padding:12px"><span class="xs mu">Vale</span><b class="H row" style="color:var(--ac)">${ic('bolt','#D4FA85',16)}+${x.xp} XP</b></div></div><p class="sm mu">${esc(x.tip)}</p></div>`).join('')}</div>
  <div class="row" style="justify-content:center;gap:6px">${w.opts.map((_,j)=>`<i style="width:${j===i?24:8}px;height:8px;border-radius:4px;background:${j===i?'#F5C84B':'#3a3a3a'}"></i>`).join('')}</div>
  <div class="grow"></div><button class="btn fire" type="button" data-a="relpick:${w.id}:${i}">Escolher ${esc(o.t.split(' ')[0].toLowerCase())} · +${o.xp} XP</button><p class="xs mu" style="text-align:center">Depois de escolher, as outras fecham. Fechou sem escolher? Ache em Liga › Desafios.</p></div>`};
R.relesc_after=p=>{const s=$('#relsnap');if(!s)return;const c=s.children[p.i??1];if(c)s.scrollLeft=c.offsetLeft-(s.clientWidth-c.clientWidth)/2;let t;s.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(()=>{const mid=s.scrollLeft+s.clientWidth/2;let best=0,bd=1e9;[...s.children].forEach((c,j)=>{const d=Math.abs(c.offsetLeft+c.clientWidth/2-mid);if(d<bd){bd=d;best=j}});if(best!==(U.p.i??1)){U.p.i=best;render()}},140)})};
ACT.relpick=(id,i)=>{const w=relWindows().find(x=>x.id===id),o=w.opts[+i];S.rel.run={id,o,start:Date.now(),paused:0,pauseAt:0};S.rel.done[id]={pending:1};save();root('rel')};
const mmss=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(Math.floor(s%60)).padStart(2,'0')}`;
function relElapsed(){const r=S.rel.run;if(!r)return 0;const p=r.pauseAt?Date.now()-r.pauseAt:0;return Math.max(0,(Date.now()-r.start-r.paused-p)/1000)}
R.rel=()=>{const r=S.rel.run;if(!r)return setTimeout(()=>goHome()),'';const o=r.o,el=relElapsed(),min=o.min*60,ok=el>=min,R2=100,C=2*Math.PI*R2;
  return`<div class="full"><button type="button" class="row sm mu" style="min-height:32px" data-a="nav:home">${ic('back','#A0A0A5',16)}Ir para a Home · o tempo continua contando</button><div class="row g16"><span style="width:48px;height:48px;border-radius:14px;background:#3a2e0c;display:grid;place-items:center">${ic('run','#FF9F43',28)}</span><div style="flex:1"><span class="lbl" style="color:var(--gold)">Relâmpago · ${o.dif}</span><h2>${esc(o.t)}</h2></div><button type="button" class="iconbtn" aria-label="${r.pauseAt?'Continuar':'Pausar'}" data-a="relpause">${r.pauseAt?ic('bolt','#F5F5F7',18):'<b style="font-size:16px">II</b>'}</button></div>
  <div class="ring" style="width:232px;height:232px"><svg viewBox="0 0 232 232"><circle cx="116" cy="116" r="${R2}" fill="none" stroke="#2a2a2a" stroke-width="14"/><circle id="rrg" cx="116" cy="116" r="${R2}" fill="none" stroke="#FF9F43" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-Math.min(1,el/min))}"/></svg><div class="v"><span id="rtl">${mmss(el)}</span><small>de ${o.min}:00 mínimo${r.pauseAt?' · pausado':''}</small></div></div>
  <div class="card row g16">${ic('bolt',ok?'#D4FA85':'#555',28)}<div style="flex:1"><b id="rmsg">${ok?`+${o.xp} XP liberados!`:`+${o.xp} XP liberam em ${mmss(Math.ceil(min-el))}`}</b><div class="bar" style="margin-top:8px"><i id="rbar" style="width:${Math.min(100,el/min*100)}%;background:var(--fire)"></i></div></div></div>
  <div class="col sm"><span class="row">${ic('check','#D4FA85',16)}Vale qualquer ritmo. Pode alternar com caminhada.</span><span class="row">${ic('check','#D4FA85',16)}Pausas de até 5 min não zeram o tempo.</span><span class="row" style="color:var(--ice)">${ic('check','#8FD3FF',16)}Sentiu dor? Pare. O tempo feito fica salvo.</span></div>
  <div class="grow"></div><button class="btn ${ok?'fire':''}" id="rdone" type="button" data-a="reldone" ${ok?'':'disabled'}>${ok?'Terminei!':`${ic('lock','#777',16)}Terminei · faltam ${Math.ceil((min-el)/60)} min`}</button><button class="link" type="button" style="color:#FF7A90" data-a="relpain">Senti dor, quero parar</button></div>`};
function relTick(){const r=S.rel.run;if(!r)return;if(r.pauseAt&&Date.now()-r.pauseAt>300000){r.paused+=Date.now()-r.pauseAt;r.pauseAt=0;save();toast('A pausa passou de 5 min: o cronômetro voltou a contar.');render();return}
  const el=relElapsed(),min=r.o.min*60,ok=el>=min,t=$('#rtl');if(t)t.textContent=clock(Math.floor(el));const g=$('#rrg');if(g){const C=2*Math.PI*100;g.setAttribute('stroke-dashoffset',C*(1-Math.min(1,el/min)))}const b=$('#rbar');if(b)b.style.width=Math.min(100,el/min*100)+'%';
  const m=$('#rmsg');if(m)m.textContent=ok?`+${r.o.xp} XP liberados!`:`+${r.o.xp} XP liberam em ${mmss(Math.ceil(min-el))}`;const d=$('#rdone');if(d&&ok&&d.disabled){render();beep(990,.3)}}
ACT.relpause=()=>{const r=S.rel.run;if(r.pauseAt){r.paused+=Date.now()-r.pauseAt;r.pauseAt=0}else r.pauseAt=Date.now();save();render()};
ACT.reldone=()=>relFinish(1);
ACT.relpain=()=>{if(confirmSheet('Parar o relâmpago?','O tempo que você fez vale XP proporcional. Se a dor continuar, procure um profissional.','Parar e salvar',()=>relFinish(0)))return};
function relFinish(full){const r=S.rel.run,el=relElapsed(),min=r.o.min*60;const xp=full?r.o.xp:Math.max(5,Math.round(r.o.xp*Math.min(1,el/min)/5)*5);
  S.rel.done[r.id]={opt:r.o.id,xp,min:Math.round(el/60)};S.rel.last={xp,o:r.o,min:Math.round(el/60),full};S.rel.run=null;
  S.relCount++;if(['par','cpq'].includes(r.o.id))S.relPark++;if(r.o.id==='bik')S.relBike++;if(r.o.id==='ska')S.relSkate++;save();openCam('rel')}
R.foto=()=>{const k=tk(),done=S.photoDays[k];return`<div class="full"><div class="col"><span class="lbl" style="color:var(--ac)">Registro do treino</span><h1>Registre seu treino</h1><p class="mu">${done?'Você já registrou uma foto hoje.':'Ganhe mais 10 XP tirando uma foto e registrando o seu treino.'}</p></div>
  <label class="card" style="min-height:260px;place-items:center;text-align:center;border:2px dashed #3a3a3a;cursor:pointer;background:#141414" id="flab"><input type="file" accept="image/*" capture="environment" id="finp" style="position:absolute;opacity:0;width:1px;height:1px">${U.p.img?`<img src="${U.p.img}" alt="Sua foto do treino" style="max-width:100%;max-height:320px;border-radius:12px">`:`${ic('pin','#555',40)}<b>Tirar ou escolher foto</b><span class="sm mu">Gesto do dia: faça um 👍 joinha</span>`}</label>
  <div class="card row sb"><div><b>Mostrar no Mural</b><p class="sm mu">A galera vê que você saiu de casa.</p></div><button type="button" class="toggle ${U.p.mural!==false?'on':''}" style="${U.p.mural!==false?'background:var(--ac)':''}" role="switch" aria-checked="${U.p.mural!==false}" aria-label="Mostrar no Mural" data-a="fmural"><i></i></button></div>
  <p class="xs mu">Nesta versão de teste a foto não é enviada para lugar nenhum: ela só conta para o XP e as conquistas.</p>
  <div class="grow"></div>${U.p.img&&!done?`<button class="btn" type="button" data-a="fsave">Registrar · +10 XP</button>`:''}<button class="link" type="button" data-a="fskip">${U.p.img&&!done?'Não registrar':'Agora não, ver conclusão'}</button></div>`};
R.foto_after=()=>{const i=$('#finp');if(i)i.addEventListener('change',()=>{const f=i.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>{U.p.img=rd.result;render()};rd.readAsDataURL(f)})};
ACT.fmural=()=>{U.p.mural=U.p.mural===false;render()};
ACT.fsave=()=>{const k=tk();S.photoDays[k]=1;S.photos++;addXp(XP.foto,false);if(U.p.mural!==false)feed('registrou o treino com foto');save();relEnd(XP.foto)};
ACT.fskip=()=>relEnd(0);
function relEnd(fx){const L=S.rel.last,posB=myPos();addXp(L.xp,'rel');feed(`completou o Relâmpago "${L.o.t}" e ganhou +${L.xp} XP`);const got=checkConq();coletivoCheck();save();const posA=myPos();
  FLOW=[];if(posA<posB)FLOW.push(()=>root('subida',{from:posB,to:posA,xp:L.xp+fx}));
  root('relfim',{L,fx,got,posA})}
R.relfim=p=>`<div class="full" style="text-align:center;justify-items:center;background:radial-gradient(70% 40% at 50% 30%,#3a2e0c 0,#101010 70%)"><div class="grow"></div>${ic('bolt','#F5C84B',110)}<span class="lbl" style="color:var(--gold)">Relâmpago concluído</span><h1 style="font-size:36px">${p.L.full?'Saiu de casa!':'Parar foi certo.'}</h1><p class="mu">${esc(p.L.o.t)} · ${p.L.min} min</p>
  <div class="card" style="width:100%;text-align:left"><div class="xpl"><span>Relâmpago ${p.L.full?'':'(proporcional)'}</span><b style="color:var(--fire)">+${p.L.xp}</b></div>${p.fx?`<div class="xpl"><span>Registro com foto</span><b style="color:var(--fire)">+${p.fx}</b></div>`:''}${(p.got||[]).map(c=>`<div class="xpl"><span>Conquista: ${esc(c.nome)}</span><b style="color:var(--gold)">+${c.xp}</b></div>`).join('')}<div class="xpl" style="border:0"><b>Total</b><b style="color:var(--ac);font-size:20px">+${p.L.xp+p.fx+(p.got||[]).reduce((a,c)=>a+c.xp,0)} XP</b></div></div>
  <p class="sm mu">Liga Cerrado: você está em ${p.posA}º.</p><div class="grow"></div><button class="btn" type="button" data-a="flow">Continuar</button></div>`;
function confirmSheet(t,d,ok,f){const el=document.createElement('div');el.className='sheetbg';el.innerHTML=`<div class="sheet"><span class="grab"></span><h2>${esc(t)}</h2><p class="mu">${esc(d)}</p><button class="btn" type="button" data-y="1">${esc(ok)}</button><button class="btn ghost" type="button" data-x="1">Cancelar</button></div>`;el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-x]'))el.remove();if(e.target.closest('[data-y]')){el.remove();f()}});document.body.append(el);return true}

/* ================= extras do dia ================= */
const EXDEF=[['forca','Desafio de força','Os movimentos de hoje, um nível acima','dumb','#D4FA85'],['cardio','Cardio extra','8 minutos para puxar o fôlego','run','#FF7A90'],['mob','Core e mobilidade','Finalizador que ajuda na recuperação','leaf','#8FD3FF']];
function extrasFor(k){
  const howK=(S.log.find(l=>l.k===k)||{}).how,light=howK==='ok',stop=(S.extraStop||{})[k];
  const p=planFor(k),ck=S.checkins[k]||{},hurt=(ck.pains||[]).length>0||careOf(S.profile),P=S.profile,base=careOf(P)?0:Math.max(0,['ini','int','ava'].indexOf(P.level));
  let fm=p.items.filter(x=>x.p==='forca');if(!fm.length)fm=['push','legs','core'].map(m=>({p:'forca',mv:m,n:PROG[m][Math.max(0,Math.min(3,base+(S.adj[m]?.l||0)))],k:m==='core'?'t':'r',v:m==='core'?30:10,s:2,cue:CUE[m]}));
  const fItems=fm.slice(0,3).map(x=>{const L2=PROG[x.mv]||[];const i=L2.indexOf(x.n);const n=i>=0?L2[i]:x.n;return{...x,n,s:light?1:2,cue:x.cue,out:null,load:/halter|polia|elástico|paralelas|Barra fixa/.test(n)}});
  const card=p.items.find(x=>x.p==='cardio')||{p:'cardio',n:'Marcha acelerada no lugar',k:'t',v:480,s:1,met:3.8,cue:'Ritmo firme, dá para falar frases curtas.'};
  const seed=hash(k+'x');const mobs=[L.mob[seed%L.mob.length],L.mob[(seed+2)%L.mob.length]].map(x=>({p:'mob',n:x[0],k:x[1],v:x[2],s:1,cue:x[3],side:/por lado/i.test(x[3])}));
  const core={p:'forca',mv:'core',n:(ck.pains||[]).some(z=>z.r==='coluna')?'Dead bug':'Prancha',k:'t',v:30,s:2,cue:CUE.core};
  const al=L.al[(seed+1)%L.al.length];
  const X={forca:{items:fItems,locked:hurt?'Hoje não: '+(careOf(P)?'modo cuidado ligado.':'você marcou dor no check-in.'):''},
    cardio:{items:[{...card,v:light?300:480,s:1,out:card.out}],locked:hurt?'Hoje não: '+(careOf(P)?'modo cuidado ligado.':'você marcou dor no check-in.'):''},
    mob:{items:[...mobs,core,{p:'al',n:al[0],k:al[1],v:al[2],s:1,cue:al[3],side:/por lado/i.test(al[3])}],locked:''}};
  if(stop==='dor'){X.forca.locked=X.cardio.locked='Hoje não: você parou um extra por dor.'}
  for(const[id]of EXDEF){X[id].min=Math.max(5,Math.round(X[id].items.reduce((a,x)=>a+itemMin(x),0)));X[id].done=!!S.extras[k]?.[id]}
  return X;
}
const mainDone=k=>S.days[k]&&S.days[k].type!=='freeze';
function extrasBlock(k,how,ask){
  if(!mainDone(k))return'';how=how||(S.log.find(l=>l.k===k)||{}).how;
  if(!how)return ask?`<section class="col16"><div class="col" style="gap:4px"><h2>Como foi o treino?</h2><p class="sm mu">Responda para ver se hoje tem extras para você.</p></div><div class="pills">${[['facil','Fácil demais'],['ok','No ponto'],['puxado','Puxado']].map(([v,l])=>`<button type="button" class="pill" data-a="howh:${v}">${l}</button>`).join('')}</div></section>`:'';
  if(how==='puxado')return`<div class="ban care">${ic('heart','#FF7A90',32)}<div><b>Puxado hoje? Então chega por hoje.</b><span>Sem extras: descansar também é treino. Amanhã tem mais.</span></div></div>`;const X=extrasFor(k),n=EXDEF.filter(([id])=>X[id].done).length;
  return`<section class="col16"><div class="col" style="gap:4px"><div class="row sb"><h2>${how==='facil'?'Achou tranquilo? Bora mais um?':'Quer mais? Extras leves de hoje'}</h2><span class="sm" style="color:var(--gold);font-weight:800">${n}/3</span></div><p class="sm mu">Cada extra vale +${XP.extra} XP (até +${XP.extraDia} por dia). Não contam para o baú.</p></div>
  ${EXDEF.map(([id,t,d,icn,c])=>{const x=X[id];if(how==='ok')d={forca:'Os movimentos de hoje, mesmo nível',cardio:'5 minutos leves',mob:d}[id];return`<button type="button" class="pilrow" ${x.done||x.locked?'':`data-a="extra:${id}"`} style="${x.done?'background:#2a2410;border-color:#5c4d1c':''}${x.locked?';opacity:.55':''}"><span class="lic" style="background:${x.done?'#3a2e0c':'#262626'}">${ic(x.done?'check':icn,x.done?'#F5C84B':c,20)}</span><span style="flex:1"><b style="display:block">${t}</b><span class="sm mu">${x.locked||`${x.min} min · ${x.items.length} exercícios · ${d.toLowerCase()}`}</span></span>${x.done?`<span class="sm" style="color:var(--gold);font-weight:800">+${XP.extra}</span>`:x.locked?ic('lock','#555',18):`<span class="chip" style="background:var(--ac);color:#121212">+${XP.extra}</span>`}</button>`}).join('')}</section>`;
}
ACT.extra=id=>{const k=tk(),X=extrasFor(k),x=X[id];if(!x||x.done||x.locked)return;document.querySelector('.sheetbg')?.remove();
  if(U.scr!=='conclusao'&&U.scr!=='extrafim')FLOW=[];
  PLAY={k,extra:id,title:EXDEF.find(e=>e[0]===id)[1],train:true,items:x.items.map(z=>({...z,st:'todo',done:0})),q:x.items.map((_,i)=>i),sk:{},side:0,left:0,run:false,end:0,rest:0,restLen:0,combo:1,maxCombo:1,lastAt:Date.now(),t0:Date.now(),rate:false,quit:false};
  const y=PLAY.items[0];PLAY.left=y.k==='t'?y.v:0;wake();root('play')};
function finishExtra(){
  const P=PLAY,k=P.k,id=P.extra;S.extras[k]=S.extras[k]||{};let xp=0,full=false;const posB=myPos();
  if(!S.extras[k][id]){S.extras[k][id]=1;xp=XP.extra;addXp(xp,false);if(S.days[k])S.days[k].xp+=xp;
    if(EXDEF.every(([e])=>S.extras[k][e])&&mainDone(k)){S.fullDays++;full=true;ANIM_GOLD=k;feed('fechou o dia completo: treino + 3 extras')}}
  P.items.filter(x=>x.st==='ok'||x.st==='dor').forEach(x=>S.pmin[x.p]=(S.pmin[x.p]||0)+itemMin(x));
  const got=checkConq();save();unwake();PLAY=null;const posA=myPos();
  if(posA<posB)FLOW.unshift(()=>root('subida',{from:posB,to:posA,xp}));
  FLOW.unshift(...conqFlow(got));
  root('extrafim',{id,xp,got,full});
}
function ringSvg(z,size=72){
  const ex=S.extras[z]||{},m=mainDone(z),all=m&&EXDEF.every(([e])=>ex[e]);
  const segs=[[0,46,m?(all?'#F5C84B':'#D4FA85'):'#333'],[50.5,12,ex.forca?'#F5C84B':'#333'],[67,12,ex.cardio?'#F5C84B':'#333'],[83.5,12,ex.mob?'#F5C84B':'#333']];
  return`<svg viewBox="0 0 100 100" style="width:${size}px;height:${size}px;display:block;transform:rotate(-90deg);${all?'filter:drop-shadow(0 0 8px #F5C84B88)':''}" aria-hidden="true">${segs.map(([a,l,c])=>`<circle cx="50" cy="50" r="44" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round" pathLength="100" stroke-dasharray="${l} 100" stroke-dashoffset="${-a}"/>`).join('')}</svg>`;
}
/* ================= recompensas animadas ================= */
function cqKind(c){const g=c.ic;return['fire','comeback','sunrise'].includes(g)?'fire':['bolt','levelup','pulse','zoneup','machine'].includes(g)?'bolt':['target','swords','medal','crown'].includes(g)?'target':'shine'}
// brasão grande com animação de entrada; o efeito depende do símbolo da conquista
function cqHero(c,size=168,kind){kind=kind||cqKind(c);const col=CCOL[c.g]||'#D4FA85';
  const sparks=[...Array(14)].map((_,i)=>{const a=i*360/14;return`<i style="--a:${a}deg;--d:${70+(i%3)*22}px;background:${i%2?col:'#F5F5F7'};animation-delay:${1.05+(i%4)*.04}s"></i>`}).join('');
  let fx='';
  if(kind==='fire')fx=`<svg class="flames" viewBox="0 0 200 120" aria-hidden="true">${[[60,.9,'#FF7A1A',0],[100,1.15,'#FF9F43',.12],[140,.9,'#FF7A1A',.24],[82,.7,'#F5C84B',.3],[118,.7,'#F5C84B',.18]].map(([x,s,f,d])=>`<g transform="translate(${x} 118) scale(${s})"><path class="fl" style="animation-delay:${.35+d}s,${1.2+d}s" d="M0 0 C-22 -10 -24 -40 -6 -62 C-8 -44 6 -40 8 -54 C22 -36 24 -10 0 0Z" fill="${f}"/></g>`).join('')}</svg>`;
  if(kind==='bolt')fx=`<svg class="strike" viewBox="0 0 200 200" aria-hidden="true"><polyline points="118,-40 92,40 112,44 84,110" fill="none" stroke="#FFF6C2" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><polyline points="118,-40 92,40 112,44 84,110" fill="none" stroke="#F5C84B" stroke-width="3" stroke-linejoin="round"/></svg><div class="flash"></div>
    <div class="batt" aria-hidden="true"><span>${[0,1,2,3,4].map(i=>`<i style="animation-delay:${1.3+i*.18}s;background:${col}"></i>`).join('')}</span><b></b></div>`;
  if(kind==='target')fx=`<div class="dart" aria-hidden="true"><svg viewBox="0 0 80 28"><polygon points="0,14 12,11 12,17" fill="#D9D9DE"/><rect x="12" y="10.5" width="26" height="7" rx="3.5" fill="#F5F5F7"/><rect x="18" y="10.5" width="3" height="7" fill="${col}"/><rect x="26" y="10.5" width="3" height="7" fill="${col}"/><rect x="38" y="12.5" width="14" height="3" fill="#BDBDC2"/><path d="M50 14 L72 2 L78 4 L62 14 L78 24 L72 26 Z" fill="${col}" stroke="#101010" stroke-width="1.5" stroke-linejoin="round"/></svg></div><span class="ripple" style="border-color:${col}"></span><span class="ripple r2" style="border-color:${col}"></span>`;
  if(kind==='shine')fx=`<span class="ripple" style="border-color:${col}"></span><span class="ripple r2" style="border-color:${col}"></span>`;
  return`<div class="cqhero k-${kind}" style="--s:${size}px;--c:${col}"><div class="rays" style="background:repeating-conic-gradient(${col}40 0 7deg,#0000 7deg 20deg)"></div><div class="glow" style="background:radial-gradient(circle,${col}66,#0000 65%)"></div>${kind==='fire'?fx:''}<div class="spin"><div class="float">${badge(c,size,'done')}<span class="sheen"></span></div></div>${kind!=='fire'?fx:''}<div class="sparks">${sparks}</div></div>`}

// conquista ainda carregando: o brasão vai enchendo de cor de baixo para cima
function cqCharge(c,size=128){const p=cqProg(c.id),f=Math.max(0,Math.min(1,p.v/p.m)),col=CCOL[c.g];
  return`<div class="cqcharge" style="--s:${size}px;--f:${f};--c:${col}"><div class="base">${badge(c,size,'progress')}</div><div class="fill" style="clip-path:inset(${(1-f)*100}% 0 0 0)">${badge(c,size,'done')}</div><div class="bolt">${ic('bolt','#F5C84B',22)}</div></div>`}

/* --------- tela: nova conquista --------- */
R.conqNova=p=>{const c=CQ.find(x=>x.id===p.id),g=CAT.find(x=>x.id===c.g);
  return`<div class="full cqnova" style="text-align:center;justify-items:center;background:radial-gradient(70% 45% at 50% 32%,${g.cor}33 0,#101010 70%)"><div class="grow"></div>
  <span class="lbl rise" style="color:${g.cor};animation-delay:.1s">Nova conquista${p.n>1?` · ${p.i} de ${p.n}`:''}</span>
  ${cqHero(c,176)}
  <div class="col rise" style="gap:8px;animation-delay:1.5s"><h1 style="font-size:32px">${esc(c.nome)}</h1><p class="mu">${esc(c.como)}</p></div>
  <span class="chip rise" style="width:max-content;align-self:center;background:var(--ac);color:#121212;font-size:16px;padding:8px 16px;animation-delay:1.7s">${ic('bolt','#121212',16)} +${c.xp} XP</span>
  <p class="xs mu rise" style="animation-delay:1.9s">Apareceu no mural da Liga Cerrado</p>
  <div class="grow"></div>
  <div class="col rise" style="width:100%;animation-delay:2s"><button class="btn" type="button" data-a="flow">Continuar</button><button class="btn ghost" type="button" data-a="cqshare:${c.id}">${ic('invite','#F5F5F7',18)} Compartilhar conquista</button></div></div>`};
ACT.cqshare=id=>{const c=CQ.find(x=>x.id===id),t=`Desbloqueei a conquista "${c.nome}" no Ginga! ${c.como} · Ginga, movimente-se todo dia`;
  if(navigator.share)navigator.share({title:'Ginga',text:t}).catch(()=>{});
  else navigator.clipboard?.writeText(t).then(()=>toast('Texto copiado. Cole na sua rede social.'),()=>toast('Não deu para copiar aqui.'))};
function conqFlow(got){return(got||[]).map((c,i,a)=>()=>root('conqNova',{id:c.id,i:i+1,n:a.length}))}

/* --------- círculo do dia animado --------- */
function ringAnim(z,size,mode,newId){
  const ex=S.extras[z]||{},m=mainDone(z),all=m&&EXDEF.every(([e])=>ex[e]);
  const segs=[['main',0,46,m?(all?'#F5C84B':'#D4FA85'):'#333'],['forca',50.5,12,ex.forca?'#F5C84B':'#333'],['cardio',67,12,ex.cardio?'#F5C84B':'#333'],['mob',83.5,12,ex.mob?'#F5C84B':'#333']];
  return`<svg viewBox="0 0 100 100" style="width:${size}px;height:${size}px;display:block;transform:rotate(-90deg);overflow:visible" aria-hidden="true">${segs.map(([id,a,l,c],i)=>`<circle cx="50" cy="50" r="44" fill="none" stroke="#2a2a2a" stroke-width="8" stroke-linecap="round" pathLength="100" stroke-dasharray="${l} 100" stroke-dashoffset="${-a}"/>${c==='#333'?'':`<circle cx="50" cy="50" r="44" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round" pathLength="100" stroke-dasharray="${l} 100" stroke-dashoffset="${-a}" style="--l:${l};${mode==='all'?`animation:segIn .45s cubic-bezier(.3,.8,.3,1) ${.2+i*.35}s both`:id===newId?'animation:segIn .7s cubic-bezier(.3,.8,.3,1) .3s both':''}"/>`}`).join('')}</svg>`}

/* --------- tela: extra feito / dia completo (substitui a anterior) --------- */
R.extrafim=p=>{const d=EXDEF.find(e=>e[0]===p.id),k=tk(),ex=S.extras[k]||{},left=EXDEF.filter(([e])=>!ex[e]).length;
  if(p.full){const c=CQ.find(x=>x.id==='dia-completo'),mq=Math.min(S.fullDays,7);
    const chips=[['Treino do dia','fire'],...EXDEF.map(e=>[e[1],e[3]])];
    return`<div class="full dc" style="text-align:center;justify-items:center;position:relative;overflow:hidden;background:radial-gradient(70% 42% at 50% 30%,#3a2e0c 0,#101010 72%)"><div class="confetti" aria-hidden="true" style="position:absolute;inset:0;pointer-events:none">${[...Array(22)].map((_,i)=>`<i style="left:${(i*41)%100}%;top:-20px;background:${['#F5C84B','#D4FA85','#FF9F43','#F5F5F7'][i%4]};animation-delay:${1.6+(i%7)*.22}s"></i>`).join('')}</div>
    <div class="grow"></div>
    <div class="dchero"><div class="rays" style="background:repeating-conic-gradient(#F5C84B30 0 8deg,#0000 8deg 24deg)"></div><div class="ring">${ringAnim(k,236,'all')}</div><div class="core"><div class="spin">${badge(c,150,'done')}</div></div><div class="sparks">${[...Array(14)].map((_,i)=>`<i style="--a:${i*360/14}deg;--d:${110+(i%3)*18}px;background:${i%2?'#F5C84B':'#F5F5F7'};animation-delay:${1.55+(i%4)*.04}s"></i>`).join('')}</div></div>
    <span class="lbl rise" style="color:var(--gold);animation-delay:1.7s;font-size:14px">Dia completo</span>
    <h1 class="rise" style="font-size:36px;animation-delay:1.8s">Dia dourado!</h1>
    <p class="mu rise" style="animation-delay:1.9s">Treino do dia e os 3 extras. Hoje você foi até o fim.</p>
    <div class="dcchips rise" style="animation-delay:2s">${chips.map(([t,i])=>`<span>${ic('check','#F5C84B',14)}${esc(t)}</span>`).join('')}</div>
    <div class="card rise" style="width:100%;text-align:left;background:#1d1a10;border-color:#4a3d16;animation-delay:2.1s"><div class="row sb"><b>Rumo à Máquina</b><span class="sm" style="color:var(--gold);font-weight:800">${mq} de 7 dias completos</span></div><div class="pips">${[...Array(7)].map((_,i)=>`<i class="${i<mq?'on':''} ${i===mq-1?'now':''}"></i>`).join('')}</div><span class="xs mu">+${p.xp} XP deste extra · dias completos não precisam ser seguidos</span></div>
    <div class="grow"></div><button class="btn gold rise" style="animation-delay:2.2s" type="button" data-a="flow">Continuar</button></div>`}
  return`<div class="full" style="text-align:center;justify-items:center"><div class="grow"></div>
  <div class="exhero"><div class="ring">${ringAnim(k,148,'one',p.id)}</div><div class="core">${ic(d[3],d[4],48)}</div></div>
  <span class="lbl" style="color:var(--ac)">Extra feito · ${3-left} de 3</span><h1 style="font-size:32px">${esc(d[1])}</h1>
  <p class="mu">${p.xp?`+${p.xp} XP na conta.`:'Esse extra já tinha sido feito hoje.'} ${left?`Falta${left>1?'m':''} ${left} para completar o dia.`:''}</p>
  <div style="width:100%;text-align:left">${extrasBlock(k)}</div><div class="grow"></div><button class="btn" type="button" data-a="flow">Continuar</button></div>`};

/* --------- baú surpresa do dia 5 --------- */
function surpInfo(){const V=voltaInfo(),z=V.days[4],key='s-'+V.b,miss=V.days.slice(0,5).some(d=>dayStatus(d)==='missed');if(!S.baus[key]&&!miss&&z<tk()){S.baus[key]='ready'}
  return{V,z,key,st:S.baus[key]||(miss?'lost':'open-chance')}}
ACT.bausur=()=>{const s=surpInfo();if(s.st==='ready'){FLOW=[];root('tpl',{n:'Bau-Fechado',b:s.key})}else if(s.st==='open')toast('Você já abriu o baú surpresa desta volta.');else toast(`Chegue ao Dia ${dayN(s.z)} sem perder nenhum dia de treino e ganhe um baú surpresa.`)};

/* ================= gelo: trilha congelada quando a pessoa some ================= */
let ANIM_THAW=0,ANIM_GOLD=null;
function idleDays(){if(!S.profile)return 0;const k=tk();if(S.days[k]&&S.days[k].type!=='freeze')return 0;
  const base=S.lastDone?parse(S.lastDone):addD(parse(S.start||k),-1);let n=0;for(let d=addD(base,1);dk(d)<k&&n<60;d=addD(d,1))n++;return n}
const GELO=false; // refinamento visual adiado para depois do MVP
function frostLevel(){if(!GELO)return 0;const n=idleDays();if(n>=3)return 2;if(n>=1&&S.streak===0)return 1;return 0}
function frostSVG(){let o='',r=n=>{const x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x)};
  for(let i=0;i<56;i++){const side=i%4,t=r(i+1),len=22+r(i+7)*42;let x,y,a;
    if(side===0){x=t*390;y=0;a=90}else if(side===1){x=390;y=t*844;a=180}else if(side===2){x=t*390;y=844;a=270}else{x=0;y=t*844;a=0}
    a+=(r(i+3)-.5)*50;const rad=a*Math.PI/180,ex=x+Math.cos(rad)*len,ey=y+Math.sin(rad)*len;let d=`M${x.toFixed(0)} ${y.toFixed(0)}L${ex.toFixed(0)} ${ey.toFixed(0)}`;
    for(let j=1;j<4;j++){const f=j/4,bx=x+(ex-x)*f,by=y+(ey-y)*f,bl=len*(.35-f*.06);for(const s of[-1,1]){const b=rad+s*.75;d+=`M${bx.toFixed(0)} ${by.toFixed(0)}l${(Math.cos(b)*bl).toFixed(0)} ${(Math.sin(b)*bl).toFixed(0)}`}}
    o+=`<path d="${d}"/>`}
  return`<svg viewBox="0 0 390 844" preserveAspectRatio="none" class="cr"><g fill="none" stroke="#e8f7ff" stroke-width="1.3" stroke-linecap="round" opacity=".55">${o}</g></svg>`}
function frostOverlay(L,melt){return`<div class="frostov f${L} ${melt?'melt':''}" aria-hidden="true"><div class="rim">${frostSVG()}</div><div class="snow">${[...Array(18)].map((_,i)=>`<i style="left:${(i*53)%100}%;animation-duration:${6+(i%5)*1.3}s;animation-delay:${-(i*.9)}s;width:${3+(i%3)*2}px;height:${3+(i%3)*2}px"></i>`).join('')}</div></div>`}
const _homeR=R.home,_homeA=R.home_after;
R.home=p=>{let h=_homeR(p);if(typeof h!=='string'||!S.profile)return h;const th=ANIM_THAW,L=th||frostLevel();if(!L)return h;ANIM_THAW=0;const n=idleDays();
  const ban=th?`<div class="ban thawban">${ic('fire','#FF9F43',32)}<div><b>A chama voltou!</b><span>Treino feito e o gelo derreteu. Bora manter acesa amanhã.</span></div></div>`
    :`<div class="ban iceban">${ic('snow','#8FD3FF',32)}<div><b>${L===2?'Sua trilha congelou!':'A chama apagou. Tá começando a congelar…'}</b><span>${L===2?`Faz ${n} dias sem treino. Termine o treino de hoje pra acender a chama e derreter o gelo.`:'Sem treino, a trilha vai congelando. Treine hoje pra acender a chama de novo.'}</span></div></div>`;
  h=h.replace('<div class="scr">',`<div class="scr frost f${L}${th?' thaw':''}">`).replace('<div class="volta">',ban+'<div class="volta">');
  return h+frostOverlay(L,th)};
R.home_after=p=>{_homeA&&_homeA(p);const n=document.querySelector('.frost.thaw .tn.popdone .d');if(n)n.insertAdjacentHTML('beforeend',`<span class="thawfire">${ic('fire','#FF9F43',96)}</span>`)};
const _splash=R.splash;
R.splash=()=>{_splash();const L=frostLevel();if(!L)return;const A=$('#app');A.firstChild?.classList.add('frozen');
  A.insertAdjacentHTML('beforeend',frostOverlay(2,false)+`<p class="frostcap">${ic('snow','#8FD3FF',18)} Faz ${idleDays()} ${plural(idleDays(),'dia','dias')} sem treino. Tá tudo congelado por aqui…</p>`)};

/* ================= dia dourado: animação na Home ao fechar treino + 3 extras ================= */
const _homeG=R.home,_homeGA=R.home_after;
R.home=p=>{let h=_homeG(p);if(typeof h!=='string'||ANIM_GOLD!==tk())return h;
  h=h.replace('<div class="scr">','<div class="scr goldanim">');
  return h+`<div class="gconf" aria-hidden="true">${[...Array(28)].map((_,i)=>`<i style="left:${(i*37)%100}%;background:${['#F5C84B','#FFE08A','#FF9F43','#F5F5F7'][i%4]};animation-delay:${1.1+(i%9)*.18}s;animation-duration:${2.4+(i%4)*.4}s"></i>`).join('')}</div>`};
R.home_after=p=>{_homeGA&&_homeGA(p);if(ANIM_GOLD!==tk())return;ANIM_GOLD=null;const n=document.querySelector('.goldanim .tn[data-a="today"]');if(!n)return;
  n.classList.add('goldnow');n.scrollIntoView({block:'center',behavior:'smooth'});
  n.insertAdjacentHTML('afterbegin',`<span class="gburst" aria-hidden="true"><i class="grays"></i><i class="gwave"></i><i class="gwave w2"></i><i class="gflash"></i>${[...Array(12)].map((_,i)=>`<b style="--a:${i*30}deg"></b>`).join('')}</span>`);n.insertAdjacentHTML('beforeend','<span class="glabel">DIA DOURADO</span>')};
/* ================= refinos: baú e extra feito ================= */
const CHEST_OPEN="<svg role=\"img\" aria-label=\"Baú da volta aberto\" viewBox=\"0 0 200 170\" style=\"width: 100%; height: auto; display: block; overflow: visible\"><ellipse cx=\"100\" cy=\"162\" rx=\"78\" ry=\"8\" fill=\"#000\" opacity=\"0.45\"></ellipse><g class=\"\" opacity=\"1\"><ellipse cx=\"100\" cy=\"84\" rx=\"74\" ry=\"14\" fill=\"#FFE08A\"></ellipse><path d=\"M34 84 L10 -10 H190 L166 84 Z\" fill=\"url(#bpbeam)\" opacity=\"0.55\"></path></g><defs><linearGradient id=\"bpbeam\" x1=\"0\" y1=\"1\" x2=\"0\" y2=\"0\"><stop offset=\"0\" stop-color=\"#FFE08A\"></stop><stop offset=\"1\" stop-color=\"#FFE08A\" stop-opacity=\"0\"></stop></linearGradient></defs><rect x=\"20\" y=\"82\" width=\"160\" height=\"78\" rx=\"14\" fill=\"#FF9F43\"></rect><rect x=\"20\" y=\"82\" width=\"160\" height=\"12\" fill=\"#d9822f\"></rect><rect x=\"38\" y=\"82\" width=\"14\" height=\"78\" fill=\"#d9822f\"></rect><rect x=\"148\" y=\"82\" width=\"14\" height=\"78\" fill=\"#d9822f\"></rect><rect x=\"20\" y=\"146\" width=\"160\" height=\"14\" rx=\"7\" fill=\"#c9741f\"></rect><g class=\"\" transform=\"translate(18 -54) rotate(28 180 84)\"><path d=\"M20 84 V62 Q20 22 100 22 Q180 22 180 62 V84 Z\" fill=\"#FFB86B\"></path><path d=\"M38 84 V44 Q42 30 52 27 V84 Z\" fill=\"#e8964a\"></path><path d=\"M148 27 Q158 30 162 44 V84 H148 Z\" fill=\"#e8964a\"></path><path d=\"M20 84 H180\" stroke=\"#c9741f\" stroke-width=\"4\"></path></g></svg>";
const COIN="<svg aria-hidden=\"true\" viewBox=\"0 0 24 24\" style=\"width: 24px; height: 24px; display: block\"><path fill=\"#FF9F43\" d=\"M13.5 1 4 14h6.5L9.5 23 20 9.5h-6.6L13.5 1Z\"></path></svg>";
R.bauPremio=p=>{const sur=p.b.startsWith('s-'),liga=p.b.startsWith('liga');
  const fly=[...Array(10)].map((_,i)=>{const a=(-160+i*14)*Math.PI/180,d=120+(i%3)*30;return`<span class="bpfly" style="--dx:${(Math.cos(a)*d).toFixed(0)}px;--dy:${(Math.sin(a)*d-40).toFixed(0)}px;animation-delay:${.5+(i%5)*.12}s">${ic('bolt',i%2?'#F5C84B':'#D4FA85',22)}</span>`}).join('');
  return`<div class="full bpwrap" style="text-align:center;position:relative;overflow:hidden;background:radial-gradient(70% 45% at 50% 34%,#3a2e0c 0,#101010 72%)">
  <div class="grow"></div>
  <div class="bphero"><div class="bprays"></div><div class="bpglow"></div><div class="bpchest">${CHEST_OPEN}</div><div class="bpflies">${fly}</div></div>
  <div class="col rise" style="gap:8px;justify-items:center;animation-delay:.6s"><span class="lbl" style="color:var(--gold)">${liga?'Baú bônus do Pódio':sur?'Baú surpresa':'Baú da volta'}</span>
  <div class="H" style="font-size:64px;line-height:1;color:var(--gold)">+<span id="bxp">0</span> XP</div></div>
  ${p.prot?`<div class="ban gold rise" style="text-align:left;animation-delay:1s">${ic('lantern','#F5C84B',32)}<div><b>E ainda veio um protetor!</b><span>Agora você tem ${S.freezes} de 2.</span></div></div>`:''}
  <p class="mu rise" style="animation-delay:1.1s">Com esse XP você está em ${myPos()}º na Liga Cerrado.</p>
  <div class="grow"></div><button class="btn gold rise" style="animation-delay:1.2s" type="button" data-a="flow">Guardar e continuar</button></div>`};

/* extra feito: círculo do dia com o ícone do extra e as 4 partes nomeadas */
const _xfim=R.extrafim;
R.extrafim=p=>{if(p.full)return _xfim(p);const d=EXDEF.find(e=>e[0]===p.id),k=tk(),ex=S.extras[k]||{},left=EXDEF.filter(([e])=>!ex[e]).length;
  const parts=[['Treino','main',mainDone(k)],...EXDEF.map(e=>[e[1].split(' ')[0]==='Desafio'?'Força':e[1].split(' ')[0]==='Core'?'Mobilidade':'Cardio',e[0],!!ex[e[0]]])];
  return`<div class="full" style="text-align:center"><div class="grow"></div>
  <div class="exhero"><div class="ring">${ringAnim(k,184,'one',p.id)}</div><div class="core" style="background:${d[4]}22;border-color:${d[4]}">${ic(d[3],d[4],48)}</div></div>
  <div class="xparts">${parts.map(([t,id,on])=>`<span class="${on?'on':''} ${id===p.id?'new':''}">${on?ic('check',id==='main'?'#D4FA85':'#F5C84B',14):'<i></i>'}${t}</span>`).join('')}</div>
  <div class="col" style="gap:8px;justify-items:center"><span class="lbl" style="color:var(--ac)">Extra feito · ${3-left} de 3</span><h1 style="font-size:32px">${esc(d[1])}</h1>
  <p class="mu">${p.xp?`+${p.xp} XP na conta.`:'Esse extra já tinha sido feito hoje.'} ${left?`Falta${left>1?'m':''} ${left} para completar o dia.`:''}</p></div>
  <div style="text-align:left">${extrasBlock(k)}</div><div class="grow"></div><button class="btn" type="button" data-a="flow">Continuar</button></div>`};
const VERSAO=NET?'0.9 beta':'0.6 beta',BUG_WA='5561994244936'; // número do WhatsApp com DDI e DDD, só dígitos (ex.: 5561999999999)
function bugLink(){const dev=/iPhone|iPad/.test(navigator.userAgent)?'iPhone':/Android/.test(navigator.userAgent)?'Android':'Computador';
  const t=`Bug no Ginga (versão de teste ${VERSAO})\nAparelho: ${dev} · ${innerWidth}x${innerHeight}\nData: ${new Date().toLocaleString('pt-BR')}\n\nO que aconteceu:\n\nEm qual tela:\n`;
  return`https://wa.me/${BUG_WA}?text=${encodeURIComponent(t)}`}

/* extra interrompido: dor, "tá pesado" ou exercício pulado não contam */
function finishExtra(){
  const P=PLAY,k=P.k,id=P.extra;S.extras[k]=S.extras[k]||{};let xp=0,full=false;const posB=myPos();
  const bad=P.items.find(x=>x.st!=='ok');
  P.items.filter(x=>x.st==='ok').forEach(x=>S.pmin[x.p]=(S.pmin[x.p]||0)+itemMin(x));
  if(bad){if(bad.st==='dor'){S.extraStop=S.extraStop||{};S.extraStop[k]='dor'}save();unwake();PLAY=null;return root('extrafim',{id,xp:0,stopped:bad.st})}
  if(!S.extras[k][id]){S.extras[k][id]=1;xp=XP.extra;addXp(xp,false);if(S.days[k])S.days[k].xp+=xp;
    if(EXDEF.every(([e])=>S.extras[k][e])&&mainDone(k)){S.fullDays++;full=true;ANIM_GOLD=k;feed('fechou o dia dourado: treino + 3 extras')}}
  const got=checkConq();save();unwake();PLAY=null;const posA=myPos();
  if(posA<posB)FLOW.unshift(()=>root('subida',{from:posB,to:posA,xp}));
  FLOW.unshift(...conqFlow(got));
  root('extrafim',{id,xp,got,full});
}
const _xf2=R.extrafim;
R.extrafim=p=>{if(!p.stopped)return _xf2(p);const d=EXDEF.find(e=>e[0]===p.id),dor=p.stopped==='dor';
  return`<div class="full" style="text-align:center"><div class="grow"></div>
  <div style="width:112px;height:112px;margin:0 auto;border-radius:50%;display:grid;place-items:center;background:${dor?'#2a1a1c':'#1e1e1e'};border:3px solid ${dor?'#FF7A90':'#444'}">${ic(dor?'heart':d[3],dor?'#FF7A90':'#A0A0A5',48)}</div>
  <div class="col" style="gap:8px;justify-items:center"><span class="lbl" style="color:${dor?'#FF7A90':'var(--mu)'}">Extra interrompido · não contou</span><h1 style="font-size:28px">${dor?'Parar foi a escolha certa.':'Sem problema, extra é bônus.'}</h1>
  <p class="mu">${dor?`Por hoje, os extras de força e cardio ficam travados. Se a dor continuar, procure um profissional.`:p.stopped==='easy'?'Pesou? Então chega de extra por hoje. Seu treino do dia já está garantido.':'Ficou exercício sem fazer, então esse extra não contou. Dá pra tentar de novo hoje.'}</p></div>
  <div class="grow"></div><button class="btn" type="button" data-a="flow">Voltar para a Home</button></div>`};
const _pe=ACT.peasy,_pp=ACT.ppain,_ps=ACT.pskip;
ACT.peasy=()=>{if(PLAY&&PLAY.extra){curX().st='easy';return finishExtra()}_pe()};
ACT.ppain=()=>{if(PLAY&&PLAY.extra){curX().st='dor';return finishExtra()}_pp()};
ACT.howh=v=>{const l=S.log.find(x=>x.k===tk());if(!l)return;U.p=U.p||{};ACT.how(v);document.querySelector('.sheetbg')?.remove();sheetToday()};

/* ================= sons do Ginga =================
   Assinatura sonora: 3 notas subindo em balanço (sol, si, ré) com timbre de marimba.
   Tudo é gerado na hora (Web Audio), sem arquivos de áudio. */
const SND={ctx:null,bus:null};
function sfxInit(){try{if(!SND.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;SND.ctx=new C();const comp=SND.ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;SND.bus=SND.ctx.createGain();SND.bus.gain.value=.9;SND.bus.connect(comp);comp.connect(SND.ctx.destination)}
  if(SND.ctx.state==='suspended')SND.ctx.resume()}catch(e){}}
document.addEventListener('pointerdown',sfxInit,{passive:true,capture:true});
const somOn=()=>S.sound!==false;
function mar(f,t,dur=.5,vol=.22){const c=SND.ctx,o=c.createOscillator(),o2=c.createOscillator(),g=c.createGain(),g2=c.createGain();o.type='sine';o2.type='sine';o.frequency.value=f;o2.frequency.value=f*4;g2.gain.value=.18;
  o2.connect(g2);g2.connect(g);o.connect(g);g.connect(SND.bus);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.006);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.start(t);o2.start(t);o.stop(t+dur+.05);o2.stop(t+dur+.05)}
function bell(f,t,dur=1.2,vol=.12){const c=SND.ctx,o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.value=f;o.connect(g);g.connect(SND.bus);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.start(t);o.stop(t+dur+.05)}
function thump(t,vol=.5){const c=SND.ctx,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(48,t+.25);o.connect(g);g.connect(SND.bus);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.start(t);o.stop(t+.32)}
function noise(t,dur=.4,vol=.15,from=400,to=3000){const c=SND.ctx,n=c.createBufferSource(),b=c.createBuffer(1,c.sampleRate*dur,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;n.buffer=b;const fl=c.createBiquadFilter();fl.type='bandpass';fl.Q.value=1.2;fl.frequency.setValueAtTime(from,t);fl.frequency.exponentialRampToValueAtTime(to,t+dur);const g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.3);g.gain.exponentialRampToValueAtTime(.001,t+dur);n.connect(fl);fl.connect(g);g.connect(SND.bus);n.start(t);n.stop(t+dur)}
const N={G4:392,B4:494,D5:587,G5:784,A5:880,B5:988,C6:1047,D6:1175,E6:1319,G6:1568,B6:1976,D7:2349};
function ginga(t,oct=1,vol=.22){mar(N.G5*oct,t,.45,vol);mar(N.B5*oct,t+.11,.45,vol);mar(N.D6*oct,t+.27,.7,vol*1.1)} // a assinatura
function sfx(name,arg){if(!somOn())return;sfxInit();if(!SND.ctx)return;const t=SND.ctx.currentTime+.02;
  if(name==='set'){mar(N.D6,t,.18,.12);mar(N.G6,t+.06,.25,.1)}
  else if(name==='combo'){const k=Math.min(4,arg||2);mar(N.G5*(1+.12*k),t,.2,.14);mar(N.D6*(1+.12*k),t+.07,.3,.14);if(k>=4)bell(N.G6*1.5,t+.14,.6,.06)}
  else if(name==='tick'){mar(N.A5,t,.12,.1)}
  else if(name==='end'){mar(N.D6,t,.25,.2);mar(N.G6,t+.12,.5,.2);bell(N.G6,t+.12,.8,.05)}
  else if(name==='rest'){mar(N.B5,t,.2,.14);mar(N.D6,t+.09,.35,.14)}
  else if(name==='done'){thump(t,.35);ginga(t+.05);[N.G5,N.B5,N.D6].forEach(f=>bell(f,t+.45,1.4,.05))}
  else if(name==='conq'){ginga(t,1,.2);[N.G6,N.B6,N.D7,N.G6*2].forEach((f,i)=>mar(f,t+.55+i*.06,.3,.08));bell(N.D6,t+.55,1.6,.06)}
  else if(name==='gold'){thump(t,.5);noise(t,.6,.1,300,6000);ginga(t+.15,1,.24);ginga(t+.55,2,.12);[N.G5,N.B5,N.D6,N.G6].forEach(f=>bell(f,t+.95,2.2,.06));[0,1,2,3,4,5].forEach(i=>mar([N.G6,N.B6,N.D7][i%3]*(i>2?2:1),t+1+i*.07,.25,.05))}
  else if(name==='bau'){noise(t,.5,.12,200,1200);thump(t+.45,.4);[0,1,2,3,4,5,6].forEach(i=>mar(1800+Math.random()*1600,t+.55+i*.05,.15,.06));ginga(t+.7,1,.16)}
  else if(name==='up'){noise(t,.35,.08,600,5000);mar(N.D6,t+.25,.25,.16);mar(N.G6,t+.36,.5,.16)}
  else if(name==='swap'){mar(N.G5,t,.16,.15);mar(N.D6,t+.09,.18,.15);noise(t+.16,.3,.06,500,4200);mar(N.D6,t+.44,.16,.16);mar(N.G5,t+.53,.36,.16)}
  else if(name==='lamp'){bell(N.D5,t,1.4,.08);mar(N.G5,t+.05,.5,.12)}
}
function sfxBeep(f,d){if(f<=1){sfxInit();return}if(f===660)return sfx('tick');if(f===990&&d>=.3)return sfx('end');if(f===990)return sfx('rest');sfx('tick')}
// onde cada som toca
{const wrap=(n,name,when)=>{const f=R[n];if(!f)return;R[n]=p=>{const o=f(p);if(!p||!p.__s){if(p)p.__s=1;if(!when||when(p))setTimeout(()=>sfx(typeof name==='function'?name(p):name),120)}return o}};
 wrap('conclusao',p=>p.first?'done':'set');wrap('conqNova','conq');wrap('bauPremio','bau');wrap('subida','up');wrap('extrafim',p=>p.full?'gold':p.stopped?null:'set');wrap('relfim','done')}
const _hA2=R.home_after;R.home_after=p=>{const g=document.querySelector('.goldanim');_hA2&&_hA2(p);if(g)setTimeout(()=>sfx('gold'),300)};
ACT.som=()=>{S.sound=!somOn();save();if(somOn()){sfxInit();sfx('conq')}render()};
window.__g={get S(){return S},SND,sfx,illOf,frames,tk,planFor,planMin,table,myPos,build,EXDEF}; // ganchos para testes
/* ================= beta: usabilidade =================
   Caminho curto até o treino, treino que anda sozinho, recuperação de 1 toque,
   treino expresso, "Como fazer", avisos sem empilhar e comemorações agrupadas. */

XP.mexi=10;XP.expressa=30; // recuperação de 1 toque e treino expresso

/* ---------- Como fazer: 3 passos + erro comum ---------- */
const HOW=[
['Marcha',['Em pé, tronco reto e olhar à frente.','Suba um joelho até perto da altura do quadril e troque de perna.','Balance os braços no ritmo, cotovelos dobrados.'],'Inclinar o tronco para trás para subir o joelho.'],
['Rotação de braços',['Em pé, pés na largura do quadril, braços abertos na altura dos ombros.','Faça círculos grandes para a frente, sem pressa.','Na metade do tempo, inverta para trás.'],'Encolher os ombros até as orelhas.'],
['Polichinelo',['Em pé, pés juntos e braços ao lado do corpo.','Num salto leve, abra as pernas e suba os braços acima da cabeça.','Volte juntando pernas e braços. Aterrisse na ponta dos pés.'],'Cair com o calcanhar e travar os joelhos. Sem impacto: abra uma perna de cada vez.'],
['Agachamento lento',['Pés na largura dos ombros, pontas levemente para fora.','Desça em 3 segundos levando o quadril para trás, como se fosse sentar.','Suba em 1 segundo empurrando o chão.'],'Tirar o calcanhar do chão ou deixar os joelhos caírem para dentro.'],
['Rotação de quadril',['Mãos na cintura, pés na largura do quadril, joelhos soltos.','Desenhe círculos grandes com o quadril.','Metade do tempo para cada lado.'],'Mexer os ombros junto: eles ficam parados.'],
['Gato-vaca',['De quatro apoios: mãos embaixo dos ombros, joelhos embaixo do quadril.','Solte o ar e arredonde as costas, olhando para o umbigo.','Puxe o ar e afunde a coluna, olhando à frente.'],'Ir rápido demais: siga o ritmo da respiração.'],
['Quadril 90/90',['Sentado, joelhos dobrados e pés no chão, um pouco mais abertos que o quadril.','Tombe os dois joelhos juntos para um lado, devagar.','Volte ao centro e tombe para o outro lado. Mãos atrás para apoiar.'],'Forçar o joelho até o chão com dor.'],
['Rotação torácica',['Deitado de lado, joelhos dobrados e braços esticados à frente, um sobre o outro.','Abra o braço de cima como um livro, girando o peito para o teto.','Volte devagar. Faça todas de um lado; o app avisa a hora de trocar.'],'Deixar os joelhos se separarem: eles ficam colados.'],
['Tornozelo na parede',['De frente para a parede, um pé à frente, a um palmo dela.','Leve o joelho em direção à parede sem tirar o calcanhar do chão.','Volte e repita. Faça todas com um pé; o app avisa a hora de trocar.'],'Deixar o calcanhar subir.'],
['Agachamento profundo',['Pés um pouco mais abertos que os ombros.','Desça o quadril o máximo que der, com os calcanhares no chão. Segure em algo se precisar.','Fique lá embaixo com o peito aberto, respirando devagar.'],'Arredondar as costas para descer mais.'],
['Ombro com cabo',['Em pé, segure um cabo de vassoura com as mãos bem abertas.','Com os braços esticados, suba o cabo à frente e leve por cima da cabeça até atrás do corpo.','Volte pelo mesmo caminho. Se travar, abra mais as mãos.'],'Dobrar os cotovelos para conseguir passar.'],
['Posterior de coxa',['Sentado no chão, pernas esticadas à frente.','Incline o tronco à frente com as costas longas, mãos indo aos pés.','Pare onde sentir alongar e respire fundo.'],'Puxar até doer: alongar é um desconforto leve.'],
['Flexor do quadril',['Ajoelhe com um pé à frente, joelho a 90°.','Contraia o glúteo da perna de trás e leve o quadril à frente.','Sinta alongar a frente da coxa de trás. O app avisa a hora de trocar de lado.'],'Arquear a lombar em vez de levar o quadril.'],
['Peitoral na parede',['De lado para a parede, braço apoiado nela a 90°, na altura do ombro.','Gire o tronco devagar para longe da parede.','Segure onde sentir o peito alongar. O app avisa a hora de trocar de lado.'],'Girar demais e sentir dor no ombro.'],
['Postura da criança',['De quatro apoios, afaste um pouco os joelhos.','Leve o quadril em direção aos calcanhares.','Estique os braços lá na frente e solte a respiração.'],'Prender o ar: respire fundo e devagar.'],
['Quadríceps',['Em pé, segure em algo para ter equilíbrio.','Dobre um joelho e segure o pé, levando o calcanhar ao glúteo.','Joelhos juntos e quadril encaixado. O app avisa a hora de trocar de lado.'],'Deixar o joelho de trás ir para a frente ou para o lado.'],
['Flexão na parede',['De frente para a parede, mãos nela na altura do peito, um pouco mais abertas que os ombros.','Dê um passo para trás e deixe o corpo reto como uma tábua.','Leve o peito até a parede dobrando os cotovelos e empurre de volta.'],'Deixar o quadril para trás, quebrando a linha do corpo.'],
['Flexão inclinada',['Mãos num apoio firme (mesa, sofá, banco), na largura dos ombros.','Pés para trás, corpo reto da cabeça ao calcanhar.','Desça o peito até o apoio e empurre de volta.'],'Usar um apoio que escorrega: confira antes de começar.'],
['Flexão de braços',['Mãos no chão, um pouco mais abertas que os ombros, pés juntos atrás.','Corpo reto, com abdômen e glúteos firmes.','Desça até o peito chegar perto do chão e empurre de volta. Pode apoiar os joelhos.'],'Quadril caído ou empinado.'],
['Flexão declinada',['Pés num apoio (cadeira, banco) e mãos no chão.','Corpo reto, abdômen firme.','Desça o peito devagar e empurre de volta.'],'Deixar a lombar afundar.'],
['Remada com mochila',['Coloque livros ou garrafas de água numa mochila e feche bem. Segure pelas alças.','Pés na largura do quadril, joelhos um pouco dobrados. Incline o tronco à frente com as costas retas e deixe os braços esticados.','Puxe a mochila até a barriga levando os cotovelos para trás, aperte as costas e desça devagar.'],'Arredondar as costas ou dar tranco com o corpo para subir a mochila.'],
['Remada australiana',['Deite embaixo de uma mesa bem firme e segure a borda.','Corpo reto, calcanhares no chão.','Puxe o peito até a borda e desça devagar.'],'Usar mesa leve ou bamba: só faça se ela for pesada e estável.'],
['Barra fixa negativa',['Suba até o queixo passar a barra (pule ou use um apoio).','Desça bem devagar, em 3 a 5 segundos, até esticar os braços.','Apoie os pés e suba de novo.'],'Soltar o corpo de uma vez na descida.'],
['Barra fixa',['Segure a barra com as mãos um pouco mais abertas que os ombros.','Puxe até o queixo passar a barra, sem balançar as pernas.','Desça controlando até esticar os braços.'],'Dar impulso com as pernas.'],
['Puxada na polia',['Sente na máquina e segure a barra com as mãos abertas.','Puxe a barra até a altura do queixo, levando os cotovelos para baixo.','Volte devagar, sem soltar o peso.'],'Jogar o tronco para trás para puxar.'],
['Remada unilateral com mochila',['Apoie a mão e o joelho do mesmo lado numa cadeira firme ou na cama, costas retas.','Segure a mochila (com livros ou garrafas de água) com a outra mão, braço esticado.','Puxe a mochila até a cintura levando o cotovelo para trás, rente ao corpo, e desça devagar. Faça todas de um lado; o app avisa a hora de trocar.'],'Girar o tronco para subir a mochila. Quem sobe é o cotovelo.'],
['Equilíbrio em um pé',['Fique em pé perto de uma parede ou cadeira, para se apoiar se precisar.','Tire um pé do chão e suba o joelho até a altura do quadril.','Segure parado, respirando normal. O app avisa a hora de trocar de perna.'],'Prender a respiração ou travar o joelho de apoio. Deixe-o levemente solto.'],
['Remada unilateral',['Apoie uma mão e um joelho num banco, costas retas.','Com o halter na outra mão, suba o cotovelo rente ao corpo.','Desça controlando. Faça todas de um lado; o app avisa a hora de trocar.'],'Girar o tronco para subir o peso.'],
['Remada com elástico',['Prenda o elástico na altura do peito (porta fechada ou poste).','Segure as pontas com os braços esticados à frente.','Puxe levando os cotovelos para trás e volte devagar.'],'Elástico mal preso: confira antes de puxar.'],
['Agachamento até a cadeira',['De costas para uma cadeira, pés na largura dos ombros.','Leve o quadril para trás e desça até encostar de leve no assento.','Suba sem se jogar, empurrando o chão.'],'Sentar e relaxar: é só um toque na cadeira.'],
['Agachamento livre',['Pés na largura dos ombros, pontas levemente para fora.','Desça levando o quadril para trás, peito aberto, até onde for confortável.','Suba empurrando o chão com o pé inteiro.'],'Joelhos caindo para dentro.'],
['Afundo',['Em pé, dê um passo grande à frente.','Desça o joelho de trás até perto do chão, tronco reto.','Volte e troque a perna.'],'Joelho da frente passando muito da ponta do pé.'],
['Agachamento búlgaro',['De costas para um banco, apoie o peito do pé de trás nele.','Desça o quadril reto até a coxa da frente ficar paralela ao chão.','Suba empurrando com a perna da frente. Faça todas de um lado; o app avisa a hora de trocar.'],'Ficar perto demais do banco.'],
['Ponte unilateral',['Deitado, joelhos dobrados; estique uma perna.','Empurre o chão com o pé apoiado e suba o quadril.','Desça devagar. Faça todas de um lado; o app avisa a hora de trocar.'],'Deixar o quadril tombar para um lado.'],
['Ponte de glúteos',['Deitado de costas, joelhos dobrados, pés no chão.','Empurre com os calcanhares e suba o quadril até alinhar com os joelhos.','Aperte os glúteos lá em cima e desça devagar.'],'Arquear a lombar em vez de usar o glúteo.'],
['Dead bug',['Deitado de costas, braços para o teto e joelhos a 90° no ar.','Cole a lombar no chão.','Estique um braço para trás e a perna oposta, sem tirar a lombar do chão. Volte e troque.'],'Lombar descolando do chão.'],
['Prancha lateral',['Deitado de lado, apoie o antebraço embaixo do ombro.','Suba o quadril até o corpo ficar em linha reta.','Segure firme. O app avisa a hora de trocar de lado. Pode apoiar o joelho de baixo.'],'Deixar o quadril cair.'],
['Prancha',['Antebraços no chão, cotovelos embaixo dos ombros.','Estique as pernas atrás e deixe o corpo reto da cabeça aos pés.','Segure com abdômen e glúteos firmes, respirando normal. Pode apoiar os joelhos.'],'Quadril alto demais ou caído.'],
['Hollow hold',['Deitado de costas, cole a lombar no chão.','Tire ombros e pernas do chão, braços esticados para trás.','Segure em forma de banana. Se a lombar soltar, dobre os joelhos.'],'Lombar descolando do chão.'],
['Mergulho',['Mãos na borda do banco ou da cadeira, dedos para a frente, costas perto do apoio.','Desça o corpo dobrando os cotovelos até uns 90°.','Empurre de volta sem subir os ombros.'],'Descer fundo demais e forçar o ombro.'],
['Elevação de panturrilha',['Em pé, segure em algo para ter equilíbrio.','Suba na ponta dos pés o mais alto que der.','Desça devagar até o calcanhar quase tocar o chão.'],'Subir e descer rápido demais.'],
['Bird dog',['De quatro apoios, coluna neutra.','Estique um braço à frente e a perna oposta para trás.','Segure um instante sem girar o quadril e volte. Faça todas de um lado; o app avisa a hora de trocar.'],'Arquear a lombar ao levantar a perna.'],
['Esteira, caminhada',['Ajuste a inclinação entre 5 e 10%.','Velocidade de caminhada firme.','Braços soltos, sem se segurar nas barras.'],'Segurar nas barras: tira o trabalho das pernas.'],
['Esteira, corrida',['1 minuto mais forte, 1 minuto leve, e repita.','No forte: passadas curtas e rápidas.','No leve: trote ou caminhada para recuperar o fôlego.'],'Fazer o forte no limite: é forte, não tiro máximo.'],
['Caminhada',['Passos firmes, um pouco mais rápidos que o normal.','Braços soltos balançando junto.','Ritmo em que dá para conversar, mas não cantar.'],'Andar olhando para o celular.'],
['Trote',['Corra devagar, com passadas curtas.','Pise embaixo do corpo, sem esticar a perna à frente.','Ritmo em que ainda dá para falar.'],'Começar rápido demais e cansar em 2 minutos.'],
['Corrida',['1 minuto mais forte, 1 minuto leve, e repita.','No forte: passadas curtas e rápidas.','No leve: trote ou caminhada para recuperar o fôlego.'],'Fazer o forte no limite: é forte, não tiro máximo.'],
['Burpee',['Agache e apoie as mãos no chão.','Leve os pés para trás até a prancha e volte.','Fique em pé (pode dar um pulinho). 30 s fazendo, 30 s descansando.'],'Deixar a lombar afundar na prancha.'],
['Bicicleta',['Ajuste o banco na altura do quadril.','Pedale com carga moderada, costas retas.','Ritmo em que dá para falar frases curtas.'],'Banco baixo demais, forçando o joelho.'],
['Pular corda',['Corda na altura certa: pisando no meio, as pontas chegam às axilas.','Saltos baixos na ponta dos pés.','Gire a corda com os pulsos, cotovelos perto do corpo.'],'Pular alto demais e cansar rápido.'],
['Dança',['Coloque uma música animada.','Mexa braços e pernas sem parar.','Vale tudo: o importante é não ficar parado.'],'Parar entre uma música e outra.']];
const howOf=n=>HOW.find(([pre])=>n.startsWith(pre))||HOW.find(([pre])=>n.includes(pre));
function howBlock(n,open){const h=howOf(n);if(!h)return'';
  return`<details class="how" ${open?'open':''}><summary>${ic('list','#D4FA85',18)}<b>Como fazer</b>${ic('chev','#666',16)}</summary><ol>${h[1].map(t=>`<li>${esc(t)}</li>`).join('')}</ol><p class="xs"><b style="color:#FF9F43">Erro comum:</b> <span class="mu">${esc(h[2])}</span></p></details>`}

/* ---------- ilustração: exercício parado mostra uma posição só ---------- */
const isHold=il=>/^<b>Segure|^<b>Parado:<\/b> corpo reto/.test(il.mv||'');
function frames(il,c,on){
  if(isHold(il)){const y0=Math.max(-9,Math.min(...il.b.map(p=>p[1]))-12),hh=95-y0;
    return`<div class="frames one"><figure style="width:${hh<60?72:46}%"><svg viewBox="0 ${y0} 120 ${hh}" role="img" aria-label="Posição do exercício">${figure(il,1,{})}</svg><b>Posição</b><small>segure parado e respire</small></figure></div>`}
  return`<div class="frames">${[[0,'1 · Início','posição de partida'],[.5,'2 · Meio','no caminho'],[1,'3 · Fim','ponto final']].map(([t,a,b],i)=>`<figure class="${on===i?'on':''}">${figSVG(il,t,i===2?{arrow:1,col:c}:{})}<b>${a}</b><small>${b}</small></figure>`).join('')}</div>`}
function exSheet(x){const il=illOf(x.n),c=PILC[x.p];const el=document.createElement('div');el.className='sheetbg';
  el.innerHTML=`<div class="sheet"><span class="grab"></span><span class="tag" style="background:${c};color:#121212;justify-self:start">${PIL[x.p][0]}</span><h2>${esc(x.n)}</h2><b style="color:var(--ink)">${target(x)}</b>${frames(il,c,-1)}${howBlock(x.n,true)}<button class="btn ghost" type="button" data-x="1">Fechar</button></div>`;
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-x]'))el.remove()});document.body.append(el)}

/* ---------- card "Hoje" no topo da Home ---------- */
function todayCard(k,p,done,anim){
  const n=dayN(k),care=careOf(S.profile),pills=ORDER.filter(q=>p.items.some(x=>x.p===q));
  const seg=`<div class="segbar">${pills.map(q=>`<i style="background:${PILC[q]}"></i>`).join('')}</div>`;
  if(done){const tmr=dk(addD(today(),1)),tr2=isTrain(tmr),t2=tr2?build(tmr).title:'Recuperação ativa',ex=S.extras[k]||{},nx=EXDEF.filter(([e])=>ex[e]).length,gold=mainDone(k)&&nx===3;
    const how=(S.log.find(l=>l.k===k)||{}).how,quick=S.days[k]?.quick;
    const cta=gold||quick?'':!how?`<button class="btn ghost" type="button" data-a="today">Como foi o treino?</button>`:how==='puxado'?'':nx<3?`<button class="btn ghost" type="button" data-a="today">${ic('bolt','#F5C84B',18)}Extras de hoje · ${nx}/3</button>`:'';
    return`<section class="today done ${gold?'gold':''}"><div class="row g16"><div class="tmini">${ringSvg(k,72)}<span>${ic('check',gold?'#F5C84B':'#D4FA85',28)}</span></div><div class="col" style="gap:4px;flex:1"><span class="lbl" style="color:${gold?'var(--gold)':'var(--ac)'}">Hoje · dia ${n} feito</span><h2 class="tt">${gold?'Dia dourado!':quick?'Você se mexeu hoje!':'Treino feito!'}</h2><span class="sm mu">+${S.days[k].xp} XP${quick?'':` · ${nx} de 3 extras`}</span></div></div>
    ${cta}<div class="tomorrow ${anim?'arrive2':''}">${ic('clock','#FF9F43',24)}<div><b>Amanhã: Dia ${dayN(tmr)} · ${esc(t2)}</b><span class="xs mu">${tr2?'Treino completo':'Dia leve, bem rapidinho'}. Volte para chegar a ${S.streak+1} dias.</span></div></div></section>`}
  if(!p.train)return`<section class="today rec"><div class="row sb"><span class="lbl" style="color:#8FD3FF">Hoje · dia ${n} · dia leve</span><span class="row sm" style="color:var(--ac)">${ic('bolt','#D4FA85',14)}+${XP.leve} XP</span></div>
    <h2 class="tt">Recuperação ativa</h2><span class="sm mu">${planMin(p)} min para soltar o corpo · soma na sequência</span>${seg}
    <button class="btn big" type="button" data-a="start">${ic('leaf','#121212',22)}Começar recuperação</button>
    <div class="row" style="gap:8px"><button type="button" class="sec" data-a="moved">${ic('check','#D4FA85',16)}Já me mexi · +${XP.mexi} XP</button><button type="button" class="sec" data-a="treinover">Ver exercícios</button></div></section>`;
  return`<section class="today"><div class="row sb"><span class="lbl" style="color:var(--fire)">Hoje · dia ${n} · ${p.where}</span><span class="row sm" style="color:var(--ac)">${ic('bolt','#D4FA85',14)}+${planXp(p)} XP</span></div>
    <h2 class="tt">${esc(p.title)}</h2>${p.sub?`<span class="sm" style="color:var(--mu);margin-top:-4px">${esc(p.sub)}</span>`:''}${p.phase&&p.phase.leve?`<span class="xs row" style="gap:4px;color:#8FD3FF">${ic('leaf','#8FD3FF',14)}Semana leve: menos séries para o corpo assimilar o que ganhou.</span>`:''}<div class="row sm mu" style="gap:12px;flex-wrap:wrap"><span>${planMin(p)} min · ${p.items.length} exercícios</span>${S.streak?`<span class="row" style="gap:4px;color:var(--fire)">${ic('fire','#FF9F43',14)}mantém ${S.streak} ${plural(S.streak,'dia','dias')}</span>`:''}</div>${seg}
    ${care?`<span class="xs row" style="gap:4px;color:#FF7A90">${ic('heart','#FF7A90',14)}Modo cuidado: treino mais leve. ${PRO.split('.')[0]}.</span>`:''}
    <button class="btn fire big" type="button" data-a="start">${ic('fire','#3a1a00',22)}Começar treino</button>
    <div class="row" style="gap:8px"><button type="button" class="sec" data-a="treinover">Ver exercícios</button><button type="button" class="sec" data-a="express">${ic('clock','#A0A0A5',16)}Só 10 min</button></div></section>`}
ACT.treinover=()=>go('treino');

/* ---------- começar: check-in de 1 toque e direto para o exercício ---------- */
let START_MODE='';
function startTreino(mode){START_MODE=typeof mode==='string'?mode:'';const k=tk();document.querySelector('.sheetbg')?.remove();if(S.checkins[k])return ACT.play(START_MODE);go('checkin',{e:4,c:'',none:false,pains:[],rain:false})}
ACT.express=()=>startTreino('express');
const _ckR=R.checkin;
R.checkin=p=>{const c=U.p,k=tk(),pl=planFor(k),outs=pl.items.filter(x=>x.out).length;if(c.adj)return _ckR(p);
  return`<div class="full"><div class="row sb"><button type="button" class="iconbtn" aria-label="Voltar" data-a="back">${ic('back','#F5F5F7',22)}</button><span class="sm mu">${START_MODE==='express'?'Treino expresso':esc(pl.title)}</span><span class="chip">${ic('fire','#FF9F43',16)}${S.streak}</span></div>
  <div class="grow"></div>
  <div class="ckhero"><div class="ckpulse">${ic('heart','#D4FA85',56)}</div></div>
  <div class="col" style="gap:8px;text-align:center;justify-items:center"><span class="lbl" style="color:var(--ac)">Check-in do corpo · +${XP.checkin} XP</span><h1>Como você chegou hoje?</h1><p class="mu">Se algo doer durante o treino, é só tocar em "Senti dor".</p></div>
  ${outs||c.rain?`<button type="button" class="card rainrow ${c.rain?'on':''}" data-a="ckrain" role="switch" aria-checked="${!!c.rain}">${ic('rain',c.rain?'#8FD3FF':'#A0A0A5',28)}<span style="flex:1;text-align:left"><b style="display:block">Está chovendo?</b><span class="sm mu">${c.rain?'Plano B: tudo em casa, mesmo XP.':`${outs} ${plural(outs,'exercício é','exercícios são')} ao ar livre.`}</span></span><span class="sw ${c.rain?'on':''}"><i></i></span></button>`:''}
  <div class="grow"></div>
  <div class="col"><button class="btn big" type="button" data-a="ckok">${ic('check','#121212',22)}Tudo certo, bora!</button><button class="link" type="button" data-a="ckadj">Hoje tá diferente? Estou cansado ou com dor</button></div></div>`};
ACT.ckrain=()=>{U.p.rain=!U.p.rain;render()};
ACT.ckadj=()=>{U.p.adj=true;render();scrollTo(0,0)};
ACT.ckok=()=>{Object.assign(U.p,{e:4,c:'nenhum',none:true,pains:[]});ACT.ckgo()};
ACT.ckgo=()=>{const c=U.p,k=tk();
  const runs={};for(const z of c.pains){runs[z.r]=(S.painRuns[z.r]||0)+1}S.painRuns=runs;
  S.checkins[k]={energy:c.e,cans:c.c,pains:c.pains.map(z=>({...z})),rain:!!c.rain};delete S.plans[k];
  if(c.rain&&!S.rainUsed)S.rainUsed=1;
  if(S.lastCk!==k){S.ckStreak=S.lastCk===dk(addD(today(),-1))?S.ckStreak+1:1;S.lastCk=k;addXp(XP.checkin);S.checkins[k].xp=XP.checkin}
  checkConq();save();
  const p=planFor(k),base=build(k,{indoor:!!c.rain}),same=!p.gentle&&!p.low&&p.items.map(x=>x.n).join('|')===base.items.map(x=>x.n).join('|');
  if(same&&!c.pains.length){toast(`Check-in feito · +${XP.checkin} XP`);return ACT.play(START_MODE)}
  go('resultado',{},{replace:true})};
ACT.libera=()=>ACT.play(START_MODE);

/* ---------- execução ---------- */
function expressItems(p){const by=q=>p.items.filter(x=>x.p===q);
  return[...by('aq').slice(0,1),...by('mob').slice(0,1),...by('forca').slice(0,2).map(x=>({...x,s:2})),...by('cardio').slice(0,1).map(x=>({...x,v:x.k==='t'?Math.min(x.v,180):x.v})),...by('al').slice(0,1)]}
ACT.play=m=>{const mode=typeof m==='string'?m:START_MODE;START_MODE='';const k=tk(),p=planFor(k),ex=mode==='express'&&p.train,items=ex?expressItems(p):p.items;
  PLAY={k,title:p.title+(ex?' · expresso':''),train:p.train,gentle:!!p.gentle,express:ex,items:items.map(x=>({...x,st:'todo',done:0})),q:items.map((_,i)=>i),sk:{},side:0,left:0,run:false,end:0,rest:0,restLen:0,combo:1,maxCombo:1,lastAt:Date.now(),t0:Date.now(),rate:false,quit:false,hard:{}};
  const y=PLAY.items[0];PLAY.left=y.k==='t'?y.v:0;wake();root('play')};
function startTimer(){const P=PLAY;if(!P)return;P.prep=0;P.end=Date.now()+P.left*1000;P.run=true;sfx('rest');render()}
ACT.pgo=()=>startTimer();
ACT.howgo=()=>{const d=document.querySelector('.how');if(d){d.open=true;d.scrollIntoView({behavior:'smooth',block:'center'})}};
ACT.pauto=()=>{S.auto=S.auto===false;save();if(S.auto===false&&PLAY)PLAY.prep=0;toast(S.auto!==false?'Automático: o cronômetro e o descanso andam sozinhos.':'Automático desligado: você toca em Iniciar.');render()};
setInterval(()=>{if(U.scr!=='play'||!PLAY)return;const P=PLAY,x=curX();if(!x)return;const auto=S.auto!==false;
  if(P._rest&&!P.rest&&auto&&x.k==='t'&&!P.run&&!P.prep){P._rest=0;return startTimer()}
  P._rest=P.rest;
  if(P.prep){const s=Math.ceil((P.prep-Date.now())/1000);if(s<=0){startTimer()}else{const e=document.getElementById('tl');if(e)e.textContent=s;if(s<=3&&s!==P._ps){P._ps=s;sfx('tick')}}}
},200);
const _play=R.play;
R.play=p=>{const P=PLAY,x=curX();const auto=S.auto!==false;
  if(P._i!==P.q[0]){P._i=P.q[0];P._side=P.side;P._rest=P.rest;if(auto&&x.k==='t'&&!P.run&&!P.rest&&!P.prep){P.prep=Date.now()+(P._first?4000:5000);P.prepMsg=x.side?'prepare o lado direito':'prepare-se'}P._first=1}
  let h=_play(p);
  h=h.replace('<span class="sm mu" id="clk">',`<button type="button" class="autochip ${auto?'on':''}" data-a="pauto" aria-pressed="${auto}">${ic('bolt',auto?'#121212':'#A0A0A5',14)}Auto</button><span class="sm mu" id="clk">`);
  const hb=howBlock(x.n,!(S.howSeen||{})[x.n]);h=h.replace(/(data-a="pskip">[^<]*<\/button><\/div><\/div>)/,m=>m+hb);
  if(howOf(x.n))h=h.replace(/(<p class="sm mu">[^]*?)(<\/p><\/div>)/,(m,a,b)=>a+` <button type="button" class="howlink" data-a="howgo">Como fazer</button>`+b);
  if(P.prep)h=h.replace(/<span id="tl">[^<]*<\/span><small>[^<]*<\/small>/,`<span id="tl" class="prepn">${Math.max(1,Math.ceil((P.prep-Date.now())/1000))}</span><small>${P.prepMsg||'prepare-se'}</small>`).replace(/<button class="btn" type="button" data-a="ptimer">[^<]*<\/button>/,`<button class="btn big" type="button" data-a="pgo">${ic('bolt','#121212',20)}Começar já</button>`);
  else h=h.replace('<button class="btn" type="button" data-a="pset">','<button class="btn big" type="button" data-a="pset">').replace('<button class="btn" type="button" data-a="ptimer">','<button class="btn big" type="button" data-a="ptimer">');
  return h};
// marca o "Como fazer" como visto quando o exercício termina
{const f=pNext;pNext=function(stt){try{const x=curX();if(x){S.howSeen=S.howSeen||{};S.howSeen[x.n]=1}}catch(e){}return f(stt)}}

/* ---------- recuperação de 1 toque ---------- */
ACT.moved=()=>{const k=tk();if(S.days[k]&&S.days[k].type!=='freeze')return;document.querySelector('.sheetbg')?.remove();
  S.streak++;S.best=Math.max(S.best,S.streak);S.lastDone=k;const xp=XP.mexi;wkStat().dias++;let gotF=false;if(S.streak%7===0&&S.freezes<2){S.freezes++;gotF=true}
  S.days[k]={type:'rec',xp,quick:1};addXp(xp);feed(`se mexeu hoje e chegou a ${S.streak} ${plural(S.streak,'dia','dias')}`);
  const got=checkConq();ANIM_TRAIL=k;save();sfx('done');toast(`+${xp} XP · sequência de ${S.streak} ${plural(S.streak,'dia','dias')}`);
  FLOW=[...conqFlow(got)];if(gotF)FLOW.push(()=>root('tpl',{n:'Protetor-Ganho'}));if(FLOW.length)afterFlow();else root('home')};

/* ---------- abertura: no máximo 1 aviso em tela cheia; o resto vira faixa ---------- */
let FULLSHOWN=false,HOMEBANS=[],RODS=[];
const relOk=()=>(S.sessions||0)>=3||!!(S.rel.force&&S.rel.force.end>Date.now()); // Relâmpago só aparece depois do 3º treino
function banOf(x){
  if(x.t==='perdida')return`<div class="ban fire">${ic('brokenfire','#FF9F43',32)}<div><b>Sua sequência de ${x.n} ${plural(x.n,'dia','dias')} acabou</b><span>Acontece. Treine hoje para começar uma nova.</span></div></div>`;
  if(x.t==='salva')return`<div class="ban gold">${ic('lantern','#F5C84B',32)}<div><b>O lampião guardou sua chama</b><span>Sequência de ${x.n} ${plural(x.n,'dia','dias')} salva. Ele segura só 1 dia: treine hoje.</span></div></div>`;
  if(x.t==='rodada'){RODS.push(x.r);return`<button type="button" class="ban gold" data-exp="${dk(addD(today(),1))}" data-a="rodadaver:${RODS.length-1}">${ic('shield','#F5C84B',32)}<div><b>Rodada ${x.r.rodada} encerrada: você ficou em ${x.r.pos}º</b><span>Toque para ver o resultado.</span></div></button>`}
  return''}
ACT.rodadaver=i=>{HOMEBANS=HOMEBANS.filter(h=>!h.includes(`rodadaver:${i}`));root('rodada',{r:RODS[+i]})};
function goHome(){
  if(!FULLSHOWN){const pend=nextPending();if(pend){FULLSHOWN=true;return pend}
    const r=relActive();if(r&&relOk()&&!S.rel.seen[r.id]){S.rel.seen[r.id]=1;save();FULLSHOWN=true;return root('tpl',{n:'Relampago-Alerta',w:r.id})}}
  else{let x,ch=false;const imp=S.pending.findIndex(z=>z.t==='alerta'||z.t==='formatura');if(imp>=0){const z=S.pending.splice(imp,1)[0];save();return root(z.t,z.t==='alerta'?{id:z.id}:{})}while((x=S.pending.shift())){ch=true;if(x.t==='toast')toast(x.m);else{const b=banOf(x);if(b)HOMEBANS.unshift(b)}}if(ch)save();
    const r=relActive();if(r&&relOk()&&!S.rel.seen[r.id]){S.rel.seen[r.id]=1;save()}}
  root('home')}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')window.__hidAt=Date.now();else if(window.__hidAt&&Date.now()-window.__hidAt>20*60e3){FULLSHOWN=false;HOMEBANS=[]}});

/* ---------- conquistas: várias numa tela só, e dá para pular ---------- */
function conqFlow(got){if(!got||!got.length)return[];return[()=>root('conqNova',{id:got[0].id,more:got.slice(1).map(c=>c.id)})]}
const _cqN=R.conqNova;
R.conqNova=p=>{let h=_cqN({...p,i:1,n:1});const more=(p.more||[]).map(id=>CQ.find(c=>c.id===id)).filter(Boolean);
  if(more.length)h=h.replace('<p class="xs mu rise"',`<div class="cqmore rise" style="animation-delay:2s"><span class="xs mu">E mais ${more.length} ${plural(more.length,'conquista','conquistas')}</span><div class="row" style="gap:16px;justify-content:center">${more.map(c=>`<div class="col" style="gap:4px;justify-items:center;width:88px">${badge(c,56,'done')}<b class="xs" style="text-align:center;line-height:1.3">${esc(c.nome)}</b><span class="xs" style="color:var(--ac);font-weight:800">+${c.xp} XP</span></div>`).join('')}</div></div><p class="xs mu rise"`);
  h=h.replace(/(<div class="full cqnova"[^>]*>)/,m=>m+'<button type="button" class="skipcele" data-a="skipcele">Pular</button>');
  return h};
ACT.skipcele=()=>{FLOW=[];goHome()};

/* ---------- foto na hora, com gesto sorteado ----------
   A foto é tirada pela câmera, nunca escolhida da galeria. O gesto é sorteado ao abrir
   a câmera e fica carimbado na foto, com data e hora. Vale +10 XP, 1 vez por dia. */
const GESTOS=[['👍','Joinha'],['✌️','Paz e amor'],['🤙','Hang loose'],['😄','Sorrisão'],['💪','Muque'],['🤘','Rock'],['👌','Tá ok'],['🙌','Mãos pra cima'],['🫶','Coração com as mãos'],['🤞','Dedos cruzados'],['✋','Toca aqui']];
let CAM=null;
function camStop(){try{CAM?.getTracks().forEach(t=>t.stop())}catch(e){}CAM=null}
setInterval(()=>{if(CAM&&U.scr!=='cam')camStop()},800);
function openCam(ctx){go('cam',{ctx,g:GESTOS[Math.floor(Math.random()*GESTOS.length)],mural:false,face:'user'},ctx==='rel'?{replace:true}:{})}
R.cam=p=>{const k=tk(),done=S.photoDays[k],[em,nm]=p.g;
  const top=`<div class="row sb"><button type="button" class="iconbtn" aria-label="Fechar câmera" data-a="camclose">${ic('x','#F5F5F7',20)}</button><span class="chip" style="background:#1e2614;color:var(--ac)">${ic('bolt','#D4FA85',14)}+${XP.foto} XP</span></div>`;
  const gesto=`<div class="gesto"><span class="gem">${em}</span><div><span class="lbl" style="color:var(--ac)">Gesto da foto · sorteado agora</span><b>${nm}</b><span class="xs mu">Faça o gesto e tire a foto na hora.</span></div></div>`;
  if(done)return`<div class="full">${top}<div class="grow"></div><div class="col" style="text-align:center;justify-items:center">${ic('check','#D4FA85',48)}<h1>Foto de hoje já registrada</h1><p class="mu">Vale 1 foto por dia. Amanhã tem gesto novo.</p></div><div class="grow"></div><button class="btn" type="button" data-a="camskip">Continuar</button></div>`;
  if(p.img)return`<div class="full">${top}<div class="camshot"><img src="${p.img}" alt="Sua foto com o gesto ${esc(nm)}"></div>
    <button type="button" class="card rainrow ${p.mural?'on':''}" data-a="cammural" role="switch" aria-checked="${!!p.mural}">${ic('megaphone',p.mural?'#D4FA85':'#A0A0A5',24)}<span style="flex:1;text-align:left"><b style="display:block">Mostrar no Mural</b><span class="sm mu">A galera da liga vê seu registro.</span></span><span class="sw ${p.mural?'on':''}"><i></i></span></button>
    <div class="grow"></div><div class="col"><button class="btn big" type="button" data-a="camsave">${ic('check','#121212',20)}Registrar · +${XP.foto} XP</button><button class="link" type="button" data-a="camretry">Tirar de novo</button></div></div>`;
  return`<div class="full cam">${top}${gesto}
    <div class="camview">${p.live?`<video id="camv" autoplay playsinline muted class="${p.face==='user'?'mirror':''}"></video><span class="camtag">${em}</span>`:`<div class="camoff">${ic('target','#555',48)}<b>${p.err?'Não deu para abrir a câmera aqui':'A câmera abre na hora'}</b><span class="sm mu">${p.err?'Toque no botão abaixo: o celular abre a câmera direto.':'O Ginga vai pedir permissão para usar a câmera. A foto não sai do seu celular nesta versão.'}</span></div>`}</div>
    <div class="grow"></div>
    ${p.live?`<div class="camctl"><button type="button" class="camflip" aria-label="Virar câmera" data-a="camflip">${ic('refresh','#F5F5F7',22)}</button><button type="button" class="shutter" aria-label="Tirar foto" data-a="camshot"><i></i></button><span style="width:48px"></span></div>`
      :p.err?`<label class="btn big" style="cursor:pointer">${ic('target','#121212',20)}Abrir a câmera<input type="file" accept="image/*" capture="user" id="camf" style="position:absolute;opacity:0;width:1px;height:1px"></label>`
      :`<button class="btn big" type="button" data-a="camgo">${ic('target','#121212',20)}Abrir a câmera</button>`}
    <button class="link" type="button" data-a="camskip">Agora não</button></div>`};
R.cam_after=p=>{const v=$('#camv');if(v&&CAM){v.srcObject=CAM;v.play?.().catch(()=>{})}
  if(S.camOk&&!p.live&&!p.err&&!p.img&&!p.tried&&!S.photoDays[tk()]){p.tried=1;ACT.camgo()} // já deu permissão antes: abre direto
  const f=$('#camf');if(f)f.addEventListener('change',()=>{const x=f.files[0];if(!x)return;
    if(Date.now()-x.lastModified>3*60e3)return toast('Essa foto é antiga. Tire uma foto agora, com o gesto sorteado.',3600);
    const im=new Image();im.onload=()=>{U.p.img=stamp(im,im.naturalWidth,im.naturalHeight,false);render()};im.src=URL.createObjectURL(x)})};
async function camStart(face){camStop();try{CAM=await navigator.mediaDevices.getUserMedia({video:{facingMode:face,width:{ideal:1280},height:{ideal:960}},audio:false});U.p.live=true;U.p.err=false;if(!S.camOk){S.camOk=1;save()}}catch(e){U.p.live=false;U.p.err=true}render()}
ACT.camgo=()=>{if(!navigator.mediaDevices?.getUserMedia){U.p.err=true;return render()}camStart(U.p.face)};
ACT.camflip=()=>{U.p.face=U.p.face==='user'?'environment':'user';camStart(U.p.face)};
function stamp(src,w,h,mirror){const M=900,s=Math.min(1,M/Math.max(w,h)),W=Math.round(w*s),H=Math.round(h*s),cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
  if(mirror){x.translate(W,0);x.scale(-1,1)}x.drawImage(src,0,0,W,H);x.setTransform(1,0,0,1,0,0);
  const bh=Math.round(H*.13),g=x.createLinearGradient(0,H-bh*1.6,0,H);g.addColorStop(0,'rgba(16,16,16,0)');g.addColorStop(1,'rgba(16,16,16,.88)');x.fillStyle=g;x.fillRect(0,H-bh*1.6,W,bh*1.6);
  const [em,nm]=U.p.g,d=new Date(),dt=`${d.toLocaleDateString('pt-BR')} · ${d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`,fs=Math.round(bh*.36);
  x.font=`${Math.round(bh*.62)}px system-ui,sans-serif`;x.textBaseline='middle';x.fillText(em,Math.round(W*.04),H-bh*.55);
  x.fillStyle='#F5F5F7';x.font=`800 ${fs}px Inter,system-ui,sans-serif`;x.fillText(nm,Math.round(W*.04+bh*.8),H-bh*.72);
  x.fillStyle='#A0A0A5';x.font=`600 ${Math.round(fs*.8)}px Inter,system-ui,sans-serif`;x.fillText(dt,Math.round(W*.04+bh*.8),H-bh*.32);
  x.fillStyle='#D4FA85';x.font=`900 ${fs}px Archivo,Inter,sans-serif`;x.textAlign='right';x.fillText('ginga.',W-Math.round(W*.04),H-bh*.5);
  return cv.toDataURL('image/jpeg',.82)}
ACT.camshot=()=>{const v=$('#camv');if(!v||!v.videoWidth)return toast('A câmera ainda está abrindo…');sfx('set');
  const fl=document.createElement('div');fl.className='camflash';document.body.append(fl);setTimeout(()=>fl.remove(),400);
  U.p.img=stamp(v,v.videoWidth,v.videoHeight,U.p.face==='user');camStop();U.p.live=false;render()};
ACT.camretry=()=>{U.p.img=null;U.p.live=false;U.p.err=false;render();ACT.camgo()};
ACT.cammural=()=>{U.p.mural=!U.p.mural;render()};
ACT.camclose=()=>ACT.camskip();
ACT.camskip=()=>{camStop();if(U.p.ctx==='rel')return relEnd(0);back()};
ACT.camsave=()=>{const k=tk(),ctx=U.p.ctx;camStop();if(!S.photoDays[k]){S.photoDays[k]=1;S.photos++;addXp(XP.foto,false);if(U.p.mural)feed(`registrou o ${ctx==='rel'?'Relâmpago':'treino'} com foto: ${U.p.g[0]} ${U.p.g[1]}`);checkConq();save();sfx('conq')}
  if(ctx==='rel')return relEnd(XP.foto);toast(`Foto registrada · +${XP.foto} XP`);back()};
ACT.fotot=()=>openCam('treino');
/* conclusão do treino: card opcional de foto */
const _concl=R.conclusao;
R.conclusao=p=>{let h=_concl(p);if(!p.first)return h;const k=tk(),done=S.photoDays[k];
  const card=done?`<div class="card row g16" style="background:#1e2614;border-color:#2c3520">${ic('check','#D4FA85',24)}<div style="flex:1"><b>Foto de hoje registrada</b><p class="sm mu">+${XP.foto} XP · com o gesto do dia</p></div></div>`
    :`<button type="button" class="card row g16 fotocard" data-a="fotot"><span class="gem sm">${GESTOS[hash(k+'g')%GESTOS.length][0]}</span><span style="flex:1;text-align:left"><b style="display:block">Registrar com foto · +${XP.foto} XP</b><span class="sm mu">Abre a câmera e sorteia um gesto na hora. Opcional.</span></span>${ic('chev','#555',18)}</button>`;
  return h.replace('<div class="col"><b class="sm">Como foi o treino?</b>',card+'<div class="col"><b class="sm">Como foi o treino?</b>')};

/* ================= exercício de um lado por vez: troca de lado guiada =================
   Regra: todo exercício unilateral é feito inteiro de um lado (direito), depois o app
   para tudo, mostra "Troque de lado" em tela cheia, e o tempo/as reps recomeçam do outro lado.
   Vale para exercícios por tempo e por repetição, em todas as séries. */
const UNI=/búlgaro|unilateral|Prancha lateral|Bird dog|Equilíbrio em um pé/i;
const SIDES=['direito','esquerdo'];
function fixSide(x){if(x&&typeof x==='object'&&x.k)x.side=/por lado/i.test(x.cue||'')||UNI.test(x.n||'');return x}
{const b=build;build=function(k,o){const p=b(k,o);(p&&p.items||[]).forEach(fixSide);return p}}
{const e=easier;easier=function(x){return fixSide(e(x))}}
const swapSvg=(z,c)=>`<svg viewBox="0 0 48 48" width="${z}" height="${z}" aria-hidden="true"><g fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17h28l-8-8"/><path d="M39 31H11l8 8"/></g></svg>`;
const sidePills=sd=>`<div class="sides" aria-label="Um lado por vez: agora o lado ${SIDES[sd]}">${SIDES.map((s,i)=>`<span class="${i===sd?'on':i<sd?'ok':''}">${i<sd?ic('check','#A0A0A5',14):'<i></i>'}Lado ${s}</span>`).join(`<b>${swapSvg(16,'#6a6a6e')}</b>`)}</div>`;

function pSwap(){const P=PLAY,x=curX();if(!P||!x)return;const timed=x.k==='t',auto=S.auto!==false;
  P.side=1;P._side=1;P.run=false;P.prep=0;if(timed)P.left=x.v;
  P.swap=1;P.swapEnd=(auto||!timed)?Date.now()+(timed?5000:4000):0;P._sws=0;
  sfx('swap');try{navigator.vibrate?.([140,90,140])}catch(e){}render()}
function swapEnd(start){const P=PLAY;if(!P)return;const x=curX();P.swap=0;P.swapEnd=0;
  if(start&&x&&x.k==='t')return startTimer();render()}
ACT.swgo=()=>swapEnd(true);
// repetições: o 1º toque fecha o lado direito e chama a troca; o 2º fecha a série
ACT.pset=()=>{const P=PLAY,x=curX();if(x&&x.side&&!P.side)return pSwap();pSetDone()};
{const f=ACT.pskip;ACT.pskip=(...a)=>{if(PLAY){PLAY.side=0;PLAY.swap=0;PLAY.swapEnd=0}return f(...a)}}
{const f=pNext;pNext=function(s){if(PLAY){PLAY.swap=0;PLAY.swapEnd=0}return f(s)}}
setInterval(()=>{if(U.scr!=='play'||!PLAY||!PLAY.swap||!PLAY.swapEnd)return;const P=PLAY,s=Math.ceil((P.swapEnd-Date.now())/1000);
  if(s<=0){const x=curX();if(x&&x.k!=='t')sfx('rest');return swapEnd(true)}
  const e=document.getElementById('swn');if(e)e.textContent=s;if(s<=3&&s!==P._sws){P._sws=s;sfx('tick')}},200);

{const _p=R.play;R.play=p=>{const P=PLAY;if(P&&!P._fs){P._fs=1;P.items.forEach(fixSide)}
  const x=curX();let h=_p(p);if(!x||!x.side)return h;
  const sd=P.side?1:0,timed=x.k==='t';
  h=h.replace(/<div class="frames/,()=>sidePills(sd)+'<div class="frames'+(sd?' mir':''));
  if(timed)h=h.replace(/(data-a="ptimer">)Iniciar[^<]*/,`$1Iniciar lado ${SIDES[sd]}`);
  else h=h.replace(/(data-a="pset">[^]*?)([^<>]*)(<\/button>)/,(m,a,b,c)=>a+`Lado ${SIDES[sd]} feito`+c);
  if(P.swap){const cd=!!P.swapEnd,s=cd?Math.max(1,Math.ceil((P.swapEnd-Date.now())/1000)):0;
    h+=`<div class="swap" role="alertdialog" aria-live="assertive" aria-label="Troque de lado">
      <div class="swico">${swapSvg(72,'#D4FA85')}</div>
      <div class="col" style="gap:8px;align-items:center"><span class="lbl" style="color:var(--ac)">${esc(x.n)}</span><h1>Troque de lado</h1>
      <p class="mu">${timed?`Mesma posição, agora do lado esquerdo. O tempo começa de novo: ${x.v} segundos.`:`Mesmo movimento, agora do lado esquerdo: ${x.v} repetições.`}</p></div>
      ${sidePills(1)}
      ${cd?`<div class="col" style="gap:4px;align-items:center"><span class="n" id="swn">${s}</span><small class="xs mu">${timed?'o tempo começa sozinho':'segundos para trocar'}</small></div>`:''}
      <button class="btn big" type="button" data-a="swgo">${timed?(cd?'Começar já':'Começar lado esquerdo'):'Pronto, troquei'}</button>
    </div>`}
  return h}}
try{Object.defineProperty(window.__g,'P',{get(){return PLAY}})}catch(e){}
/* ================= acompanhamento de saúde =================
   - linha de base no cadastro (disposição, fôlego, quanto se exercita)
   - check-up da semana (1 min) e avaliação do mês (a cada 4 semanas)
   - alertas: dor nova, dor que piorou, dor que não melhora depois de 15 dias treinando,
     dor forte, parada por dor no mesmo exercício, sinais no peito/tontura
   - o treino fica cauteloso na região do alerta por 14 dias
   - tudo fica guardado para o levantamento semanal da beta (nada aparece na liga)
   Regras: claude/ACOMPANHAMENTO-BETA.md */
function healthData(){if(!S.health)S.health={base:null,weekly:[],monthly:[],alerts:[],flags:[],painEv:[],asked:{}};const h=S.health;['weekly','monthly','alerts','flags','painEv'].forEach(x=>h[x]=h[x]||[]);h.asked=h.asked||{};return h}
function healthFlags(k){return((S.health&&S.health.flags)||[]).filter(f=>f.until>=k).map(f=>({r:f.r,lv:f.lv,when:'mov',tmp:1}))}
ACT.obb=(f,v)=>{OB.a[f]=v;obR();if(obOk('base'))setTimeout(()=>{if(U.scr==='ob'&&OB.steps()[OB.st]==='base')ACT.ob('next')},380)};
const LVN={leve:1,moderada:2,forte:3};
const MVREG={legs:'joelho',hinge:'coluna',push:'ombro',dip:'ombro',pull:'ombro',core:'coluna',calf:'tornozelo',bal:'tornozelo',bird:'coluna'};
const ALTXT={
  nova:r=>['Dor nova '+noReg(r),`Você começou a sentir dor ${noReg(r)} depois que começou a treinar. Isso merece a avaliação de um médico ou fisioterapeuta.`],
  piorou:r=>['A dor '+noReg(r)+' piorou',`Sua dor ${noReg(r)} aumentou. Pare os exercícios que doem e procure um médico ou fisioterapeuta o quanto antes.`],
  persiste:r=>['A dor '+noReg(r)+' não melhora',`Faz mais de duas semanas que você treina com frequência e a dor ${noReg(r)} continua. Vale procurar um médico ou fisioterapeuta para entender a causa.`],
  forte:r=>['Dor forte '+noReg(r),`Dor forte é sinal para parar e ser avaliado. Procure um médico ou fisioterapeuta antes de voltar a treinar essa região.`],
  parou:r=>['Você parou por dor de novo',`Nas últimas duas semanas você parou exercícios por dor ${noReg(r)} mais de uma vez. Procure um médico ou fisioterapeuta para avaliar.`],
  peito:()=>['Pare e procure um médico',`Dor no peito, tontura, desmaio ou falta de ar fora do normal precisam de avaliação médica antes de continuar treinando. O Ginga ligou o modo cuidado.`]};
function addAlert(type,r,why){const H=healthData(),k=tk(),lim=dk(addD(today(),-14));
  if(H.alerts.some(a=>a.type===type&&a.r===r&&a.k>=lim))return null;
  const id='a'+Date.now().toString(36)+H.alerts.length;H.alerts.push({id,type,r,k,why,seen:false,ack:null});
  if(r)H.flags.push({r,lv:type==='forte'||type==='piorou'?'forte':'moderada',until:dk(addD(today(),14)),from:id});
  if(type==='peito'&&S.profile){S.profile.medical=true;S.profile.health=S.profile.health||{}}
  S.pending.unshift({t:'alerta',id});S.plans[k]&&!S.days[k]&&delete S.plans[k];return id}
// avalia as regras depois de cada check-in, check-up ou parada por dor
function evalHealth(){if(!S.profile||!S.start)return;const H=healthData(),k=tk(),base=new Set(((H.base&&H.base.pains)||S.profile.pains||[]).map(x=>x.r)),baseLv=Object.fromEntries((S.profile.pains||[]).map(x=>[x.r,LVN[x.lv]||1]));
  const last=n=>[...Array(n)].map((_,i)=>dk(addD(today(),-i))).filter(z=>z>=S.start);
  const ck14=last(14).map(z=>S.checkins[z]).filter(Boolean),reg=new Set();ck14.forEach(c=>(c.pains||[]).forEach(p=>reg.add(p.r)));H.weekly.slice(-2).forEach(w=>(w.dores||[]).forEach(d=>reg.add(d.r)));
  for(const r of reg){
    const days=ck14.filter(c=>(c.pains||[]).some(p=>p.r===r)),lvNow=Math.max(0,...days.map(c=>LVN[(c.pains.find(p=>p.r===r)||{}).lv]||0)),wk=H.weekly.slice(-2).map(w=>(w.dores||[]).find(d=>d.r===r));
    if(days.some(c=>(c.pains.find(p=>p.r===r)||{}).lv==='forte')||wk.some(d=>d&&d.lv==='forte'))addAlert('forte',r,'dor forte informada');
    else if(wk.some(d=>d&&d.tr==='pior')||(baseLv[r]&&lvNow>baseLv[r]&&days.length>=2))addAlert('piorou',r,'dor aumentou');
    else if(!base.has(r)&&(days.length>=3||(wk[0]&&wk[1])))addAlert('nova',r,'dor que não existia no cadastro');
    else if(dayN(k)>=15){const tr=last(14).filter(z=>isTrain(z)),dn=tr.filter(z=>S.days[z]&&['train','exp'].includes(S.days[z].type)).length;
      if(tr.length&&dn/tr.length>=.6&&(days.length>=Math.max(3,ck14.length/2)||(wk[1]&&['igual','pior'].includes(wk[1].tr))))addAlert('persiste',r,'dor continua depois de 15 dias treinando')}}
  const pe=H.painEv.filter(e=>e.k>=dk(addD(today(),-14))),byR={};pe.forEach(e=>{const r=e.r||'geral';byR[r]=(byR[r]||0)+1});
  for(const[r,n]of Object.entries(byR))if(n>=2)addAlert('parou',r==='geral'?null:r,'parou exercícios por dor');
  save()}
// parada por dor no meio do treino
{const f=ACT.ppain;ACT.ppain=(...a)=>{try{const x=curX();if(x&&!(PLAY&&PLAY.extra)){healthData().painEv.push({k:tk(),n:x.n,mv:x.mv||x.p,r:MVREG[x.mv]||null})}}catch(e){}const r=f(...a);try{evalHealth()}catch(e){}return r}}
// check-in diário com dor
{const f=ACT.libera;if(f)ACT.libera=(...a)=>{const r=f(...a);try{evalHealth()}catch(e){}return r}}
{const f=ACT.ckgo;if(f)ACT.ckgo=(...a)=>{const r=f(...a);try{evalHealth()}catch(e){}return r}}

/* ---------- check-up da semana e avaliação do mês ---------- */
function healthWeek(){if(!S.profile||!S.start)return;const H=healthData(),w=weekNo(tk())-1;if(w<1)return;
  if(H.weekly.some(x=>x.w===w)||H.asked[w])return;H.asked[w]=1;S.pending.push({t:'checkup',w,m:w%4===0?1:0})}
const cuDue=()=>{const H=healthData(),w=weekNo(tk())-1;return w>=1&&!H.weekly.some(x=>x.w===w)?{w,m:w%4===0?1:0}:null};
function healthBans(){if(!S.profile||!S.start)return[];const H=healthData(),lim=dk(addD(today(),-14)),out=[];
  const a=H.alerts.filter(z=>!z.ack&&z.k>=lim).pop();if(a){const[t]=ALTXT[a.type](a.r);out.push([.5,`<button type="button" class="ban care" data-a="alver:${a.id}">${ic('heart','#FF7A90',32)}<div><b>${esc(t)}</b><span>Toque para ver o que fazer.</span></div></button>`])}
  const d=cuDue();if(d)out.push([3.5,`<button type="button" class="ban" style="border-color:#8FD3FF" data-a="cugo">${ic('heart','#8FD3FF',32)}<div><b>${d.m?'Avaliação do mês':'Check-up da semana'} · ${d.m?2:1} min</b><span>Como seu corpo está respondendo? +${d.m?20:10} XP</span></div></button>`]);return out}
ACT.cugo=()=>{const d=cuDue();if(!d)return toast('Check-up em dia. O próximo abre na semana que vem.');go('checkup',{w:d.w,m:d.m,a:{}})};
const CUQ={disp:['Como foi sua disposição nesta semana?',[['1','Zerada'],['2','Baixa'],['3','Ok'],['4','Boa'],['5','A mil']]],
  fol:['E o fôlego, comparado com a semana passada?',[['melhor','Melhor'],['igual','Igual'],['pior','Pior']]],
  dor:['Sentiu alguma dor nesta semana?',[['n','Não'],['s','Sim']]],
  peito:['Sentiu dor no peito, tontura, desmaio ou falta de ar fora do normal?',[['n','Não'],['s','Sim']]],
  carga:['Os treinos desta semana estavam:',[['leve','Leves demais'],['ok','No ponto'],['pesado','Pesados']]],
  cdisp:['Comparado com quando você começou, sua disposição está:',[['muito','Muito melhor'],['melhor','Melhor'],['igual','Igual'],['pior','Pior']]],
  cfol:['E o fôlego, comparado com o começo?',[['muito','Muito melhor'],['melhor','Melhor'],['igual','Igual'],['pior','Pior']]],
  cdor:['E as dores, comparado com o começo?',[['nunca','Não tinha e não tenho'],['sumiu','Sumiram'],['menos','Diminuíram'],['igual','Iguais'],['mais','Aumentaram'],['nova','Não tinha e agora tenho']]],
  obj:['O que você mais quer com o Ginga hoje?',[['mexer','Me mexer mais'],['disp','Mais disposição'],['folego','Mais fôlego'],['forca','Mais força'],['flex','Mais flexibilidade'],['gordura','Perder gordura'],['hard','Ganhar muita massa ou performance']]]};
R.checkup=p=>{const a=p.a||{},m=p.m,keys=['disp','fol','dor',...(a.dor==='s'?['_regs']:[]),'peito','carga',...(m?['cdisp','cfol','cdor','obj','_nps']:[])];
  const q=key=>{if(key==='_regs')return`<div class="card"><b style="font-size:14px">Onde doeu? Toque em cada lugar.</b><div class="pills">${REG.map(([r,l])=>`<button type="button" class="pill ${a.regs&&a.regs[r]?'on hot':''}" data-a="cureg:${r}">${l}</button>`).join('')}</div>
      ${Object.entries(a.regs||{}).map(([r,v])=>`<div class="col" style="gap:8px;padding-top:8px;border-top:1px solid var(--ln)"><b class="sm" style="color:var(--fire)">${REGN[r]}</b><div class="pills">${LVP.map(([x,l])=>`<button type="button" class="pill ${v.lv===x?'on hot':''}" data-a="culv:${r}:${x}">${l}</button>`).join('')}</div><span class="xs mu">Comparado com antes</span><div class="pills">${[['nova','É nova'],['melhor','Melhorou'],['igual','Igual'],['pior','Piorou']].map(([x,l])=>`<button type="button" class="pill ${v.tr===x?'on hot':''}" data-a="cutr:${r}:${x}">${l}</button>`).join('')}</div></div>`).join('')}</div>`;
    if(key==='_nps')return`<div class="card"><b style="font-size:14px">De 0 a 10, quanto você indicaria o Ginga para um amigo?</b><div class="pills">${[...Array(11)].map((_,i)=>`<button type="button" class="pill ${a.nps===i?'on':''}" style="min-width:40px" data-a="cunps:${i}">${i}</button>`).join('')}</div></div>`;
    const[t,o]=CUQ[key];return`<div class="card"><b style="font-size:14px">${t}</b><div class="pills">${o.map(([v,l])=>`<button type="button" class="pill ${a[key]===v?'on':''} ${(key==='peito'||key==='dor')&&v==='s'&&a[key]==='s'?'hot':''}" data-a="cu:${key}:${v}">${l}</button>`).join('')}</div>${key==='obj'&&a.obj==='hard'?`<p class="xs" style="color:var(--fire);margin:0">O Ginga leva você do sedentarismo até a porta de entrada do treino mais pesado. Para ganhar muita massa ou performance, o caminho certo é um profissional de educação física. Você pode seguir aqui para manter o corpo em movimento.</p>`:''}</div>`};
  const ok=cuOk(p);
  return`<div class="full"><div class="row sb"><button type="button" class="iconbtn" aria-label="Voltar" data-a="back">${ic('back','#F5F5F7',22)}</button><span class="sm mu">${m?'Avaliação do mês':'Check-up da semana'}</span><span class="chip" style="color:var(--ac)">${ic('bolt','#D4FA85',14)}+${m?20:10}</span></div>
  <span class="lbl" style="color:var(--ice)">Semana ${p.w}${m?' · como você está desde o começo':''}</span><h1 style="font-size:28px">Como seu corpo respondeu?</h1><p class="sm mu" style="margin:0">Leva ${m?'2 minutos':'1 minuto'}. As respostas ajustam seus treinos e ajudam a gente a saber se o Ginga está fazendo bem.</p>
  ${keys.map(q).join('')}
  <div class="card"><b style="font-size:14px">${m?'O que podemos melhorar no Ginga?':'Quer contar algo para a gente?'} <span class="xs mu">(opcional)</span></b><textarea id="cuTxt" maxlength="400" rows="3" style="width:100%;background:#151515;color:var(--ink);border:1px solid var(--ln);border-radius:12px;padding:12px;font:15px Inter,sans-serif;resize:vertical">${esc(a.txt||'')}</textarea></div>
  <button class="btn" type="button" data-a="cusend" ${ok?'':'disabled'}>Enviar respostas</button>${ok?'':'<p class="xs mu" style="text-align:center;margin:0">Responda as perguntas acima para enviar.</p>'}<button type="button" class="link" style="align-self:center" data-a="cudepois">Responder depois</button></div>`};
ACT.cudepois=()=>{toast('Tudo bem. O check-up fica na tela inicial até o fim da semana.');goHome()};
R.checkup_after=()=>{const t=$('#cuTxt');if(t)t.addEventListener('input',()=>{U.p.a.txt=t.value})};
function cuOk(p){const a=p.a||{};const need=['disp','fol','dor','peito','carga',...(p.m?['cdisp','cfol','cdor','obj']:[])];if(!need.every(x=>a[x]))return false;if(p.m&&a.nps==null)return false;
  if(a.dor==='s'){const R0=Object.values(a.regs||{});if(!R0.length||!R0.every(v=>v.lv&&v.tr))return false}return true}
const cuR=()=>{const y=scrollY;render();scrollTo(0,y)};
ACT.cu=(k2,v)=>{U.p.a[k2]=v;if(k2==='dor'&&v==='n')U.p.a.regs={};cuR()};
ACT.cureg=r=>{const a=U.p.a;a.regs=a.regs||{};if(a.regs[r])delete a.regs[r];else a.regs[r]={};cuR()};
ACT.culv=(r,v)=>{U.p.a.regs[r].lv=v;cuR()};ACT.cutr=(r,v)=>{U.p.a.regs[r].tr=v;cuR()};ACT.cunps=v=>{U.p.a.nps=+v;cuR()};
ACT.cusend=()=>{const p=U.p,a=p.a;if(!cuOk(p))return;const H=healthData(),k=tk();
  const rec={w:p.w,k,disp:+a.disp,fol:a.fol,dores:Object.entries(a.regs||{}).map(([r,v])=>({r,lv:v.lv,tr:v.tr})),peito:a.peito==='s',carga:a.carga,txt:(a.txt||'').slice(0,400)};
  H.weekly=H.weekly.filter(x=>x.w!==p.w);H.weekly.push(rec);
  if(p.m){H.monthly=H.monthly.filter(x=>x.w!==p.w);H.monthly.push({w:p.w,k,cdisp:a.cdisp,cfol:a.cfol,cdor:a.cdor,obj:a.obj,nps:a.nps,txt:rec.txt})}
  addXp(p.m?20:10,false);
  // carga da semana ajusta a força com cuidado
  if(!careOf(S.profile)){if(a.carga==='pesado')MAINMV.forEach(m=>stepMv(m,-1));else if(a.carga==='leve')MAINMV.forEach(m=>stepMv(m,1))}
  if(rec.peito)addAlert('peito',null,'sinais no peito, tontura ou falta de ar');
  // dor moderada ou forte na semana: treino mais leve nessa região por 7 dias, mesmo sem alerta
  rec.dores.filter(d=>d.lv!=='leve').forEach(d=>H.flags.push({r:d.r,lv:d.lv,until:dk(addD(today(),7)),from:'semana'}));
  if(!S.days[k])delete S.plans[k];
  evalHealth();save();
  const al=H.alerts.filter(x=>x.k===k&&!x.seen);root('checkupok',{m:p.m,al:al.map(x=>x.id),carga:a.carga,obj:a.obj})};
R.checkupok=p=>`<div class="full" style="text-align:center;justify-items:center"><div class="grow"></div><div style="display:flex;justify-content:center">${ic(p.al.length?'heart':'check',p.al.length?'#FF7A90':'#D4FA85',80)}</div>
  <h1>${p.al.length?'Obrigado. Uma coisa importante:':'Valeu! Respostas guardadas.'}</h1>
  ${p.al.length?p.al.map(id=>{const a=healthData().alerts.find(z=>z.id===id);const[t,d]=ALTXT[a.type](a.r);return`<div class="card" style="text-align:left;background:#2b1a1f;border-color:#5a2a35"><b style="color:#FF7A90">${esc(t)}</b><p class="sm mu" style="margin:0">${esc(d)}</p><p class="xs" style="margin:0;color:var(--ink)">${a.r?'Até lá, o treino fica mais leve nessa região por 2 semanas.':'Até lá, o Ginga mantém o treino leve.'}</p></div>`}).join(''):`<p class="mu">+${p.m?20:10} XP. ${p.carga==='pesado'?'Os próximos treinos de força ficam um pouco mais leves.':p.carga==='leve'?'Os próximos treinos de força ficam um pouco mais desafiadores.':'Seu treino segue no ritmo certo.'}</p>`}
  <div class="grow"></div><button class="btn" type="button" data-a="cufim">Continuar</button></div>`;
ACT.cufim=()=>{const p=U.p;(p.al||[]).forEach(id=>{const a=healthData().alerts.find(z=>z.id===id);if(a){a.seen=true;a.ack=a.ack||'ok';a.ackK=tk()}});S.pending=S.pending.filter(x=>!(x.t==='alerta'&&(p.al||[]).includes(x.id)));save();goHome()};

/* ---------- alerta de saúde ---------- */
R.alerta=p=>{const a=healthData().alerts.find(z=>z.id===p.id);if(!a)return R.home();const[t,d]=ALTXT[a.type](a.r);a.seen=true;save();
  return`<div class="full"><div class="grow"></div><div class="col" style="text-align:center;justify-items:center"><div style="display:flex;justify-content:center">${ic('heart','#FF7A90',80)}</div><span class="lbl" style="color:#FF7A90">Cuidado com o corpo</span><h1>${esc(t)}</h1><p class="mu">${esc(d)}</p></div>
  <div class="card col" style="gap:8px"><b>O que fazer agora</b><p class="sm mu" style="margin:0">1. Evite os movimentos que doem.</p><p class="sm mu" style="margin:0">2. Procure um médico ou fisioterapeuta.</p><p class="sm mu" style="margin:0">3. ${a.r?`Até lá, o Ginga deixa o treino mais leve para ${a.r==='coluna'?'a coluna':'essa região'} por 2 semanas.`:'Até lá, o Ginga mantém o modo cuidado: treino leve.'}</p></div>
  <p class="xs mu" style="text-align:center">O Ginga ajuda você a se mexer, mas não substitui uma avaliação profissional.</p>
  <div class="grow"></div><div class="col"><button class="btn" type="button" data-a="alok:${a.id}:ok">Entendi</button><button class="btn ghost" type="button" data-a="alok:${a.id}:prof">Já procurei um profissional</button></div></div>`};
ACT.alok=(id,v)=>{const a=healthData().alerts.find(z=>z.id===id);if(a){a.ack=v;a.ackK=tk()}S.pending=S.pending.filter(x=>!(x.t==='alerta'&&x.id===id));HOMEBANS=HOMEBANS.filter(h=>!h.includes(`alver:${id}`));save();if(v==='prof')toast('Anotado. Siga as orientações do profissional.');goHome()};
ACT.alver=id=>go('alerta',{id});
// Perfil: seção Saúde
function saudeCard(){const H=healthData(),d=cuDue(),lim=dk(addD(today(),-30)),al=H.alerts.filter(a=>a.k>=lim).slice(-3).reverse();
  return`<section class="col16"><div class="row sb"><h2>Saúde</h2><span class="xs mu">só você e a equipe do Ginga veem</span></div><div class="card col" style="gap:12px">
  ${al.length?al.map(a=>{const[t]=ALTXT[a.type](a.r);return`<button type="button" class="row g16" style="background:none;border:0;color:inherit;text-align:left;padding:0" data-a="alver:${a.id}">${ic('heart','#FF7A90',24)}<div style="flex:1"><b class="sm">${esc(t)}</b><p class="xs mu" style="margin:0">${a.ack==='prof'?'Você já procurou um profissional.':'Recomendamos procurar um médico ou fisioterapeuta.'}</p></div></button>`}).join(''):`<p class="sm mu" style="margin:0">Nenhum alerta nos últimos 30 dias.</p>`}
  <div class="row sb"><span class="sm">${d?`${d.m?'Avaliação do mês':'Check-up da semana'} esperando você`:`Próximo check-up: semana ${weekNo(tk())}`}</span>${d?`<button type="button" class="sec" data-a="cugo">Responder</button>`:''}</div></div></section>`}

/* ---------- dados da pesquisa da beta ----------
   Cada pessoa grava um resumo em pesquisa/{id}. As regras do banco deixam só a própria pessoa
   e quem administra o app lerem. Nada disso aparece na liga. */
// uma linha por semana para o relatório (mesmas colunas da tabela research_snapshots)
function pesquisaSemanas(){if(!S.start)return[];const H=healthData(),W=weekNo(tk()),out=[];
  for(let w=1;w<=W;w++){const ks=[...Array(7)].map((_,i)=>dk(addD(parse(S.start),(w-1)*7+i))).filter(k=>k<=tk());const pl=ks.filter(k=>isTrain(k)),fe=pl.filter(k=>S.days[k]&&['train','exp'].includes(S.days[k].type)).length;
    const cu=H.weekly.find(x=>x.w===w)||null,mo=H.monthly.find(x=>x.w===w)||null;
    out.push({semana:w,fase:phaseOf(ks[0]||tk()).name,treinos_planejados:pl.length,treinos_feitos:fe,expressos:ks.filter(k=>S.days[k]&&S.days[k].type==='exp').length,ja_me_mexi:ks.filter(k=>S.days[k]&&S.days[k].type==='rec').length,
      paradas_por_dor:H.painEv.filter(e=>ks.includes(e.k)).length,checkins_com_dor:ks.filter(k=>((S.checkins[k]||{}).pains||[]).length).length,checkup:cu,mensal:mo,alertas:H.alerts.filter(a=>ks.includes(a.k)).map(a=>({tipo:a.type,regiao:a.r,visto:a.ack||null}))})}
  return out}
function pesquisaDoc(){const P=S.profile||{};return{v:1,nome:P.name||'',inicio:S.start,perfil:{idade:P.age,sexo:P.sex,altura:P.height,peso:P.weight,pesos:P.weights,nivel:P.level,dias:P.days,tempo:P.time,objetivos:P.goals,lugares:P.places,equipamentos:P.equip,dores:P.pains,saude:P.health,cuidado:careOf(P)},
  dias:S.days,checkins:Object.fromEntries(Object.entries(S.checkins||{}).map(([k,c])=>[k,{e:c.energy,c:c.cans,d:(c.pains||[]).map(p=>[p.r,p.lv]),ch:!!c.rain}])),log:(S.log||[]).slice(0,120),
  saude:S.health||null,semanas:pesquisaSemanas(),progresso:S.adj,sequencia:S.streak,recorde:S.best,treinos:S.sessions,extras:S.extras,xp:S.xp,conquistas:Object.keys(S.conq||{}).length,formatura:S.formatura||null}}
{const f=pushDb;pushDb=async function(){await f();try{if(db&&uid&&S.profile){await db.doc(`pesquisa/${uid}`).set({json:JSON.stringify(pesquisaDoc()),at:S.at})}}catch(e){}}}
/* ================= v0.6: jornada, progressão automática, retomar treino, voltar do celular ================= */
// fase da jornada no Perfil
function jornadaCard(){if(!S.profile||!S.start)return'';const ph=phaseOf(tk()),wIn=((ph.w-1)%4)+1,lv0=careOf(S.profile)?0:Math.max(0,['ini','int','ava'].indexOf(S.profile.level));
  const mv=['push','pull','legs','hinge','core'],NM={push:'Empurrar',pull:'Puxar',legs:'Pernas',hinge:'Quadril e glúteos',core:'Core'};
  const bars=mv.map(m=>{const A=S.adj[m]||{},l=Math.max(0,Math.min(3,lv0+(A.l||0))),r=Math.max(0,Math.min(2,A.r||0)),pct=Math.round((l*3+r)/11*100);return`<div class="row sb xs"><span>${NM[m]}</span><span class="mu">nível ${l+1} de 4</span></div><div class="bar"><i style="width:${Math.max(4,pct)}%;background:var(--ac)"></i></div>`}).join('');
  return`<section class="col16"><div class="row sb"><h2>Sua jornada</h2><span class="sm mu">semana ${ph.w}</span></div><div class="card col" style="gap:8px">
    <b>Fase ${ph.f} de 4 · ${ph.name}</b><p class="xs mu" style="margin:0">${['','Corpo aprendendo os movimentos, com poucas séries.','Mais séries: o corpo começa a ganhar força.','Movimentos mais desafiadores, quando o corpo pede.','Você está na porta de entrada: manter, variar e cuidar.'][ph.f]}${ph.leve?' Esta é uma semana leve.':` Semana ${wIn} de 4${ph.f<4?' desta fase':''}.`}</p>
    ${bars}<p class="xs mu" style="margin:0">Os movimentos sobem aos poucos: quando você responde "Fácil demais" e a cada 2 semanas de treino em dia, sem dor.</p></div></section>`}
// a cada 2 semanas com 75% dos treinos feitos, sem "Puxado", sem dor e sem alerta: +2 repetições (ou um nível)
function autoProg(){if(!S.profile||!S.start||careOf(S.profile))return;const w=weekNo(tk());if(w<3)return;if(!S.autoW)S.autoW=1;if(w-S.autoW<2)return;S.autoW=w;
  const ks=[...Array(14)].map((_,i)=>dk(addD(today(),-1-i))).filter(k=>k>=S.start);const plan=ks.filter(k=>isTrain(k)).length,done=ks.filter(k=>isTrain(k)&&S.days[k]&&['train','exp'].includes(S.days[k].type)).length;
  const puxado=S.log.some(l=>ks.includes(l.k)&&l.how==='puxado'),dor=ks.some(k=>((S.checkins[k]||{}).pains||[]).length),al=((S.health||{}).alerts||[]).some(a=>ks.includes(a.k));
  if(!plan||done/plan<.75||puxado||dor||al||phaseOf(tk()).leve)return;let up=0;for(const m of MAINMV)up+=stepMv(m,1);if(up)S.levelUps++;
  S.pending.push({t:'toast',m:up?'Seu corpo evoluiu: um movimento subiu de nível.':'Seu corpo evoluiu: +2 repetições nos treinos de força.'});checkFormatura()}
// porta de entrada: todos os movimentos principais no nível mais alto
function checkFormatura(){if(S.formatura||!S.profile)return;const lv0=careOf(S.profile)?0:Math.max(0,['ini','int','ava'].indexOf(S.profile.level));
  if(['push','pull','legs','hinge','core'].every(m=>lv0+((S.adj[m]||{}).l||0)>=3&&((S.adj[m]||{}).r||0)>=2)){S.formatura=tk();S.pending.push({t:'formatura'});save()}}
R.formatura=()=>`<div class="full" style="text-align:center;justify-items:center"><div class="grow"></div><div style="display:flex;justify-content:center">${ic('medal','#F5C84B',96)}</div><span class="lbl" style="color:var(--gold)">Você chegou à porta de entrada</span><h1>Do sofá ao atleta funcional.</h1>
  <p class="mu" style="max-width:320px">Você domina os movimentos mais difíceis do Ginga. O app continua aqui para você se manter em movimento: variar, cuidar das articulações e não parar.</p>
  <p class="sm mu" style="max-width:320px">Quer ir além, como ganhar muita massa ou treinar para competir? Esse é o momento de procurar um profissional de educação física: ele monta um plano só seu.</p>
  <div class="grow"></div><button class="btn" type="button" data-a="flow">Continuar</button></div>`;
{const f=catchUp;catchUp=function(){f();try{autoProg();if(typeof healthWeek==='function')healthWeek()}catch(e){}}}
// retomar o treino: salva o andamento a cada 3 s; a Home oferece continuar de onde parou
setInterval(()=>{if(U.scr==='play'&&PLAY&&!PLAY.extra&&!PLAY.quit){try{const c=JSON.parse(JSON.stringify(PLAY));c.run=false;c.rest=0;c.swap=0;c.swapEnd=0;c.prep=0;c.el=Date.now()-PLAY.t0;S.playSnap={k:PLAY.k,at:Date.now(),P:c};localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}},3000);
const snapOk=()=>{const s=S.playSnap,k=tk();return s&&s.k===k&&!(S.days[k]&&S.days[k].type!=='freeze')&&s.P&&s.P.items&&s.P.items.some(x=>x.st&&x.st!=='todo')};
{const f=finishTreino;finishTreino=function(){if(PLAY&&!PLAY.extra)S.playSnap=null;return f()}}
{const f=ACT.pexit;ACT.pexit=(...a)=>{S.playSnap=null;save();return f(...a)}}
{const f=ACT.pexit2;ACT.pexit2=(...a)=>{S.playSnap=null;save();return f(...a)}}
ACT.resume=()=>{if(!snapOk())return toast('Esse treino não está mais salvo.');PLAY=S.playSnap.P;PLAY.lastAt=Date.now();PLAY.t0=Date.now()-Math.max(0,PLAY.el||0);PLAY.quit=false;const x=curX();if(x&&x.k==='t'&&!PLAY.left)PLAY.left=x.v;try{wake()}catch(e){}root('play')};
ACT.resumeno=()=>{S.playSnap=null;save();render()};
{const _h=R.home;R.home=p=>{let h=_h(p);if(snapOk()){const P0=S.playSnap.P,dn=P0.items.filter(x=>x.st&&x.st!=='todo').length;
  h=h.replace(/<section class="today/,`<div class="ban" style="border-color:var(--ac)">${ic('fire','#D4FA85',32)}<div style="flex:1"><b>Treino pela metade: ${dn} de ${P0.items.length} feitos</b><span>Continue de onde parou. Nada se perdeu.</span><div class="row" style="gap:8px;margin-top:8px"><button type="button" class="btn" style="height:44px;flex:1" data-a="resume">Continuar</button><button type="button" class="sec" data-a="resumeno">Recomeçar</button></div></div></div><section class="today`)}return h}}
// treino expresso: deixa claro o que ele vale
{const f=ACT.express;ACT.express=(...a)=>{toast('Treino expresso: vale meio dia na liga e não conta para o baú da volta.',3600);return f(...a)}}
// botão voltar do celular: volta uma tela (no treino, pergunta antes de sair); na Home, sai do app
function trapHist(){try{if(!history.state||!history.state.ginga)history.pushState({ginga:1},'')}catch(e){}}
window.addEventListener('popstate',()=>{try{
  if(U.scr==='play'&&PLAY){trapHist();if(!PLAY.quit)ACT.pquit();return}
  if(U.scr==='ob'&&typeof ACT.ob==='function'){trapHist();ACT.ob('back');return}
  if(U.stack.length){trapHist();back();return}
  if(U.scr!=='home'&&U.scr!=='splash'&&S.profile&&S.logged){trapHist();goHome();return}}catch(e){}});
{const f=render;render=function(...a){const r=f.apply(this,a);if((U.scr!=='home'&&U.scr!=='splash')||U.stack.length)trapHist();return r}}
try{Object.assign(window.__g,{catchUp:()=>catchUp(),goHome:()=>goHome(),healthBans,nextPending:()=>nextPending(),healthData,evalHealth,cuDue,checkFormatura,autoProg,phaseOf,weekNo,isTrain})}catch(e){}
/* desenhos ajustados à mão no design (Exercícios · início, meio e fim): o app usa estes quadros como estão */
const DRAW={"Trote": ["<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M62 23 L50.07 29.23 L48.17 37.99\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L52 68L40 76\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23Q61 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"63\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L74 58L70 74\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23 L68 34 L78 27.14\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M62 23L60.5 36L60.5 29\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L63 63L55 75\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23Q61 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"63\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L63 63L55 75\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23L60.5 36L60.5 29\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M62 23 L68 34 L79.48 26.73\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L74 58L70 74\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23Q61 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"63\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L52 68L40 76\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23 L49.89 27.95 L46.27 38.39\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>"], "Corrida": ["<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M62 23 L49.93 28.06 L46.27 37.85\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L52 68L40 76\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23Q61 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"63\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L74 58L70 74\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23 L68 34 L78.97 26.73\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M62 23L60.5 36L60.5 29\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L63 63L55 75\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23Q61 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"63\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L63 63L55 75\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23L60.5 36L60.5 29\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M62 23L68 34L74 26\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L74 58L70 74\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23Q61 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"63\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L52 68L40 76\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23 L50.22 26.46 L44.81 35.8\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>"], "Pular corda": ["<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path stroke=\"#ff7a90\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\" d=\"M50,48C36 -16,84 -16,70,48\"></path><path d=\"M34 12Q26 32 35 54\" fill=\"none\" stroke=\"#D4FA85\" stroke-width=\"2.4\" stroke-dasharray=\"4 3\"></path><path d=\"M36.2,57.5L31.4,51.8L37.4,50.6Z\" fill=\"#D4FA85\"></path><path d=\"M60 23L66 38L70 48\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L59 70L59 89\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23Q60 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"60\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L61 70L61 89\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23L54 38L50 48\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><ellipse cx=\"60\" cy=\"90.5\" rx=\"11\" ry=\"1.8\" fill=\"#2a2a2a\"></ellipse><path d=\"M60 15L66 30L70 37\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 43 L60.61 62.17 L47.94 54.06\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 15Q60 29 60 43\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"60\" cy=\"6\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 43 L61 61 L48.83 63.41\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 15L54 30L50 37\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path stroke=\"#ff7a90\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\" d=\"M50,37C38 104,82 104,70,37\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path stroke=\"#ff7a90\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\" opacity=\".55\" d=\"M50,50C38 18,82 18,70,50\"></path><path d=\"M60 25L66 40L70 50\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 52 L67.06 72.14 L53.72 89\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 25Q60 38.5 60 52\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"60\" cy=\"16\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 52 L66.5 72.85 L60.22 89.35\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 25L54 40L50 50\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M84 80Q99 50 85 21\" fill=\"none\" stroke=\"#D4FA85\" stroke-width=\"2.4\" stroke-dasharray=\"4 3\"></path><path d=\"M83.6,18.2L89.9,21.9L84.6,25.1Z\" fill=\"#D4FA85\"></path>"], "Esteira, caminhada": ["<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path stroke=\"#4a4a4f\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M32 93L96 86L90 42M84 42H96\"></path><path d=\"M60 23L64 36L69 46\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L56 70L50 89\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23Q60 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"60\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L66 70L70 89\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23L56 37L52 48\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path stroke=\"#4a4a4f\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M32 93L96 86L90 42M84 42H96\"></path><path d=\"M60 23L60 36.5L60.5 47\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L61 70L60 89\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23Q60 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"60\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L61 70L60 89\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23L60 36.5L60.5 47\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path stroke=\"#4a4a4f\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M32 93L96 86L90 42M84 42H96\"></path><path d=\"M60 23L56 37L52 48\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L66 70L70 89\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23Q60 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"60\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L56 70L50 89\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23L64 36L69 46\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>"], "Esteira, corrida": ["<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M62 23 L51.25 28.94 L48.75 38.58\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L52 68L40 76\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23Q61 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"63\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L74 58L70 74\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23L68 34L74 26\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M62 23L60.5 36L60.5 29\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L63 63L55 75\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23Q61 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"63\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L63 63L55 75\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23L60.5 36L60.5 29\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M62 23 L68 34 L78.68 26.15\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L74 58L70 74\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23Q61 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"63\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L52 68L40 76\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M62 23 L50.37 29.82 L44.81 39.3\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>"], "Peitoral na parede": ["<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><rect x=\"22\" y=\"-8\" width=\"9\" height=\"100\" fill=\"#2e2e32\"></rect><path d=\"M60 23L59 37L58 50\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L59 70L59 89\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23Q60 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"60\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L61 70L61 89\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23L47 23L33 23\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><rect x=\"22\" y=\"-8\" width=\"9\" height=\"100\" fill=\"#2e2e32\"></rect><path d=\"M41 24 L51.33 32.47 L54.2 41.69\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M50 51L56 70L60 89\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M41 24Q44 38 50 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"39.5\" cy=\"15\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M50 51L53 70L55 89\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M41 24L35 31L33 20\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><rect x=\"22\" y=\"-8\" width=\"9\" height=\"100\" fill=\"#2e2e32\"></rect><path d=\"M63 24L70 36L72 48\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L59 70L59 89\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M63 24Q62.5 38.5 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"64\" cy=\"15\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L61 70L61 89\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M63 24L49 23L33 23\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>"], "Quadríceps": ["<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M60 23L59 37L58 50\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L59 70L59 89\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23Q60 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"60\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51L61 70L61 89\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23L61 37L62 50\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M60 23L59 37L58 50\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L59 70L59 89\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23Q60 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"60\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51 L61 70 L41.43 77.93\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23L58 38.5L58 53\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path>", "<path d=\"M0 91.5H120\" stroke=\"#333\" stroke-width=\"1.5\"></path><path d=\"M60 23L59 37L58 50\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 51L59 70L59 89\" fill=\"none\" stroke=\"#7d7d84\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23Q60 37 60 51\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"7\" stroke-linecap=\"round\"></path><circle cx=\"60\" cy=\"14\" r=\"6.4\" fill=\"#EDEDF0\"></circle><path d=\"M60 51 L61 70 L47.86 59.41\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M60 23 L46.52 36.93 L45.96 54.39\" fill=\"none\" stroke=\"#EDEDF0\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><path d=\"M58.949815 89.526914 C45.555255 83.959416 42.493279 75.797653 45.228671 65.484594\" fill=\"none\" stroke=\"#D4FA85\" stroke-width=\"2.4\" stroke-dasharray=\"4 3\"></path><path d=\"M46.948 61.046 L47.788 66.989 L41.998 64.592 Z\" fill=\"#D4FA85\"></path>"]};
const DRAW_ARR=/<path[^>]*(?:stroke|fill)="#D4FA85"[^>]*>(?:<\/path>)?/g;
{const f=figure;figure=function(il,t,opt={}){const d=il&&il.key&&DRAW[il.key];if(!d)return f(il,t,opt);
  const i=t<.25?0:t<.75?1:2;let s=d[i];if(i===2&&!opt.arrow)s=s.replace(DRAW_ARR,'');
  if(opt.col&&opt.col!=='#D4FA85')s=s.split('#D4FA85').join(opt.col);return s}}
try{window.__g.fig=(...a)=>figure(...a)}catch(e){}

/* ================= perfil ================= */
const LV={ini:'Começando',int:'Treino às vezes',ava:'Treino com frequência'};
R.perfil=()=>{
  const P=S.profile,pos=myPos(),z=zoneOf(pos),k=tk();
  const end=today(),st=addD(monday(end),-21);
  const cal=[...Array(28)].map((_,i)=>{const d=dk(addD(st,i));const x=S.days[d];const c=x?(x.type==='freeze'?'freeze':x.type==='rec'?'rec':'done'):d<k&&d>=S.start&&isTrain(d)?'missed':'';return`<i class="${c} ${d===k?'today':''}" title="${d}"></i>`}).join('');
  const mx=Math.max(1,...ORDER.map(q=>S.pmin[q]||0));
  const done=CQ.filter(c=>S.conq[c.id]);const show=[...done.slice(-6),...CQ.filter(c=>!S.conq[c.id]).sort((a,b)=>{const pa=cqProg(a.id),pb=cqProg(b.id);return pb.v/pb.m-pa.v/pa.m})].slice(0,8);
  const pl=Object.entries(P.places).map(([kk,v])=>PLACES.find(x=>x[0]===kk)[1].split(',')[0]+(v==='fds'?' (fim de semana)':'')).join(' · ');
  const row=(icn,t,s2,a,c='#A0A0A5',right='')=>`<button type="button" data-a="${a}">${`<span class="lic">${ic(icn,c,20)}</span>`}<span style="flex:1"><b style="display:block">${t}</b>${s2?`<span class="sm mu">${s2}</span>`:''}</span>${right||ic('chev','#555',18)}</button>`;
  return`<div class="scr">
  <div class="row g16"><span class="av" style="width:72px;height:72px;font-size:32px;background:#D4FA85">${esc(P.name[0].toUpperCase())}</span><div style="flex:1"><h1>${esc(P.name)}</h1><p class="sm mu">Na Liga Cerrado desde a rodada 1</p><span class="chip" style="display:inline-flex;margin-top:8px;background:${z[5]};color:${z[4]}">${ic('shield',z[4],14)}${z[1][0]+z[1].slice(1).toLowerCase()} · ${pos}º</span></div></div>
  <div class="stats">${[['fire','#FF9F43',S.streak,'Dias de sequência',`Recorde: ${S.best} ${plural(S.best,'dia','dias')}`],['bolt','#D4FA85',fmt(S.xp),'XP total',`${fmt(S.weekXp)} nesta rodada`],['lantern','#F5C84B',S.freezes+'/2','Protetores',S.freezes>=2?'Cheio':`Próximo em ${7-S.streak%7} ${plural(7-S.streak%7,'dia','dias')}`],['check','#D4FA85',S.sessions,'Treinos completos',`+ ${S.relCount} ${plural(S.relCount,'relâmpago','relâmpagos')}`]].map(([i,c,v,t,s2])=>`<div class="card">${`<div class="row">${ic(i,c,22)}<span class="H" style="font-size:24px">${v}</span></div>`}<div><b class="sm">${t}</b><p class="xs mu">${s2}</p></div></div>`).join('')}</div>
  ${jornadaCard()}
  ${saudeCard()}
  <section class="col16"><div class="row sb"><h2>Sequência</h2><span class="sm mu">últimas 4 semanas</span></div><div class="card"><div class="cal">${['S','T','Q','Q','S','S','D'].map(d=>`<small>${d}</small>`).join('')}${cal}</div><div class="row xs mu" style="gap:12px;flex-wrap:wrap"><span class="row" style="gap:4px"><i style="width:8px;height:8px;border-radius:2px;background:var(--ac)"></i>Treino</span><span class="row" style="gap:4px"><i style="width:8px;height:8px;border-radius:2px;background:#5b7a2e"></i>Dia leve</span><span class="row" style="gap:4px"><i style="width:8px;height:8px;border-radius:2px;background:var(--ice)"></i>Protetor</span><span class="row" style="gap:4px"><i style="width:8px;height:8px;border-radius:2px;background:#3a2323"></i>Falhou</span></div></div></section>
  <section class="col16"><div class="row sb"><h2>Medalhas do Pódio</h2><span class="sm mu">${S.medals.length}</span></div><div class="row" style="gap:8px">${(S.medals.length?S.medals.slice(-3):[null]).map(m=>m?`<div class="card" style="flex:1;justify-items:center;text-align:center;background:#2a2410;border-color:#5c4d1c">${ic('medal','#F5C84B',40)}<b class="sm">Rodada ${m.rodada}</b><span class="xs mu">${m.pos}º lugar</span></div>`:`<div class="card" style="flex:1;justify-items:center;text-align:center;border-style:dashed">${ic('medal','#333',40)}<b class="sm mu">Rodada ${rodadaN()}</b><span class="xs mu">termine no Pódio</span></div>`).join('')}</div></section>
  <section class="col16"><div class="row sb"><h2>Conquistas</h2><span class="sm" style="color:var(--ac);font-weight:700">${done.length} de ${CQ.length}</span></div><div class="badges">${show.map(c=>{const s=cqState(c.id),pr=cqProg(c.id);return`<button type="button" data-a="cq:${c.id}">${badge(c,64,s)}<b class="xs" style="${s==='done'?'':'color:var(--mu)'};line-height:1.3;min-height:28px">${esc(c.nome)}</b>${s==='done'?`<span class="xs" style="color:var(--ac);font-weight:800">+${c.xp} XP</span>`:`<span class="bar" style="width:56px;height:4px"><i style="width:${pr.v/pr.m*100}%;background:${CCOL[c.g]}"></i></span>`}</button>`}).join('')}</div><button class="btn ghost" type="button" data-a="cqall" style="min-height:48px;font-size:14px">Ver todas as ${CQ.length} conquistas</button></section>
  <section class="col16"><h2>Equilíbrio do corpo</h2><div class="card" style="gap:16px">${ORDER.map(q=>`<div class="col"><div class="row sb"><b class="sm">${PIL[q][0]}</b><span class="sm mu">${Math.round(S.pmin[q]||0)} min</span></div><div class="bar"><i style="width:${(S.pmin[q]||0)/mx*100}%;background:${PILC[q]}"></i></div></div>`).join('')}<p class="xs mu">Minutos feitos em cada pilar desde o começo.</p></div></section>
  <section class="col16"><div class="row sb"><h2>Meu treino</h2><span class="xs mu">muda a partir de hoje</span></div><div class="grp">${row('user','Seu corpo',P.age?`${P.age} anos · ${P.height} cm · ${P.weight} kg${P.weights&&P.weights.length>1?` (antes ${P.weights[P.weights.length-2].kg} kg)`:''}`:'Complete idade, altura e peso','edit:corpo')}${row('target','Objetivo e focos',(P.goals||[]).map(g=>FOCUS.find(f=>f[0]===g)?.[1]).join(' · '),'edit:focos')}${row('clock','Ritmo e rotina',`${LV[P.level]} · ${P.days} dias por semana · ${P.time} min`,'edit:rotina')}${row('pin','Lugares e equipamentos',pl,'edit:lugares')}${row('heart','Dores e saúde',(P.pains||[]).length?P.pains.map(x=>`${REGN[x.r]} (${x.lv})`).join(', ')+(careOf(P)?' · modo cuidado':''):'Sem dores'+(P.medical?' · liberação médica recomendada':''),'edit:dores','#8FD3FF')}${row('heart','Perguntas de saúde',P.medical?'Liberação médica recomendada':'Sem alertas','edit:saude')}</div>
  <div class="card"><b class="sm">Seus movimentos</b>${['push','pull','legs','hinge','core','dip'].map(m=>{const b=careOf(P)?0:Math.max(0,['ini','int','ava'].indexOf(P.level)),i=Math.max(0,Math.min(3,b+(S.adj[m]?.l||0)));return`<div class="row sb sm"><span class="mu">${{push:'Empurrar',pull:'Puxar',legs:'Pernas',hinge:'Quadril',core:'Core',dip:'Tríceps'}[m]}</span><span>${PROG[m][i]} <b style="color:var(--ac);letter-spacing:2px">${'●'.repeat(i+1)}${'○'.repeat(3-i)}</b></span></div>`}).join('')}</div></section>
  <section class="col16"><h2>Conta</h2><div class="grp">${row('user','Nome e apelido',esc(P.name)+' · aparece na liga','edit:nome')}${row('bell','Avisos',S.notif?'Ligados · aparecem dentro do app':'Desligados','notif','#A0A0A5',`<span class="toggle ${S.notif?'on':''}" style="${S.notif?'background:var(--ac)':''}"><i></i></span>`)}${row('phone','Instalar no celular','Adicionar o Ginga à tela inicial','instalar')}</div></section>
  <section class="col16"><h2>Sons</h2><div class="grp"><button type="button" data-a="som" role="switch" aria-checked="${S.sound!==false}"><span class="lic">${ic('bell',S.sound!==false?'#D4FA85':'#666',20)}</span><span style="flex:1;text-align:left"><b style="display:block">Efeitos sonoros</b><span class="sm mu">Cronômetro, conquistas, baú e dia dourado</span></span><span class="sw ${S.sound!==false?'on':''}"><i></i></span></button></div></section><section class="col16"><div class="row sb"><h2>Ajuda</h2><span class="sm mu">beta</span></div><div class="grp"><a href="${bugLink()}" target="_blank" rel="noopener"><span class="lic">${ic('whats','#25D366',20)}</span><span style="flex:1"><b style="display:block">Relatar um bug</b><span class="sm mu">Fale direto com o Gubbio no WhatsApp</span></span>${ic('chev','#555',18)}</a></div></section>
  <div class="grp">${row('logout','Sair da conta','','sair','#FF6B6B')}</div>
  <details class="dev"><summary>Ferramentas de teste</summary><p class="xs mu">Simulam a passagem do tempo para testar sequência, rodada, baú e relâmpago. ${S.offset?`Data simulada: ${today().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'numeric'})}.`:''}</p>
  <div class="g"><button type="button" data-a="dev:day">Avançar 1 dia</button><button type="button" data-a="dev:real">Voltar à data real</button><button type="button" data-a="dev:quick">Completar hoje sem treinar</button><button type="button" data-a="dev:rel">Abrir relâmpago agora</button><button type="button" data-a="dev:relfast">Relâmpago: +10 min</button><button type="button" data-a="dev:week">Fechar a rodada</button></div>
  <button type="button" data-a="apagar" style="color:#FF6B6B">Apagar minha conta e meus dados</button></details>
  <p class="xs mu" style="text-align:center">Ginga · versão ${VERSAO} · regras v1.5</p></div>${nav('perfil')}`;
};
ACT.edit=s=>OB.editSec(s);
ACT.notif=()=>{S.notif=!S.notif;save();const y=scrollY;render();scrollTo(0,y)};
ACT.instalar=()=>go('tpl',{n:/iPhone|iPad|iPod/.test(navigator.userAgent)?'Instalar-iPhone':'Instalar-Android'});
ACT.sair=()=>confirmSheet('Sair da conta?','Seus treinos, XP e sequência ficam guardados. Para voltar, é só entrar de novo.','Sair',()=>{S.logged=false;save();root('entrar')});
ACT.apagar=()=>confirmSheet('Apagar tudo?','Isso apaga sua conta, treinos, XP e conquistas deste aparelho e da nuvem. Não dá para desfazer.','Apagar tudo',()=>{const o=S.offset;try{localStorage.removeItem(KEY)}catch(e){}S=fresh();save();root('tpl',{n:'Apresentacao1'})});
ACT.dev=a=>{
  if(a==='day'){S.offset++;catchUp();toast('Avançou 1 dia: '+today().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'numeric'}));return goHome()}
  if(a==='real'){S.offset=0;catchUp();toast('Data real.');return goHome()}
  if(a==='quick'){const k=tk(),p=planFor(k);PLAY={k,title:p.title,train:p.train,items:p.items.map(x=>({...x,st:'ok',done:x.s})),q:[],sk:{},maxCombo:4,combo:4,t0:Date.now()};finishTreino();return}
  if(a==='rel'){const n=now(),h=n.getHours(),id='f'+Date.now();S.rel.force={id,k:tk(),h,e:Math.min(24,h+3),end:Date.now()+3*36e5};save();return goHome()}
  if(a==='relfast'){if(!S.rel.run)return toast('Nenhum relâmpago em andamento.');S.rel.run.start-=600000;save();return toast('Cronômetro adiantado 10 min.')}
  if(a==='week'){const d=daysLeftWeek();S.offset+=d;catchUp();toast('Rodada fechada.');return goHome()}
};

/* ================= conquistas ================= */
ACT.cqall=()=>go('cqs');
ACT.cq=id=>cqSheet(id);
R.cqs=()=>{const done=CQ.filter(c=>S.conq[c.id]),xp=done.reduce((a,c)=>a+c.xp,0),tot=CQ.reduce((a,c)=>a+c.xp,0);
  const near=CQ.filter(c=>cqState(c.id)==='progress').sort((a,b)=>{const pa=cqProg(a.id),pb=cqProg(b.id);return pb.v/pb.m-pa.v/pa.m}).slice(0,3);
  const f=U.p.f||'all',okF=c=>f==='all'||cqState(c.id)===f;
  return`<div class="scr"><div class="row g16"><button type="button" class="iconbtn" aria-label="Voltar para o perfil" data-a="back">${ic('back','#F5F5F7',22)}</button><h1>Conquistas</h1></div>
  <div class="card row g16" style="padding:24px 16px;background:linear-gradient(160deg,#1f2614,#161616 60%);border-color:#2c3520"><div class="row" style="gap:0">${done.slice(-3).map((c,i)=>`<span style="margin-left:${i?-16:0}px">${badge(c,48,'done')}</span>`).join('')||badge(CQ[0],48,'locked')}</div><div class="col" style="flex:1"><span class="H" style="font-size:28px">${done.length} de ${CQ.length}</span><div class="bar"><i style="width:${done.length/CQ.length*100}%"></i></div><span class="sm mu">${xp} de ${tot} XP em conquistas</span></div></div>
  <div class="row" style="gap:8px;overflow-x:auto" role="tablist">${[['all','Todas'],['done','Conquistadas'],['progress','Em progresso'],['locked','Bloqueadas']].map(([k,l])=>`<button type="button" role="tab" aria-selected="${f===k}" class="pill ${f===k?'on':''}" style="${f===k?'background:var(--ink)':''};flex:none" data-a="cqf:${k}">${l}</button>`).join('')}</div>
  ${near.length&&f==='all'?`<section class="col16"><div class="row sb"><h2>Quase lá</h2><span class="sm mu">as mais perto</span></div><div class="grp">${near.map(c=>{const p=cqProg(c.id);return`<button type="button" data-a="cq:${c.id}"><span>${badge(c,48,'progress')}</span><span style="flex:1;display:grid;gap:8px"><span class="row sb"><b class="sm">${esc(c.nome)}</b><span class="xs mu">+${c.xp} XP</span></span><span class="bar"><i style="width:${p.v/p.m*100}%;background:${CCOL[c.g]}"></i></span><span class="xs mu">${p.v} de ${p.m}</span></span></button>`}).join('')}</div></section>`:''}
  ${CAT.map(g=>{const its=CQ.filter(c=>c.g===g.id&&okF(c));if(!its.length)return'';const d=CQ.filter(c=>c.g===g.id&&S.conq[c.id]).length;return`<section class="col16"><div class="col" style="gap:4px"><div class="row"><i style="width:12px;height:12px;border-radius:4px;background:${g.cor}"></i><span class="lbl" style="color:${g.cor}">${g.label}</span><span class="sm mu" style="margin-left:auto">${d} de ${CQ.filter(c=>c.g===g.id).length}</span></div><p class="xs mu">${g.desc}</p></div><div class="gbadges">${its.map(c=>{const s=cqState(c.id),p=cqProg(c.id);return`<button type="button" data-a="cq:${c.id}">${badge(c,72,s)}<b class="xs" style="${s==='done'?'':'color:var(--mu)'};line-height:1.3;min-height:30px">${esc(c.nome)}</b>${s==='done'?`<span class="xs" style="color:var(--ac);font-weight:800">+${c.xp} XP</span>`:s==='progress'?`<span class="bar" style="width:64px;height:4px"><i style="width:${p.v/p.m*100}%;background:${g.cor}"></i></span><span class="xs mu">${p.v}/${p.m}</span>`:`<span class="xs" style="color:#5a5a5f">+${c.xp} XP</span>`}</button>`}).join('')}</div></section>`}).join('')}</div>`};
ACT.cqf=f=>{U.p={f};render()};
function cqSheet(id){const c=CQ.find(x=>x.id===id),g=CAT.find(x=>x.id===c.g),s=cqState(id),p=cqProg(id);const el=document.createElement('div');el.className='sheetbg';
  el.innerHTML=`<div class="sheet" style="justify-items:center;text-align:center"><span class="grab"></span><div style="padding-top:16px">${s==='done'?cqHero(c,128):s==='progress'?cqCharge(c,128):badge(c,128,s)}</div><div class="col"><span class="lbl" style="color:${g.cor}">${g.label}</span><h1>${esc(c.nome)}</h1><p class="mu">${esc(c.como)}</p></div>
  <div class="card" style="width:100%;text-align:left;background:#222"><div class="row sb"><b>${s==='done'?`Conquistada em ${parse(S.conq[id]).toLocaleDateString('pt-BR')}`:`${p.v} de ${p.m}`}</b><b style="color:var(--ac)">+${c.xp} XP</b></div>${s==='done'?'':`<div class="bar"><i style="width:${p.v/p.m*100}%;background:${g.cor}"></i></div>`}${id==='trouxe-galera'?`<p class="xs mu">${NET?'Os convites para amigos abrem depois do beta.':'Os convites chegam quando a liga tiver pessoas reais.'}</p>`:''}</div>
  <button class="btn" type="button" data-x="1">${s==='done'?'Fechar':'Bora!'}</button></div>`;
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-x]'))el.remove()});document.body.append(el)}

/* ================= NET: contas e liga de verdade (Supabase) =================
   Só entra no site. O app de teste continua com a liga simulada.
   Privado (só a pessoa): user_state, research_snapshots, consents.
   Público para a liga: nome, XP da semana, sequência, se treinou hoje, mural. */
let sb=null,UID=null,EMAIL='',REV=null,PUSHED=0,LB=null,CLOSING=null,CONSENT=false,SYNCERR=false,pushing=null,again=false,PUB='',RES='',PNAME='';
const CONSENT_V='2026-12-28';
try{sb=window.supabase.createClient(NET.url,NET.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}})}catch(e){}
const lget=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const lset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const isState=x=>!!(x&&x.v===1&&x.conq&&x.rel);
const chk=r=>{if(r.error)throw r.error;return r.data};
const setRev=(rev,at)=>{REV=rev;PUSHED=at;lset('ginga-rev-'+UID,{rev,at})};
const busyScr=()=>['play','rel','checkin','ob','checkup','criar','entrar'].includes(U.scr)||!!document.querySelector('.sheetbg');

/* ---------- progresso na conta ---------- */
async function pull(){const d=chk(await sb.from('user_state').select('data,updated_at').eq('user_id',UID).maybeSingle());return d?{s:isState(d.data)?d.data:null,rev:d.updated_at}:null}
// outro aparelho gravou depois: vale quem tem mais XP; empate, o mais recente
const remoteWins=(r,l)=>!l||!l.profile||(r.xp||0)>(l.xp||0)||((r.xp||0)===(l.xp||0)&&(r.at||0)>=(l.at||0));
function adopt(s){S=Object.assign(fresh(),s);S.offset=0;S.logged=!!S.profile;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
async function pushState(){
  if(!S.profile)return;const lim=dk(addD(today(),-28));for(const k in S.plans)if(k<lim)delete S.plans[k];
  const at=S.at,now=new Date().toISOString(),row={data:S,updated_at:now};let got;
  if(REV)got=chk(await sb.from('user_state').update(row).eq('user_id',UID).eq('updated_at',REV).select('updated_at'));
  else{const r=await sb.from('user_state').insert({user_id:UID,...row}).select('updated_at');if(r.error&&r.error.code!=='23505')throw r.error;got=r.data||[]}
  if(got.length)return setRev(got[0].updated_at,at);
  const r=await pull();if(!r){REV=null;again=true;return}
  setRev(r.rev,r.s?.at||0);
  if(r.s&&remoteWins(r.s,S)){if(['play','rel'].includes(U.scr)){again=false;REV='x';return}adopt(r.s);catchUp();if(!busyScr())root('home');toast('Atualizado com o seu outro aparelho.')}else again=true}
async function pushPublic(){
  if(!S.profile||!S.weekKey)return;const k=tk(),W=wkStat(),id=UID;
  const nm=S.profile.name.trim().slice(0,18);if(nm&&nm!==PNAME){chk(await sb.from('profiles').update({name:nm}).eq('id',id));PNAME=nm}
  const score={user_id:id,week:S.weekKey,xp:Math.min(3000,S.weekXp),streak:Math.min(5000,S.streak),days:Math.min(7,W.dias),perfect:Math.min(7,W.perf)};
  const up=[],del=[];for(let i=-1;i<7;i++){const d=dk(addD(today(),i)),x=S.days[d];if(d<S.start)continue;if(x&&x.type!=='freeze')up.push({user_id:id,day:d,status:'feito'});else if(!isTrain(d))up.push({user_id:id,day:d,status:'descanso'});else if(i>=0)del.push(d)}
  const sig=JSON.stringify([k,score,up,del]);
  if(sig!==PUB){const now=new Date().toISOString();chk(await sb.from('weekly_scores').upsert({...score,updated_at:now}));
    if(up.length)chk(await sb.from('daily_status').upsert(up));if(del.length)chk(await sb.from('daily_status').delete().eq('user_id',id).in('day',del));PUB=sig}
  if(S.outbox&&S.outbox.length){const n=S.outbox.length;chk(await sb.from('mural').insert(S.outbox.map(x=>({user_id:id,...x}))));S.outbox=S.outbox.slice(n);lset(KEY,S)}
  if(CONSENT){const rows=pesquisaSemanas().slice(-2).map(d=>({user_id:id,week:d.semana,data:d})),rs=JSON.stringify(rows);if(rows.length&&rs!==RES){chk(await sb.from('research_snapshots').upsert(rows));RES=rs}}}
pushDb=async function(){
  if(!sb||!UID)return;if(pushing){again=true;return pushing}
  pushing=(async()=>{try{let n=0;do{again=false;await pushState()}while(again&&++n<3);await pushPublic();SYNCERR=false}catch(e){SYNCERR=true}finally{pushing=null}})();
  return pushing};
addEventListener('online',()=>{if(U.scr==='tpl'&&U.p.n==='Sem-Internet')goHome();pushDb().then(loadLB)});
document.addEventListener('visibilitychange',async()=>{if(!UID)return;if(document.visibilityState==='hidden'){clearTimeout(saveT);pushDb();return}
  try{if(!busyScr()&&S.at<=PUSHED){const r=await pull();if(r&&r.rev!==REV&&r.s&&!busyScr()&&S.at<=PUSHED){setRev(r.rev,r.s.at||0);adopt(r.s)}}if(S.profile&&!busyScr()){catchUp();if(U.scr==='home')goHome()}}catch(e){}loadLB()});

/* ---------- turma ---------- */
async function loadLB(){
  if(!sb||!UID||!S.profile)return;const wk=weekKeyOf(today()),prev=dk(addD(parse(wk),-7)),k=tk(),y=dk(addD(today(),-1)),id=UID;
  try{
    const [p,w,d,m,b]=(await Promise.all([
      sb.from('profiles').select('id,name,created_at').order('created_at').order('id'),
      sb.from('weekly_scores').select('user_id,week,xp,streak,days,perfect,updated_at').in('week',[wk,prev]),
      sb.from('daily_status').select('user_id,day,status').gte('day',y).lte('day',k),
      sb.from('mural').select('*').order('created_at',{ascending:false}).limit(30),
      sb.from('boras').select('sender,receiver,day,seen_at')])).map(chk);
    if(id!==UID)return;
    const used=new Set([S.profile.name]),names={};for(const x of p){if(x.id===id){names[id]=S.profile.name;continue}const base=String(x.name||'').trim()||'Atleta';let n=base,i=2;while(used.has(n))n=base+' '+i++;used.add(n);names[x.id]=n}
    const old=LB,ord=p.map(x=>x.id);LB={wk,k,ids:ord,names,w,d,m,b,snap:old&&old.snap&&old.snap.k===k?old.snap:null};
    if(!LB.snap)LB.snap={k,map:Object.fromEntries(rowsOf(old&&old.wk===wk?old.w:w,wk).sort(rk).map((r,i)=>[r.n,i+1]))};
    // Bora! recebido
    const rec=b.filter(x=>x.receiver===id),hoje=rec.filter(x=>x.day===k),nv=hoje.filter(x=>!x.seen_at);S.bora.recv=Math.max(S.bora.recv,rec.length);
    if(hoje.length){const f=names[hoje[hoje.length-1].sender]||'Alguém';S.bora.recvDays[k]=hoje.length>1?`${f} e mais ${hoje.length-1}`:f}
    S.bora.sent[k]=Object.fromEntries(b.filter(x=>x.sender===id&&x.day===k).map(x=>[x.receiver,1]));
    if(nv.length){toast(`${S.bora.recvDays[k]} te ${hoje.length>1?'mandaram':'mandou'} um Bora!`,3600);sb.from('boras').update({seen_at:new Date().toISOString()}).eq('receiver',id).is('seen_at',null).then(()=>{})}
    lset('ginga-lb-'+id,LB);if(S.weekKey!==wk&&!busyScr())catchUp();
    const closed=await closeQueue();
    if(S.weekKey===wk){if(S.duel&&S.duel.id)S.duel.n=names[S.duel.id]||null;if(!S.duel||!S.duel.n)setDuel();coletivoCheck();checkConq()}
    if(JSON.stringify([old?.w,old?.d,old?.m,old?.b,old?.names,old?.k])!==JSON.stringify([w,d,m,b,names,k])||closed){save();if(!busyScr()&&(U.scr==='home'||U.scr==='liga')){if(closed&&U.scr==='home')goHome();else{const Y=scrollY;render();scrollTo(0,Y)}}}
  }catch(e){}}
setInterval(()=>{if(document.visibilityState==='visible'&&(U.scr==='home'||U.scr==='liga'))loadLB()},60000);
ligaOk=()=>!!(LB&&LB.wk===S.weekKey);
const rk=(a,b)=>b.xp-a.xp||b.tr-a.tr||b.perf-a.perf||b.stk-a.stk||a.t-b.t;
function rowsOf(w,wk){const last={};w.forEach(x=>{if(!last[x.user_id]||x.week>last[x.user_id].week)last[x.user_id]=x});
  return LB.ids.filter(i=>i!==UID).map(i=>{const x=w.find(z=>z.user_id===i&&z.week===wk)||{},l=last[i],fresh3=l&&Date.now()-new Date(l.updated_at)<3*864e5;return{id:i,n:LB.names[i],xp:x.xp||0,tr:x.days||0,perf:x.perfect||0,stk:fresh3?l.streak:0,t:x.updated_at?+new Date(x.updated_at):9e15}})}
table=function(){const wk=S.weekKey,W=S.wk&&S.wk.wk===wk?S.wk:{dias:0,perf:0,t:0},rows=LB?rowsOf(CLOSING||(LB.wk===wk?LB.w:[]),wk):[];
  rows.push({id:UID,n:S.profile?.name||'Você',xp:S.weekXp,tr:W.dias,perf:W.perf,stk:S.streak,t:W.t||9e15,me:1});return rows.sort(rk)};
posYesterday=()=>LB&&LB.snap?LB.snap.map:null;
// a rodada só fecha com o placar final de todo mundo, então espera a internet
const _close=closeRodada;
closeRodada=function(wk){(S.closeQ=S.closeQ||[]).push({wk,xp:S.weekXp,w:S.wk,duel:S.duel})};
async function closeQueue(){if(!S.closeQ||!S.closeQ.length)return false;let n=0;
  while(S.closeQ.length){const q=S.closeQ[0],W=q.w&&q.w.wk===q.wk?q.w:{dias:0,perf:0};
    chk(await sb.from('weekly_scores').upsert({user_id:UID,week:q.wk,xp:Math.min(3000,q.xp),streak:Math.min(5000,S.streak),days:Math.min(7,W.dias),perfect:Math.min(7,W.perf),updated_at:new Date().toISOString()}));
    const rows=chk(await sb.from('weekly_scores').select('user_id,week,xp,streak,days,perfect,updated_at').eq('week',q.wk));
    const keep=[S.weekKey,S.weekXp,S.wk,S.duel];CLOSING=rows;S.weekKey=q.wk;S.weekXp=q.xp;S.wk=q.w;S.duel=q.duel;if(S.duel&&S.duel.id)S.duel.n=LB.names[S.duel.id]||null;
    try{_close(q.wk)}finally{CLOSING=null;[S.weekKey,S.weekXp,S.wk,S.duel]=keep}S.closeQ.shift();n++}
  save();return n>0}
// 1x1: pares pela posição da rodada passada; sem rodada passada, sorteio igual para todos
setDuel=function(){if(!LB||LB.wk!==S.weekKey||LB.ids.length<2)return;const prev=dk(addD(parse(S.weekKey),-7)),px=Object.fromEntries(LB.w.filter(x=>x.week===prev).map(x=>[x.user_id,x.xp]));
  const o=[...LB.ids].sort((a,b)=>(px[b]||0)-(px[a]||0)||hash(a+S.weekKey)-hash(b+S.weekKey)),i=o.indexOf(UID);if(i<0)return;const id=o[i^1]||o[i-1];S.duel={wk:S.weekKey,id,n:LB.names[id]}};
coletivo=function(){const c=LB&&LB.wk===S.weekKey?LB.w.filter(x=>x.week===S.weekKey&&x.user_id!==UID).reduce((a,x)=>a+x.days,0):0;return{n:c+(S.wk&&S.wk.wk===S.weekKey?S.wk.dias:0),goal:Math.max(12,3*(LB?LB.ids.length:0))}};
{const f=coletivoCheck;coletivoCheck=function(){if(ligaOk())f()}}
{const f=feed;feed=function(t){f(t);let x=null,m;const n=+(t.match(/\+(\d+) XP/)||[])[1]||null;
  if(m=t.match(/conquista "(.+)"/)){const c=CQ.find(q=>q.nome===m[1]);if(c)x={kind:'conquista',ref:c.id,amount:c.xp}}
  else if(/^abriu o baú/.test(t))x={kind:'bau',ref:/Pódio/.test(t)?'podio':/surpresa/.test(t)?'surpresa':'volta',amount:n};
  else if(/^registrou/.test(t))x={kind:'treino',ref:'foto',amount:null};
  else if(/Relâmpago/.test(t))x={kind:'relampago',ref:S.rel.last?.o?.id||'cam',amount:n};
  else if(/^completou o treino|^se mexeu/.test(t))x={kind:'treino',ref:/^se mexeu/.test(t)?'leve':'dia',amount:S.streak};
  if(x)(S.outbox=S.outbox||[]).push({...x,created_at:new Date().toISOString()})}}

/* ---------- liga: telas ---------- */
const muralTxt=x=>{const d=`${x.amount||0} ${plural(x.amount||0,'dia','dias')}`;return x.kind==='conquista'?`desbloqueou a conquista "${CQ.find(c=>c.id===x.ref)?.nome||'nova'}".`:x.kind==='bau'?`abriu o baú ${x.ref==='podio'?'bônus do Pódio':x.ref==='surpresa'?'surpresa':'da volta'}${x.amount?` e ganhou +${x.amount} XP`:''}.`:x.kind==='relampago'?`completou o Relâmpago "${RELOPTS.find(o=>o.id===x.ref)?.t||'do dia'}".`:x.ref==='foto'?'registrou o treino com foto.':x.ref==='leve'?`se mexeu hoje e chegou a ${d} de sequência.`:`completou o treino e chegou a ${d} de sequência.`};
const boraBtn=id=>(S.bora.sent[tk()]||{})[id]?`<span class="bora sent">Enviado</span>`:`<button type="button" class="bora" data-a="bora:${esc(id)}">${ic('hand','#121212',14)}Bora!</button>`;
ligaMural=function(){const k=tk(),st=Object.fromEntries(LB.d.filter(x=>x.day===k).map(x=>[x.user_id,x.status])),oth=LB.ids.filter(i=>i!==UID),pend=oth.filter(i=>!st[i]),ok=oth.filter(i=>st[i]==='feito').length;
  const ago=at=>{const m=Math.max(1,Math.round((Date.now()-new Date(at))/6e4));return m<60?`há ${m} min`:m<1440?`há ${Math.round(m/60)} h`:m<2880?'ontem':`há ${Math.floor(m/1440)} dias`};
  const av=(i,s=40)=>`<span class="av" style="background:${i===UID?'#D4FA85':avc(LB.names[i])}">${esc(LB.names[i][0].toUpperCase())}</span>`;
  return`<div class="card"><div class="row sb"><h2>Ainda não treinaram hoje</h2><span class="sm mu">${ok} já ${plural(ok,'fez','fizeram')}</span></div>${!oth.length?'<p class="sm mu">Você é a primeira pessoa da liga. A turma aparece aqui quando entrar.</p>':pend.length?pend.map(i=>`<div class="row g16">${av(i)}<b class="sm" style="flex:1">${esc(LB.names[i])}</b>${boraBtn(i)}</div>`).join('')+'<p class="xs mu">Mande um Bora! para dar uma força. Vale 1 por dia para cada pessoa.</p>':'<p class="sm mu">Todo mundo já treinou ou está no dia de descanso. Que liga!</p>'}</div>
  ${LB.m.filter(x=>LB.names[x.user_id]).map(x=>`<div class="post">${av(x.user_id)}<div style="flex:1;display:grid;gap:4px"><p class="sm"><b>${x.user_id===UID?'Você':esc(LB.names[x.user_id])}</b> ${esc(muralTxt(x))}</p><span class="xs mu">${ago(x.created_at)}</span></div></div>`).join('')||'<div class="card"><p class="mu">Ainda não rolou nada por aqui. Que tal ser o primeiro?</p></div>'}
  <p class="xs mu" style="text-align:center">O Mural mostra treinos, baús e conquistas. Dores, check-in e dados de saúde nunca aparecem aqui.</p>`};
{const f=R.liga;R.liga=p=>{if(!ligaOk()){return`<div class="scr">${topbar()}${ligaHead()}<div class="card"><b>${navigator.onLine?'Carregando a turma…':'Sem internet'}</b><p class="sm mu">${navigator.onLine?'Só um instante.':'A liga aparece quando a conexão voltar.'}</p><button type="button" class="sec" data-a="nav:liga">Tentar de novo</button></div></div>${nav('liga')}`}
  return f(p).replace('<p class="xs mu" style="text-align:center">Versão de teste: as outras 19 pessoas da liga são simuladas.</p>','')}}
{const f=ACT.nav;ACT.nav=k=>{f(k);if(k!=='perfil')loadLB()}}
ACT.bora=async id=>{const k=tk();if(!LB?.names[id])return;if((S.bora.sent[k]||{})[id])return toast('Você já mandou um Bora! para essa pessoa hoje.');
  const r=await sb.from('boras').insert({sender:UID,receiver:id});if(r.error&&r.error.code!=='23505')return toast('Não deu para enviar. Confira a internet e tente de novo.');
  (S.bora.sent[k]=S.bora.sent[k]||{})[id]=1;if(!r.error)S.bora.total++;const g=checkConq();save();toast(`Bora! enviado para ${LB.names[id]}`+(g.length?` · conquista: ${g[0].nome}`:''));const y=scrollY;render();scrollTo(0,y)};
TPLW['Liga-Boasvindas']=()=>{const f=()=>{S.ligaSeen=true;save();root('liga',{tab:'rank'});loadLB()};return{r:[['Fechar',f],['BORA PRA LIGA',f]],subs:[['Você e mais 19 amigos','Até 20 pessoas']]}};

/* ---------- conta ---------- */
const fld=(id,l,t,ex='')=>`<label class="col"><span class="sm mu">${l}</span><input class="field" id="${id}" type="${t}" ${ex}></label>`;
const AF={};document.addEventListener('input',e=>{if(e.target.id&&/^(cNome|cMail|cCod)$/.test(e.target.id))AF[e.target.id]=e.target.value});
try{const c=new URLSearchParams(location.search).get('convite');if(c)AF.cCod=c.slice(0,60)}catch(e){}
const CTXT='Concordo que o Ginga guarde meus dados de treino, dores, saúde, idade, altura e peso para montar meus treinos, e que a equipe do Ginga veja esses dados nesta fase de teste para acompanhar se o app está fazendo bem. Ninguém da liga vê isso: lá só aparecem meu nome, XP, sequência, conquistas e se treinei hoje. Se eu escolher mostrar uma foto do treino no Mural, ela fica visível para a turma da liga por 7 dias e depois é apagada. Enviar foto é opcional. Posso apagar tudo quando quiser.';
const cbox=`<label class="row g16" style="align-items:flex-start;padding:16px;border-radius:16px;background:var(--sf);border:1px solid var(--ln)"><input type="checkbox" id="cOk" style="width:24px;height:24px;accent-color:#D4FA85;flex:none;margin:0"><span class="sm mu">${CTXT}</span></label><button class="link" type="button" data-a="privacidade">Ler a página de privacidade</button>`;
R.criar=()=>`<div class="full">${authHead('criar')}
<form class="col16" id="fCriar" novalidate>${fld('cNome','Seu nome ou apelido (aparece na liga)','text',`maxlength="18" autocomplete="nickname" value="${esc(AF.cNome||'')}"`)}
${fld('cMail','E-mail','email',`inputmode="email" autocomplete="email" autocapitalize="none" placeholder="voce@email.com" value="${esc(AF.cMail||'')}"`)}
${fld('cSen','Crie uma senha (mínimo 8 caracteres)','password','autocomplete="new-password" minlength="8"')}
${fld('cCod','Código de convite','text',`autocomplete="off" autocapitalize="characters" placeholder="Ex.: SEUNOMEGINGA2027" style="text-transform:uppercase" value="${esc(AF.cCod||'')}"`)}
${cbox}<p id="aMsg" role="alert" class="sm" style="color:#FF7A90;min-height:20px;margin:0"></p><button class="btn" id="aBtn" type="submit">Criar minha conta</button></form>
<button class="link" type="button" data-a="intro">Conhecer o Ginga</button></div>`;
R.entrar=()=>`<div class="full">${authHead('entrar')}
<form class="col16" id="fEntrar" novalidate>${fld('cMail','E-mail','email',`inputmode="email" autocomplete="email" autocapitalize="none" placeholder="voce@email.com" value="${esc(AF.cMail||'')}"`)}
${fld('cSen','Senha','password','autocomplete="current-password"')}
<p id="aMsg" role="alert" class="sm" style="color:#FF7A90;min-height:20px;margin:0"></p><button class="btn" id="aBtn" type="submit">Entrar</button></form>
<a class="link" style="text-align:center;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/${BUG_WA}?text=${encodeURIComponent('Oi, Gubbio! Esqueci minha senha do Ginga. Meu e-mail é: ')}">Esqueci minha senha</a><button class="link" type="button" data-a="intro">Conhecer o Ginga</button></div>`;
const authErr=e=>{const m=String(e?.message||''),c=String(e?.code||'');
  if(/saving new user|convite/i.test(m)||c==='unexpected_failure')return'Código de convite inválido ou já usado. Confira com quem te convidou.';
  if(c==='invalid_credentials'||/invalid login/i.test(m))return'E-mail ou senha incorretos.';
  if(c==='user_already_exists'||/already/i.test(m))return'Esse e-mail já tem conta. Use a aba Entrar.';
  if(/provider_disabled|signup_disabled/.test(c)||/(signups|logins) (are|not)/i.test(m))return'O cadastro ainda não está aberto. Avise o Gubbio.';
  if(c==='weak_password'||/password/i.test(m))return'Senha fraca. Use pelo menos 8 caracteres, com letras e números.';
  if(c==='email_not_confirmed')return'Falta liberar seu e-mail. Avise o Gubbio.';
  if(/rate|too many/i.test(m+c))return'Muitas tentativas. Espere um pouco e tente de novo.';
  if(/email/i.test(m+c))return'Confira o e-mail digitado.';
  if(/fetch|network|load failed/i.test(m))return'Sem conexão. Confira a internet e tente de novo.';return'Algo deu errado. Tente de novo.'};
async function saveConsent(){chk(await sb.from('consents').upsert({user_id:UID,kind:'saude',version:CONSENT_V,accepted_at:new Date().toISOString()}));CONSENT=true}
async function doAuth(up){const v=i=>($('#'+i)?.value||'').trim(),btn=$('#aBtn'),fail=t=>{const m=$('#aMsg');if(m)m.textContent=t;if(btn)btn.disabled=false};
  if(!sb)return fail('Não foi possível carregar o login. Recarregue a página.');const pw=$('#cSen').value;
  if(up&&!v('cNome'))return fail('Escreva seu nome ou apelido.');if(!/^\S+@\S+\.\S+$/.test(v('cMail')))return fail('Confira o e-mail digitado.');
  if(up&&pw.length<8)return fail('A senha precisa ter pelo menos 8 caracteres.');if(!up&&!pw)return fail('Digite sua senha.');
  if(up&&!v('cCod'))return fail('Digite o código de convite.');if(up&&!$('#cOk').checked)return fail('Para criar a conta, marque que concorda com o uso dos dados.');
  btn.disabled=true;$('#aMsg').textContent='';
  try{const nome=v('cNome').slice(0,18),r=up?await sb.auth.signUp({email:v('cMail'),password:pw,options:{data:{name:nome,invite:v('cCod')}}}):await sb.auth.signInWithPassword({email:v('cMail'),password:pw});
    if(r.error)throw r.error;if(!r.data.session)return fail('Conta criada, mas falta liberar o e-mail. Avise o Gubbio.');
    await enter(r.data.user);if(up){try{await saveConsent()}catch(e){}}openApp()}catch(e){if(UID&&!S.profile)UID=null;fail(authErr(e))}}
document.addEventListener('submit',e=>{const id=e.target.id;if(id==='fCriar'||id==='fEntrar'){e.preventDefault();doAuth(id==='fCriar')}if(id==='fSenha'){e.preventDefault();novaSenha()}});
async function enter(u,off){UID=u.id;EMAIL=u.email||'';KEY='ginga-u-'+UID;lset('ginga-uid',{id:UID,email:EMAIL});PUB=RES=PNAME='';
  const l=lget(KEY),L=isState(l)?l:null,v=lget('ginga-rev-'+UID)||{};REV=v.rev||null;PUSHED=v.at||0;LB=lget('ginga-lb-'+UID);let s=L;
  if(!off){try{const [r,c,p]=await Promise.all([pull(),sb.from('consents').select('kind').eq('kind','saude'),sb.from('profiles').select('name').eq('id',UID).maybeSingle()]);
      CONSENT=!!(c.data&&c.data.length);PNAME=p.data?.name||'';
      if(r){if(!L||(r.rev!==REV&&(L.at<=PUSHED||(r.s&&remoteWins(r.s,L)))))s=r.s||L;setRev(r.rev,r.s?r.s.at||0:0)}else{REV=null;PUSHED=0}}
    catch(e){if(!L){UID=null;throw new Error('fetch')}}}
  S=fresh();if(s)adopt(s);S.introSeen=true}
function openApp(){tpl('Sem-Internet').catch(()=>{});if(!S.profile){if(!CONSENT)return root('consent');return OB.start(PNAME)}if(!CONSENT&&navigator.onLine)return root('consent');catchUp();goHome();pushDb().then(loadLB)}
R.consent=()=>`<div class="full"><h1>Antes de continuar</h1><p class="mu">O Ginga usa dados de saúde para montar um treino seguro. Precisamos do seu ok.</p>${cbox}<div class="grow"></div><button class="btn" type="button" data-a="consentok">Continuar</button><button class="link" type="button" data-a="sair">Sair da conta</button></div>`;
ACT.consentok=async()=>{if(!$('#cOk').checked)return toast('Marque que concorda para continuar.');try{await saveConsent();openApp()}catch(e){toast('Sem conexão. Tente de novo.')}};
const BOOT=(async()=>{if(!sb)return;const last=lget('ginga-uid');try{const{data}=await sb.auth.getSession();if(data.session)await enter(data.session.user);else if(!navigator.onLine&&last&&isState(lget('ginga-u-'+last.id)))await enter({id:last.id,email:last.email},true)}
  catch(e){if(last&&isState(lget('ginga-u-'+last.id)))await enter({id:last.id,email:last.email},true);else return'erro'}})();
afterSplash=async function(){clearTimeout(window.__autoT);if(U.scr!=='splash')return;const r=await BOOT;if(U.scr!=='splash')return;if(r==='erro')return root('semnet');if(UID)return openApp();root(S.introSeen||AF.cCod?(AF.cCod?'criar':'entrar'):'tpl',S.introSeen||AF.cCod?{}:{n:'Apresentacao1'})};
R.semnet=()=>`<div class="full" style="text-align:center"><div class="grow"></div><h1>Sem conexão</h1><p class="mu">Não consegui abrir sua conta agora. Seus treinos estão guardados.</p><div class="grow"></div><button class="btn" type="button" data-a="recarrega">Tentar de novo</button></div>`;
ACT.recarrega=()=>location.reload();
async function leave(){try{await sb.auth.signOut({scope:'local'})}catch(e){}const id=UID;UID=null;try{['ginga-u-','ginga-rev-','ginga-lb-'].forEach(p=>localStorage.removeItem(p+id));localStorage.removeItem('ginga-uid')}catch(e){}
  KEY='ginga-visitante';clearTimeout(saveT);LB=null;REV=null;CONSENT=false;HOMEBANS=[];PLAY=null;S=fresh();S.introSeen=true;S.splashSeen=1;save();delete AF.cCod}
ACT.sair=()=>confirmSheet('Sair da conta?','Seu progresso fica guardado na sua conta. Para voltar, use seu e-mail e senha.','Sair',async()=>{clearTimeout(saveT);await pushDb();
  if(S.profile&&(SYNCERR||S.at>PUSHED))return toast('Ainda falta salvar seu progresso. Confira a internet e tente de novo.',3600);await leave();root('entrar')});
ACT.apagar=()=>confirmSheet('Apagar sua conta?','Isso apaga sua conta, treinos, XP, conquistas e respostas de saúde do Ginga. Não dá para desfazer, e seu código de convite não funciona de novo.','Apagar tudo',async()=>{const r=await sb.rpc('apagar_minha_conta');if(r.error)return toast('Não deu para apagar agora. Tente de novo ou fale com o Gubbio.',3600);await leave();toast('Conta apagada.');root('entrar')});
R.senha=()=>`<div class="full"><div class="row g16"><button type="button" class="iconbtn" aria-label="Voltar" data-a="back">${ic('back','#F5F5F7',22)}</button><h1>Trocar senha</h1></div><form class="col16" id="fSenha" novalidate>${fld('cSen','Nova senha (mínimo 8 caracteres)','password','autocomplete="new-password"')}<p id="aMsg" role="alert" class="sm" style="color:#FF7A90;min-height:20px;margin:0"></p><button class="btn" id="aBtn" type="submit">Salvar nova senha</button></form></div>`;
async function novaSenha(){const p=$('#cSen').value;if(p.length<8)return $('#aMsg').textContent='A senha precisa ter pelo menos 8 caracteres.';const r=await sb.auth.updateUser({password:p});if(r.error)return $('#aMsg').textContent=/same/i.test(r.error.code+r.error.message)?'Escolha uma senha diferente da atual.':authErr(r.error);toast('Senha trocada.');back()}
ACT.senha=()=>go('senha');ACT.privacidade=()=>{const c=$('#cOk');AF.ok=c&&c.checked;go('privacidade')};
R.privacidade=()=>`<div class="full"><div class="row g16"><button type="button" class="iconbtn" aria-label="Voltar" data-a="back">${ic('back','#F5F5F7',22)}</button><h1>Privacidade</h1></div>
${[['O que o Ginga guarda','Nome ou apelido, e-mail, idade, sexo, altura, peso, dores, respostas de saúde, treinos feitos, check-ups e comentários que você escrever. Nunca pedimos CPF, RG, endereço ou dados de cartão.'],['Para quê','Montar e adaptar seu treino, salvar seu progresso e, nesta fase de teste, acompanhar se o app está fazendo bem para as pessoas.'],['Fotos','A foto do treino é opcional e vale +10 XP. Se você ligar \'Mostrar a foto no Mural\', a turma da liga vê a foto por 7 dias. Depois disso ela some e é apagada. Você pode apagar antes, no próprio Mural. Desligado, a foto fica só no seu celular e o Mural mostra apenas que você tirou a foto.'],['Avisos no celular','Só chegam se você permitir. Você escolhe no Perfil quais quer: Bora!, lembrete de treino, ranking e fotos. Nunca entre 22h e 7h, e os avisos não levam dados de saúde.'],['O que a liga vê','Seu nome, XP da semana, sequência, conquistas, baús, desafios feitos e se você treinou ou descansou hoje. Mais nada.'],['Quem mais vê','A equipe do Ginga (hoje, o Gubbio) consegue ver todos os seus dados para cuidar do teste. Eles não são vendidos nem compartilhados. O armazenamento é feito pelo Supabase, e os servidores podem ficar fora do Brasil.'],['Fotos','A foto do treino não sai do seu celular. A liga só vê que você registrou.'],['Seus direitos','Você pode ver e corrigir seus dados no Perfil, retirar seu consentimento e apagar a conta e todos os dados em Perfil › Sua conta › Apagar minha conta. Dúvidas: fale com o Gubbio em Perfil › Ajuda.'],['Saúde','O Ginga não substitui médico, fisioterapeuta ou profissional de educação física. O app é para quem tem 16 anos ou mais.']].map(([t,d])=>`<div class="card"><b>${t}</b><p class="sm mu" style="margin:0">${d}</p></div>`).join('')}<p class="xs mu" style="text-align:center">Versão de 27/12/2026</p></div>`;
{const f=R.perfil;R.perfil=()=>{const li=(a,i,t,s,c='#A0A0A5')=>`<button type="button" data-a="${a}"><span class="lic">${ic(i,c,20)}</span><span style="flex:1"><b style="display:block;color:${c==='#FF6B6B'?c:'inherit'}">${t}</b>${s?`<span class="sm mu">${esc(s)}</span>`:''}</span>${ic('chev','#555',18)}</button>`;
  return f().replace(/<details class="dev">[\s\S]*?<\/details>/,`<section class="col16"><h2>Sua conta</h2><div class="grp">${li('syncnow','check','Progresso',SYNCERR?'Sem conexão. Toque para tentar salvar de novo':'Salvo na sua conta '+EMAIL,SYNCERR?'#FF9F43':'#D4FA85')}${li('senha','user','Trocar senha','')}${li('privacidade','heart','Privacidade','O que guardamos e quem vê')}${li('apagar','x','Apagar minha conta','','#FF6B6B')}</div></section>`)}}
ACT.syncnow=async()=>{await pushDb();toast(SYNCERR?'Ainda sem conexão. Seu progresso está guardado neste aparelho.':'Tudo salvo.');if(U.scr==='perfil'){const y=scrollY;render();scrollTo(0,y)}};
window.__gdev=window.__demoDB?ACT.dev:null;delete ACT.dev;if(!/^(127\.0\.0\.1|localhost)$/.test(location.hostname))delete window.__g;else Object.assign(window.__g,{get LB(){return LB},loadLB,pushDb,sb,get err(){return SYNCERR},get uid(){return UID}});
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
/* ================= largada e zerar (beta 0.8) =================
   A data da largada e a "época" ficam na tabela public.config do Supabase.
   Antes da largada: questionário liberado, trilha, XP e liga fechados.
   equipe.zerar_jogo() aumenta a época: cada celular apaga o progresso e mantém conta e questionário. */
let CFG=lget('ginga-cfg');
const addK=(k,n)=>{const d=parse(k);d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};

if(!NET&&!CFG){CFG={largada:addK(tk(),2),epoca:0};lset('ginga-cfg',CFG)}
const pRow=(n,c,me,i)=>`<div class="person" style="animation-delay:${.15+i*.07}s"><span class="av" style="background:${c}">${esc(n[0].toUpperCase())}</span><b style="flex:1">${esc(n)}${me?' (você)':''}</b><span class="gtag">na largada</span></div>`;
const PRE=()=>!!(CFG&&CFG.largada&&S.profile&&tk()<CFG.largada);
const isStand=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=()=>window.__plat?window.__plat==='ios':/iPhone|iPad|iPod/.test(navigator.userAgent);
const dataLonga=k=>parse(k).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
const dataCurta=k=>{const[,m,d]=k.split('-');return`${d}/${m}`};
const diasPara=k=>Math.round((parse(k)-parse(tk()))/864e5);
function zerarLocal(){
  const keep={};['profile','account','logged','introSeen','splashSeen','notif','notifOk','grupoOk','esperaSeen','ligaSeen','somOff','largadaSeen'].forEach(x=>{if(S[x]!==undefined)keep[x]=S[x]});
  const base=S.health&&S.health.base;S=Object.assign(fresh(),keep);if(base)healthData().base=base;
  S.epoca=CFG.epoca;S.start=CFG.largada&&tk()<CFG.largada?CFG.largada:tk();
  PUB='';RES='';LB=null;HOMEBANS=[];try{localStorage.removeItem('ginga-lb-'+UID)}catch(e){}}
function applyCfg(){if(!CFG||!S.profile)return false;let ch=false;
  if(S.epoca===undefined&&!S.lastDone&&!(S.xp>0)){S.epoca=CFG.epoca;ch=true}
  if((S.epoca|0)!==CFG.epoca){zerarLocal();ch=true;setTimeout(()=>toast('O placar foi zerado para a largada. Sua conta e suas respostas continuam aqui.',4200),400)}
  if(PRE()&&S.start!==CFG.largada){S.start=CFG.largada;S.plans={};S.ligaStart=null;S.weekKey=null;S.wk=null;S.duel=null;ch=true}
  if(ch){S.at=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}return ch}
async function loadCfg(){if(!sb||!UID)return false;try{const r=await sb.from('config').select('largada,epoca').eq('id',1).maybeSingle();if(r.error||!r.data)return false;
  const c={largada:r.data.largada,epoca:r.data.epoca|0},mudou=JSON.stringify(c)!==JSON.stringify(CFG);CFG=c;lset('ginga-cfg',c);return applyCfg()||mudou}catch(e){return false}}
const refresh=()=>{if(!busyScr()&&['home','liga','perfil'].includes(U.scr)){const y=scrollY;render();scrollTo(0,y)}};

// carrega a configuração antes de abrir o app e sempre que volta para ele
{const f=enter;enter=async function(u,off){await f(u,off);if(!off)await Promise.race([loadCfg(),new Promise(r=>setTimeout(r,4000))]);applyCfg()}}
{const f=adopt;adopt=function(s){f(s);applyCfg()}}
{const f=pushDb;pushDb=async function(){applyCfg();return f()}}
{const f=loadLB;loadLB=async function(){const c=await loadCfg();if(c){catchUp();if(U.scr==='home')return goHome();refresh()}return f()}}
{const f=catchUp;catchUp=function(){applyCfg();if(PRE()){if(!S.notifOk&&S.notif&&'Notification'in window&&Notification.permission!=='granted')S.notif=false;return}f()}}
{const f=goHome;goHome=function(){if(PRE())return root('home');return f()}}
{const f=R.home;R.home=p=>PRE()?esperaHome():f(p)}
{const f=R.liga;R.liga=p=>PRE()?esperaLiga():f(p)}
{const f=R.perfil;R.perfil=p=>{const h=f(p);if(!PRE()||typeof h!=='string')return h;return h.replace('Na Liga Cerrado desde a rodada 1','Largada da Liga Cerrado: '+dataCurta(CFG.largada)).replace(/<span class="chip" style="display:inline-flex;margin-top:8px;[^"]*">[\s\S]*?º<\/span>/,`<span class="lockpill" style="margin-top:8px">${ic('lock','#A0A0A5',14)}Liga abre em ${dataCurta(CFG.largada)}</span>`)}}
{const f=R.home_after;R.home_after=p=>{if(!PRE())return f&&f(p);if(!S.esperaSeen)setTimeout(()=>{if(U.scr==='home'&&!document.querySelector('.sheetbg'))sheetPronto()},350)}}

/* ---------- telas ---------- */
const gcal=(k,big)=>`<span class="gcal${big?' big':''}"><i>${parse(k).toLocaleDateString('pt-BR',{month:'short'}).replace('.','').toUpperCase()}</i><b>${+k.slice(8)}</b></span>`;
function largadaCard(){const L=CFG.largada,n=diasPara(L);return`<section class="wait">
<div class="row g16">${gcal(L)}<div class="col" style="gap:4px"><span class="lbl" style="color:var(--gold)">Largada · ${dataLonga(L).split(',')[0]}</span><h2>O desafio começa dia ${+L.slice(8)} de ${parse(L).toLocaleDateString('pt-BR',{month:'long'})}</h2></div></div>
<p class="sm" style="color:#d6d6da">Todo mundo larga junto, com as mesmas chances na liga. Até lá, a trilha, o XP e o ranking ficam fechados.</p>
<div class="cd"><span class="n">${n}</span><span class="u">${n===1?'dia para<br>a largada':'dias para<br>a largada'}</span></div>
<button class="btn" type="button" disabled>${ic('lock','#777',18)}Abre em ${dataCurta(L)}</button></section>`}
function todoItens(){const inst=isStand();if(inst&&!S.instOk){S.instOk=true;save()}const g=window.GINGA_GRUPO||'';
  return[[true,'Questionário respondido','Seu treino já está montado',''],
    [inst||!!S.instOk,'Instalar o Ginga na tela inicial',inst?'Aberto pelo ícone. Perfeito!':'Fica com ícone, igual a um app',inst?'':`<button type="button" class="mini g" data-a="instalar">Como fazer</button>`],
    [!!S.notifOk,'Ligar os avisos',S.notifOk?'Testado neste celular':'Para saber da largada e dos Relâmpagos',S.notifOk?'':`<button type="button" class="mini bellb" data-a="aviso">${ic('bell','#121212',14)}${S.notif?'Testar':'Ligar'}</button>`],
    [!!S.grupoOk,'Entrar no grupo da turma',g?'Novidades e combinados':'O Gubbio manda o link em breve',g&&!S.grupoOk?`<a class="mini g" href="${esc(g)}" target="_blank" rel="noopener" data-a="grupo">Entrar</a>`:'']]}
function esperaHome(){const it=todoItens(),ok=it.filter(x=>x[0]).length;
  return`<div class="scr">${topbar()}${largadaCard()}
<div class="col16"><div class="row sb"><h2>Enquanto isso</h2><span class="lbl" style="color:var(--ac)">${ok} de ${it.length}</span></div><div class="todo">${it.map(([o,t,s,b],i)=>`<div class="ti${o?' ok':''}" style="animation-delay:${.25+i*.08}s"><span class="ck">${o?ic('check','#121212',16):''}</span><div class="tx"><b>${t}</b><span>${s}</span></div>${b}</div>`).join('')}</div></div>
<div class="volta"><div class="row sb"><h2>Volta 1</h2><span class="lockpill">${ic('lock','#A0A0A5',14)}começa ${dataCurta(CFG.largada)}</span></div><div class="bar"><i style="width:0%"></i></div><span class="lbl mu">Seu dia 1 é ${dataLonga(CFG.largada)}</span></div>
<p class="xs mu" style="text-align:center;max-width:320px;margin:0 auto">Quer mudar alguma resposta do questionário? Vá em Perfil.</p></div>${nav('home')}`}
function esperaLiga(){if(!NET)return esperaLigaDemo();if(!LB){setTimeout(loadLB,50)}const ids=LB?LB.ids:[],n=ids.length,avc2=i=>i===UID?'#D4FA85':avc(LB.names[i]);if(LB)return ligaEsperaHTML(ids.map(i=>[LB.names[i],avc2(i),i===UID]));
  return`<div class="scr">${topbar()}<div class="col" style="justify-items:center;text-align:center;gap:16px">${ic('shield','#F5C84B',72)}<h1>Liga Cerrado</h1><p class="mu">A primeira rodada abre ${dataLonga(CFG.largada)}. Todo mundo começa com 0 XP.</p><span class="lockpill">${ic('lock','#A0A0A5',14)}Ranking fechado até a largada</span></div>
<div class="volta"><div class="row sb"><h2>Na largada</h2><span class="H" style="color:var(--ac)">${n} de 20</span></div><div class="bar"><i style="width:${Math.min(100,n*5)}%"></i></div><span class="lbl mu">Quem entrar até a véspera larga junto</span></div>
${LB?`<div class="col">${ids.map((i,j)=>pRow(LB.names[i],avc2(i),i===UID,j)).join('')}</div>`:`<div class="card"><b>${navigator.onLine?'Carregando a turma…':'Sem internet'}</b></div>`}
</div>${nav('liga')}`}
function sheetPronto(){const el=document.createElement('div');el.className='sheetbg';const nm=esc((S.profile.name||'').split(' ')[0]);
  el.innerHTML=`<div class="sheet" role="dialog" aria-label="Seu treino está pronto"><span class="grab"></span><div style="justify-self:center" class="gdrop">${gcal(CFG.largada,1)}</div>
<div class="col" style="text-align:center;justify-items:center"><h1>Tudo pronto${nm?', '+nm:''}!</h1><p class="mu">Seu treino foi montado com as suas respostas. O desafio começa ${dataLonga(CFG.largada)}, para todo mundo ao mesmo tempo.</p></div>
<div class="card" style="gap:16px"><div class="step"><span class="nb">${ic('lock','#A0A0A5',14)}</span><p class="sm">Até lá, a trilha, o XP e a liga ficam fechados. Ninguém sai na frente.</p></div>
<div class="step"><span class="nb">${ic('pencil','#A0A0A5',14)}</span><p class="sm">Quer mudar alguma resposta? Dá para ajustar no Perfil.</p></div>
<div class="step"><span class="nb">${ic('bell','#A0A0A5',14)}</span><p class="sm">Ligue os avisos para saber quando a largada abrir.</p></div></div>
${S.notifOk?'':`<button class="btn" type="button" data-y="1">${ic('bell','#121212',20)}Ligar os avisos</button>`}<button class="${S.notifOk?'btn':'link'}" type="button" data-x="1">${S.notifOk?'Entendi':'Agora não'}</button></div>`;
  const close=()=>{el.remove();S.esperaSeen=1;save()};el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-x]'))close();if(e.target.closest('[data-y]')){close();ACT.aviso()}});document.body.append(el)}

/* ---------- teste de aviso ---------- */
ACT.aviso=async()=>{
  if(!('Notification'in window))return go('avisos',{os:isIOS()?'ios':'and',why:isIOS()&&!isStand()?'instalar':'sem'});
  let p=Notification.permission;if(p==='default'){try{p=await Notification.requestPermission()}catch(e){}}
  if(p!=='granted')return go('avisos',{os:isIOS()?'ios':'and',why:'negado'});
  S.notif=true;save();const o={body:'Se você está lendo isto, os avisos estão funcionando.',icon:'icon-192.png',badge:'icon-192.png',tag:'ginga-teste'};
  try{const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();if(reg)await reg.showNotification('Aviso de teste do Ginga',o);else new Notification('Aviso de teste do Ginga',o)}
  catch(e){return go('avisos',{os:isIOS()?'ios':'and',why:'erro'})}
  setTimeout(sheetChegou,1500)};
function sheetChegou(){const el=document.createElement('div');el.className='sheetbg';
  el.innerHTML=`<div class="sheet" role="dialog" aria-label="O aviso chegou?"><span class="grab"></span><div class="okbig ring">${ic('bell','#121212',36)}</div>
<div class="col" style="text-align:center;justify-items:center"><h1>O aviso chegou?</h1><p class="mu">Mandamos um aviso de teste para este celular. Ele aparece no topo da tela, como uma mensagem.</p></div>
<button class="btn" type="button" data-y="1">${ic('check','#121212',20)}Chegou</button><button class="btn ghost" type="button" data-n="1">Não chegou</button>
${isIOS()?'<p class="xs mu" style="text-align:center">No iPhone, os avisos só funcionam com o Ginga instalado na tela inicial e aberto pelo ícone.</p>':''}</div>`;
  el.addEventListener('click',e=>{if(e.target===el){el.remove()}if(e.target.closest('[data-y]')){el.remove();S.notifOk=true;S.notifAt=new Date().toISOString();save();toast('Avisos funcionando neste celular!');refresh()}
    if(e.target.closest('[data-n]')){el.remove();S.notifOk=false;save();go('avisos',{os:isIOS()?'ios':'and',why:'nao'})}});document.body.append(el)}
ACT.grupo=(b)=>{S.grupoOk=true;save();setTimeout(refresh,300);if(b&&b.href)window.open(b.href,'_blank','noopener')};
ACT.avos=os=>{U.p={...U.p,os};render()};
R.avisos=p=>{const ios=(p.os||'ios')==='ios';const passos=ios?[
  'Abra o Ginga no <b>Safari</b>, toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.',
  'Feche o Safari e abra o Ginga <b>pelo ícone</b> na tela inicial.',
  'Na Home, toque em <b>Ligar</b> nos avisos e depois em <b>Permitir</b>.',
  'Se já tinha negado: <b>Ajustes → Notificações → Ginga</b> e ligue <b>Permitir Notificações</b>.']:[
  'Abra o Ginga no <b>Chrome</b>.',
  'Toque no <b>cadeado</b> ao lado do endereço, depois em <b>Permissões</b> ou <b>Configurações do site</b>.',
  'Em <b>Notificações</b>, escolha <b>Permitir</b>.',
  'Confira também: <b>Configurações do celular → Apps → Chrome → Notificações</b> ligadas.'];
  const motivo={instalar:'No iPhone, os avisos só funcionam com o Ginga instalado na tela inicial.',negado:'Os avisos estão bloqueados para o Ginga neste celular.',nao:'Vamos conferir o que está segurando o aviso.',sem:'Este navegador não mostra avisos de sites.',erro:'O celular não deixou mostrar o aviso.'}[p.why]||'Escolha o seu celular e siga os passos.';
  return`<div class="full"><div class="row"><button class="iconbtn" type="button" aria-label="Voltar" data-a="back">${ic('back','#F5F5F7',22)}</button></div>
<div class="col"><h1>Vamos destravar os avisos</h1><p class="mu">${motivo}</p></div>
<div class="seg"><button type="button" class="${ios?'on':''}" data-a="avos:ios">iPhone</button><button type="button" class="${ios?'':'on'}" data-a="avos:and">Android</button></div>
<div class="card" style="gap:16px">${passos.map((t,i)=>`<div class="step"><span class="nb">${i+1}</span><p class="sm">${t}</p></div>`).join('')}</div>
${ios?`<div class="ban ice">${ic('phone','#8FD3FF',28)}<div><b>Precisa do iOS 16.4 ou mais novo</b><span>Ajustes → Geral → Sobre mostra a versão.</span></div></div>`:''}
<div class="grow"></div><button class="btn" type="button" data-a="aviso">Testar de novo</button>
<a class="link" style="text-align:center;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/${BUG_WA}?text=${encodeURIComponent('Oi, Gubbio! Não estou conseguindo ligar os avisos do Ginga. Meu celular é: ')}">Pedir ajuda ao Gubbio</a></div>`};

function ligaEsperaHTML(names){const n=names.length;return`<div class="scr">${topbar()}<div class="col" style="justify-items:center;text-align:center;gap:16px"><span class="gshield">${ic('shield','#F5C84B',72)}</span><h1>Liga Cerrado</h1><p class="mu">A primeira rodada abre ${dataLonga(CFG.largada)}. Todo mundo começa com 0 XP.</p><span class="lockpill">${ic('lock','#A0A0A5',14)}Ranking fechado até a largada</span></div>
<div class="volta"><div class="row sb"><h2>Na largada</h2><span class="H" style="color:var(--ac)">${n} de 20</span></div><div class="bar"><i class="gfill" style="width:${Math.min(100,n*5)}%"></i></div><span class="lbl mu">Quem entrar até a véspera larga junto</span></div>
<div class="col">${names.map(([nm,c,me],i)=>pRow(nm,c,me,i)).join('')}</div></div>${nav('liga')}`}
function esperaLigaDemo(){const cs=['#8FD3FF','#FF7A90','#C6A8FF','#FFB86B','#F5C84B','#7FE3D4'];return ligaEsperaHTML([[S.profile.name,'#D4FA85',1],...BOTS.slice(0,6).map((b,i)=>[b,cs[i],0])])}

/* ---------- animações da espera ---------- */
function contar(){const el=document.querySelector('.cd .n');if(!el||el.dataset.done)return;const n=+el.textContent;el.dataset.done=1;if(matchMedia('(prefers-reduced-motion: reduce)').matches||n<1)return;let i=0;el.textContent='0';const t=setInterval(()=>{i++;el.textContent=String(Math.min(i,n));if(i>=n){clearInterval(t);el.classList.add('hit')}},Math.max(60,520/n))}
{const f=R.home_after;R.home_after=p=>{f&&f(p);if(PRE())setTimeout(contar,250)}}
document.addEventListener('click',e=>{const b=e.target.closest('.wait .btn[disabled],.wait .lockbtn');if(!b)return;b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake');toast('Calma! Abre em '+dataCurta(CFG.largada)+', junto com todo mundo.')},true);

/* ---------- dia da largada ---------- */
function sheetLargada(){const el=document.createElement('div');el.className='sheetbg';
  const conf=[...Array(28)].map((_,i)=>`<i style="left:${(i*37)%100}%;background:${['#D4FA85','#FF9F43','#8FD3FF','#C6A8FF','#FF7A90','#F5C84B'][i%6]};animation-duration:${2.2+(i%5)*.35}s;animation-delay:${(i%9)*.12}s"></i>`).join('');
  el.innerHTML=`<div class="gconf">${conf}</div><div class="sheet" role="dialog" aria-label="É dia de largada"><span class="grab"></span>
<div class="lgfire"><span class="rays"></span>${ic('fire','#FF9F43',88)}</div>
<div class="col" style="text-align:center;justify-items:center"><h1>É dia de largada!</h1><p class="mu">A Liga Cerrado abriu e todo mundo está com 0 XP. Seu Dia 1 começa agora.</p></div>
<button class="btn" type="button" data-x="1">Bora pro treino</button></div>`;
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-x]')){el.remove();S.largadaSeen=CFG.epoca+':'+CFG.largada;save()}});document.body.append(el)}
{const f=R.home_after;R.home_after=p=>{f&&f(p);if(CFG&&S.profile&&!PRE()&&tk()===CFG.largada&&S.largadaSeen!==CFG.epoca+':'+CFG.largada)setTimeout(()=>{if(U.scr==='home'&&!document.querySelector('.sheetbg'))sheetLargada()},500)}}

/* ---------- navegador de telas (só no app de teste) ---------- */
if(window.__demoDB){
  const D=window.__demoDB,DEV=a=>window.__gdev(a);
  const PERFIL_EX=()=>({age:34,sex:'m',height:178,weight:80,weights:[{k:tk(),kg:80}],name:'Gubbio',goals:['forca'],level:'ini',days:'4',time:'25',places:{casa:'any'},equip:[],pains:[],health:{0:false,1:false,2:false,3:false,4:false,5:false},medical:false});
  const semear=()=>{if(S.profile)return;S.profile=PERFIL_EX();S.logged=true;S.introSeen=true;S.splashSeen=true;S.ligaSeen=1;S.esperaSeen=1;CONSENT=true;
    const H0=healthData();H0.base={k:tk(),disp:3,fol:2,ativ:1,pains:[]};const db=D.load();db.consents.push({user_id:UID,kind:'saude',version:CONSENT_V,accepted_at:new Date().toISOString()});D.save(db);S.epoca=CFG.epoca;applyCfg();save()};
  {const f=openApp;openApp=function(){if(!window.__demoFluxo)semear();return f()}}
  const setCfg=(largada,epoca)=>{CFG={largada,epoca:epoca??CFG.epoca};const db=D.load();db.config[0]={id:1,...CFG};D.save(db);lset('ginga-cfg',CFG)};
  const fase=f=>{semear();if(f==='antes'){setCfg(addK(tk(),2));applyCfg()}else{const novo=PRE();setCfg(tk());if(novo||S.start>tk()){S.start=tk();S.plans={};S.ligaStart=null;S.weekKey=null}catch_();}save()};
  const catch_=()=>{try{catchUp()}catch(e){}};
  const fecharSheets=()=>document.querySelectorAll('.sheetbg').forEach(x=>x.remove());
  const T=[
    ['Começo',[
      ['Abertura do app',()=>root('splash')],
      ...[1,2,3,4,5].map(i=>['Apresentação '+i,()=>root('tpl',{n:'Apresentacao'+i})]),
      ['Criar conta',()=>root('criar')],['Entrar',()=>root('entrar')],['Consentimento dos dados',()=>root('consent')],
      ['Questionário (do começo)',()=>{semear();OB.start(S.profile.name)}],
      ['Ligar os avisos (depois do questionário)',()=>root('tpl',{n:'Notificacao'})],
      ['Instalar no iPhone',()=>root('tpl',{n:'Instalar-iPhone'})],['Instalar no Android',()=>root('tpl',{n:'Instalar-Android'})],
      ['Carregando',()=>root('tpl',{n:'Carregando'})]]],
    ['Antes da largada',[
      ['Home de espera',()=>{fase('antes');S.esperaSeen=1;goHome()}],
      ['Pop-up "Tudo pronto"',()=>{fase('antes');S.esperaSeen=0;goHome()}],
      ['Teste de aviso: "O aviso chegou?"',()=>{fase('antes');S.esperaSeen=1;goHome();setTimeout(sheetChegou,400)}],
      ['Destravar os avisos (iPhone)',()=>{fase('antes');go('avisos',{os:'ios',why:'nao'})}],
      ['Destravar os avisos (Android)',()=>{fase('antes');go('avisos',{os:'and',why:'negado'})}],
      ['Liga antes da largada',()=>{fase('antes');S.ligaSeen=1;root('liga')}],
      ['Perfil antes da largada',()=>{fase('antes');root('perfil')}],
      ['Placar zerado (aviso)',()=>{semear();setCfg(addK(tk(),2),CFG.epoca+1);['weekly_scores','daily_status','mural','boras','research_snapshots'].forEach(t=>{const db=D.load();db[t]=[];D.save(db)});applyCfg();S.esperaSeen=1;goHome()}]]],
    ['Largada e treino',[
      ['É dia de largada!',()=>{fase('dia');S.largadaSeen=0;goHome()}],
      ['Home · dia 1',()=>{fase('dia');S.largadaSeen=CFG.epoca+':'+CFG.largada;goHome()}],
      ['Check-in do corpo (antes do treino)',()=>{fase('dia');S.largadaSeen=CFG.epoca+':'+CFG.largada;goHome();setTimeout(()=>ACT.start(),300)}],
      ['Treino concluído (comemoração)',()=>{fase('dia');S.largadaSeen=CFG.epoca+':'+CFG.largada;goHome();setTimeout(()=>DEV('quick'),300)}],
      ['Desafio Relâmpago: escolher',()=>{fase('dia');S.largadaSeen=CFG.epoca+':'+CFG.largada;DEV('rel');setTimeout(()=>{const w=relActive();if(w)go('relesc',{w:w.id})},300)}],
      ['Dia seguinte',()=>{fase('dia');DEV('day')}],
      ['Fim da rodada (resultado da semana)',()=>{fase('dia');DEV('week')}]]],
    ['Liga e sequência',[
      ['Boas-vindas da liga',()=>{semear();root('tpl',{n:'Liga-Boasvindas'})}],
      ['Liga · ranking',()=>{fase('dia');S.ligaSeen=1;root('liga')}],
      ['Mural com fotos (exemplo)',()=>{fase('dia');S.ligaSeen=1;fotosExemplo();LB=null;root('liga',{tab:'mural'});setTimeout(()=>loadLB(),50)}],
      ['Tirar foto do treino (câmera)',()=>{fase('dia');openCam('treino')}],
      ['Sequência salva',()=>{semear();root('tpl',{n:'Sequencia-Salva'})}],
      ['Sequência perdida',()=>{semear();root('tpl',{n:'Sequencia-Perdida'})}],
      ['Protetor ganho',()=>{semear();root('tpl',{n:'Protetor-Ganho'})}],
      ['Baú fechado',()=>{fase('dia');S.baus=S.baus||{};S.baus['v-0']='ready';save();root('tpl',{n:'Bau-Fechado',b:'v-0'})}],
      ['Baú abrindo (prêmio)',()=>{fase('dia');S.baus=S.baus||{};S.baus['v-0']='ready';save();root('tpl',{n:'Bau-Abrindo',b:'v-0'})}],
      ['Alerta de Relâmpago',()=>{fase('dia');S.largadaSeen=CFG.epoca+':'+CFG.largada;DEV('rel');setTimeout(()=>{const w=relActive();root('tpl',{n:'Relampago-Alerta',w:w&&w.id})},300)}]]],
    ['Perfil e outros',[
      ['Perfil',()=>{fase('dia');root('perfil')}],['Conquistas',()=>{semear();root('perfil');go('cqs')}],
      ['Privacidade',()=>{semear();go('privacidade')}],['Trocar senha',()=>{semear();go('senha')}],
      ['Avisos no celular (Perfil)',()=>{fase('dia');root('perfil');setTimeout(()=>{const a=document.getElementById('avisos');if(a)scrollTo(0,a.getBoundingClientRect().top+scrollY-16)},120)}],
      ['Como os avisos chegam (exemplos)',()=>{fase('dia');goHome();setTimeout(bannerDemo,500)}],
      ['Pedido para instalar · Android',()=>{fase('dia');window.__plat='and';BIP={prompt(){},userChoice:new Promise(r=>setTimeout(()=>r({outcome:'accepted'}),700))};goHome();setTimeout(()=>sheetInstalar(true),400)}],
      ['Pedido para instalar · iPhone',()=>{fase('dia');window.__plat='ios';goHome();setTimeout(()=>sheetInstalar(true),400)}],
      ['Sem internet',()=>root('tpl',{n:'Sem-Internet'})],['Erro',()=>root('tpl',{n:'Erro'})]]]];
  const fotosExemplo=()=>{const db=D.load(),F=window.__demoFiles,f=F.files();const cores=[['#D4FA85','#2a3a12'],['#8FD3FF','#12263a'],['#FF9F43','#3a2410']];
    ['bot-0','bot-1','bot-3'].forEach((id,i)=>{const c=document.createElement('canvas');c.width=480;c.height=600;const g=c.getContext('2d'),gr=g.createLinearGradient(0,0,480,600);gr.addColorStop(0,cores[i][1]);gr.addColorStop(1,'#101010');g.fillStyle=gr;g.fillRect(0,0,480,600);
      g.fillStyle=cores[i][0];g.beginPath();g.arc(240,250,90,0,7);g.fill();g.fillRect(150,350,180,160);g.fillStyle='#F5F5F7';g.font='800 30px Inter,sans-serif';g.textAlign='center';g.fillText('Foto de exemplo',240,570);
      const ts=Date.now()-(i*26+2)*36e5,path=id+'/'+ts+'.jpg';f[path]={u:c.toDataURL('image/jpeg',.7),at:new Date(ts).toISOString()};
      if(!db.mural.some(m=>m.foto===path))db.mural.push({id:db.mural.length+1,user_id:id,kind:'treino',ref:'foto',amount:null,foto:path,created_at:new Date(ts).toISOString()})});
    if(!db.mural.some(m=>m.user_id==='bot-2'&&m.ref==='foto'))db.mural.push({id:db.mural.length+1,user_id:'bot-2',kind:'treino',ref:'foto',amount:null,foto:null,created_at:new Date(Date.now()-5*36e5).toISOString()});
    F.setFiles(f);D.save(db)};
  const abrir=(gi,ii)=>{fecharSheets();try{T[gi][1][ii][1]();save()}catch(e){console.error(e);toast('Essa tela não abriu sozinha. Tente pelo fluxo normal.')}scrollTo(0,0)};
  const painel=()=>{fecharSheets();const el=document.createElement('div');el.className='sheetbg telasbg';
    el.innerHTML=`<div class="sheet telas" role="dialog" aria-label="Escolher tela"><span class="grab"></span><div class="row sb"><div class="col" style="gap:4px"><h2>Ver uma tela</h2><p class="xs mu">Só no app de teste. As telas funcionam como no app de verdade.</p></div><button class="iconbtn" type="button" data-x="1" aria-label="Fechar">${ic('x','#F5F5F7',20)}</button></div>
${T.map(([g,its],gi)=>`<section class="col" style="gap:8px"><span class="lbl" style="color:var(--ac)">${g}</span><div class="tgrid">${its.map(([t],ii)=>`<button type="button" class="tbtn" data-t="${gi}:${ii}">${t}</button>`).join('')}</div></section>`).join('')}
<button class="link" type="button" data-r="1">Apagar tudo e começar do zero</button></div>`;
    el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-x]'))return el.remove();const b=e.target.closest('[data-t]');if(b){const[g,i]=b.dataset.t.split(':').map(Number);el.remove();abrir(g,i)}
      if(e.target.closest('[data-r]')){D.reset();try{Object.keys(localStorage).filter(k=>/ginga/i.test(k)).forEach(k=>localStorage.removeItem(k))}catch(x){}location.reload()}});document.body.append(el)};
  const pill=document.createElement('button');pill.type='button';pill.className='demopill';pill.innerHTML=`${ic('list','#F5C84B',14)}Telas`;pill.addEventListener('click',painel);document.body.append(pill);
  setInterval(()=>{pill.style.display=document.querySelector('.telasbg')?'none':''},400);
}

/* ---------- botão de bug (sempre visível) ---------- */
{const BUGS=window.GINGA_BUGS||'';
 if(BUGS){
  const bugTexto=()=>{const dev=/iPhone|iPad/.test(navigator.userAgent)?'iPhone':/Android/.test(navigator.userAgent)?'Android':'Computador';
    return`Bug no Ginga (versão ${VERSAO})\nAparelho: ${dev} · ${innerWidth}x${innerHeight}\nTela: ${U.scr||'?'}\nData: ${new Date().toLocaleString('pt-BR')}\n\nO que aconteceu:\n`};
  bugLink=()=>BUGS;
  document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href="'+BUGS+'"]');if(!a)return;try{navigator.clipboard&&navigator.clipboard.writeText(bugTexto())}catch(x){}setTimeout(()=>toast('Os dados do aparelho foram copiados. Cole no grupo junto com o print.',4200),200)},true);
  const BUGIC='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M9 4.5a3 3 0 0 1 6 0V6h-6V4.5ZM6.3 7.6 4.2 5.5 2.8 6.9l2.1 2.1A6 6 0 0 0 5 10H2v2h3v1a7 7 0 0 0 .2 1.5H2v2h3.9A7 7 0 0 0 11 20.9V11h2v9.9a7 7 0 0 0 5.1-4.4H22v-2h-3.2A7 7 0 0 0 19 13v-1h3v-2h-3a6 6 0 0 0 .1-1l2.1-2.1-1.4-1.4-2.1 2.1A3 3 0 0 0 15 7H9a3 3 0 0 0-2.7.6Z"/></svg>';
  const sheetBug=()=>{const el=document.createElement('div');el.className='sheetbg bugbg';
    el.innerHTML=`<div class="sheet" role="dialog" aria-label="Avisar um bug"><span class="grab"></span>
<div class="col" style="text-align:center;justify-items:center"><span class="bugico">${BUGIC.replace('width="16" height="16"','width="32" height="32"')}</span><h1>Achou um bug?</h1><p class="mu">Avise no grupo de bugs e dúvidas do Ginga. Isso ajuda muito nesta fase de teste.</p></div>
<div class="card" style="gap:16px"><div class="step"><span class="nb">1</span><p class="sm">Tire um <b>print</b> da tela com o problema. Se precisar, feche isto, tire o print e toque no botão de novo.</p></div>
<div class="step"><span class="nb">2</span><p class="sm">Toque em <b>Abrir o grupo</b>. Os dados do seu aparelho já vão copiados.</p></div>
<div class="step"><span class="nb">3</span><p class="sm">No grupo, cole o texto, mande o print e conte o que aconteceu.</p></div></div>
<a class="btn" href="${esc(BUGS)}" target="_blank" rel="noopener" style="text-decoration:none">Abrir o grupo de bugs</a>
<button class="link" type="button" data-x="1">Agora não</button></div>`;
    el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-x]')||e.target.closest('a'))setTimeout(()=>el.remove(),50)});document.body.append(el)};
  const tab=document.createElement('button');tab.type='button';tab.className='bugtab';tab.setAttribute('aria-label','Avisar um bug');tab.innerHTML=BUGIC+'<span>Bug?</span>';tab.addEventListener('click',sheetBug);document.body.append(tab);
  setInterval(()=>{tab.style.display=document.querySelector('.bugbg,.telasbg')||U.scr==='splash'?'none':''},400);
 }}

/* ---------- fotos no Mural (beta 0.9) ----------
   Foto opcional, tirada na hora. Com "Mostrar a foto no Mural" ligado, ela vai para a pasta
   fechada "fotos" no Supabase e aparece no Mural da liga por 7 dias. Desligado, o Mural mostra
   só que a pessoa tirou a foto. Depois de 7 dias a foto some e o app apaga o arquivo. */
const FOTO_DIAS=7,FOTOURL={};
const fotoViva=x=>x.foto&&Date.now()-new Date(x.created_at)<FOTO_DIAS*864e5;
function encolher(dataUrl,max=960,q=.72){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);c.toBlob(b=>b?ok(b):no(new Error('blob')),'image/jpeg',q)};im.onerror=no;im.src=dataUrl})}
async function enviarFoto(entry,img){try{const blob=await encolher(img),path=`${UID}/${Date.now()}.jpg`;
    const r=await sb.storage.from('fotos').upload(path,blob,{contentType:'image/jpeg',upsert:false});if(r.error)throw r.error;entry.foto=path;FOTOURL[path]={u:img,exp:Date.now()+36e5}}
  catch(e){toast('Não deu para enviar a foto agora. No Mural vai aparecer que você registrou o treino.',4200)}
  (S.outbox=S.outbox||[]).push(entry);save();pushDb()}
{const f=ACT.camsave;ACT.camsave=()=>{const img=U.p.img,mural=!!U.p.mural,ja=S.photoDays[tk()],ctx=U.p.ctx,g=U.p.g;f();if(ja||!img)return;
  if(!mural){feed(`registrou o ${ctx==='rel'?'Relâmpago':'treino'} com foto`);save();return}
  if(!NET||!sb||!UID)return;const ob=S.outbox||[],i=ob.map(x=>x.ref).lastIndexOf('foto');if(i<0)return;const entry=ob.splice(i,1)[0];save();enviarFoto(entry,img)}}
{const f=R.cam;R.cam=p=>{const h=f(p);return typeof h!=='string'?h:h.replace('Mostrar no Mural</b><span class="sm mu">A galera da liga vê seu registro.</span>','Mostrar a foto no Mural</b><span class="sm mu">'+(p.mural?'A turma da liga vê a sua foto por 7 dias.':'Desligado: o Mural mostra só que você tirou a foto.')+'</span>').replace('A foto não sai do seu celular nesta versão.','Você escolhe se a foto aparece no Mural da liga. Ela some depois de 7 dias.')}}
async function urlsFotos(){if(!LB||!sb)return;const ps=(LB.m||[]).filter(fotoViva).map(x=>x.foto).filter(p=>!FOTOURL[p]||FOTOURL[p].exp<Date.now()+6e4);if(!ps.length)return;
  try{const r=await sb.storage.from('fotos').createSignedUrls(ps,3600);(r.data||[]).forEach(x=>{if(x.signedUrl)FOTOURL[x.path]={u:x.signedUrl,exp:Date.now()+36e5}});if(U.scr==='liga')refresh()}catch(e){}}
let LIMPO=0;async function limparFotos(){if(!sb||!UID||Date.now()-LIMPO<36e5)return;LIMPO=Date.now();try{const r=await sb.storage.from('fotos').list(UID,{limit:100});
  const velhas=(r.data||[]).filter(o=>o.created_at&&Date.now()-new Date(o.created_at)>FOTO_DIAS*864e5).map(o=>UID+'/'+o.name);if(velhas.length)await sb.storage.from('fotos').remove(velhas)}catch(e){}}
{const f=loadLB;loadLB=async function(){const r=await f();urlsFotos();limparFotos();return r}}
ACT.apagafoto=async id=>{const x=LB&&LB.m.find(m=>String(m.id)===String(id));if(!x||x.user_id!==UID)return;if(!confirmaFoto())return;
  try{if(x.foto)await sb.storage.from('fotos').remove([x.foto]);await sb.from('mural').delete().eq('id',x.id);LB.m=LB.m.filter(m=>m!==x);toast('Foto apagada do Mural.');refresh()}catch(e){toast('Não deu para apagar agora. Tente de novo com internet.')}};
const confirmaFoto=()=>true;
const CAMIC=c=>`<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="${c}" d="M9 3 7.2 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z"/></svg>`;
const fAgo=at=>{const m=Math.max(1,Math.round((Date.now()-new Date(at))/6e4));return m<60?`há ${m} min`:m<1440?`há ${Math.round(m/60)} h`:m<2880?'ontem':`há ${Math.floor(m/1440)} dias`};
const fResta=at=>{const d=Math.ceil((new Date(at).getTime()+FOTO_DIAS*864e5-Date.now())/864e5);return d<=1?'some amanhã':`some em ${d} dias`};
const fNome=x=>x.user_id===UID?'Você':esc(LB.names[x.user_id]);
const fAv=x=>`<span class="av" style="background:${x.user_id===UID?'#D4FA85':avc(LB.names[x.user_id])}">${esc(LB.names[x.user_id][0].toUpperCase())}</span>`;
const fImg=(x,cls='fimg')=>{const u=FOTOURL[x.foto]?.u;return`<div class="${cls}">${u?`<img src="${esc(u)}" alt="Foto do treino de ${esc(LB.names[x.user_id])}" loading="lazy" onerror="this.parentNode.classList.add('off')">`:''}<span>${CAMIC('#555')}</span></div>`};
const fLay=()=>['grande','mini','faixa'].includes(S.fotoLay)?S.fotoLay:'grande';
function fPost(x,lay){const me=x.user_id===UID,txt=`<p class="sm"><b>${fNome(x)}</b> postou uma foto do treino.</p>`;
  if(lay==='grande')return`<article class="pf">${fAv(x)}<div class="pfb">${txt}<span class="xs mu">${fAgo(x.created_at)}</span>
<button type="button" class="pfimg" data-a="verfoto:${x.id}" aria-label="Ver a foto maior">${fImg(x)}</button>
<div class="row sb"><span class="xs mu row g8">${CAMIC('#A0A0A5')}${fResta(x.created_at)}</span>${me?`<button type="button" class="mini g" data-a="apagafoto:${x.id}">Apagar</button>`:''}</div></div></article>`;
  if(lay==='mini')return`<div class="post">${fAv(x)}<div style="flex:1;display:grid;gap:4px">${txt}<span class="xs mu">${fAgo(x.created_at)} · ${fResta(x.created_at)}</span></div><button type="button" class="pfmini" data-a="verfoto:${x.id}" aria-label="Ver a foto">${fImg(x)}</button></div>`;
  return`<div class="post">${fAv(x)}<div style="flex:1;display:grid;gap:4px">${txt}<span class="xs mu">${fAgo(x.created_at)}</span></div><button type="button" class="pfcam" data-a="verfoto:${x.id}" aria-label="Ver a foto">${CAMIC('#121212')}</button></div>`}
{const base=ligaMural;ligaMural=function(){const h=base();if(!LB)return h;
  const ini=h.indexOf('<div class="post">'),fim=h.indexOf('<p class="xs mu" style="text-align:center">O Mural mostra');if(ini<0||fim<0)return h;
  const lay=fLay(),ms=LB.m.filter(x=>LB.names[x.user_id]),fotos=ms.filter(fotoViva);
  const corpo=ms.map(x=>fotoViva(x)?fPost(x,lay):`<div class="post">${fAv(x)}<div style="flex:1;display:grid;gap:4px"><p class="sm"><b>${fNome(x)}</b> ${esc(muralTxt(x))}</p><span class="xs mu">${fAgo(x.created_at)}</span></div></div>`).join('');
  const faixa=lay==='faixa'&&fotos.length?`<section class="col" style="gap:8px"><div class="row sb"><h2>Fotos da semana</h2><span class="sm mu">${fotos.length}</span></div><div class="ffaixa">${fotos.map(x=>`<button type="button" class="ftile" data-a="verfoto:${x.id}">${fImg(x)}<span class="ftn">${fNome(x)}</span></button>`).join('')}</div></section>`:'';
  const demo=window.__demoDB?`<div class="card" style="gap:8px;border-style:dashed;border-color:#F5C84B66"><span class="xs" style="color:#F5C84B">Só no app de teste · visual das fotos</span><div class="seg">${[['grande','Grande'],['mini','Miniatura'],['faixa','Faixa']].map(([k,t])=>`<button type="button" class="${lay===k?'on':''}" data-a="fotolay:${k}">${t}</button>`).join('')}</div></div>`:'';
  return h.slice(0,ini)+demo+faixa+corpo+h.slice(fim)}}
ACT.fotolay=k=>{S.fotoLay=k;save();refresh()};
ACT.verfoto=id=>{const x=LB&&LB.m.find(m=>String(m.id)===String(id));if(!x||!fotoViva(x))return;const me=x.user_id===UID;
  const el=document.createElement('div');el.className='sheetbg';
  el.innerHTML=`<div class="sheet" role="dialog" aria-label="Foto do treino"><span class="grab"></span><div class="row g16">${fAv(x)}<div style="flex:1"><b class="sm">${fNome(x)}</b><span class="xs mu" style="display:block">${fAgo(x.created_at)} · ${fResta(x.created_at)}</span></div><button class="iconbtn" type="button" data-x="1" aria-label="Fechar">${ic('x','#F5F5F7',20)}</button></div>
${fImg(x,'fimg fbig')}${me?`<button type="button" class="sec" data-d="1">Apagar do Mural</button>`:''}</div>`;
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-x]'))el.remove();if(e.target.closest('[data-d]')){el.remove();ACT.apagafoto(x.id)}});document.body.append(el)};

/* ================= avisos no celular e instalar (beta 0.9) =================
   O celular assina os avisos (Web Push) e o banco decide quando mandar:
   Bora!, foto nova, ranking e lembrete de treino (veja supabase-avisos.sql). */
const VAPIDK=window.GINGA_VAPID||'';
const b64u=s=>{const b=atob((s+'='.repeat((4-s.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))};
const isMob=()=>!!window.__plat||/iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
const iosInApp=()=>!window.__plat&&isIOS()&&!/Safari\//.test(navigator.userAgent);   // Instagram, Facebook e outros navegadores de dentro de apps
let BIP=null,PUSHT=0;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();BIP=e;setTimeout(talvezInstalar,1200)});
addEventListener('appinstalled',()=>{S.instOk=true;BIP=null;save();document.querySelectorAll('.instbg').forEach(x=>x.remove());toast('Pronto! O Ginga está na sua tela inicial.',3600);refresh()});

async function assinarPush(forca){
  if(!NET||!sb||!UID||!VAPIDK||!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window)||Notification.permission!=='granted')return false;
  if(!forca&&Date.now()-PUSHT<6*36e5)return!!S.pushOk;PUSHT=Date.now();
  try{const reg=await navigator.serviceWorker.getRegistration();if(!reg)return false;
    let s=await reg.pushManager.getSubscription();if(!s)s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(VAPIDK)});
    const j=s.toJSON(),r=await sb.rpc('salvar_aviso',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth});if(r.error)throw r.error;
    S.pushOk=true;S.pushEp=j.endpoint;save();return true}catch(e){S.pushOk=false;save();return false}}
{const f=ACT.aviso;ACT.aviso=async(...a)=>{if(isIOS()&&!isStand())return sheetInstalar();const r=await f(...a);if('Notification'in window&&Notification.permission==='granted'){await assinarPush(true);refresh()}return r}}
{const f=loadLB;loadLB=async function(){const r=await f();assinarPush();lerPrefs();return r}}
{const f=leave;leave=async function(...a){try{if(sb&&S.pushEp)await sb.rpc('tirar_aviso',{p_endpoint:S.pushEp})}catch(e){}S.pushOk=false;S.pushEp=null;return f.apply(this,a)}}

/* o que a pessoa quer receber */
const AVT=[['bora','hand','Bora! da turma','Na hora em que alguém te manda'],['treino','clock','Lembrete de treino','19h, e às 21h se a sequência estiver em risco'],['ranking','medal','Te passaram na liga','No máximo 1 por dia'],['fotos','heart','Fotos novas no Mural','Só se você ainda não treinou, 1 por dia']];
const avp=()=>Object.assign({bora:true,treino:true,ranking:true,fotos:true},S.avp||{});
let PREFS=0;async function lerPrefs(){if(!sb||!UID||PREFS)return;PREFS=1;try{const r=await sb.from('aviso_prefs').select('bora,treino,ranking,fotos').eq('user_id',UID).maybeSingle();if(r.data){S.avp=r.data;save()}}catch(e){}}
ACT.avp=async k=>{const p=avp();p[k]=!p[k];S.avp=p;save();refresh();
  try{const r=await sb.from('aviso_prefs').upsert({user_id:UID,...p,updated_at:new Date().toISOString()});if(r.error)throw r.error}catch(e){toast('Não deu para salvar agora. Tente de novo com internet.')}};
function avisosCard(){const p=avp(),perm='Notification'in window?Notification.permission:'x',ok=S.pushOk&&perm==='granted';
  const topo=ok?`<div class="ban ok">${ic('check','#D4FA85',24)}<div><b>Ligados neste celular</b><span>Os avisos chegam mesmo com o Ginga fechado.</span></div></div>`
    :isIOS()&&!isStand()?`<div class="ban ice">${ic('phone','#8FD3FF',24)}<div><b>Instale o Ginga para receber</b><span>No iPhone, os avisos só chegam com o Ginga na tela inicial.</span></div></div><button class="btn" type="button" data-a="instalar">${ic('plussq','#121212',20)}Instalar o Ginga</button>`
    :`<div class="ban ice">${ic('bell','#8FD3FF',24)}<div><b>Desligados neste celular</b><span>${perm==='denied'?'O celular está bloqueando os avisos do Ginga.':'Ligue para saber do Bora!, da liga e do seu treino.'}</span></div></div><button class="btn" type="button" data-a="${perm==='denied'?'nav:avisos':'aviso'}">${ic('bell','#121212',20)}${perm==='denied'?'Como destravar':'Ligar os avisos'}</button>`;
  return`<section class="col16" id="avisos"><h2>Avisos no celular</h2>${topo}<div class="grp">${AVT.map(([k,icn,t,s2])=>`<button type="button" data-a="avp:${k}"><span class="lic">${ic(icn,'#A0A0A5',20)}</span><span style="flex:1"><b style="display:block">${t}</b><span class="sm mu">${s2}</span></span><span class="toggle ${p[k]?'on':''}"><i></i></span></button>`).join('')}</div><p class="xs mu">Nunca mandamos aviso entre 22h e 7h.</p></section>`}
{const f=R.perfil;R.perfil=p=>{const h=f(p);if(typeof h!=='string')return h;const m='<section class="col16"><h2>Conta</h2>';return h.includes(m)?h.replace(m,avisosCard()+m).replace('<b style="display:block">Avisos</b>','<b style="display:block">Lembretes dentro do app</b>'):h}}
{const f=ACT.nav;ACT.nav=k=>{if(k==='avisos')return go('avisos',{os:isIOS()?'ios':'and',why:'negado'});return f(k)}}

/* instalar na tela inicial: Android com um toque, iPhone com o passo a passo */
const SHAREIC='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="#8FD3FF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 15V3m0 0L8 7m4-4 4 4M7 10H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1"/></svg>';
function sheetInstalar(auto){document.querySelectorAll('.instbg').forEach(x=>x.remove());const and=!isIOS(),um=and&&BIP;
  if(and&&!BIP&&!auto)return go('tpl',{n:'Instalar-Android'});
  const el=document.createElement('div');el.className='sheetbg instbg';
  const corpo=um?`<button class="btn" type="button" data-i="1">${ic('plussq','#121212',20)}Instalar o Ginga</button><p class="xs mu" style="text-align:center">O celular pergunta se pode instalar. Toque em <b>Instalar</b>.</p>`
    :iosInApp()?`<div class="card" style="gap:16px"><div class="step"><span class="nb">1</span><p class="sm">Este link abriu dentro de outro app. Toque em <b>•••</b> ou no ícone de <b>bússola</b> e escolha <b>Abrir no Safari</b>.</p></div><div class="step"><span class="nb">2</span><p class="sm">No Safari, toque aqui de novo em <b>Instalar o Ginga</b>.</p></div></div><button class="btn" type="button" data-c="1">${ic('copy','#121212',20)}Copiar o link do Ginga</button>`
    :`<div class="card" style="gap:16px"><div class="step"><span class="nb">1</span><p class="sm">Toque em <b>Compartilhar</b> ${SHAREIC} na barra do Safari. Se não aparecer, toque em <b>•••</b> primeiro.</p></div><div class="step"><span class="nb">2</span><p class="sm">Role a lista e toque em <b>Adicionar à Tela de Início</b>.</p></div><div class="step"><span class="nb">3</span><p class="sm">Toque em <b>Adicionar</b>. Depois abra o Ginga <b>pelo ícone novo</b> e ligue os avisos.</p></div></div><div class="instseta">${ic('down','#8FD3FF',28)}</div>`;
  el.innerHTML=`<div class="sheet" role="dialog" aria-label="Instalar o Ginga"><span class="grab"></span><div class="row g16"><img src="icon-192.png" alt="" class="instico"><div style="flex:1"><h2>Ginga na tela inicial</h2><p class="sm mu">Abre com um toque, como um app, e é o que libera os avisos de treino, Bora! e liga.</p></div></div>
${corpo}<button class="link" type="button" data-x="1">${um||!iosInApp()?'Agora não':'Fechar'}</button></div>`;
  el.addEventListener('click',async e=>{if(e.target===el||e.target.closest('[data-x]'))return el.remove();
    if(e.target.closest('[data-c]')){try{await navigator.clipboard.writeText(location.origin+'/');toast('Link copiado. Cole no Safari.')}catch(x){toast(location.origin)}}
    if(e.target.closest('[data-i]')&&BIP){const b=BIP;BIP=null;try{b.prompt();const c=await b.userChoice;if(c&&c.outcome==='accepted'){S.instOk=true;save();el.remove()}else toast('Tudo bem. Dá para instalar depois pelo Perfil.')}catch(x){el.remove();go('tpl',{n:'Instalar-Android'})}}});
  document.body.append(el)}
ACT.instalar=()=>sheetInstalar();
function talvezInstalar(){if(!S.profile||!S.logged||isStand()||S.instOk||!isMob()||U.scr!=='home'||document.querySelector('.sheetbg'))return;
  if(!isIOS()&&!BIP)return;if(Date.now()-(S.instAskAt||0)<3*864e5)return;S.instAskAt=Date.now();save();sheetInstalar(true)}
{const f=R.home_after;R.home_after=p=>{f&&f(p);setTimeout(talvezInstalar,1600);irPendente()}}
{const f=afterNotif;afterNotif=function(){if('Notification'in window&&Notification.permission==='granted')assinarPush(true);if(!isStand()&&isMob()&&(BIP||isIOS())){S.logged=true;save();root('tpl',{n:'Carregando'});setTimeout(()=>sheetInstalar(true),1800);return}return f.apply(this,arguments)}}

/* tocar no aviso abre a tela certa */
let IR=/^#(liga|mural)$/.test(location.hash)?location.hash:null;
function irPara(h){if(!S.profile||PRE())return;try{history.replaceState(null,'',location.pathname)}catch(e){}root('liga',{tab:h==='#mural'?'mural':'rank'});loadLB()}
function irPendente(){if(!IR)return;const h=IR;IR=null;setTimeout(()=>irPara(h),60)}
if('serviceWorker'in navigator)navigator.serviceWorker.addEventListener('message',e=>{const u=e.data&&e.data.ginga==='ir'&&String(e.data.url||'');const m=u&&u.match(/#(liga|mural)$/);if(m)irPara('#'+m[1])});

function bannerDemo(){const ex=[['Bora! 💪','Ana te mandou um Bora! Bora treinar?'],['Te passaram na liga','Rafa passou você. Faltam 21 XP para recuperar.'],['Foto nova no Mural 📸','Caio já treinou e postou foto. E você?'],['Seu treino de hoje te espera','Sua sequência de 4 dias está esperando. Bora?'],['Última chamada 🔥','Sua sequência de 4 dias acaba à meia-noite.']];
  let i=0;const show=()=>{document.querySelectorAll('.pushdemo').forEach(x=>x.remove());if(i>=ex.length)return;const[t,b]=ex[i++];const el=document.createElement('div');el.className='pushdemo';
    el.innerHTML=`<img src="icon-192.png" alt=""><div style="flex:1;min-width:0"><div class="row sb"><b>${t}</b><span>agora</span></div><p>${b}</p></div>`;el.addEventListener('click',()=>{el.remove();i=ex.length});document.body.append(el);setTimeout(show,3200)};show()}

/* ================= início ================= */
if(S.profile&&!S.start)S.start=tk();
if(S.profile)catchUp();
render();
}
