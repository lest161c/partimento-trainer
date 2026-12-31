const R=process.argv[2];const {generate}=await import(R+'/src/generate.js'),{GENRES,genreSettings,genreFiguration}=await import(R+'/src/shared/genres.js'),{figurate}=await import(R+'/src/figuration/index.js'),{check}=await import(R+'/src/check/index.js');
const part=+process.argv[3],tot={},ex=[];let n=0;
for(const [i,g] of GENRES.entries()){if(i%3!==part)continue;for(const seed of [2,5]){let e;try{e=generate(genreSettings(g.id,{seed})).exercise}catch{continue}
 const c=genreFiguration(g.id);if(!c.patterns.length)continue;n++;const a=check(figurate(e,c,[])).findings,b=check(figurate(e,c)).findings;
 const cnt=(l)=>{const m={};for(const f of l)if(f.severity==='error')m[f.rule]=(m[f.rule]??0)+1;return m},A=cnt(a),B=cnt(b);
 for(const k of new Set([...Object.keys(A),...Object.keys(B)])){tot[k]??=[0,0];tot[k][0]+=A[k]??0;tot[k][1]+=B[k]??0}
 const seen=new Set(a.map(f=>f.rule+f.start));for(const f of b)if(f.severity==='error'&&!seen.has(f.rule+f.start)&&ex.filter(x=>x.startsWith(f.rule)).length<4)ex.push(`${f.rule} | ${g.id} ${seed} @${f.start[0]/f.start[1]} ${f.message}`)}}
console.log(n,'pieces; errors without closes -> with closes',JSON.stringify(tot),'\n'+ex.sort().join('\n'));
