{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const RAY=['Fruits et légumes','Viandes et poissons','Crémerie et œufs','Épicerie salée','Épicerie sucrée','Épices et condiments','Boulangerie','Surgelés','Boissons','Autre'];
const UNITS=['g','ml','pièce','c. à soupe','c. à café','gousse','tranche','botte','brin','pincée','sachet','boîte','pot'];
const BASE=[
['Fruits et légumes','pièce','Tomate,Oignon,Échalote,Carotte,Courgette,Aubergine,Poivron,Poireau,Citron,Pomme,Avocat,Concombre,Salade'],['Fruits et légumes','g','Pomme de terre,Champignon,Épinard,Haricot vert,Brocoli'],['Fruits et légumes','gousse','Ail'],['Fruits et légumes','botte','Persil,Basilic'],
['Viandes et poissons','g','Blanc de poulet,Bœuf haché,Lardons,Saumon'],['Viandes et poissons','tranche','Jambon'],
['Crémerie et œufs','pièce','Œuf'],['Crémerie et œufs','g','Beurre,Gruyère râpé,Parmesan,Mozzarella,Crème fraîche'],['Crémerie et œufs','ml','Lait,Crème liquide'],
['Épicerie salée','g','Pâtes,Riz,Farine,Lentilles,Pois chiches,Concentré de tomate'],['Épicerie salée','ml','Lait de coco'],['Épicerie salée','c. à soupe',"Huile d'olive,Vinaigre"],
['Épicerie sucrée','g','Sucre,Chocolat noir'],['Épicerie sucrée','sachet','Levure chimique'],['Épices et condiments','pincée','Sel,Poivre'],['Épices et condiments','c. à café','Curry,Cumin,Moutarde']];
const KEY='appli-courses:donnees',COLS=['ingredients','recettes','courses','coches'];
let ready=false,I=new Map,R=new Map,S=new Map,C=new Map;
let view='courses',cur=null,draft=null,dlg=null,asked=null,pers={};
const store={get(k,d){try{return localStorage.getItem('appli-courses:'+k)??d}catch{return d}},set(k,v){try{localStorage.setItem('appli-courses:'+k,v)}catch{}}};
const defN=()=>Math.max(1,+store.get('personnes',2)||2);

// durées, en minutes : Rapide jusqu'à RAPIDE, Normale jusqu'à NORMALE, Longue au-delà
const RAPIDE=20,NORMALE=45;
const DUREES=[['Rapide',`${RAPIDE} min ou moins`,m=>m!=null&&m<=RAPIDE],['Normale',`jusqu’à ${NORMALE} min`,m=>m>RAPIDE&&m<=NORMALE],['Longue',`plus de ${NORMALE} min`,m=>m>NORMALE],['Inconnue','durée à indiquer dans la recette',m=>m==null]];
const mins=m=>m==null?'':m<60?`${m} min`:`${Math.floor(m/60)} h${m%60?' '+String(m%60).padStart(2,'0'):''}`;
// quantités
const num=s=>{s=String(s??'').trim().replace(',','.');if(!s)return null;const f=s.match(/^(\d+)\s*\/\s*(\d+)$/),n=f?f[1]/f[2]:+s;return Number.isFinite(n)&&n>0?n:NaN};
const fr=(n,d=2)=>n.toLocaleString('fr-FR',{maximumFractionDigits:d});
const inp=n=>n==null?'':String(+n.toFixed(4)).replace('.',',');
const isSpoon=u=>u.startsWith('c. à')||u==='pincée';
const buyN=(n,u)=>isSpoon(u)?Math.ceil(n*2-1e-6)/2:Math.ceil(n-1e-6);
// prix : €/kg × grammes ; null si une donnée manque
const eur=n=>n.toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const grams=g=>g.unite==='g'?1:g.poids??(g.unite==='ml'?1:null);
const bulk=u=>u==='g'||u==='ml';
const cost=(n,g)=>n==null?null:!bulk(g.unite)&&g.prixU!=null?n*g.prixU:g.prix==null||grams(g)==null?null:n*grams(g)/1000*g.prix;
function qty(n,u,buy){
 if(n==null)return'';
 const spoon=isSpoon(u);
 if(buy)n=buyN(n,u);
 if(u==='g'||u==='ml')return n>=1000?fr(n/1000)+(u==='g'?' kg':' l'):fr(n,n<10?1:0)+' '+u;
 if(u==='pièce')return fr(n);
 return fr(n)+' '+u+(n>=2&&!spoon||n>=2&&u==='pincée'?'s':'');
}
// doublons
const norm=s=>s.toLowerCase().replace(/œ/g,'oe').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w&&!/^(de|du|des|d|l|la|le|les|a|au|aux|en)$/.test(w)).map(w=>w.length>3?w.replace(/[sx]$/,''):w).join(' ');
function lev(a,b){let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=c}return p[b.length]}
function twins(name,skip){
 const n=norm(name),r={same:null,near:[]};if(!n)return r;const w=n.split(' ');
 for(const x of I.values()){if(x.id===skip)continue;const m=norm(x.nom),v=m.split(' ');
  if(m===n)r.same=x;else if(w.every(k=>v.includes(k))||v.every(k=>w.includes(k))||Math.min(n.length,m.length)>3&&lev(n,m)<=(n.length>6?2:1))r.near.push(x)}
 return r;
}
// saisons en France métropolitaine, à titre indicatif : « noms : premier mois-dernier mois »
// Un nom absent, ou sans mois, est considéré comme disponible toute l'année.
const SAISONS=`tomate,poivron,aubergine,haricot vert,melon,pastèque,pêche,nectarine,framboise:6-9
courgette,artichaut,basilic:5-9;concombre:4-9;piment,prune,myrtille:7-9;mirabelle,mûre:8-9;petits pois,fève,cerise:5-7
asperge,rhubarbe:4-6;fraise:4-7;abricot,groseille,cassis:6-8;radis:3-9;salade,laitue,roquette,ciboulette,menthe:4-10
épinard:3-6,9-11;blette:5-11;brocoli,fenouil:6-11;céleri branche:7-11;figue:7-10;maïs,raisin:8-10;coing,noix:9-11;châtaigne,marron:10-12
chou,chou bruxelles,chou rouge,chou blanc,chou vert,chou kale,chou frisé,céleri rave,patate douce:9-3;chou fleur,poireau:9-4
potiron,potimarron,butternut,courge,citrouille:9-2;endive:10-4;navet:10-5;mâche,panais,topinambour,betterave,rutabaga,salsifis:10-3
poire:8-3;pomme:8-4;kiwi,orange:11-4;clémentine,mandarine:11-2;pamplemousse:12-6;pomme de terre:`.split(/[;\n]/).flatMap(l=>{
 const[noms,plages]=l.split(':'),mois=[];
 for(const p of plages.split(',').filter(Boolean)){const[a,b]=p.split('-').map(Number);for(let m=a;;m=m%12+1){mois.push(m);if(m===b)break}}
 return noms.split(',').map(n=>({mots:norm(n).split(' '),mois}))});
const MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
// le nom reconnu le plus précis l'emporte, puis le premier dans le nom (« Tomate cerise » est une tomate)
const moisVus=new Map;
function autoMois(nom){if(!moisVus.has(nom))moisVus.set(nom,calcMois(nom));return moisVus.get(nom)}
function calcMois(nom){
 const w=norm(nom).split(' ');let best=null;
 for(const s of SAISONS){if(!s.mots.every(m=>w.includes(m)))continue;const p=w.indexOf(s.mots[0]);if(!best||s.mots.length>best.n||s.mots.length===best.n&&p<best.p)best={n:s.mots.length,p,mois:s.mois}}
 return best?.mois.length?best.mois:null;
}
const moisDe=g=>{const m=g.rayon===RAY[0]?g.mois||autoMois(g.nom):null;return m&&m.length<12?m:null};
const ceMois=()=>new Date().getMonth()+1;
function saison(r){const m=ceMois(),l=r.ing.map(x=>I.get(x.id)).filter(g=>g&&moisDe(g));return{suivie:l.length>0,hors:l.filter(g=>!moisDe(g).includes(m)).map(g=>g.nom)}}
const texteSaison=s=>s.hors.length?'Hors saison : '+s.hors.join(', '):s.suivie?'De saison':'';
const byName=(a,b)=>a.nom.localeCompare(b.nom,'fr'),recs=()=>[...R.values()].sort(byName),ings=()=>[...I.values()].sort(byName);
const uses=id=>recs().filter(r=>r.ing.some(x=>x.id===id));
const find=(l,q)=>{q=norm(q);return q?l.filter(x=>norm(x.nom).includes(q)):l};

// données : tout est dans localStorage, sur cet appareil. read() lève une erreur si le contenu est illisible.
function read(){const t=localStorage.getItem(KEY),d=t?JSON.parse(t):{};for(const c of COLS)d[c]=d[c]||{};return d}
function load(d){[I,R,S,C].forEach((m,i)=>{const c=COLS[i];m.clear();for(const id in d[c])m.set(id,clean(c,id,d[c][id]))})}
function keep(d){
 try{localStorage.setItem(KEY,JSON.stringify(d))}
 catch(e){toast(e.name==='QuotaExceededError'?'La mémoire est pleine : rien n’a été enregistré.':'Enregistrement impossible.');return false}
 load(d);draw();return true;
}
async function write(path,data){
 if(!ready){toast('Vos données ne sont pas accessibles.');return false}
 const[c,id]=path.split('/');let d;
 try{d=read()}catch{toast('Enregistrement impossible.');return false}
 if(data)d[c][id]=data;else delete d[c][id];
 // un article coché ou retiré redevient normal une fois que plus aucune recette choisie n'en a besoin
 if(c==='courses'||c==='recettes'){const u=new Set(Object.keys(d.courses).flatMap(r=>(d.recettes[r]?.ing||[]).map(x=>x.id)));for(const k in d.coches)if(!u.has(k))delete d.coches[k]}
 return keep(d);
}
const mint=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
let tt;function toast(m){(document.querySelector('dialog[open]')||document.body).append($('toast'));$('toast').textContent=m;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,3500)}
function ask(t,p,ok,fn){asked=fn;$('askt').textContent=t;$('askp').textContent=p;$('askok').textContent=ok;$('dask').showModal()}

// photos de couverture : dans IndexedDB, car localStorage est limité à environ 5 Mo.
// Deux tailles par recette : la vignette, chargée au démarrage pour les listes, et la grande, lue à la demande.
const IMG=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/,MAGS=['grandes','minis'],minis=new Map;
let base=null,grande={id:null,url:''},photoDe=null;
const fini=r=>new Promise((ok,ko)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
function ouvrirBase(){
 return base??=new Promise((ok,ko)=>{const r=indexedDB.open('appli-courses',1);r.onupgradeneeded=()=>MAGS.forEach(m=>r.result.createObjectStore(m));
  r.onsuccess=()=>{r.result.onclose=()=>base=null;r.result.onversionchange=()=>{r.result.close();base=null};ok(r.result)};r.onerror=()=>{base=null;ko(r.error)}});
}
async function lirePhotos(m,id){const s=(await ouvrirBase()).transaction(m).objectStore(m);if(id!=null)return fini(s.get(id));const[k,v]=await Promise.all([fini(s.getAllKeys()),fini(s.getAll())]);return new Map(k.map((x,i)=>[x,v[i]]))}
// toutes les modifications d'un appel passent ensemble, ou pas du tout
async function ecrirePhotos(fn){const t=(await ouvrirBase()).transaction(MAGS,'readwrite');return new Promise((ok,ko)=>{t.oncomplete=()=>ok();t.onabort=t.onerror=()=>ko(t.error);fn(t.objectStore(MAGS[0]),t.objectStore(MAGS[1]))})}
function lien(d){const[a,b]=d.split(','),s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return URL.createObjectURL(new Blob([u],{type:a.slice(5,a.indexOf(';'))}))}
function oublier(id){if(minis.has(id)){URL.revokeObjectURL(minis.get(id));minis.delete(id)}if(grande.id===id){if(grande.url)URL.revokeObjectURL(grande.url);grande={id:null,url:''}}}
async function chargerMinis(){
 try{const l=await lirePhotos('minis');for(const id of[...minis.keys()])oublier(id);for(const[id,d]of l)if(IMG.test(d))minis.set(id,lien(d));draw()}catch{}
}
async function chargerGrande(id){
 if(grande.id===id)return;if(grande.url)URL.revokeObjectURL(grande.url);const g=grande={id,url:''};
 try{const d=await lirePhotos('grandes',id);if(grande===g&&IMG.test(d||'')){g.url=lien(d);if(!draft&&cur===id)drawR()}}catch{}
}
function reduire(img,l,h,couper,q){
 const W=img.naturalWidth,H=img.naturalHeight,k=couper?Math.max(l/W,h/H):Math.min(1,l/W,h/H),c=document.createElement('canvas');
 c.width=couper?l:Math.max(1,Math.round(W*k));c.height=couper?h:Math.max(1,Math.round(H*k));
 const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,(c.width-W*k)/2,(c.height-H*k)/2,W*k,H*k);
 return c.toDataURL('image/jpeg',q);
}
const ouvrirImage=u=>new Promise((ok,ko)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=ko;i.src=u});
// enregistre une image pour une recette ; renvoie le message d'erreur, ou '' si tout va bien
async function garderPhoto(id,u){
 let g,m;
 try{const img=await ouvrirImage(u);g=reduire(img,1200,1200,false,.78);m=reduire(img,160,160,true,.75);if(!IMG.test(g)||!IMG.test(m))throw 0}
 catch{return'Cette image est illisible.'}
 try{await ecrirePhotos((a,b)=>{a.put(g,id);b.put(m,id)})}catch(e){return e?.name==='QuotaExceededError'?'La mémoire est pleine : la photo n’a pas été enregistrée.':'La photo n’a pas pu être enregistrée.'}
 oublier(id);minis.set(id,lien(m));return'';
}
async function poserPhoto(id,file){
 if(!R.has(id))return;const u=URL.createObjectURL(file),e=await garderPhoto(id,u);URL.revokeObjectURL(u);if(!e)draw();toast(e||'Photo enregistrée.');
}
// dans le formulaire, la photo attend l'enregistrement : draft.photo absent = inchangée, '' = à retirer
async function photoBrouillon(file){
 const d=draft,u=URL.createObjectURL(file);
 try{const g=reduire(await ouvrirImage(u),1200,1200,false,.78);if(!IMG.test(g))throw 0;if(draft===d){d.photo=g;drawPh()}}catch{toast('Cette image est illisible.')}finally{URL.revokeObjectURL(u)}
}
function drawPh(){
 const el=$('rph');if(!el)return;const src=draft.photo??(draft.id&&minis.has(draft.id)?grande.id===draft.id&&grande.url||minis.get(draft.id):'');
 put(el,`${src?`<img class="couv" src="${src}" alt="Photo de la recette">`:''}<div class="duo"><button id="photo" data-a="photo">${src?'Changer la photo':'Ajouter une photo'}</button>${src?'<button id="sansph" data-a="photoNon">Retirer la photo</button>':''}</div>`);
}
async function retirerPhoto(id){try{await ecrirePhotos((a,b)=>{a.delete(id);b.delete(id)});oublier(id);draw();return true}catch{return false}}
const vignette=id=>minis.has(id)?`<img class="mini" src="${minis.get(id)}" alt="">`:'';

// affichage
function put(el,h){if(el._h===h)return;const f=document.activeElement?.id;el._h=h;el.innerHTML=h;if(f&&document.activeElement?.id!==f)$(f)?.focus({preventScroll:true})}
const stepper=(k,id,n)=>`<div class="step"><button id="${k}m-${esc(id)}" data-a="${k}" data-d="-1" data-id="${esc(id)}" aria-label="Une personne de moins"${n<=1?' disabled':''}>−</button><output>${n} pers.</output><button id="${k}p-${esc(id)}" data-a="${k}" data-d="1" data-id="${esc(id)}" aria-label="Une personne de plus">+</button></div>`;
function shopping(){
 const t=new Map;
 for(const[id,s]of S){const r=R.get(id);if(!r)continue;for(const x of r.ing){const g=I.get(x.id);if(!g||C.get(x.id)?.retire)continue;const e=t.get(x.id)||{g,q:null};if(x.q!=null)e.q=(e.q||0)+x.q*s.n;t.set(x.id,e)}}
 const l=[...t.values()].map(e=>{const c=C.get(e.g.id);return{...e,eur:cost(e.q==null?null:buyN(e.q,e.g.unite),e.g),ok:!!c&&Math.abs((c.q||0)-(e.q||0))<1e-6}});
 return RAY.map(r=>[r,l.filter(e=>(RAY.includes(e.g.rayon)?e.g.rayon:'Autre')===r).sort((a,b)=>byName(a.g,b.g))]).filter(x=>x[1].length);
}
// prix par personne ; inconnu si moins des trois quarts des ingrédients dosés ont un prix
const PART_CONNUE=.75;
function prixRecette(r){
 const l=r.ing.filter(x=>x.q!=null).map(x=>{const g=I.get(x.id);return g?cost(x.q,g):null}),ok=l.filter(c=>c!=null);
 return ok.length&&ok.length/l.length>=PART_CONNUE?{brut:ok.reduce((a,c)=>a+c,0),eur:Math.round(ok.reduce((a,c)=>a+c,0)*100)/100,partiel:ok.length<l.length}:null;
}
// couleur selon le rang parmi toutes les recettes dont le prix est connu : un tiers par couleur, même prix = même couleur
function pastilles(){
 const px=new Map(recs().map(r=>[r.id,prixRecette(r)])),t=[...px.values()].filter(Boolean).map(p=>p.eur),res=new Map;
 for(const[id,p]of px){
  if(!p){res.set(id,['gris','Prix inconnu']);continue}
  const sous=t.filter(x=>x<p.eur).length,egal=t.filter(x=>x===p.eur).length,rang=t.length>1?(sous+(egal-1)/2)/(t.length-1):.5;
  res.set(id,[rang<1/3?'vert':rang>2/3?'rouge':'orange',`${p.partiel?'Plus de ':''}${eur(p.eur)} par pers.`]);
 }
 return res;
}
const retires=()=>[...C].filter(([id,c])=>c.retire&&I.has(id)).map(([id])=>I.get(id)).sort(byName);
// recherche : chaque terme doit se trouver dans le nom de la recette ou d'un de ses ingrédients.
// « lait de coco » reste entier s'il désigne un ingrédient ; sinon, virgules ou espaces séparent les termes.
const brut=s=>s.toLowerCase().replace(/œ/g,'oe').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const contient=(nom,t)=>(' '+brut(nom)).includes(' '+brut(t))||(' '+norm(nom)+' ').includes(' '+norm(t)+' ');
function termes(q){
 const l=q.split(/[,;+]/).filter(t=>norm(t));if(l.length!==1)return l;
 return[...I.values(),...R.values()].some(x=>contient(x.nom,l[0]))?l:l[0].split(/\s+/).filter(t=>norm(t));
}
function chercher(q){
 const t=termes(q);if(!t.length)return recs().map(r=>({r,via:[]}));
 return recs().flatMap(r=>{const noms=r.ing.map(x=>I.get(x.id)?.nom).filter(Boolean),via=new Set;
  for(const x of t){const n=noms.filter(y=>contient(y,x));if(!n.length&&!contient(r.nom,x))return[];n.forEach(y=>via.add(y))}
  return[{r,via:[...via]}]});
}

// ce qu'on sait d'une recette d'après ses ingrédients ; recalculé quand les données changent (load recrée les objets)
const ANIMAL=/\b(saumon|lieu noir|merlu|cabillaud|morue|truite|thon|crevette|poisson|colin|sardine|maquereau|dorade|moule|anchoi|calamar)\b/,VOLAILLE=/\b(poulet|dinde|canard|pilon|pintade|volaille)\b/,CHARCUT=/\b(lardon|chorizo|saucisse|jambon|bacon|merguez|pancetta|coppa|rosette)\b/;
const AROMATE=/^(ail|oignon|echalote|persil|coriandre|basilic|menthe|ciboulette|aneth|estragon|cerfeuil|sauge|romarin|thym|citron|citronnelle|gingembre|piment|pomme terre)\b/;
const PLACARD=/^(huile|vinaigre|sucre|cassonade|miel|farine|bouillon|cube|sel|poivre)\b/;
const FECULENTS=[['pates',/\b(orzo|spaghetti|linguine|conchiglie|orecchiette|gnocchi|penne|tagliatelle|macaroni|coquillette|nouille)\b|^pate$/],['riz',/^riz\b/],['pommes de terre',/^pomme terre|^patate douce/],['semoule',/^(boulgour|semoule|quinoa|couscou)/],['pain',/\b(pain|tortilla|naan|pita)\b|^pate feuilletee/]];
const TYPES={poisson:'Poisson',volaille:'Volaille',viande:'Viande',charcuterie:'Charcuterie',vegetal:'Plat végétarien'};
const fiches=new WeakMap;
function fiche(r){
 let f=fiches.get(r);if(f)return f;
 const g=r.ing.map(x=>I.get(x.id)).filter(Boolean),n=g.map(x=>norm(x.nom)),viandes=g.filter(x=>x.rayon===RAY[1]).map(x=>norm(x.nom));
 const frais=n.filter((x,i)=>!/^(sauce|cube|bouillon)/.test(x)&&(g[i].rayon===RAY[1]||g[i].rayon===RAY[3]||g[i].rayon===RAY[7]));
 const type=frais.some(x=>ANIMAL.test(x))?'poisson':viandes.some(x=>VOLAILLE.test(x))?'volaille':viandes.some(x=>!CHARCUT.test(x))?'viande':viandes.length||frais.some(x=>CHARCUT.test(x))?'charcuterie':'vegetal';
 f={type,strict:type==='vegetal'&&!n.some(x=>/volaille|boeuf|poisson|huitre|worcestershire/.test(x)),
  legumes:g.filter((x,i)=>x.rayon===RAY[0]&&!AROMATE.test(n[i])).length,secs:n.some(x=>/^(haricot (blanc|rouge|noir)|pois chiche|lentille|houmou|tofu)/.test(x)),
  feculent:FECULENTS.find(([,re])=>n.some(x=>re.test(x)))?.[0]||''};
 f.libelle=type==='vegetal'&&!f.strict?'Sans viande, avec bouillon ou sauce animale':TYPES[type];
 f.auto=themesAuto(r,f,n);fiches.set(r,f);return f;
}
// thèmes déduits du nom et des ingrédients ; une recette peut en avoir plusieurs, et le choix fait dans la recette l'emporte
const THEMES=['Cuisine d’Asie','Saveurs d’Inde','Pâtes, risottos et Italie','Amérique latine','Orient, Afrique et Méditerranée','Bistrot et classiques','Soupes et plats mijotés','Gratins, tartes et plats au four','Salades et bowls','Sur le pouce et à partager','Poissons','Végétarien'];
function themesAuto(r,f,n){
 const nom=norm(r.nom),a=re=>re.test(nom),b=re=>n.some(x=>re.test(x)),t=new Set,T=i=>t.add(THEMES[i]);
 const asie=n.filter(x=>/^(sauce (soja|poisson|huitre|teriyaki|asiatique)|huile sesame|vinaigre riz|miso|gomasio|tofu|pak choi|citronnelle|nouille|curry (vert|rouge)|basilic thai|graine sesame$)/.test(x)).length;
 if(a(/\b(thai|udon|japonai|asiatique|cantonaise|vietnamien|cambodgien(?:ne)?|khmer|chrouk|satay|soja|sesame|wok|bo bun|shogayaki|ramen|coreen|chinoi|dan dan|tao|taco rice)\b/)||asie>=3)T(0);
 if(!a(/\b(thai|udon)\b/)&&(a(/\b(tikka|masala|paneer|butter chicken|curry|tandoori|dahl|biryani)\b/)||b(/^(garam masala|paneer)/)))T(1);
 if(a(/\b(risotto|orzo|spaghetti|linguine|gnocchi|conchiglie|orecchiette|minestrone|parmigiana|italienne|toscane|lasagne|pizza|penne|tagliatelle|carbonara|bolognaise|pesto|mozza|pistou)\b|^pate\b/)&&!t.has(THEMES[0])||b(/^(orzo|spaghetti|linguine|gnocchi|conchiglie|orecchiette|riz risotto|pate$)/))T(2);
 if(a(/\b(taco|quesadilla|empanada|chili|ajiaco|pozole|lomo|azteque|colombienne|mexicain|burrito|fajita|guacamole)\b/)||b(/^epice mexicaine/))T(3);
 if(a(/\b(chakchouka|shawarma|houmou|marocaine|mafe|pita|tajine|couscou|feta|libanai|grec|accra|rougail)\b/)||b(/^(epice moyen|boulgour|tahini|houmou)/))T(4);
 if(!t.size)T(5);
 if(a(/\b(soupe|veloute|minestrone|potage|mijote|chili|bouillon|ajiaco|ragout)\b/))T(6);
 if(a(/\b(gratin|gratine|tarte|tourte|farcie?|crumble|pie|roti(e|es)?|croute|papillote|quiche|lasagne|parmigiana|feuillete|roll)\b/))T(7);
 if(a(/\b(salade|bowl|bo bun|assiette)\b/))T(8);
 if(a(/\b(hot dog|beignet|accra|empanada|quesadilla|pita|burger|sandwich|wrap|pizza|roll|taco(?! rice))\b/))T(9);
 if(f.type==='poisson')T(10);
 if(f.strict)T(11);
 return THEMES.filter(x=>t.has(x));
}
const themes=r=>r.themes||fiche(r).auto;

// menu de la semaine : des repères simples (poisson, légumes secs, peu de charcuterie), pas un calcul nutritionnel
const REPERES=['poisson','vegetal','volaille','vegetal','viande','poisson','volaille'];
const memoire=(k,d)=>{try{return JSON.parse(store.get(k,''))??d}catch{return d}};
// herbes et salade verte se trouvent toute l'année : elles ne suffisent pas à écarter une recette des suggestions
const horsSaison=r=>saison(r).hors.filter(n=>!AROMATE.test(norm(n))&&!/^(salade|roquette|laitue)/.test(norm(n)));
function choisir(type,pris,eviter){
 const deja=pris.map(fiche),note=r=>{const f=fiche(r),t=themes(r).filter(x=>x!=='Végétarien'&&x!=='Poissons');
  return-4*horsSaison(r).length+(f.legumes?Math.min(f.legumes,3):-3)+(saison(r).suivie?1:0)+(f.secs&&!deja.some(x=>x.secs)?2:0)
   -2.5*deja.filter(x=>f.feculent&&x.feculent===f.feculent).length-1.2*pris.filter(x=>themes(x).some(y=>t.includes(y))).length
   -(r.duree>90?4:0)-(type==='vegetal'&&!f.strict?1:0)-(eviter.includes(r.id)?4:0)+Math.random()*4};
 const libres=recs().filter(r=>!pris.includes(r)),de=t=>libres.filter(r=>fiche(r).type===t);
 const l=[de(type),libres.filter(r=>fiche(r).type!=='charcuterie'),libres].find(x=>x.length)||[];
 return l.map(r=>[note(r),r]).sort((a,b)=>b[0]-a[0])[0]?.[1];
}
function proposer(n,eviter){
 const pris=[];for(const t of REPERES.slice(0,n)){const r=choisir(t,pris,eviter);if(r)pris.push(r)}
 // l'ordre est mélangé, sauf les deux plats les plus longs, gardés pour le week-end
 const l=pris.map(r=>[Math.random(),r]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
 if(n===7)for(const r of[...l].sort((a,b)=>(b.duree||0)-(a.duree||0)).slice(0,2).reverse())l.push(...l.splice(l.indexOf(r),1));
 return l.map(r=>r.id);
}
const JOURS=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const semaine=()=>{const m=memoire('semaine',{});return{n:Math.min(7,Math.max(2,m.n||7)),ids:(m.ids||[]).filter(id=>R.has(id))}};

const ONGLETS=['toutes','themes','suggestion','frigo'],ouverts=new Set;
let liste=false;
const onglet=()=>{const o=store.get('onglet','toutes');return ONGLETS.includes(o)?o:'toutes'};
// une ligne de recette ; cle distingue la même recette affichée dans deux groupes
function plat(r,cle,past,plus=[],fin=''){
 const ok=S.has(r.id),l=[past.get(r.id)[1],texteSaison(saison(r)),...plus].filter(Boolean);
 return`<div class="row"><button class="pick" id="pk-${esc(cle+r.id)}" data-a="pick" data-id="${esc(r.id)}" aria-pressed="${ok}"><span class="box"></span><span class="dot ${past.get(r.id)[0]}"></span>${vignette(r.id)}<span class="nm">${esc(r.nom)}${r.duree==null?'':` <span class="soft tps">${mins(r.duree)}</span>`}${l.map(t=>`<span class="sais">${esc(t)}</span>`).join('')}</span></button><div class="voir"><button id="vo-${esc(cle+r.id)}" data-a="voirR" data-id="${esc(r.id)}" aria-label="Voir la recette ${esc(r.nom)}">Voir la recette</button>${fin}</div></div>`;
}
function groupe(cle,titre,aide,l,force,lignes){
 const o=force||ouverts.has(cle),n=l.filter(r=>S.has(r.id)).length;
 return`<div class="grp"><button class="tete" id="g-${cle}" data-a="plier" data-id="${cle}" aria-expanded="${o}"${force?' disabled':''}><span class="fl"></span><span class="nm">${esc(titre)}${aide?` <span class="soft">${esc(aide)}</span>`:''}</span><span class="soft">${n?n+' sur ':''}${l.length}</span></button>${o?`<div class="corps">${lignes(l)}</div>`:''}</div>`;
}
function drawCourses(){
 const o=onglet(),past=pastilles(),filtre=store.get('saison','')==='1',recherche=o==='toutes'||o==='themes',q=recherche?$('qm').value:'';
 for(const x of ONGLETS)$('o-'+x).setAttribute('aria-pressed',x===o);
 $('fsais').setAttribute('aria-pressed',filtre);$('fsaist').textContent='De saison en '+MOIS[ceMois()-1];
 const plein=ready&&R.size>0;$('onglets').hidden=$('legende').hidden=!plein;$('fsais').hidden=$('qm').hidden=!plein||!recherche;$('frigo').hidden=!plein||o!=='frigo';$('semaine').hidden=!plein||o!=='suggestion';
 let h='';
 if(!ready);
 else if(!R.size)h='<div class="empty"><p>Enregistrez une première recette : vous pourrez ensuite la cocher ici pour remplir la liste.</p><button class="go" id="first" data-a="newR">Écrire une recette</button></div>';
 else if(recherche){
  // une recette déjà choisie reste visible malgré le filtre de saison
  const t=chercher(q).filter(({r})=>!filtre||S.has(r.id)||!saison(r).hors.length),force=!!norm(q),via=new Map(t.map(x=>[x.r.id,x.via])),vues=t.map(x=>x.r);
  const gr=o==='toutes'?DUREES.map(([n,aide,ok],i)=>['d'+i,n,aide,vues.filter(r=>ok(r.duree))]):THEMES.map((n,i)=>['t'+i,n,'',vues.filter(r=>themes(r).includes(n))]);
  h=gr.filter(g=>g[3].length).map(([cle,n,aide,l])=>groupe(cle,n,aide,l,force,l=>l.map(r=>plat(r,cle+'-',past,[force&&via.get(r.id).length?'Contient : '+via.get(r.id).join(', '):''])).join(''))).join('')
   ||`<p class="soft">${force?'Aucune recette ne contient tout cela.':'Aucune recette de saison ce mois-ci.'}</p>`;
 }else if(o==='suggestion')h=drawSemaine(past);
 else h=drawFrigo(past);
 put($('menu'),h);drawPanier();
}
function drawSemaine(past){
 const{n,ids}=semaine(),l=ids.map(id=>R.get(id));
 put($('semaine'),`<p class="soft">Un menu varié d’après vos recettes : poisson, plats sans viande, volaille, un peu de viande, et des légumes de saison en ${MOIS[ceMois()-1]}. Ce sont des repères généraux, pas un suivi diététique.</p><div class="duo"><div class="step"><button id="semm" data-a="semN" data-d="-1" aria-label="Un repas de moins"${n<=2?' disabled':''}>−</button><output>${n} repas</output><button id="semp" data-a="semN" data-d="1" aria-label="Un repas de plus"${n>=7?' disabled':''}>+</button></div><button class="go" id="semok" data-a="proposer">${l.length?'Autre proposition':'Proposer un menu'}</button></div>`);
 if(!l.length)return'';
 const c={};for(const r of l){const t=fiche(r).type;c[t]=(c[t]||0)+1}
 const mots={poisson:'poisson',vegetal:'sans viande',volaille:'volaille',viande:'viande',charcuterie:'charcuterie'},reste=l.filter(r=>!S.has(r.id)).length;
 return`<p class="bilan">${Object.keys(mots).filter(t=>c[t]).map(t=>c[t]+' '+mots[t]).join(', ')}</p>${l.map((r,i)=>`<h3 class="jour">${l.length===7?JOURS[i]:'Repas '+(i+1)}</h3>`+plat(r,'s-',past,[fiche(r).libelle],`<button id="ch-${i}" data-a="changer" data-i="${i}" aria-label="Changer ${esc(r.nom)}">Changer</button>`)).join('')}<div class="acts"><button class="go" id="semtout" data-a="semTout"${reste?'':' disabled'}>${reste?'Tout ajouter au panier':'Tout est dans le panier'}</button></div>`;
}
function drawFrigo(past){
 const ids=memoire('frigo',[]).filter(id=>I.has(id)),a=new Set(ids),q=$('qf').value.trim(),nb=new Map;
 for(const r of R.values())for(const x of r.ing)nb.set(x.id,(nb.get(x.id)||0)+1);
 const placard=g=>g.rayon===RAY[5]||PLACARD.test(norm(g.nom)),libres=(q?ings().filter(g=>contient(g.nom,q)):ings().filter(g=>RAY.indexOf(g.rayon)<3&&!/^(ail|oignon)$/.test(norm(g.nom))).sort((x,y)=>(nb.get(y.id)||0)-(nb.get(x.id)||0))).filter(g=>!a.has(g.id)&&nb.has(g.id)).slice(0,q?14:12);
 put($('fchoix'),ids.map(id=>`<button class="go" id="fx-${esc(id)}" data-a="frigo" data-id="${esc(id)}" aria-label="Retirer ${esc(I.get(id).nom)}">${esc(I.get(id).nom)} ×</button>`).join('')+(ids.length>1?'<button class="txt" id="fvide" data-a="frigoVide">Tout retirer</button>':''));
 put($('fsug'),libres.map(g=>`<button id="fa-${esc(g.id)}" data-a="frigo" data-id="${esc(g.id)}">${esc(g.nom)}</button>`).join('')||(q?'<p class="soft">Aucun ingrédient de vos recettes à ce nom.</p>':''));
 if(!ids.length)return'<p class="soft">Ajoutez ce qu’il vous reste : les recettes qui en utilisent le plus s’affichent en premier.</p>';
 const l=recs().map(r=>{const g=r.ing.map(x=>I.get(x.id)).filter(Boolean);return{r,ok:g.filter(x=>a.has(x.id)),non:g.filter(x=>!a.has(x.id)&&!placard(x))}}).filter(x=>x.ok.length).sort((x,y)=>y.ok.length-x.ok.length||x.non.length-y.non.length);
 return l.length?`<p class="bilan">${l.length} recette${l.length>1?'s':''}</p>`+l.map(({r,ok,non})=>plat(r,'f-',past,[(ids.length>1?`Utilise ${ok.length} sur ${ids.length} : `:'Utilise : ')+ok.map(g=>g.nom).join(', '),non.length?'Il faut aussi : '+non.map(g=>g.nom).join(', '):'Vous avez tout, hors placard'])).join(''):'<p class="soft">Aucune recette n’utilise ces ingrédients.</p>';
}
function drawPanier(){
 const rt=retires(),g=shopping(),all=g.flatMap(x=>x[1]),left=all.filter(e=>!e.ok).length,known=all.filter(e=>e.eur!=null),miss=all.filter(e=>e.eur==null),plats=recs().filter(r=>S.has(r.id));
 if(!plats.length)liste=false;
 const tete=`<div class="caisse"><div class="total"><span>Panier estimé</span><strong>${all.length&&!known.length?'Prix inconnu':eur(known.reduce((a,e)=>a+e.eur,0))}</strong></div>${plats.length?`<button class="grand" id="vliste" data-a="vueListe">${liste?'Revenir aux plats choisis':'Afficher la liste de courses'}</button>`:''}</div>`;
 const vueP=()=>`<div class="top"><h2>Plats choisis</h2>${plats.length?'<button id="clear" data-a="clear">Vider</button>':''}</div>${plats.length?plats.map(r=>{const p=prixRecette(r),n=S.get(r.id).n;return`<div class="plat"><button class="lien" id="vr-${esc(r.id)}" data-a="voirR" data-id="${esc(r.id)}">${esc(r.nom)}<span>${p?(p.partiel?'Plus de ':'')+eur(p.brut*n):'Prix inconnu'}${r.duree==null?'':', '+mins(r.duree)}</span></button>${stepper('sn',r.id,n)}<button class="x" id="px-${esc(r.id)}" data-a="pick" data-id="${esc(r.id)}" aria-label="Retirer ${esc(r.nom)}">×</button></div>`}).join('')+(miss.length?`<p class="miss">${miss.length} ingrédient${miss.length>1?'s':''} sans prix ou sans quantité, non compté${miss.length>1?'s':''}.</p>`:''):'<p>Cochez des recettes dans « Au menu » : elles s’affichent ici, avec le prix du panier.</p>'}`;
 const vueL=()=>`<div class="top"><h2>Liste de courses</h2>${all.length?'<div class="duo"><button id="carrefour" data-a="carrefour">Panier Carrefour</button><button id="copy" data-a="copy">Copier</button></div>':''}</div>`
  +(all.length?`<p>${left?`${left} article${left>1?'s':''} à prendre`:'Tout est dans le panier'}</p>${miss.length?`<p class="miss">${known.length?'Non compté':'Pour estimer le panier, indiquez les prix dans Ingrédients. Sans estimation'} : ${esc(miss.map(e=>e.g.nom).join(', '))}.</p>`:''}`
  +g.map(([r,l])=>`<h3>${esc(r)}</h3><ul>${l.map(e=>`<li><button id="ck-${esc(e.g.id)}" data-a="check" data-id="${esc(e.g.id)}" data-q="${e.q||0}" aria-pressed="${e.ok}"><span class="box"></span><span class="nm">${esc(e.g.nom)}</span><span class="q">${esc(qty(e.q,e.g.unite,true))}</span><span class="eur">${e.eur==null?'':eur(e.eur)}</span></button><button class="x" id="rt-${esc(e.g.id)}" data-a="retirer" data-id="${esc(e.g.id)}" aria-label="Retirer ${esc(e.g.nom)} de la liste">×</button></li>`).join('')}</ul>`).join('')
  :`<p>${rt.length?'Tous les articles ont été retirés.':'Les plats choisis n’ont pas d’ingrédients.'}</p>`)
  +(rt.length?`<h3>Retirés de la liste</h3><p>Touchez un article pour le remettre.</p><div class="sug">${rt.map(x=>`<button id="rm-${esc(x.id)}" data-a="remettre" data-id="${esc(x.id)}">${esc(x.nom)}</button>`).join('')}</div>`:'');
 put($('paper'),tete+(liste?vueL():vueP()));
}
function drawR(){
 const q=$('qr').value,l=chercher(q);
 put($('rlist'),l.map(({r,via})=>`<button class="item" id="r-${esc(r.id)}" data-a="openR" data-id="${esc(r.id)}" aria-current="${r.id===cur}">${vignette(r.id)}<span class="nm">${esc(r.nom)}${via.length?`<span class="sais">${esc(via.join(', '))}</span>`:''}</span></button>`).join('')||(ready?`<p class="soft">${R.size?'Aucune recette ne correspond.':'Aucune recette pour l’instant.'}</p>`:''));
 $('recettes').classList.toggle('open',!!(draft||cur));
 if(draft)return;
 const r=R.get(cur);
 if(!r){put($('detail'),`<div class="empty"><h2>${R.size?'Choisissez une recette':'Votre première recette'}</h2><p style="margin-top:12px">${R.size?'Son détail s’affichera ici.':'Un nom, des ingrédients choisis dans votre liste, la préparation : c’est prêt.'}</p>${R.size?'':'<button class="go" id="first2" data-a="newR">Écrire une recette</button>'}<button class="back" data-a="backR">Retour</button></div>`);return}
 const n=pers[r.id]||S.get(r.id)?.n||defN(),s=S.has(r.id);
 const px=prixRecette(r),plus=px?.partiel?'plus de ':'',et=etapes(r.texte);
 if(minis.has(r.id))chargerGrande(r.id);
 put($('detail'),`${retour?`<button class="txt" id="retour" data-a="retour">← ${retour.v==='courses'?'Retour au menu':'Retour aux ingrédients'}</button>`:'<button class="txt back" data-a="backR">Toutes les recettes</button>'}${minis.has(r.id)?`<img class="couv" src="${grande.id===r.id&&grande.url||minis.get(r.id)}" alt="Photo : ${esc(r.nom)}">`:''}<div class="top"><h2>${esc(r.nom)}</h2><div class="duo"><button id="photo" data-a="photo">${minis.has(r.id)?'Changer la photo':'Ajouter une photo'}</button>${minis.has(r.id)?'<button id="sansph" data-a="photoNon">Retirer la photo</button>':''}<button id="edr" data-a="editR">Modifier</button></div></div>
 <p class="soft" style="margin-bottom:14px">${r.duree==null?'Durée de préparation non indiquée':'Préparation : '+mins(r.duree)}${(t=>t?'<br>'+esc(t):'')(texteSaison(saison(r)))}${themes(r).length?'<br>'+esc(themes(r).join(', ')):''}</p>
 <div class="prix"><span class="dot ${pastilles().get(r.id)[0]}"></span>${px?`<strong>${plus}${eur(px.brut)}</strong> <span class="soft">par personne, ${plus}${eur(px.brut*n)} pour ${n}</span>`:'<span class="soft">Prix inconnu : il manque le prix de plusieurs ingrédients</span>'}</div>
 <div class="top">${stepper('dn',r.id,n)}<button class="go" id="addl" data-a="toList">${s?'Mettre à jour la liste':'Ajouter aux courses'}</button></div>
 <ul class="lines">${r.ing.map(x=>{const g=I.get(x.id);return`<li><span class="nm">${esc(g?g.nom:'Ingrédient supprimé')}</span><span class="q">${g?esc(qty(x.q==null?null:x.q*n,g.unite))||'<span class="soft" style="font-weight:400">à votre goût</span>':''}</span></li>`}).join('')||'<li class="soft">Pas encore d’ingrédients.</li>'}</ul>
 <div class="block"><div class="top" style="margin:0"><h3>Préparation</h3>${et.length?'<button class="go" id="lire" data-a="lire">Lire la recette</button>':''}</div><p class="prep">${r.texte?esc(r.texte):'<span class="soft">Rien d’écrit pour l’instant.</span>'}</p></div>`);
}
function drawEdit(){
 $('recettes').classList.add('open');
 put($('detail'),`<div class="top"><h2>${draft.id?'Modifier la recette':'Nouvelle recette'}</h2></div>
 <div id="rph" style="margin-bottom:18px"></div>
 <label>Nom<input id="rname" maxlength="120" value="${esc(draft.nom)}" autocomplete="off"></label>
 <label style="margin-top:16px">Durée de préparation, en minutes (facultatif)<input id="rduree" inputmode="numeric" value="${esc(draft.duree)}" placeholder="Exemple : 30" autocomplete="off" style="max-width:180px;display:block"></label>
 <div class="block"><h3>Ingrédients</h3><div class="pour"><label for="rpour">Quantités écrites pour</label><input id="rpour" inputmode="numeric" value="${esc(draft.pour)}"><span id="pourt">personne(s)</span></div>
 <p class="soft">Laissez 1 pour saisir par personne. Sinon, l’appli divise pour vous.</p><ul class="edl" id="edl"></ul>
 <label style="margin-top:16px">Ajouter un ingrédient<input id="rq" type="search" placeholder="Tapez : tomate, farine…" autocomplete="off"></label><div class="sug" id="sug"></div></div>
 <div class="block"><h3>Thèmes</h3><p class="soft" id="rtht"></p><div class="sug" id="rth"></div></div>
 <label class="block">Préparation, avec un tiret au début de chaque étape<textarea id="rtext" placeholder="- Première étape
- Deuxième étape">${esc(draft.texte)}</textarea></label>
 <div class="acts"><button class="go" id="saver" data-a="saveR">Enregistrer</button><button id="cancelr" data-a="cancelR">Annuler</button>${draft.id?'<button class="txt" id="delr" data-a="delR" style="margin-left:auto">Supprimer</button>':''}</div>`);
 drawLines();drawSug();drawTh();drawPh();
}
const themesDraft=()=>draft.themes||fiche({nom:draft.nom,ing:draft.ing}).auto;
function drawTh(){
 if(!$('rth'))return;const t=themesDraft();
 put($('rth'),THEMES.map((x,i)=>`<button id="th-${i}" data-a="theme" data-i="${i}" aria-pressed="${t.includes(x)}">${esc(x)}</button>`).join(''));
 put($('rtht'),draft.themes?'Choisis par vous. <button class="txt" id="thauto" data-a="themeAuto">Revenir à l’automatique</button>':'Reconnus automatiquement. Touchez un thème pour corriger.');
}
function drawLines(){
 drawTh();
 const el=$('edl');if(!el)return;
 put(el,draft.ing.map((x,i)=>{const g=I.get(x.id);return`<li><span class="nm">${esc(g?.nom||'Ingrédient supprimé')}</span><input id="q-${esc(x.id)}" data-i="${i}" inputmode="decimal" value="${esc(x.s)}" placeholder="Qté" aria-label="Quantité, ${esc(g?.nom)}"><span class="soft">${esc(g?.unite)}</span><button data-a="rmL" data-i="${i}" aria-label="Retirer ${esc(g?.nom)}">×</button></li>`}).join(''));
}
function drawSug(){
 const el=$('sug');if(!el)return;const q=$('rq').value.trim(),has=new Set(draft.ing.map(x=>x.id));
 const l=find(ings(),q).filter(x=>!has.has(x.id)).slice(0,q?12:18),t=twins(q);
 put(el,l.map(x=>`<button data-a="addL" data-id="${esc(x.id)}">${esc(x.nom)}</button>`).join('')+(q&&!t.same?`<button class="go" data-a="newFrom">Créer « ${esc(q)} »</button>`:'')+(q&&t.same&&has.has(t.same.id)?`<p class="soft">${esc(t.same.nom)} est déjà dans la recette.</p>`:'')+(!q&&!I.size?'<p class="soft">Votre liste d’ingrédients est vide : tapez un nom pour en créer un.</p>':''));
}
function drawI(){
 const q=$('qi').value,t=termes(q),l=t.length?ings().filter(g=>t.some(x=>contient(g.nom,x))):ings(),rr=t.length?chercher(q):[];
 put($('ilist'),(ready&&I.size<10&&!$('qi').value?`<div class="empty"><p>${I.size?'Vous pouvez aussi partir d’une liste d’ingrédients courants.':'Créez vos ingrédients un par un, ou partez d’une liste d’ingrédients courants que vous pourrez modifier.'}</p><button class="go" id="base" data-a="base">Ajouter les ingrédients courants</button></div>`:'')+'<div class="cols">'+RAY.map(r=>[r,l.filter(x=>(RAY.includes(x.rayon)?x.rayon:'Autre')===r)]).filter(x=>x[1].length).map(([r,a])=>`<div><h3>${esc(r)}</h3>${a.map(x=>`<button class="item" id="i-${esc(x.id)}" data-a="editI" data-id="${esc(x.id)}"><span class="nm">${esc(x.nom)}</span><span class="soft">${!bulk(x.unite)&&x.prixU!=null?eur(x.prixU)+' / ':x.prix==null?'':fr(x.prix)+' €/kg, '}${esc(x.unite)}</span></button>`).join('')}</div>`).join('')+'</div>'+(l.length||!I.size?'':'<p class="soft">Aucun ingrédient à ce nom.</p>')+(t.length?`<div class="block"><h3>${rr.length?`Recettes correspondantes (${rr.length})`:'Aucune recette correspondante'}</h3><div class="cols">${rr.map(({r})=>`<div style="margin:0"><button class="item" id="ir-${esc(r.id)}" data-a="voirR" data-id="${esc(r.id)}"><span class="nm">${esc(r.nom)}</span></button></div>`).join('')}</div></div>`:''));
}
const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
function drawS(){
 $('install').hidden=standalone();$('export').disabled=$('import').disabled=!ready;
 const t=+store.get('derniere',0);$('last').textContent=t?'Dernière sauvegarde : '+new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'})+'.':'Aucune sauvegarde pour l’instant.';
}
function parseBackup(text){
 const f=JSON.parse(text),src=f?.donnees;if(f?.app!=='recettes-et-courses'||!src||typeof src!=='object')throw 0;
 const d={};
 for(const c of COLS){d[c]={};for(const[id,x]of Object.entries(src[c]||{}))if(/^[\w-]+$/.test(id)&&x&&typeof x==='object'){const{id:_,...v}=clean(c,id,x);d[c][id]=v}}
 return d;
}
// photos du fichier ; null pour une ancienne sauvegarde, qui n'en contient pas
function lireImages(text){
 const s=JSON.parse(text).images;if(!s||typeof s!=='object')return null;
 return Object.entries(s).filter(([,x])=>IMG.test(x?.grande||'')&&IMG.test(x?.mini||''));
}
async function restaurerPhotos(l,d){
 try{const ids=l?[]:[...(await lirePhotos('minis')).keys()].filter(id=>!d.recettes[id]);
  await ecrirePhotos((a,b)=>{if(l){a.clear();b.clear();for(const[id,x]of l)if(d.recettes[id]){a.put(x.grande,id);b.put(x.mini,id)}}else for(const id of ids){a.delete(id);b.delete(id)}});
  await chargerMinis();return true}catch{return !l?.length}
}
async function restore(file){
 let d,ph;try{const t=await file.text();d=parseBackup(t);ph=lireImages(t)}catch{return toast('Ce fichier n’est pas une sauvegarde de l’appli.')}
 const n=(o,m)=>{const k=Object.keys(o).length;return`${k} ${m}${k>1?'s':''}`};
 ask('Restaurer cette sauvegarde ?',`Le fichier contient ${n(d.recettes,'recette')} et ${n(d.ingredients,'ingrédient')}. Vos données actuelles (${R.size} recette${R.size>1?'s':''}, ${I.size} ingrédient${I.size>1?'s':''}) seront remplacées.${ph?` Photos dans le fichier : ${ph.length}.`:minis.size?' Ce fichier ne contient pas de photos : celles des recettes conservées restent en place.':''}`,'Remplacer',async()=>{draft=null;cur=null;retour=null;if(keep(d))toast(await restaurerPhotos(ph,d)?'Sauvegarde restaurée.':'Recettes restaurées, mais pas les photos.')});
}
function draw(){
 for(const v of['courses','recettes','ingredients','sauvegarde']){$(v).hidden=v!==view;$('n-'+v).toggleAttribute('aria-current',v===view);if(v===view)$('n-'+v).setAttribute('aria-current','page')}
 for(const b of['newr','newi','impr'])$(b).disabled=!ready;
 if(view==='courses')drawCourses();if(view==='recettes')drawR();if(view==='ingredients')drawI();drawS();if(draft){if(!$('edl'))drawEdit();else{drawLines();drawSug()}}
}
let retour=null;
function go(v){view=v;draw();try{history.replaceState(null,'','#'+v)}catch{}}

// ingrédient
function openI(d){
 dlg=d;d.prix=typeof d.prix==='string'?d.prix:inp(d.prix);d.poids=typeof d.poids==='string'?d.poids:inp(d.poids);d.prixU=typeof d.prixU==='string'?d.prixU:inp(d.prixU);$('iprix').value=d.prix;$('iprixu').value=d.prixU;$('ipoids').value=d.poids;$('dt').textContent=d.id?'Modifier l’ingrédient':'Nouvel ingrédient';$('iname').value=d.nom;$('iray').value=d.rayon;$('iunit').value=d.unite;
 $('idel').hidden=!d.id;const u=d.id?uses(d.id):[];$('iuse').textContent=u.length?`Utilisé dans : ${u.map(r=>r.nom).join(', ')}. Si vous changez l’unité, corrigez aussi les quantités de ces recettes.`:'';
 dlg.mois=d.mois||null;warn();price();months();if(!$('ding').open)$('ding').showModal();
}
function months(){
 const g={rayon:dlg.rayon,nom:dlg.nom,mois:dlg.mois};$('lmois').hidden=g.rayon!==RAY[0];
 const m=moisDe(g);put($('imois'),MOIS.map((n,i)=>`<button type="button" id="m-${i+1}" data-a="mois" data-m="${i+1}" aria-pressed="${!m||m.includes(i+1)}" aria-label="${n}">${n.slice(0,n.startsWith('jui')?4:3)}</button>`).join(''));
 put($('tmois'),dlg.mois?'Mois choisis par vous. <button type="button" class="txt" id="mauto" data-a="moisAuto">Revenir à l’automatique</button>':m?'Reconnu d’après le nom. Touchez un mois pour corriger.':'Toute l’année. Touchez un mois pour le retirer.');
}
function price(){
 const u=dlg.unite,p=num(dlg.prix),w=num(dlg.poids),pu=bulk(u)?null:num(dlg.prixU),g={unite:u,prix:p,poids:w,prixU:pu};
 $('lprixu').hidden=bulk(u);$('tprixu').textContent=`Prix en € pour 1 ${u} (facultatif)`;$('tprix').textContent=bulk(u)?'Prix en € par kg (facultatif)':'Ou prix en € par kg';
 $('lpoids').hidden=u==='g';$('tpoids').textContent=u==='ml'?'Poids de 1 ml en grammes (1 si vide)':`Poids moyen en grammes, pour 1 ${u}`;
 $('iest').textContent=Number.isNaN(p)||Number.isNaN(pu)||u!=='g'&&Number.isNaN(w)?'Écrivez un nombre, par exemple 2,50.':pu!=null?(p==null?'':'Le prix à l’unité est utilisé, pas le prix au kilo.'):p==null?'':u==='g'||u==='ml'?`100 ${u} coûtent environ ${eur(cost(100,g))}.`:w==null?'Sans ce poids, l’ingrédient ne sera pas compté dans le panier.':`1 ${u} coûte environ ${eur(cost(1,g))}.`;
}
function warn(){
 const t=twins(dlg.nom,dlg.id),l=t.same?[t.same]:dlg.nom===I.get(dlg.id)?.nom?[]:t.near.slice(0,4);
 $('isave').disabled=!norm(dlg.nom)||!!t.same;
 put($('warn'),!l.length?'':(t.same?'Cet ingrédient existe déjà : ':'Déjà dans la liste, est-ce le même ? ')+(dlg.fromR?`<div class="sug">${l.map(x=>`<button type="button" data-a="useI" data-id="${esc(x.id)}">Utiliser ${esc(x.nom)}</button>`).join('')}</div>`:l.map(x=>esc(x.nom)).join(', ')));
}
function addLine(id){if(!draft.ing.some(x=>x.id===id))draft.ing.push({id,s:''});$('rq').value='';drawLines();drawSug();$('q-'+id)?.focus()}

// demande à coller dans l'assistant de l'appli Carrefour : seulement les articles pas encore cochés
function demandeCarrefour(){
 const l=shopping().flatMap(x=>x[1]).filter(e=>!e.ok);
 return l.length?`Transforme cette liste de courses en panier Carrefour.

Consignes :
- Ajoute un produit pour chaque article de la liste.
- Les quantités sont celles dont j'ai besoin pour cuisiner : choisis le plus petit conditionnement qui suffit, ou plusieurs s'il le faut.
- Pour un article sans quantité, prends le plus petit conditionnement.
- Si un produit n'est pas disponible, propose-moi un équivalent.
- N'ajoute rien d'autre et ne valide pas la commande.
- À la fin, dis-moi quels articles tu n'as pas trouvés et le total du panier.

Ma liste :
${l.map(e=>'- '+e.g.nom+(e.q==null?'':' : '+qty(e.q,e.g.unite,true)+(e.g.unite==='pièce'?(buyN(e.q,e.g.unite)>1?' pièces':' pièce'):''))).join('\n')}`:'';
}

// import de recettes en JSON (format dans README.md) : lecture, vérification, puis ajout en une seule écriture
let imp=null;
const ALIAS={gramme:'g',gr:'g',millilitre:'ml',unite:'pièce','cuillere soupe':'c. à soupe',cas:'c. à soupe',cs:'c. à soupe','c s':'c. à soupe','cuillere cafe':'c. à café',cac:'c. à café',cc:'c. à café','c c':'c. à café'};
const MULT={kg:['g',1000],kilo:['g',1000],mg:['g',.001],cl:['ml',10],dl:['ml',100]};
for(const u of UNITS)ALIAS[norm(u)]=u;
// renvoie [quantité, unité de l'appli] ; unité null si elle n'est pas reconnue
function lireUnite(q,u){
 u=String(u??'').trim();if(/^(l|litres?)$/i.test(u))return[q==null?null:q*1000,'ml'];
 const k=norm(u),m=Object.hasOwn(MULT,k)?MULT[k]:null;if(m)return[q==null?null:q*m[1],m[0]];
 return[q,!u?'pièce':Object.hasOwn(ALIAS,k)?ALIAS[k]:null];
}
// quantité dans l'unité de l'ingrédient g ; NaN si on ne sait pas convertir
function convertir(q,de,g){
 const vers=g.unite,ML={ml:1,'c. à soupe':15,'c. à café':5};
 if(q==null||de===vers)return q;
 if(ML[de]&&ML[vers])return q*ML[de]/ML[vers];
 if(de==='g'&&grams(g))return q/grams(g);
 if(de==='ml'&&vers==='g')return q;
 return NaN;
}
function lireJson(t){try{return JSON.parse(t)}catch{const a=t.search(/[[{]/),b=Math.max(t.lastIndexOf('}'),t.lastIndexOf(']'));return JSON.parse(t.slice(Math.max(a,0),b+1))}}
function lireRecettes(text){
 const f=lireJson(text);if(f?.donnees)throw'sauvegarde';
 const src=Array.isArray(f)?f:Array.isArray(f?.recettes)?f.recettes:[f?.recette||f],neufs=new Map,vus=new Set,pos=x=>{const n=typeof x==='number'?x:num(x);return n>0?n:null};
 const recettes=src.slice(0,200).map(r=>{
  if(!r||typeof r.nom!=='string'||!r.nom.trim()||!Array.isArray(r.ingredients)&&!r.image)throw 0;
  // sans ingrédients, l'entrée sert seulement à donner une photo à une recette existante
  const seule=!Array.isArray(r.ingredients),im=typeof r.image==='string'?r.image.replace(/\s+/g,''):'',image=IMG.test(im)?im:'';
  const nom=r.nom.trim().slice(0,120),k=norm(nom),meme=recs().find(x=>norm(x.nom)===k)?.id||'',repete=vus.has(k);vus.add(k);
  return{nom,meme,seule,image,vue:image?lien(image):'',imageKo:!!r.image&&!image,action:repete?'non':meme?image&&(seule||!minis.has(meme))?'photo':'non':seule?'non':'ajouter',pour:inp(Math.round(pos(r.personnes)||0)||null),duree:Math.round(pos(r.duree)||0)||null,
   texte:(Array.isArray(r.preparation)?r.preparation.map(x=>String(x??'').replace(/\s+/g,' ').replace(PUCE,'').trim()).filter(Boolean).map(x=>'- '+x).join('\n'):String(r.preparation??'')).trim(),
   l:(seule?[]:r.ingredients).slice(0,100).filter(x=>x&&norm(String(x.nom??''))).map(x=>{
    let n=String(x.nom).trim().slice(0,80);n=n[0].toUpperCase()+n.slice(1);
    const k=norm(n),q0=pos(x.quantite),[q,u]=lireUnite(q0,x.unite),t=twins(n);
    if(!t.same&&!neufs.has(k))neufs.set(k,{nom:n,u:u||'pièce',rayon:RAY.includes(x.rayon)?x.rayon:'Autre',proches:t.near.slice(0,6).map(g=>g.id),cible:''});
    return{k,id:t.same?.id||'',q,u,lu:q0==null?'':fr(q0)+' '+String(x.unite??''),fix:''}})}});
 if(!recettes.length)throw 0;
 return{recettes,neufs};
}
function ligneImp(x){
 const n=imp.neufs.get(x.k),id=x.id||n.cible,g=I.get(id)||{nom:n.nom,unite:n.u,rayon:n.rayon};
 return{id,g,q:x.q==null?null:x.u?convertir(x.q,x.u,g):NaN};
}
function ouvrirImport(text){
 try{imp=lireRecettes(text)}
 catch(e){return toast(e==='sauvegarde'?'C’est une sauvegarde complète : passez par l’onglet Sauvegarde.':'Aucune recette lisible dans ce contenu.')}
 drawImp();$('dimp').scrollTop=0;
}
function drawImp(){
 $('imp1').hidden=!!imp;$('imp2').hidden=!imp;if(!imp)return;
 const s=(v,c,t)=>`<option value="${esc(v)}"${v===c?' selected':''}>${esc(t)}</option>`,utiles=new Set(imp.recettes.filter(r=>r.action==='ajouter'||r.action==='remplacer').flatMap(r=>r.l.map(x=>x.k))),n=[...imp.neufs].filter(([k])=>utiles.has(k));
 put($('implist'),(n.length?`<h3>Ingrédients absents de votre liste</h3><ul>${n.map(([k,x],i)=>`<li><label>${esc(x.nom)}<select id="impn-${i}" data-n="${esc(k)}">${s('',x.cible,`Créer, en ${x.u}, rayon ${x.rayon}`)}${x.proches.filter(id=>I.has(id)).map(id=>s(id,x.cible,'Utiliser '+I.get(id).nom)).join('')}</select></label></li>`).join('')}</ul>`:'')
 +imp.recettes.map((r,i)=>{
  const l=r.l.map((x,j)=>({x,j,...ligneImp(x)}));
  return`<section>${r.vue?`<img class="apercu" src="${r.vue}" alt="">`:''}<h3>${esc(r.nom)}</h3>${r.imageKo?'<p class="note">Son image est illisible : elle ne sera pas ajoutée.</p>':''}${r.seule&&!r.meme?'<p class="note">Photo seule, mais aucune de vos recettes ne porte ce nom.</p>':r.meme?'<p class="note">Vous avez déjà une recette à ce nom.</p>':r.action==='non'?'<p class="note">Ignorée, ou présente deux fois dans le fichier.</p>':''}
  <div class="deux"><label>Que faire ?<select id="impa-${i}" data-r="${i}">${r.meme&&r.image?s('photo',r.action,minis.has(r.meme)?'Changer seulement la photo':'Ajouter seulement la photo'):''}${r.seule?'':s('ajouter',r.action,r.meme?'Ajouter une deuxième recette':'Ajouter')+(r.meme?s('remplacer',r.action,'Remplacer l’ancienne'):'')}${s('non',r.action,'Ne pas importer')}</select></label>
  ${r.seule||r.action==='photo'?'</div>':`<label>Pour combien de personnes<input id="impp-${i}" data-p="${i}" inputmode="numeric" value="${esc(r.pour)}"></label></div>
  <p class="soft">${esc(l.map(({x,g,q})=>g.nom+(q==null?'':' '+(Number.isNaN(q)?x.lu:qty(q,g.unite)))).join(', ')||'Aucun ingrédient')}${r.duree?`. ${mins(r.duree)}`:''}</p>
  ${l.filter(e=>Number.isNaN(e.q)).map(({x,j,g})=>`<label class="note">${esc(g.nom)} : « ${esc(x.lu)} » à convertir en ${esc(g.unite)}<input id="impq-${i}-${j}" data-q="${i}-${j}" inputmode="decimal" value="${esc(x.fix)}" placeholder="Vide = à votre goût"></label>`).join('')}`}</section>`}).join(''));
 const c=imp.recettes.filter(r=>r.action!=='non').length;$('impok').disabled=!c;const ph=imp.recettes.filter(r=>r.action==='photo').length;$('impok').textContent=c&&ph===c?c>1?`Ajouter ${c} photos`:'Ajouter la photo':c>1?`Importer ${c} recettes`:'Importer la recette';
}

// lecture guidée : une étape par puce ; sans aucune puce, une étape par ligne
const PUCE=/^\s*(?:[-–—*]\s+|[•·▪]\s*|\d{1,2}[.)]\s+)/;
function etapes(t){
 const l=String(t||'').split('\n').filter(x=>x.trim()),puces=l.some(x=>PUCE.test(x)),r=[];
 for(const x of l){const s=x.replace(PUCE,'').trim();if(!s)continue;if(!puces||PUCE.test(x)||!r.length)r.push(s);else r[r.length-1]+='\n'+s}
 return r;
}
// mots trop courants pour reconnaître un ingrédient à eux seuls (« petit feu » n'est pas du Petit Basque)
const VAGUES=new Set(norm('petit grand gros frais fraiche blanc rouge vert noir jaune sec seche grille hache rape liquide concasse frit entier fin cuit cru doux chaud froid eau sauce pain lait').split(' '));
// ingrédients cités dans une étape : d'abord les noms complets, du plus long au plus court, puis un mot propre à un seul ingrédient
function cites(texte,r){
 const w=norm(texte).split(' '),l=r.ing.map(x=>({x,g:I.get(x.id)})).filter(e=>e.g).map(e=>({...e,m:norm(e.g.nom).split(' ')})),ok=new Set;
 for(const e of[...l].sort((a,b)=>b.m.length-a.m.length))for(let i=0;i+e.m.length<=w.length;i++)if(e.m.every((m,j)=>w[i+j]===m)){ok.add(e);w.fill('',i,i+e.m.length)}
 for(const e of l)if(!ok.has(e)&&e.m.length>1&&e.m.some(m=>m.length>2&&!VAGUES.has(m)&&w.includes(m)&&l.every(o=>o===e||!o.m.includes(m))))ok.add(e);
 return l.filter(e=>ok.has(e));
}
let lec=null,veille=null;
// temps cités dans une étape ; pour « 10 à 12 minutes », on sonne à 10 pour aller vérifier
function temps(t){
 const re=/(\d+(?:[.,]\d+)?)(?:\s*(?:à|-|–|ou)\s*(\d+(?:[.,]\d+)?))?\s*(heures?|h|minutes?|min|mn|secondes?|sec|s)(?![a-zà-ÿ])(?:\s*(\d{1,2})(?!\s*(?:à|-|–|\d|c\.|g\b|ml|cm|°)))?/gi,r=[];
 for(const m of t.matchAll(re)){
  const u=m[3][0].toLowerCase(),k=u==='h'?3600:u==='m'?60:1,s=Math.round(num(m[1])*k+(u==='h'&&m[4]?m[4]*60:0));
  if(s>0&&s<=86400&&!r.some(x=>x.s===s))r.push({s,max:m[2]?Math.round(num(m[2])*k):0});
 }
 return r;
}
const duree=s=>s<60?s+' s':s%60?`${Math.floor(s/60)} min ${s%60} s`:mins(s/60);
let minuteurs=memoire('minuteurs',[]).filter(m=>m&&m.id&&m.fin>Date.now()-3600000),audio=null,tic=null,dernierBip=0;
// le son doit être autorisé par un toucher ; « playback » le laisse passer en mode silencieux quand Safari le permet
function son(){try{if(navigator.audioSession)navigator.audioSession.type='playback';audio??=new(window.AudioContext||window.webkitAudioContext);audio.resume()}catch{}}
function bip(){
 if(!audio)return;if(audio.state!=='running')audio.resume();
 for(const d of[0,.22,.44]){const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+d;o.type='square';o.frequency.value=988;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.35,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.18);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.2)}
}
const reste=m=>Math.ceil((m.fin-Date.now())/1000),horloge=s=>s<=0?'Terminé':(s>=3600?Math.floor(s/3600)+':'+String(Math.floor(s%3600/60)).padStart(2,'0'):Math.floor(s/60))+':'+String(s%60).padStart(2,'0');
function majMin(){store.set('minuteurs',JSON.stringify(minuteurs));drawMin();eveil(!!lec||minuteurs.length>0)}
function drawMin(){
 const el=$('mins');if($('dlec').open)$('lecf').before(el);else if(el.parentElement!==document.body)document.body.append(el);
 el.hidden=!minuteurs.length;
 put(el,minuteurs.map(m=>{const s=reste(m);return`<div class="mi${s<=0?' fini':''}"><span class="nm">${esc(m.nom)}</span><strong id="mt-${esc(m.id)}" role="timer">${horloge(s)}</strong><button id="mp-${esc(m.id)}" data-a="minPlus" data-id="${esc(m.id)}">+1 min</button><button id="mf-${esc(m.id)}" data-a="minFin" data-id="${esc(m.id)}">${s<=0?'Arrêter':'Annuler'}</button></div>`}).join(''));
 if(minuteurs.length&&!tic)tic=setInterval(battre,250);else if(!minuteurs.length&&tic){clearInterval(tic);tic=null}
}
function battre(){
 let change=false,sonne=false;
 for(const m of minuteurs){const s=reste(m),e=$('mt-'+m.id);if(!e)continue;const t=horloge(s);if(e.textContent!==t){e.textContent=t;if(s<=0)change=true}if(s<=0&&s>-180)sonne=true}
 if(change){$('mins')._h=null;drawMin()}
 if(sonne&&Date.now()-dernierBip>1500){dernierBip=Date.now();bip()}
}
async function eveil(on){try{if(on){if(!veille||veille.released)veille=await navigator.wakeLock?.request('screen')}else{await veille?.release();veille=null}}catch{}}
function finLec(){lec=null;if($('dlec').open)$('dlec').close();eveil(minuteurs.length>0);drawMin()}
function drawLec(){
 const r=R.get(lec?.id),et=r?etapes(r.texte):[];if(!et.length)return finLec()
 lec.i=Math.min(Math.max(lec.i,0),et.length-1);const c=et.map(t=>cites(t,r)),i=lec.i;
 $('lecn').textContent=r.nom;$('leci').textContent=`Étape ${i+1} sur ${et.length}, pour ${lec.n} personne${lec.n>1?'s':''}`;$('lecb').style.width=(i+1)/et.length*100+'%';
 $('lect').textContent=et[i];
 put($('lecl'),c[i].map(({x,g})=>{const q=qty(x.q==null?null:x.q*lec.n,g.unite),fois=c.filter(l=>l.some(e=>e.g===g)).length>1;return`<li><span class="nm">${esc(g.nom)}</span><span class="q">${esc(q||'à votre goût')}${q&&fois?'<small>au total, sur plusieurs étapes</small>':''}</span></li>`}).join(''));
 put($('lecm'),temps(et[i]).map(({s,max})=>`<button data-a="minuteur" data-s="${s}" data-nom="Étape ${i+1}, ${duree(s)}">Lancer le minuteur ${duree(s)}${max?` <span class="soft">(${duree(s)} à ${duree(max)})</span>`:''}</button>`).join(''));
 $('lecp').disabled=!i;$('lecs').textContent=i===et.length-1?'Terminer':'Étape suivante';
 if(!$('dlec').open){$('dlec').showModal();eveil(true);drawMin()}$('lecc').scrollTop=0;
}

const A={
 lire:()=>{lec={id:cur,i:0,n:pers[cur]||S.get(cur)?.n||defN()};drawLec();$('lecs').focus()},
 lecPrec:()=>{lec.i--;drawLec()},
 lecSuiv:()=>{if($('lecs').textContent==='Terminer')return finLec();lec.i++;drawLec()},
 lecFin:()=>finLec(),
 openImp:()=>leave(()=>{drawR();imp=null;$('imptxt').value='';drawImp();$('dimp').showModal()}),
 closeImp:()=>$('dimp').close(),
 impRetour:()=>{imp=null;drawImp()},
 impFichier:()=>{$('impfile').value='';$('impfile').click()},
 impLire:()=>ouvrirImport($('imptxt').value),
 impOk:async()=>{
  let d;try{d=read()}catch{return toast('Vos données ne sont pas accessibles.')}
  const crees=new Map,ids=[],photos=[];
  for(const[i,r]of imp.recettes.entries()){
   if(r.action==='non')continue;
   if(r.action==='photo'){photos.push([r.meme,r.image]);continue}
   const p=num(r.pour);if(!(p>=1)||p%1){toast('Indiquez le nombre de personnes : '+r.nom);return $('impp-'+i).focus()}
   const ing=[];
   for(const[j,x]of r.l.entries()){
    let{id,g,q}=ligneImp(x);
    if(Number.isNaN(q)){q=num(x.fix);if(Number.isNaN(q)){toast('Quantité à corriger : '+g.nom);return $(`impq-${i}-${j}`).focus()}}
    if(!id){id=crees.get(x.k);if(!id){id=mint();crees.set(x.k,id);d.ingredients[id]={nom:g.nom,rayon:g.rayon,unite:g.unite}}}
    q=q==null?null:q/p;const deja=ing.find(l=>l.id===id);if(deja){if(q!=null)deja.q=(deja.q||0)+q}else ing.push({id,q});
   }
   const id=r.action==='remplacer'?r.meme:mint();d.recettes[id]={nom:r.nom,duree:r.duree,pour:p,texte:r.texte,themes:R.get(id)?.themes||null,ing};ids.push(id);if(r.image)photos.push([id,r.image]);
  }
  if(ids.length&&!keep(d))return;
  const seul=ids.length+photos.length===1||ids.length===1&&photos.length===1&&photos[0][0]===ids[0];
  $('dimp').close();cur=seul?ids[0]||photos[0][0]:null;retour=null;$('qr').value='';draw();$('detail').scrollTop=0;
  let ok=0,err='';if(photos.length)toast('Enregistrement des photos…');
  for(const[id,im]of photos){const e=R.has(id)?await garderPhoto(id,im):'';if(e)err=e;else ok++}
  if(photos.length)draw();
  const dit=[ids.length>1?`${ids.length} recettes importées`:ids.length?'Recette importée':'',ok>1?`${ok} photos ajoutées`:ok?'photo ajoutée':''].filter(Boolean).join(', ');
  toast((dit?dit[0].toUpperCase()+dit.slice(1)+'.':'')+(err?` ${photos.length-ok} photo${photos.length-ok>1?'s':''} en échec. ${err}`:''));
 },
 carrefour:async()=>{const t=demandeCarrefour();if(!t)return toast('Tout est déjà dans le panier.');try{await navigator.clipboard.writeText(t);toast('Demande copiée, à coller dans l’assistant de l’appli Carrefour.')}catch{toast('La copie a été refusée par le navigateur.')}},
 go:d=>{retour=null;go(d.v)},
 retour:()=>{const r=retour;retour=null;go(r.v);r.p.forEach(([e,y])=>e.scrollTop=y)},
 photo:()=>{photoDe=draft?null:cur;$('phfile').value='';$('phfile').click()},
 photoNon:()=>{if(draft){draft.photo='';return drawPh()}const id=cur;ask('Retirer la photo ?','La recette reste enregistrée.','Retirer',async()=>{if(!await retirerPhoto(id))toast('La photo n’a pas pu être retirée.')})},
 pick:d=>S.has(d.id)?write('courses/'+d.id,null):write('courses/'+d.id,{n:pers[d.id]||defN()}),
 sn:d=>{const n=Math.max(1,S.get(d.id).n+ +d.d);store.set('personnes',n);write('courses/'+d.id,{n})},
 dn:d=>{pers[d.id]=Math.max(1,(pers[d.id]||S.get(d.id)?.n||defN())+ +d.d);drawR()},
 onglet:d=>{store.set('onglet',d.v);drawCourses()},
 plier:d=>{if(!ouverts.delete(d.id))ouverts.add(d.id);drawCourses()},
 vueListe:()=>{liste=!liste;drawPanier();$('paper').scrollTop=0},
 voirR:d=>leave(()=>{retour={v:view,p:[...$(view).querySelectorAll('.pane')].map(e=>[e,e.scrollTop])};cur=d.id;$('qr').value='';go('recettes');$('detail').scrollTop=0}),
 semN:d=>{const m=semaine();store.set('semaine',JSON.stringify({n:m.n+ +d.d,ids:m.ids.slice(0,m.n+ +d.d)}));drawCourses()},
 proposer:()=>{const m=semaine();store.set('semaine',JSON.stringify({n:m.n,ids:proposer(m.n,m.ids)}));drawCourses()},
 changer:d=>{const m=semaine(),i=+d.i,r=R.get(m.ids[i]),autres=m.ids.filter((_,j)=>j!==i).map(id=>R.get(id)),vus=memoire('ecartes',[]).slice(-12),x=choisir(fiche(r).type,[...autres,r],vus);if(!x)return toast('Pas d’autre recette à proposer.');store.set('ecartes',JSON.stringify([...vus,r.id]));m.ids[i]=x.id;store.set('semaine',JSON.stringify(m));drawCourses()},
 semTout:()=>{let d;try{d=read()}catch{return toast('Enregistrement impossible.')}for(const id of semaine().ids)d.courses[id]=d.courses[id]||{n:pers[id]||defN()};if(keep(d))toast('Le menu est dans le panier.')},
 frigo:d=>{const l=memoire('frigo',[]),ajout=!l.includes(d.id);store.set('frigo',JSON.stringify(ajout?[...l,d.id]:l.filter(x=>x!==d.id)));if(ajout)$('qf').value='';drawCourses()},
 frigoVide:()=>{store.set('frigo','[]');drawCourses()},
 theme:d=>{const x=THEMES[+d.i],t=themesDraft();draft.themes=t.includes(x)?t.filter(y=>y!==x):THEMES.filter(y=>y===x||t.includes(y));drawTh()},
 themeAuto:()=>{draft.themes=null;drawTh()},
 minuteur:d=>{son();minuteurs.push({id:mint(),nom:d.nom,fin:Date.now()+ +d.s*1000});majMin()},
 minPlus:d=>{const m=minuteurs.find(x=>x.id===d.id);if(m){m.fin=Math.max(m.fin,Date.now())+60000;son();majMin()}},
 minFin:d=>{minuteurs=minuteurs.filter(x=>x.id!==d.id);majMin()},
 filtre:()=>{store.set('saison',store.get('saison','')==='1'?'':'1');drawCourses()},
 mois:d=>{const m=+d.m,l=moisDe(dlg)||MOIS.map((_,i)=>i+1),n=l.includes(m)?l.filter(x=>x!==m):[...l,m];if(!n.length)return toast('Gardez au moins un mois.');dlg.mois=n.sort((a,b)=>a-b);months()},
 moisAuto:()=>{dlg.mois=null;months()},
 toList:async()=>{const n=pers[cur]||S.get(cur)?.n||defN();store.set('personnes',n);if(await write('courses/'+cur,{n}))toast('La liste de courses est à jour.')},
 check:d=>{const on=$('ck-'+d.id).getAttribute('aria-pressed')==='true';write('coches/'+d.id,on?null:{q:+d.q})},
 retirer:d=>write('coches/'+d.id,{q:0,retire:true}),
 remettre:d=>write('coches/'+d.id,null),
 clear:()=>ask('Vider le panier ?','Les plats choisis seront décochés. Les recettes restent enregistrées.','Vider',()=>{try{const d=read();d.courses={};d.coches={};keep(d)}catch{toast('Enregistrement impossible.')}}),
 copy:async()=>{const t=shopping().map(([r,l])=>r+'\n'+l.filter(e=>!e.ok).map(e=>'- '+e.g.nom+(e.q!=null?' : '+qty(e.q,e.g.unite,true):'')).join('\n')).filter(x=>x.includes('\n- ')).join('\n\n');try{await navigator.clipboard.writeText(t);toast('Liste copiée, à coller dans Notes ou un message.')}catch{toast('La copie a été refusée par le navigateur.')}},
 openR:d=>leave(()=>{draft=null;retour=null;cur=d.id;drawR();$('detail').scrollTop=0}),
 backR:()=>{cur=null;drawR()},
 newR:()=>leave(()=>{if(!ready)return toast('Chargement en cours…');cur=null;view='recettes';draft={id:null,nom:'',duree:'',pour:'1',texte:'',themes:null,ing:[]};draft.was=JSON.stringify(draft);$('detail')._h=null;$('detail').innerHTML='';draw();$('detail').scrollTop=0;$('rname').focus()}),
 editR:()=>{const r=R.get(cur),p=r.pour||1;draft={id:r.id,nom:r.nom,duree:inp(r.duree),pour:String(p),texte:r.texte||'',themes:r.themes,ing:r.ing.map(x=>({id:x.id,s:x.q==null?'':inp(x.q*p)}))};draft.was=JSON.stringify(draft);drawEdit();$('detail').scrollTop=0},
 cancelR:()=>leave(()=>{draft=null;drawR()}),
 saveR:async()=>{
  const nom=draft.nom.trim(),p=num(draft.pour),duree=num(draft.duree);if(!nom){toast('Donnez un nom à la recette.');return $('rname').focus()}
  if(Number.isNaN(duree)||duree%1){toast('Écrivez la durée en minutes, par exemple 30.');return $('rduree').focus()}
  if(!(p>=1)||p%1){toast('Le nombre de personnes doit être un entier.');return $('rpour').focus()}
  const ing=[];for(const x of draft.ing){const q=num(x.s);if(Number.isNaN(q)){toast('Quantité à corriger : '+(I.get(x.id)?.nom||''));return $('q-'+x.id).focus()}ing.push({id:x.id,q:q==null?null:q/p})}
  const id=draft.id||mint('recettes'),ph=draft.photo;$('saver').disabled=true;
  if(await write('recettes/'+id,{nom,duree,pour:p,texte:draft.texte.trim(),themes:draft.themes||null,ing})){draft=null;cur=id;draw();$('detail').scrollTop=0;const e=ph?await garderPhoto(id,ph):ph===''&&minis.has(id)&&!await retirerPhoto(id)?'La photo n’a pas pu être retirée.':'';if(ph&&!e)draw();toast('Recette enregistrée.'+(e?' '+e:''))}else if($('saver'))$('saver').disabled=false},
 delR:()=>{const id=draft.id;ask('Supprimer cette recette ?','Elle disparaîtra définitivement, y compris de la liste de courses.','Supprimer',async()=>{if(await write('recettes/'+id,null)){if(S.has(id))write('courses/'+id,null);if(minis.has(id))retirerPhoto(id);draft=null;cur=null;retour=null;draw()}})},
 rmL:d=>{draft.ing.splice(+d.i,1);drawLines();drawSug()},
 addL:d=>addLine(d.id),
 newFrom:()=>{const q=$('rq').value.trim();openI({id:null,nom:q[0].toUpperCase()+q.slice(1),rayon:RAY[0],unite:'g',fromR:true})},
 newI:()=>openI({id:null,nom:$('qi').value.trim(),rayon:RAY[0],unite:'g'}),
 editI:d=>openI({...I.get(d.id)}),
 useI:d=>{$('ding').close();addLine(d.id)},
 closeI:()=>$('ding').close(),
 delI:()=>{const u=uses(dlg.id),id=dlg.id;if(u.length||draft?.ing.some(x=>x.id===id))return toast('Impossible : cet ingrédient sert encore dans une recette.');$('ding').close();ask('Supprimer cet ingrédient ?','Aucune recette enregistrée ne l’utilise.','Supprimer',()=>{write('ingredients/'+id,null);if(C.has(id))write('coches/'+id,null)})},
 base:async(d,b)=>{b.disabled=true;toast('Ajout en cours…');for(const[rayon,unite,l]of BASE)for(const nom of l.split(','))if(!twins(nom).same&&!await write('ingredients/'+mint('ingredients'),{nom,rayon,unite}))return drawI();toast('Ingrédients ajoutés.')},
 exporter:async()=>{
  const now=new Date,p=n=>String(n).padStart(2,'0'),name=`recettes-${now.getFullYear()}-${p(now.getMonth()+1)}-${p(now.getDate())}.json`;
  const images={};try{const[g,m]=await Promise.all(MAGS.map(x=>lirePhotos(x)));for(const[id,d]of g)if(R.has(id)&&m.has(id))images[id]={grande:d,mini:m.get(id)}}catch{if(minis.size)return toast('Les photos n’ont pas pu être lues. Sauvegarde annulée, réessayez.')}
  const f=new File([JSON.stringify({app:'recettes-et-courses',version:1,date:now.toISOString(),donnees:read(),images},null,1)],name,{type:'application/json'});
  if(navigator.maxTouchPoints>0&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch(e){if(e.name!=='AbortError')toast('Le partage a échoué. Réessayez.');return}}
  else{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
  store.set('derniere',+now);drawS()},
 importer:()=>leave(()=>{drawR();$('file').value='';$('file').click()}),
 askNo:()=>$('dask').close(),askYes:()=>{$('dask').close();asked?.()}
};
function leave(fn){if(draft){const{was,...d}=draft;if(JSON.stringify(d)!==was)return ask('Abandonner les modifications ?','Ce que vous avez écrit dans cette recette sera perdu.','Abandonner',()=>{draft=null;fn()})}draft=null;fn()}
addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled)A[b.dataset.a](b.dataset,b)});
addEventListener('input',e=>{const t=e.target,v=t.value;
 if(t.id==='qm'||t.id==='qf')drawCourses();else if(t.id==='qr')drawR();else if(t.id==='qi')drawI();else if(t.id==='rq')drawSug();
 else if(t.id==='rname'){draft.nom=v;drawTh()}else if(t.id==='rduree')draft.duree=v;else if(t.id==='rpour')draft.pour=v;else if(t.id==='rtext')draft.texte=v;
 else if(imp&&t.dataset.n!=null){imp.neufs.get(t.dataset.n).cible=v;drawImp()}
 else if(imp&&t.dataset.r!=null){imp.recettes[+t.dataset.r].action=v;drawImp()}
 else if(imp&&t.dataset.p!=null)imp.recettes[+t.dataset.p].pour=v;
 else if(imp&&t.dataset.q!=null){const[i,j]=t.dataset.q.split('-');imp.recettes[i].l[j].fix=v}
 else if(t.dataset.i&&draft){draft.ing[+t.dataset.i].s=v;$('edl')._h=null}
 else if(dlg&&t.id==='iname'){dlg.nom=v;warn();months()}else if(dlg&&t.id==='iray'){dlg.rayon=v;months()}else if(dlg&&t.id==='iunit'){dlg.unite=v;dlg.poids=$('ipoids').value='';dlg.prixU=$('iprixu').value='';price()}else if(dlg&&t.id==='iprix'){dlg.prix=v;price()}else if(dlg&&t.id==='iprixu'){dlg.prixU=v;price()}else if(dlg&&t.id==='ipoids'){dlg.poids=v;price()}});
$('fing').addEventListener('submit',async e=>{e.preventDefault();if($('isave').disabled)return;const{id,fromR,rayon,unite,mois}=dlg,prix=num(dlg.prix),poids=unite==='g'?null:num(dlg.poids),prixU=bulk(unite)?null:num(dlg.prixU);for(const[k,v]of[['iprixu',prixU],['iprix',prix],['ipoids',poids]])if(Number.isNaN(v))return $(k).focus();const nom=dlg.nom.trim(),k=id||mint('ingredients');$('isave').disabled=true;
 if(await write('ingredients/'+k,{nom,rayon,unite,prix,poids,prixU,mois})){$('ding').close();I.set(k,{id:k,nom,rayon,unite,prix,poids,prixU,mois});if(fromR&&draft)addLine(k);draw()}else $('isave').disabled=false});
$('ding').addEventListener('close',()=>dlg=null);
addEventListener('hashchange',()=>{const v=location.hash.slice(1);if($('n-'+v))go(v)});
$('iray').innerHTML=RAY.map(x=>`<option>${x}</option>`).join('');$('iunit').innerHTML=UNITS.map(x=>`<option>${x}</option>`).join('');

function clean(c,id,d){
 if(c==='ingredients')return{id,nom:String(d.nom||''),rayon:String(d.rayon||''),unite:String(d.unite||''),prix:+d.prix||null,poids:+d.poids||null,prixU:+d.prixU||null,mois:(m=>m.length?m:null)((Array.isArray(d.mois)?d.mois:[]).filter(x=>Number.isInteger(x)&&x>0&&x<13))};
 if(c==='recettes')return{id,nom:String(d.nom||''),duree:+d.duree>0?Math.round(+d.duree):null,pour:+d.pour||1,texte:String(d.texte||''),themes:Array.isArray(d.themes)?d.themes.filter(x=>THEMES.includes(x)):null,ing:(Array.isArray(d.ing)?d.ing:[]).map(x=>({id:String(x.id),q:x.q==null?null:+x.q||null}))};
 return c==='courses'?{n:Math.max(1,+d.n||1)}:{q:+d.q||0,retire:d.retire===true};
}
$('impfile').addEventListener('change',async e=>{const f=e.target.files[0];if(f)ouvrirImport(await f.text())});
$('dlec').addEventListener('close',finLec);
$('dlec').addEventListener('keydown',e=>{if(e.key==='ArrowRight'&&$('lecs').textContent!=='Terminer')A.lecSuiv();else if(e.key==='ArrowLeft'&&lec.i>0)A.lecPrec()});
$('dimp').addEventListener('close',()=>{imp?.recettes.forEach(r=>r.vue&&URL.revokeObjectURL(r.vue));imp=null});
$('phfile').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;if(photoDe)poserPhoto(photoDe,f);else if(draft)photoBrouillon(f)});
$('file').addEventListener('change',e=>{const f=e.target.files[0];if(f)restore(f)});

// iPadOS peut fermer l'appli en arrière-plan : on garde la saisie en cours
const park=()=>store.set('brouillon',JSON.stringify({view,cur,draft,dlg,lec,liste}));
addEventListener('pagehide',park);document.addEventListener('visibilitychange',()=>{if(document.hidden)park();else{draw();if(lec||minuteurs.length)eveil(true);if(audio)audio.resume()}});
addEventListener('storage',e=>{if(e.key===KEY&&ready){try{load(read());draw()}catch{}}});

let h={};try{h=JSON.parse(store.get('brouillon','{}'))||{}}catch{}
view=$('n-'+h.view)?h.view:'courses';draft=h.draft||null;cur=h.cur||null;
try{load(read());ready=true}
catch{$('note').textContent='Les données enregistrées sur cet appareil sont illisibles. Rien n’a été effacé.';$('note').hidden=false}
liste=h.liste===true;draw();drawMin();if(ready)chargerMinis();addEventListener('pointerdown',()=>{if(minuteurs.length)son()});if(h.dlg&&ready)openI(h.dlg);else if(h.lec&&ready){lec=h.lec;drawLec()}
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
