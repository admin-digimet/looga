require('./experience-design-system-loader.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {experienceTokens:t}=require('../../packages/event-ui/experience-tokens.ts');
const {experienceStyles:css,EXPERIENCE_FONT_PATHS,EXPERIENCE_FONT_FAMILIES}=require('../lib/experience/design-system.ts');
const {canOpenDesignSystem,createDesignSystemResponse,renderDesignSystem,DESIGN_SYSTEM_PATH}=require('../lib/experience/design-system-preview.ts');
const enabled={mode:'development',enabled:'1'},url='http://127.0.0.1:3107'+DESIGN_SYSTEM_PATH;
const html=renderDesignSystem();

test('the approved palette is unchanged',()=>{
  assert.deepEqual(t.color.brand,{violet:'#622CBD',violetDeep:'#351850',violetTint:'#F1E9FF',orangeAction:'#BF4119',orangeHover:'#A93715',orangeActive:'#8E2B10',orangeGlow:'#FF925B'});
  assert.equal(t.color.surface.page,'#F8F7FA');
  assert.equal(t.color.text.primary,'#261B31');
});
const luminance=hex=>{
  const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
};
const ratio=(a,b)=>{const [low,high]=[luminance(a),luminance(b)].sort((x,y)=>x-y);return (high+.05)/(low+.05)};
const c=t.color;
const pairs=[
  ['text/page',c.text.primary,c.surface.page,4.5],['secondary/page',c.text.secondary,c.surface.page,4.5],
  ['primary CTA',c.text.inverse,c.brand.orangeAction,4.5],['hover CTA',c.text.inverse,c.brand.orangeHover,4.5],['active CTA',c.text.inverse,c.brand.orangeActive,4.5],
  ['link',c.brand.violet,c.surface.panel,4.5],['selected',c.brand.violet,c.brand.violetTint,4.5],
  ['hero',c.text.inverse,c.brand.violetDeep,4.5],['hero accent',c.brand.orangeGlow,c.brand.violetDeep,4.5],
  ['light focus',c.border.focusLight,c.surface.page,3],['control border',c.border.control,c.surface.panel,3],['disabled',c.text.disabled,c.surface.disabled,4.5],
  ...Object.entries(c.status).map(([name,{text,background}])=>[name,text,background,4.5]),
];
for(const [name,fg,bg,min] of pairs) test('contrast '+name,()=>assert.ok(ratio(fg,bg)>=min,`${name}: ${ratio(fg,bg)} < ${min}`));
test('glow never substitutes for the accessible solid CTA',()=>{assert.ok(ratio(c.brand.orangeGlow,c.text.inverse)<4.5);assert.match(css,/background: var\(--exp-brand-orangeAction\)/)});
test('seven approved typography roles, variable widths and heights',()=>{
  assert.equal(t.typography.family.heading[0],'Archivo');assert.equal(t.typography.family.body[0],'Inter');
  assert.deepEqual(t.typography.scale.display.desktop,{size:56,lineHeight:58,weight:800});
  assert.deepEqual(t.typography.scale.h1.mobile,{size:30,lineHeight:34,weight:750});
  assert.equal(Object.keys(t.typography.scale).length,7);assert.match(css,/font-weight: 700 800/);assert.match(css,/font-weight: 400 700/);
  assert.match(EXPERIENCE_FONT_FAMILIES.heading,/Archivo.*Inter.*system-ui/);assert.match(EXPERIENCE_FONT_FAMILIES.body,/Inter.*system-ui/);
  assert.match(css,/font-display: swap/);
});
test('every font is a local verified WOFF2 with its original OFL notice',()=>{
  const expected=['6a0dfa2044e55f14564a6d4ee02e44582064b82b80151029392073e54651319f','c962b67eacbb709b7168c53311937a1dd63453f0db0ca48bcfda46d484f7d0b9'];
  let sum=0;
  EXPERIENCE_FONT_PATHS.forEach((url,index)=>{
    const file=path.join(__dirname,'../public',url);
    const buffer=fs.readFileSync(file);
    assert.equal(buffer.subarray(0,4).toString(),'wOF2');assert.equal(buffer.readUInt32BE(8),buffer.byteLength);
    assert.equal(crypto.createHash('sha256').update(buffer).digest('hex'),expected[index]);sum+=buffer.length;
    const license=fs.readFileSync(file.replace('-variable.woff2','-OFL.txt'),'utf8');assert.match(license,/SIL OPEN FONT LICENSE Version 1.1/);assert.match(license,/Copyright 2020 The (Archivo|Inter) Project Authors/);
    assert.ok(css.includes(url));
  });
  assert.ok(sum<160*1024,`font budget: ${sum}`);
});
test('responsive layout and tactile control targets preserve EXP00.05 tokens',()=>{
  assert.equal(t.layout.containerMax,1280);
  assert.deepEqual(t.layout.gutter,{mobile:16,tablet:24,desktop:32});assert.equal(t.size.touchTargetMin,44);assert.equal(t.size.button.primary,48);
  assert.match(css,/min-width: 768px/);assert.match(css,/min-width: 1024px/);assert.match(css,/min-height: var\(--exp-control-height\)/);
  assert.match(css,/flex-wrap: nowrap;[^}]*overflow-x: auto/);assert.match(css,/prefers-reduced-motion: reduce/);
  assert.match(css,/outline: 2px solid var\(--exp-focus\); outline-offset: 2px/);
});
test('no global selector or remote stylesheet/script; font faces are namespaced',()=>{
  assert.doesNotMatch(css,/@import|https?:\/\/|--looga-event-|\bbody\s*\{|\bhtml\s*\{|:root\s*\{/);
  assert.equal((css.match(/@font-face/g)||[]).length,2);
  for(const rule of css.matchAll(/^(?!\s*@)([^{}]+)\{/gm)){
    const selector=rule[1].trim();
    if(!selector||selector.includes('@')||selector.includes(';')) continue;
    assert.ok(selector.startsWith('.looga-experience'),selector);
  }
});
test('only flagged development loopback GET on the exact new route is allowed',async()=>{
  assert.equal(canOpenDesignSystem(url,enabled),true);
  for(const invalid of ['http://localhost/experience-preview','https://localhost'+DESIGN_SYSTEM_PATH,'http://example.org'+DESIGN_SYSTEM_PATH,'http://user:pass@localhost'+DESIGN_SYSTEM_PATH,url+'/other','invalid']) assert.equal(canOpenDesignSystem(invalid,enabled),false);
  for(const env of [{mode:'production',enabled:'1'},{mode:'development'},{mode:'test',enabled:'1'}]){
    const r=createDesignSystemResponse(new Request(url),env);assert.equal(r.status,404);assert.equal(await r.text(),'Introuvable');
  }
  assert.equal(createDesignSystemResponse(new Request(url,{method:'POST'}),enabled).status,404);
});
test('HTML response is no-store, noindex, scriptless, with only local fonts permitted',async()=>{
  const r=createDesignSystemResponse(new Request(url),enabled);assert.equal(r.status,200);assert.equal(await r.text(),html);
  const csp=r.headers.get('content-security-policy');
  for(const d of ["default-src 'none'","script-src 'none'","connect-src 'none'","font-src 'self'","form-action 'none'","frame-ancestors 'none'"]) assert.ok(csp.includes(d),d);
  assert.match(r.headers.get('cache-control'),/no-store/);assert.match(r.headers.get('x-robots-tag'),/noindex/);assert.equal(r.headers.get('set-cookie'),null);
  assert.doesNotMatch(html,/<script\b|<form\b|<iframe\b|https?:\/\/|\bonclick=|\bfetch\(|localStorage|sessionStorage/i);
});
test('all interactive samples use native controls and labelled input states',()=>{
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
  for(const [,label] of html.matchAll(/<label for="([^"]+)"/g)) assert.ok(ids.includes(label),label);
  for(const [,id] of html.matchAll(/aria-describedby="([^"]+)"/g)) assert.ok(ids.includes(id),id);
  assert.equal((html.match(/<h1\b/g)||[]).length,1);
  assert.match(html,/aria-invalid="true" aria-describedby="demo-error-help"/);
  assert.match(html,/type="button" disabled aria-busy="true"/);
  assert.equal((html.match(/class="exp-chip"/g)||[]).length,4);assert.match(html,/type="checkbox" checked/);
  assert.match(html,/popovertargetaction="hide"/);assert.match(html,/aria-label="Informations"/);
  for(const tone of ['success','warning','danger','info','neutral']) assert.match(html,new RegExp('class="exp-badge" data-tone="'+tone+'"'));
  assert.match(html,/role="status"/);assert.match(html,/aria-hidden="true" style="height:6rem"/);
});
test('reuse existing event-ui factory without modifying providers or business actions',()=>{
  const component=fs.readFileSync(path.join(__dirname,'../components/experience/controls.tsx'),'utf8');
  assert.match(component,/createEventUi\(React\)/);
  assert.match(component,/React.useId\(\)/);assert.match(component,/aria-describedby=\{description\}/);
  assert.doesNotMatch(component,/Supabase|AuthProvider|GeniusPay|fetch\(|localStorage|sessionStorage/);
  const route=fs.readFileSync(path.join(__dirname,'../app/experience-preview/design-system/route.ts'),'utf8');
  assert.match(route,/force-dynamic/);assert.match(route,/LOOGA_EXP_PREVIEW_ENABLED/);
});
