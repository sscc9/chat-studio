import React, { useEffect, useState } from 'react';
import { useSetAtom } from 'jotai';
import { providersAtom } from '../store/settings';
import { chatGPTStream, request } from '../chatgpt';
import type { ModelConfig, Message } from '../types';

export function ChatGPTSettings() {
    const setProviders = useSetAtom(providersAtom);
    const [models,setModels] = useState<ModelConfig[]>([]);
    const [connected,setConnected] = useState(false);
    const [savedLogin,setSavedLogin] = useState(false);
    const [busy,setBusy] = useState(false);
    const [note,setNote] = useState('');
    const target = models.find(m => /gpt[- ]?6\.3(?!\d)/i.test(m.id + ' ' + m.name));
    async function run(action: string) {
        setBusy(true);
        setNote('');
        try {
            if (action === 'login') {
                const host = localStorage.studioHost ||= crypto.randomUUID();
                const saved = JSON.parse(localStorage.studioRegistration || '{}');
                const {url} = await (await request('login',{host,...saved})).json();
                location.assign(url);
                return;
            }
            if (action === 'test' && target) {
                let reply = '';
                for await (const part of chatGPTStream(target.id, [
                    {role:'user',parts:[{text:'Reply only with OK.'}]} as Message
                ])) reply += part.text;
                if (!reply.trim()) throw Error('请求完成，但没有收到文本');
                setNote(target.id + ' 调用成功，返回 “' + reply.slice(0,80) + '”');
                return;
            }
            const result = await (await request(action)).json();
            if (result.connected) localStorage.studioRegistration = JSON.stringify({client:result.client,sub:result.sub});
            setConnected(!!result.connected);
            setSavedLogin(!!result.saved);
            setModels(result.models || []);
            setNote(result.error || '');
            setProviders(prev => {
                const others = prev.filter(p => p.type !== 'chatgpt-local');
                return result.connected ? [...others, {id:'chatgpt-local', type:'chatgpt-local', name:'ChatGPT 会员', apiKey:'', models:result.models}] : others;
            });
        } catch (e) { setNote(e instanceof Error ? e.message : '连接失败'); }
        finally { setBusy(false); }
    }
    useEffect(() => { void run('status'); }, []);
    return <section className="settings-form-group" style={{lineHeight:1.65}}>
        <h3>ChatGPT 会员 · 仅本机</h3>
        <p>{connected
            ? (savedLogin ? '登录已由 Windows 加密保存。使用同一浏览器可自动恢复。' : '已授权，但未能保存登录。关闭本地服务后需重新登录。')
            : '使用 ChatGPT 会员额度进行纯文本创作。Windows 会加密保存登录，退出本地登录即可清除。'}</p>
        {connected && <strong>{target ? '可测试 ' + target.id : '当前账号的可选模型中没有 GPT-6.3'}</strong>}
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
            {(connected ? [...(target ? [['test','测试 GPT-6.3']] : []),['status','刷新模型'],['logout','退出本地登录']] :
                [['login','Continue with ChatGPT']]).map(([action,label]) =>
                <button key={action} disabled={busy} onClick={() => run(action)}
                    style={{borderRadius:8,background:'var(--text-primary)',color:'var(--background-primary)',padding:'10px 16px',cursor:'pointer'}}>{label}</button>)}
        </div>
        {target && <small>测试只发送一句 “Reply only with OK.”，会使用少量会员额度。</small>}
        <div role="status">{busy ? '正在连接…' : note}</div>
        {models.map(m => <div key={m.id}>{m.name} <small>{m.id}</small></div>)}
    </section>;
}
