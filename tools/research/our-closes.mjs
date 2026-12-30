// our cadences in the same form as the corpus: {style:[{notes:[[on,dur,midi,staff]],bar,arr}]}
const R=process.argv[2];const {generate}=await import(R+'/src/generate.js'),{genreSettings,genreFiguration}=await import(R+'/src/shared/genres.js'),{figurate}=await import(R+'/src/figuration/index.js'),{midi}=await import(R+'/src/shared/pitch.js'),{METRES}=await import(R+'/src/shared/constants.js');
const q=(f)=>f[0]/f[1],out={};const list=process.argv[3].split(',');
for(const g of list){out[g]=[];for(let seed=1;seed<=6;seed++){let e;try{e=generate(genreSettings(g,{seed})).exercise}catch{continue}
 const x=figurate(e,genreFiguration(g)),bar=q(METRES[x.metre].bar),notes=[];
 for(const v of x.voices)for(const n of x.notes[v.id])if(n.pitch){const t=[q(n.start),q(n.dur),0,v.staff,n.tieStop?1:0];for(const p of [n.pitch,...(n.with??[])])notes.push([t[0],t[1],midi(p),v.staff,t[4]])}
 const cads=[];for(const p of x.form?.phrases??[])if(p.close==='full'){const end=q(p.end),hs=x.harmonies.filter(h=>q(h.start)<end);let i=hs.length-1;while(i>0&&!(hs[i-1].bass==='5'&&hs[i].bass!=='5'))i--;if(i>0&&end-q(hs[i].start)<=2*bar)cads.push(q(hs[i].start))}
 const H=x.harmonies.map(h=>[q(h.start),q(h.dur),h.bass]);out[g].push({notes,bar,cads,H,len:q(x.length)})}}
console.log(JSON.stringify(out));
