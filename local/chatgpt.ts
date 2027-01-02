import type { Plugin } from 'vite';
import { windowsSessionStore, type SavedSession } from './sessionStore.ts';
import { getModelThinkingSpec } from '../src/utils/thinkingLevels.ts';
import { randomBytes, createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const issuer = 'https://auth.openai.com';
const resource = 'https://api.openai.com/v1';
const permission = 'chatgpt.tokens.use.direct';
const keys = createRemoteJWKSet(new URL(issuer + '/.well-known/jwks.json'));
const random = () => randomBytes(32).toString('base64url');
class LoginExpired extends Error {}

async function grant(fields: Record<string, string>) {
    const response = await fetch(issuer + '/api/accounts/oauth/token', {
        method: 'POST', body: new URLSearchParams({ ...fields, resource }),
        signal: AbortSignal.timeout(20000), redirect: 'error'
    });
    if (!response.ok) {
        const reason = (await response.json().catch(() => null))?.error;
        if (fields.refresh_token && ['invalid_grant','invalid_refresh_token','refresh_token_expired','refresh_token_invalidated','refresh_token_reused'].includes(reason))
            throw new LoginExpired('ChatGPT 授权已失效，请重新登录。');
        throw Error('授权服务暂时不可用 HTTP ' + response.status + '，请稍后重试。');
    }
    const data = await response.json();
    if (!data.access_token || !(data.expires_in > 0)) throw Error('授权凭据不完整');
    if ((data.scope || fields.code) && !data.scope?.split(' ').includes(permission))
        throw Error('已登录，但未获 ChatGPT 会员调用权限。请检查账号和工作区。');
    return { access: data.access_token as string, refresh: data.refresh_token as string,
        id: data.id_token as string, expiry: Date.now() + data.expires_in * 1000 };
}

type Session = SavedSession & { refreshing?: Promise<void> };

async function access(s: Session, persist: () => void) {
    if (s.tokens.expiry < Date.now() + 60000) {
        if (!s.tokens.refresh) throw new LoginExpired('登录已过期，请重新授权');
        s.refreshing ??= grant({ grant_type: 'refresh_token', client_id: s.client,
            refresh_token: s.tokens.refresh }).then(next => {
            s.tokens = { access: next.access, expiry: next.expiry, refresh: next.refresh || s.tokens.refresh };
            persist();
        }).finally(() => { s.refreshing = undefined; });
        await s.refreshing;
    }
    return { Authorization: 'Bearer ' + s.tokens.access };
}

export function chatGPTPlugin(store = windowsSessionStore()): Plugin {
    let session: Session | undefined;
    let pending: { owner: string; state: string; nonce: string; verifier: string; client: string; sub: string; until: number } | undefined;
    let notice = '';
    let saved = false;
    try {
        session = store?.load();
        saved = !!session;
    } catch {
        notice = '无法读取本机加密凭据，请重新登录。';
    }
    function persist(s: Session) {
        if (session !== s || !store) return;
        const { owner, client, sub, tokens, models } = s;
        try {
            store.save({ owner, client, sub, tokens, models });
            saved = true;
        } catch {
            saved = false;
            console.warn('[Chat Studio] 无法保存加密登录凭据，当前会话仅在内存中有效。');
        }
    }
    return { name: 'local-chatgpt', configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
            if (!req.url?.startsWith('/_chatgpt/')) return next();
            const origin = 'http://127.0.0.1:' + req.socket.localPort;
            const url = new URL(req.url, origin);
            const route = url.pathname.slice('/_chatgpt/'.length);
            const redirect_uri = origin + '/_chatgpt/callback';
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('Referrer-Policy', 'no-referrer');
            const json = (data: unknown, status = 200) => {
                res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify(data));
            };
            if (req.socket.remoteAddress !== '127.0.0.1' || req.headers.host !== origin.slice(7))
                return json({ error: '仅允许本机访问' }, 403);
            const cookies = req.headers.cookie?.split(/;\s*/) || [];
            const owns = () => session && cookies.includes('studio_session=' + session.owner);
            const remember = (owner: string) => res.setHeader('Set-Cookie',
                'studio_session=' + owner + '; Path=/_chatgpt/; HttpOnly; SameSite=Lax; Max-Age=' + (owner ? 31536000 : 0));
            const callback = route === 'callback' && req.method === 'GET';
            const finish = () => { res.writeHead(303, { Location: '/?chatgpt' }); res.end(); };
            try {
                if (callback) {
                    const p = pending;
                    if (!p || !cookies.includes('studio_login=' + p.owner) || p.until < Date.now() || url.searchParams.get('state') !== p.state)
                        return json({ error: '登录请求已失效，请回到设置重新登录' }, 400);
                    const code = url.searchParams.get('code');
                    const client = url.searchParams.get('client_id') || p.client;
                    if (!code || !client || client === 'dynamic_agent_client' || (p.client && p.client !== client))
                        throw Error('未授权或注册未完成，请检查 ChatGPT 账号资格。');
                    const tokens = await grant({ grant_type: 'authorization_code', client_id: client,
                        code, code_verifier: p.verifier, redirect_uri });
                    const { payload } = await jwtVerify(tokens.id, keys, { issuer, audience: client,
                        requiredClaims: ['exp','sub','nonce'] });
                    if (payload.nonce !== p.nonce || !payload.sub || (p.sub && payload.sub !== p.sub))
                        throw Error('登录身份不匹配');
                    if (pending !== p) throw Error('登录请求已被替换');
                    pending = undefined;
                    const { access, refresh, expiry } = tokens;
                    session = { owner: random(), client, sub: payload.sub, tokens:{access, refresh, expiry}, models: [] };
                    remember(session.owner);
                    persist(session);
                    return finish();
                }
                if (req.method !== 'POST' || req.headers.origin !== origin || req.headers['content-type'] !== 'application/json')
                    return json({ error: '无效来源' }, 403);
                let raw = '';
                req.setEncoding('utf8');
                for await (const part of req) {
                    raw += part;
                    if (raw.length > 2000000) return json({error:'文本请求过大'},413);
                }
                const body = JSON.parse(raw);
                if (route === 'login') {
                    if (!/^[a-f0-9-]{36}$/.test(body.host)) throw Error('无效设备 ID');
                    const owner = random();
                    res.setHeader('Set-Cookie', 'studio_login=' + owner + '; Path=/_chatgpt/; HttpOnly; SameSite=Lax; Max-Age=600');
                    const client = body.client || '';
                    pending = { owner, client, sub: body.sub || '', state: random(), nonce: random(),
                        verifier: random(), until: Date.now() + 600000 };
                    notice = '';
                    const params = new URLSearchParams({
                        client_id: client || 'dynamic_agent_client', ext_agent_host_id: 'urn:uuid:' + body.host,
                        response_type:'code', redirect_uri, resource, state: pending.state, nonce: pending.nonce,
                        scope: 'openid profile email offline_access resource.invoke ' + permission,
                        code_challenge_method: 'S256',
                        code_challenge: createHash('sha256').update(pending.verifier).digest('base64url')
                    });
                    if (!client) params.set('agent_name_hint', 'Chat Studio');
                    return json({ url: issuer + '/api/accounts/authorize?' + params });
                }
                if (!session || !owns()) return json({ connected: false, error: notice || (route === 'status' ? '' : '当前浏览器没有有效的本地登录，请在设置中登录 ChatGPT。') }, route === 'status' ? 200 : 401);
                if (route === 'logout') {
                    const previous = session;
                    store?.clear();
                    session = pending = undefined;
                    saved = false;
                    notice = '';
                    remember('');
                    await previous.refreshing?.catch(() => {});
                    if (previous.tokens.refresh) {
                        const revoked = await fetch(issuer + '/api/accounts/oauth/revoke', {
                            method:'POST', signal:AbortSignal.timeout(10000),
                            body:new URLSearchParams({client_id:previous.client,token:previous.tokens.refresh,token_type_hint:'refresh_token'})
                        }).catch(() => null);
                        if (!revoked?.ok) return json({connected:false,error:'已退出本机，远程撤销未确认，请在 ChatGPT 设置中检查授权。'});
                    }
                    return json({connected:false});
                }
                const s = session;
                let headers;
                try {
                    headers = await access(s, () => persist(s));
                } catch (error) {
                    if (!(error instanceof LoginExpired) || session !== s) throw error;
                    store?.clear();
                    session = undefined;
                    remember('');
                    return json({connected:false,error:error.message}, route === 'status' ? 200 : 401);
                }
                if (session !== s) return json({error:'登录状态已更改，请重试'},401);
                remember(s.owner);
                const cancel = new AbortController();
                res.once('close', () => cancel.abort());
                if (route === 'status') {
                    const r = await fetch(resource + '/models', { headers, signal: AbortSignal.timeout(20000) });
                    if (!r.ok) throw Error('查询模型失败 HTTP ' + r.status);
                    const models = (await r.json()).models.filter((m:any) => m.visibility === 'list' && m.slug)
                        .map((m:any) => ({ id:m.slug, name:m.display_name || m.slug }));
                    const ids = models.map((m:any) => m.id);
                    if (!saved || JSON.stringify(s.models) !== JSON.stringify(ids)) {
                        s.models = ids;
                        persist(s);
                    }
                    console.info('[Chat Studio] GPT-6.3', s.models.filter(id => /gpt-6\.3(?!\d)/i.test(id)));
                    return json({connected:true, saved, client:s.client, sub:s.sub, models});
                }
                if (route !== 'responses' || !s.models.includes(body.model) || !Array.isArray(body.input)
                    || !body.input.every((m:any) => ['assistant','user'].includes(m.role) && typeof m.content === 'string'))
                    return json({error:'请在设置中刷新模型，并使用纯文本消息'},400);
                const { effort } = body;
                if (effort !== undefined && !getModelThinkingSpec('chatgpt-local', body.model)
                    .levels.some(level => level.toLowerCase() === effort)) {
                    return json({error:'该模型不支持所选思考等级，请切换为默认。'},400);
                }
                const r = await fetch(resource + '/responses', { method:'POST', signal:cancel.signal,
                    headers:{...headers, 'Content-Type':'application/json'},
                    body:JSON.stringify({model:body.model, instructions:body.instructions,
                        ...(effort ? {reasoning:{effort}} : {}),
                        input:body.input.map(({role,content}:any) => ({role,content})), store:false, stream:true}) });
                console.info('[Chat Studio] Responses', body.model, r.status);
                if (!r.ok || !r.body) {
                    const detail = await r.json().catch(() => null);
                    return json({error:'OpenAI HTTP ' + r.status + ' ' + (detail?.error?.message || '')},r.status);
                }
                res.writeHead(200, {'Content-Type':'text/event-stream'});
                await pipeline(Readable.fromWeb(r.body as any), res);
            } catch (e) {
                if (res.headersSent || res.destroyed) return;
                const error = e instanceof Error ? e.message : '请求失败';
                if (callback) { notice = error; return finish(); }
                json({error},502);
            }
        });
    }};
}
