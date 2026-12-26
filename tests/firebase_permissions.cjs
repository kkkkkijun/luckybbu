const fs = require('node:fs');
const assert = require('node:assert/strict');
const {initializeTestEnvironment, assertSucceeds, assertFails} = require('@firebase/rules-unit-testing');
const {ref, get, set, remove} = require('firebase/database');
(async function () {
  const projectId='demo-luckybbu-family';
  const room='a'.repeat(24);
  const projectQuery='?ns='+projectId;
  const dataUrl='http://127.0.0.1:9107/rooms/'+room;
  const identity='http://127.0.0.1:9108/identitytoolkit.googleapis.com/v1/accounts:';
  const env=await initializeTestEnvironment({projectId,database:{host:'127.0.0.1',port:9107,rules:fs.readFileSync(process.env.LUCKYBBU_RULES_FILE || 'firebase.database.rules.json','utf8')}});
  const signup=async (email) => {
    const body={email,password:'test-only-password',returnSecureToken:true};
    const created=await fetch(identity+'signUp?key=demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.equal(created.status,200);
    const login=await fetch(identity+'signInWithPassword?key=demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.equal(login.status,200);
    return login.json();
  };
  const call = (path,token='',method='GET',body) => fetch(dataUrl+path+'.json'+projectQuery+(token?'&auth='+encodeURIComponent(token):''),{
    method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  try {
    const family=await signup('family@example.invalid');
    const shortcut=await signup('device@example.invalid');
    const stranger=await signup('other@example.invalid');
    await env.withSecurityRulesDisabled(async c=>set(ref(c.database()),{
      roomMembers:{[room]:{[family.localId]:true}},
      shortcutDevices:{[room]:{[shortcut.localId]:{enabled:true,who:'테스트 가족'}}},
      pushWorkers:{[room]:{'worker':true}},
      rooms:{[room]:{privateLabel:'fixture'}}
    }));
    assert.equal((await call('',family.idToken)).status,200);
    for (const token of ['',stranger.idToken,shortcut.idToken]) {
      assert.equal((await call('',token)).status,401);
      assert.equal((await call('/babyLog',token)).status,401);
    }
    const fixture={kind:'formula',who:'테스트 가족',t:{'.sv':'timestamp'},detail:'120'};
    const created=await call('/babyLog',shortcut.idToken,'POST',fixture);
    assert.equal(created.status,200);
    const {name}=await created.json();
    assert.equal((await call('/babyLog/'+name,shortcut.idToken,'PATCH',{detail:'999'})).status,401);
    assert.equal((await call('/babyLog/'+name,shortcut.idToken,'DELETE')).status,401);
    assert.equal((await call('/ledger',shortcut.idToken,'POST',fixture)).status,401);
    assert.equal((await call('/babyLog',shortcut.idToken,'POST',{...fixture,who:'다른 사람'})).status,401);
    assert.equal((await call('/babyLog',shortcut.idToken,'POST',{...fixture,kind:'unexpected'})).status,401);
    assert.equal((await call('/babyLog',shortcut.idToken,'POST',{...fixture,unknown:true})).status,401);
    const saved=await call('/babyLog/'+name,family.idToken);
    assert.equal(saved.status,200);
    const value=await saved.json();
    assert.equal(value.kind,'formula');
    assert.equal(typeof value.t,'number');
    const worker=env.authenticatedContext('worker').database();
    await assertFails(get(ref(worker,'rooms/'+room)));
    await assertSucceeds(set(ref(worker,'rooms/'+room+'/pushLog/report'),'2026-12'));
    await env.withSecurityRulesDisabled(async c=>remove(ref(c.database(),'shortcutDevices/'+room+'/'+shortcut.localId)));
    assert.equal((await call('/babyLog',shortcut.idToken,'POST',fixture)).status,401);
    await env.withSecurityRulesDisabled(async c=>remove(ref(c.database(),'roomMembers/'+room+'/'+family.localId)));
    assert.equal((await call('',family.idToken)).status,401);
    console.log('PASS: email sign-in, family allowlist, shortcut append-only, invalid records denied, and revocation');
  } finally { await env.cleanup(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
