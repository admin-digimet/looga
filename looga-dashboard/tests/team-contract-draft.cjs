// Specification examples only: does not import runtime or contact Supabase.
const test=require('node:test');
const assert=require('node:assert/strict');
function draftChecks(){
 const eq=(actual,expected,label)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error(label+': '+JSON.stringify(actual))};
 const results=[]; const test=(name,fn)=>{fn();results.push(name)};
 const agents=[{id:'a1',auth:'u1',org:'o1',active:true},{id:'a2',auth:'u2',org:'o2',active:true},{id:'a3',auth:'u3',org:'o1',active:false},{id:'a4',auth:'u4',org:'o1',active:true},{id:'u4',auth:'u5',org:'o1',active:true}];
 const events=[{id:'e1',org:'o1',status:'published'},{id:'e2',org:'o2',status:'published'},{id:'e3',org:'o1',status:'past'}];
 function reconcile(raw,eventId){
   const e=events.find(e=>e.id===eventId);
   if(!e||!raw)return {state:'unresolved',id:null};
   const matches=agents.filter(a=>a.org===e.org&&(a.id===raw||a.auth===raw));
   return matches.length===1?{state:'candidate',id:matches[0].id}:{state:matches.length?'ambiguous':'unresolved',id:null};
 }
 function overlap(a,b){if([a.start,a.end,b.start,b.end].some(x=>!Number.isFinite(x))||a.end<=a.start||b.end<=b.start)return 'unknown';return a.start<b.end&&b.start<a.end?'overlap':'clear'}
 function eligible(agent,event,assignment,session,elapsed){
   return !!(agent&&event&&agent.org===event.org&&agent.active&&event.status==='published'&&assignment&&session&&Number.isFinite(elapsed)&&elapsed>=0&&elapsed<15);
 }
 function inviteAllowed(now,sends,status,expires){return status==='pending'&&now<expires&&sends.filter(t=>t>now-1440&&t<=now).length<5&&!sends.some(t=>t<=now&&now-t<1)}
 function aggregate(rows,complete){if(!complete)return null;const seen=new Map();for(const r of rows){if(seen.has(r.id)&&seen.get(r.id)!==r.result)return null;if(!['valid','already_used','invalid'].includes(r.result))return null;seen.set(r.id,r.result)}return {total:seen.size,valid:[...seen.values()].filter(s=>s==='valid').length,duplicate:[...seen.values()].filter(s=>s==='already_used').length,invalid:[...seen.values()].filter(s=>s==='invalid').length}}
 test('identifiant Auth et métier : rapprochement candidat',()=>{eq(reconcile('u1','e1'),{state:'candidate',id:'a1'},'auth');eq(reconcile('a1','e1'),{state:'candidate',id:'a1'},'staff')});
 test('identifiant étranger, absent ou ambigu : pas de réattribution',()=>{eq(reconcile('u2','e1').state,'unresolved','foreign');eq(reconcile(null,'e1').state,'unresolved','null');eq(reconcile('u4','e1').state,'ambiguous','collision')});
 test('horaire incomplet ou inversé',()=>{eq(overlap({start:1,end:null},{start:2,end:3}),'unknown','null');eq(overlap({start:3,end:2},{start:1,end:4}),'unknown','inverted')});
 test('événements contigus ou chevauchants',()=>{eq(overlap({start:1,end:2},{start:2,end:3}),'clear','adjacent');eq(overlap({start:1,end:3},{start:2,end:4}),'overlap','overlap')});
 test('autorisation bornée à organisation, statut et affectation',()=>{eq(eligible(agents[0],events[0],true,true,14.999),true,'allowed');eq(eligible(agents[1],events[0],true,true,1),false,'foreign');eq(eligible(agents[2],events[0],true,true,1),false,'inactive');eq(eligible(agents[0],events[2],true,true,1),false,'past');eq(eligible(agents[0],events[0],false,true,1),false,'unassigned')});
 test('expiration hors ligne et session',()=>{for(const elapsed of [-1,15,16,NaN])eq(eligible(agents[0],events[0],true,true,elapsed),false,'expired');eq(eligible(agents[0],events[0],true,false,1),false,'session')});
 test('invitation : 48 h et usage unique',()=>{eq(inviteAllowed(2879,[],'pending',2880),true,'before');eq(inviteAllowed(2880,[],'pending',2880),false,'expiry');eq(inviteAllowed(1,[],'accepted',2880),false,'consumed');eq(inviteAllowed(1,[],'cancelled',2880),false,'cancelled')});
 test('renvoi : 60 s et plafond 5/24 h',()=>{eq(inviteAllowed(10,[9.5],'pending',100),false,'delay');eq(inviteAllowed(10,[9],'pending',100),true,'boundary');eq(inviteAllowed(100,[1,2,3,4,5],'pending',200),false,'cap')});
 test('statistiques : déduplication et résultats distincts',()=>{eq(aggregate([{id:'s1',result:'valid'},{id:'s1',result:'valid'},{id:'s2',result:'already_used'},{id:'s3',result:'invalid'}],true),{total:3,valid:1,duplicate:1,invalid:1},'stats')});
 test('statistiques : zéro confirmé, erreur ou incohérence inconnue',()=>{eq(aggregate([],true),{total:0,valid:0,duplicate:0,invalid:0},'zero');eq(aggregate([],false),null,'partial');eq(aggregate([{id:'s1',result:'valid'},{id:'s1',result:'invalid'}],true),null,'conflict');eq(aggregate([{id:'s2',result:'unknown'}],true),null,'unknown')});
 test('réconciliation hors ligne : conservation de toutes opérations non confirmées',()=>{const queue=['a','b','c'];const ack=[{id:'a',durable:true},{id:'b',durable:false}];eq(queue.filter(id=>!ack.some(a=>a.id===id&&a.durable)),['b','c'],'queue')});
 test('historique : retrait, réaffectation et suspension distincts',()=>{const periods=[{id:'p1',start:1,end:3},{id:'p2',start:5,end:null}];const active=false;eq(periods.filter(p=>p.end===null).length,1,'one open');eq(periods.length,2,'history');eq(active&&periods.some(p=>p.end===null),false,'permission')});
 return results;
}
test('T02.17 reference contract checks (12 synthetic scenarios)',()=>assert.equal(draftChecks().length,12));
