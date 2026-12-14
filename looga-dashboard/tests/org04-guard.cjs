const assert=require('node:assert/strict')
const block="  if (/^\\/api\\/(team|events)(?:\\/|$)/.test(pathname)) {\n    const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }\n    if (!user) return NextResponse.json({ error: 'Connexion requise.' }, { status: 401, headers })\n    const { data, error } = await supabase.from('profiles').select('role,is_active').eq('id', user.id).maybeSingle()\n    if (error) return NextResponse.json({ error: 'Autorisation indisponible.' }, { status: 503, headers })\n    if (data?.role !== 'organizer' || data.is_active !== true) {\n      return NextResponse.json({ error: 'Accès refusé.' }, { status: 403, headers })\n    }\n  }\n\n"
// Compare all historical bytes, and require the sole insertion at its exact position.
module.exports=function beforeOrg04(source){
  assert.equal(source.split(block).length,2)
  assert.ok(source.includes(block+'  // Non connecté'))
  return source.replace(block,'')
}
