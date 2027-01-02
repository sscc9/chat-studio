/// <reference types="vite/client" />
import type { Message, ThinkingLevelOption } from './types';
import { resolveThinkingLevel } from './utils/thinkingLevels';
export const localChatGPT = import.meta.env.DEV && import.meta.env.MODE === 'chatgpt';

export async function request(route: string, body: object = {}, signal?: AbortSignal) {
    if (!localChatGPT || location.hostname !== '127.0.0.1') throw Error('请使用本地启动地址 127.0.0.1');
    const r = await fetch('/_chatgpt/' + route, { method:'POST', signal,
        headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
    if (!r.ok) throw Error((await r.json()).error || '请重新登录 ChatGPT');
    return r;
}

export async function* chatGPTStream(model: string, messages: Message[], instructions?: string, signal?: AbortSignal, thinkingLevel?: ThinkingLevelOption) {
    const input = messages.map(m => {
        if (m.role === 'tool' || m.parts.some(p => p.inlineData))
            throw Error('本地 ChatGPT 目前仅支持纯文本对话');
        return { role: m.role === 'model' ? 'assistant' : 'user', content:m.parts.map(p => p.text).join('') };
    });
    const effort = resolveThinkingLevel('chatgpt-local', model, thinkingLevel).toLowerCase();
    const r = await request('responses', {model, input, instructions, effort: effort || undefined}, signal);
    const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    try {
        while (true) {
            const {value, done} = await reader.read();
            const lines = (buffer + (value || '')).split(/\r?\n/);
            buffer = done ? '' : lines.pop()!;
            for (const line of lines) {
                if (!line.startsWith('data:')) continue;
                const data = line.slice(5).trim();
                if (!data || data === '[DONE]') continue;
                const e = JSON.parse(data);
                if (e.type === 'response.output_text.delta' || e.type === 'response.refusal.delta')
                    yield {text: String(e.delta)};
                if (e.type === 'response.completed') {
                    const u = e.response.usage;
                    if (u) yield {text:'', usage:{promptTokens:u.input_tokens, completionTokens:u.output_tokens, totalTokens:u.total_tokens}};
                    return;
                }
                if (['response.failed','error','response.incomplete'].includes(e.type))
                    throw Error(e.response?.error?.message || e.message || e.response?.incomplete_details?.reason || '生成未完成');
            }
            if (done) throw Error('ChatGPT 响应中断，请重试');
        }
    } finally { await reader.cancel().catch(() => {}); }
}
