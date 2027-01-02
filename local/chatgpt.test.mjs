// Run with Node 24: node --test local/chatgpt.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { chatGPTPlugin } from './chatgpt.ts';
import { getThinkingLevelChoices } from '../src/utils/thinkingLevels.ts';
import { windowsSessionStore } from './sessionStore.ts';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('local OAuth, model filtering, edited history, streaming and logout', async t => {
    let handler;
    const dir = mkdtempSync(join(tmpdir(), 'chat-studio-test-'));
    t.after(() => rmSync(dir, {recursive:true,force:true}));
    let memory;
    const store = windowsSessionStore(dir) ?? {
        load: () => structuredClone(memory), save: s => { memory = structuredClone(s); }, clear: () => { memory = undefined; }
    };
    const restart = () => chatGPTPlugin(store).configureServer({middlewares:{use(fn){handler = fn;}}});
    restart();
    const server = createServer((req,res) => handler(req,res));
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    t.after(() => server.close());
    const origin = 'http://127.0.0.1:' + server.address().port;
    const direct = globalThis.fetch;
    let cookie = '';
    const call = (route, data = {}, source = origin) => direct(origin + '/_chatgpt/' + route, {
        method:'POST', headers:{origin:source,'Content-Type':'application/json',cookie},body:JSON.stringify(data)
    });
    const {publicKey,privateKey} = await generateKeyPair('RS256');
    const host = crypto.randomUUID();
    assert.equal((await call('login',{host},'https://example.org')).status,403);
    assert.equal((await call('responses')).status,401);
    const login = await call('login',{host});
    cookie = login.headers.get('set-cookie').split(';')[0];
    const params = new URL((await login.json()).url).searchParams;
    assert.equal(params.get('ext_agent_host_id'),'urn:uuid:' + host);
    const callback = state => direct(params.get('redirect_uri') + '?code=test&client_id=test_client&state=' + state,
        {redirect:'manual',headers:{cookie}});
    assert.equal((await callback('wrong')).status,400);
    const input = [{role:'assistant',content:'修改后的正文'},{role:'user',content:'继续'}];
    let revoked = false;
    let refreshes = 0;
    const model = 'gpt-6.3-astra';
    let expectedEffort;
    t.mock.method(globalThis,'fetch',async (url,opts) => {
        switch (new URL(url).pathname) {
            case '/.well-known/jwks.json': return Response.json({keys:[await exportJWK(publicKey)]});
            case '/api/accounts/oauth/token': {
                if (opts.body.get('grant_type') === 'refresh_token') {
                    assert.equal(opts.body.get('refresh_token'),'sample-refresh');
                    refreshes++;
                    return Response.json({access_token:'new-access',refresh_token:'rotated',expires_in:3600});
                }
                const id_token = await new SignJWT({nonce:params.get('nonce')})
                    .setProtectedHeader({alg:'RS256'}).setSubject('test_user')
                    .setIssuer('https://auth.openai.com').setAudience('test_client')
                    .setExpirationTime('2m').sign(privateKey);
                return Response.json({id_token,access_token:'sample-access',refresh_token:'sample-refresh',
                    expires_in:300,scope:'chatgpt.tokens.use.direct'});
            }
            case '/v1/models': return Response.json({models:[{slug:model,visibility:'list'},{slug:'hidden'}]});
            case '/v1/responses':
                assert.equal(opts.headers.Authorization,'Bearer new-access');
                assert.deepEqual(JSON.parse(opts.body),{model,instructions:'创作',input,stream:true,store:false,
                    ...(expectedEffort ? {reasoning:{effort:expectedEffort}} : {})});
                return new Response('data: {"type":"response.completed"}\n\n');
            case '/api/accounts/oauth/revoke':
                revoked = opts.body.get('token') === 'rotated';
                return new Response('');
            default: throw Error('Unexpected network request');
        }
    });
    const authorized = await callback(params.get('state'));
    assert.equal(authorized.status,303);
    assert.match(authorized.headers.get('set-cookie'),/Max-Age=31536000/);
    cookie = authorized.headers.get('set-cookie').split(';')[0];
    const status = await (await call('status')).json();
    assert.equal(status.connected,true, status.error);
    assert.equal(JSON.stringify(status).includes('sample-'),false);
    assert.deepEqual(status.models,[{id:model,name:model}]);
    assert.equal(status.saved,true);
    if (process.platform === 'win32') {
        const bytes = readFileSync(join(dir,'ChatStudio','chatgpt-session.dpapi'));
        assert.ok(!bytes.includes('sample-refresh'));
    }
    const expired = store.load();
    expired.tokens.expiry = 0;
    store.save(expired);
    restart();
    const original = cookie;
    cookie = '';
    assert.equal((await call('responses')).status,401);
    cookie = original;
    await Promise.all([call('status'),call('status')]);
    assert.equal(refreshes,1);
    assert.equal(store.load().tokens.refresh,'rotated');
    restart();
    assert.equal((await call('responses',{model:'hidden',input})).status,400);
    assert.equal((await call('responses',{model,input,effort:'none'})).status,400);
    const choices = getThinkingLevelChoices('chatgpt-local',model);
    assert.deepEqual(choices.map(c => c.value),['','LOW','MEDIUM','HIGH','XHIGH','MAX']);
    for (const {value} of choices) {
        expectedEffort = value.toLowerCase() || undefined;
        const r = await call('responses',{model,instructions:'创作',input,store:true,tools:[{}],effort:expectedEffort});
        assert.match(await r.text(),/response.completed/);
    }
    await call('logout');
    assert.equal(revoked,true);
    assert.equal(store.load(),undefined);
    restart();
    assert.equal((await call('responses')).status,401);
});
