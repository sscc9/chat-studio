/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from "@google/genai";
import { localChatGPT, chatGPTStream } from './chatgpt';
import { Message, ProviderConfig, TokenUsage, ThinkingLevelOption } from "./types";
import { resolveThinkingLevel, supportsGeminiThinkingSummary } from "./utils/thinkingLevels";

export interface GenerationChunk {
    text: string;
    thinking?: string;
    thoughtSignature?: string;
    groundingChunks?: any[];
    usage?: TokenUsage;
}

function extractGeminiParts(parts: any[]): { text: string; thinking: string; thoughtSignature?: string } {
    let text = '';
    let thinking = '';
    let thoughtSignature: string | undefined;

    for (const p of parts) {
        if (!p || typeof p !== 'object') continue;
        if (typeof p.thoughtSignature === 'string' && p.thoughtSignature) {
            thoughtSignature = p.thoughtSignature;
        }
        if (typeof p.text === 'string' && p.text) {
            if (p.thought === true) {
                thinking += p.text;
            } else {
                text += p.text;
            }
        }
    }

    return { text, thinking, thoughtSignature };
}

function isThoughtSignatureError(err: unknown): boolean {
    const text = err instanceof Error ? err.message : String(err || '');
    return /INVALID_THOUGHT_SIGNATURE|thought[\s_]*signature/i.test(text);
}

export async function* streamGenerateContent(
    provider: ProviderConfig,
    modelId: string,
    messages: Message[],
    systemInstruction?: string,
    useWebSearch?: boolean,
    signal?: AbortSignal,
    thinkingLevel?: ThinkingLevelOption,
    includeThoughts: boolean = true
): AsyncGenerator<GenerationChunk, void, unknown> {
    if (localChatGPT && provider.type === 'chatgpt-local') {
        yield* chatGPTStream(modelId, messages, systemInstruction, signal, thinkingLevel);
    } else if (provider.type === 'google' || provider.type === 'vertex-ai') {
        const supportsThinking = supportsGeminiThinkingSummary(provider.type, modelId);
        const resolvedThinkingLevel = resolveThinkingLevel(provider.type, modelId, thinkingLevel);
        const thinkingConfig: Record<string, any> = {};
        if (includeThoughts && supportsThinking) {
            thinkingConfig.includeThoughts = true;
        }
        if (resolvedThinkingLevel) {
            thinkingConfig.thinkingLevel = resolvedThinkingLevel;
        }

        const buildGeminiContents = (attachSignatures: boolean) => {
            let attachedAnySignature = false;
            const contents = messages.map((m) => {
                const parts: any[] = m.parts.map((p) => {
                    if (p.inlineData) {
                        return {
                            inlineData: {
                                mimeType: p.inlineData.mimeType,
                                data: p.inlineData.data,
                            },
                        };
                    }
                    return { ...p };
                });

                // Only re-attach thoughtSignature when it was issued by the exact same
                // provider backend (google vs vertex-ai) AND the exact same modelId.
                // Cross-model or cross-backend signatures are rejected with 400 INVALID_THOUGHT_SIGNATURE.
                const canAttachSignature =
                    attachSignatures &&
                    supportsThinking &&
                    m.role === 'model' &&
                    !!m.thoughtSignature &&
                    m.thoughtSignatureModel === modelId &&
                    m.thoughtSignatureProviderType === provider.type &&
                    parts.length > 0;

                if (canAttachSignature) {
                    parts[parts.length - 1] = {
                        ...parts[parts.length - 1],
                        thoughtSignature: m.thoughtSignature,
                    };
                    attachedAnySignature = true;
                }

                return {
                    role: m.role,
                    parts,
                };
            });
            return { contents, attachedAnySignature };
        };

        const { contents: geminiContents, attachedAnySignature } = buildGeminiContents(true);

        // Vertex AI via /api/proxy (recommended on web to avoid CORS on aiplatform.googleapis.com)
        if (provider.type === 'vertex-ai' && provider.useProxy) {
            const rawBase = (provider.baseUrl || 'https://aiplatform.googleapis.com').trim().replace(/\/+$/, '');
            const normalizedModelPath = (modelId.startsWith('publishers/') || modelId.startsWith('projects/'))
                ? modelId
                : `publishers/google/models/${modelId}`;

            let targetUrl: string;
            if (rawBase.includes(':streamGenerateContent')) {
                targetUrl = rawBase.includes('alt=sse')
                    ? rawBase
                    : `${rawBase}${rawBase.includes('?') ? '&' : '?'}alt=sse`;
            } else if (rawBase.endsWith('/models')) {
                targetUrl = `${rawBase}/${modelId}:streamGenerateContent?alt=sse`;
            } else if (/\/v1(beta1)?$/.test(rawBase)) {
                targetUrl = `${rawBase}/${normalizedModelPath}:streamGenerateContent?alt=sse`;
            } else {
                targetUrl = `${rawBase}/v1beta1/${normalizedModelPath}:streamGenerateContent?alt=sse`;
            }

            const bodyPayload: any = {
                contents: geminiContents,
            };
            if (systemInstruction) {
                bodyPayload.systemInstruction = {
                    role: 'user',
                    parts: [{ text: systemInstruction }],
                };
            }
            if (useWebSearch) {
                bodyPayload.tools = [{ googleSearch: {} }];
            }
            if (Object.keys(thinkingConfig).length > 0) {
                bodyPayload.generationConfig = {
                    thinkingConfig,
                };
            }
            if (provider.customBodyParams) {
                try {
                    const parsedParams = JSON.parse(provider.customBodyParams);
                    Object.assign(bodyPayload, parsedParams);
                } catch (e) {
                    console.error("Failed to parse customBodyParams JSON:", e);
                }
            }

            let response = await fetch('/api/proxy', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-target-url': targetUrl,
                    'x-goog-api-key': provider.apiKey,
                },
                body: JSON.stringify(bodyPayload),
                signal,
            });

            if (!response.ok) {
                const err = await response.text();
                if (response.status === 400 && attachedAnySignature && isThoughtSignatureError(err)) {
                    console.warn("Thought signature rejected by Vertex AI; retrying without signatures.");
                    const fallbackPayload = {
                        ...bodyPayload,
                        contents: buildGeminiContents(false).contents,
                    };
                    response = await fetch('/api/proxy', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'x-target-url': targetUrl,
                            'x-goog-api-key': provider.apiKey,
                        },
                        body: JSON.stringify(fallbackPayload),
                        signal,
                    });
                    if (!response.ok) {
                        const retryErr = await response.text();
                        throw new Error(`API Error: ${response.status} ${response.statusText} - ${retryErr}`);
                    }
                } else {
                    throw new Error(`API Error: ${response.status} ${response.statusText} - ${err}`);
                }
            }

            if (!response.body) throw new Error("No response body");

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            const onAbort = () => {
                try {
                    reader.cancel();
                } catch {
                    // ignore
                }
            };
            if (signal) {
                signal.addEventListener('abort', onAbort);
            }

            try {
                while (true) {
                    if (signal?.aborted) break;
                    const { done, value } = await reader.read();
                    if (done) break;

                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split('\n');
                    buffer = lines.pop() || '';

                    for (const line of lines) {
                        const trimmed = line.trim();
                        if (!trimmed || !trimmed.startsWith('data:')) continue;
                        const data = trimmed.slice(5).trim();
                        if (!data || data === '[DONE]') continue;
                        try {
                            const json = JSON.parse(data);
                            if (json.error) {
                                throw new Error(json.error?.message || JSON.stringify(json.error));
                            }
                            const parts = json.candidates?.[0]?.content?.parts || [];
                            const { text, thinking, thoughtSignature } = extractGeminiParts(parts);
                            const groundingChunks = json.candidates?.[0]?.groundingMetadata?.groundingChunks;
                            const chunkResult: GenerationChunk = {
                                text,
                                ...(thinking ? { thinking } : {}),
                                ...(thoughtSignature ? { thoughtSignature } : {}),
                                groundingChunks,
                            };
                            const meta = json.usageMetadata;
                            if (meta) {
                                chunkResult.usage = {
                                    promptTokens: meta.promptTokenCount || 0,
                                    completionTokens: meta.candidatesTokenCount || 0,
                                    totalTokens: meta.totalTokenCount || 0,
                                };
                            }
                            if (text || thinking || thoughtSignature || groundingChunks || chunkResult.usage) {
                                yield chunkResult;
                            }
                        } catch (e: any) {
                            if (e instanceof SyntaxError) {
                                console.error("Error parsing Vertex AI SSE:", e);
                            } else {
                                throw e;
                            }
                        }
                    }
                }
            } finally {
                if (signal) {
                    signal.removeEventListener('abort', onAbort);
                }
            }
            return;
        }

        const aiOptions: any = { apiKey: provider.apiKey };
        if (provider.type === 'vertex-ai') {
            aiOptions.vertexai = true;
            const trimmedBaseUrl = provider.baseUrl?.trim().replace(/\/+$/, '');
            if (trimmedBaseUrl) {
                aiOptions.httpOptions = { baseUrl: trimmedBaseUrl };
            }
        }
        const ai = new GoogleGenAI(aiOptions);

        const config: any = {};
        if (systemInstruction) {
            config.systemInstruction = systemInstruction;
        }
        if (useWebSearch) {
            // @google/genai syntax for enabling Google Search tool
            config.tools = [{ googleSearch: {} }];
        }
        if (Object.keys(thinkingConfig).length > 0) {
            config.thinkingConfig = thinkingConfig;
        }
        if (signal) {
            config.abortSignal = signal;
        }

        let stream;
        try {
            stream = await ai.models.generateContentStream({
                model: modelId,
                contents: geminiContents as any,
                config: config,
            });
        } catch (err) {
            if (attachedAnySignature && isThoughtSignatureError(err)) {
                console.warn("Thought signature rejected by Gemini API; retrying without signatures.");
                stream = await ai.models.generateContentStream({
                    model: modelId,
                    contents: buildGeminiContents(false).contents as any,
                    config: config,
                });
            } else {
                throw err;
            }
        }

        for await (const chunk of stream) {
            const parts = (chunk.candidates?.[0]?.content?.parts as any[]) || [];
            const extracted = parts.length > 0
                ? extractGeminiParts(parts)
                : { text: chunk.text || '', thinking: '', thoughtSignature: undefined };
            const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
            const chunkResult: GenerationChunk = {
                text: extracted.text,
                ...(extracted.thinking ? { thinking: extracted.thinking } : {}),
                ...(extracted.thoughtSignature ? { thoughtSignature: extracted.thoughtSignature } : {}),
                groundingChunks,
            };
            // Extract usage metadata from Google GenAI stream (typically on the last chunk)
            const meta = chunk.usageMetadata as any;
            if (meta) {
                chunkResult.usage = {
                    promptTokens: meta.promptTokenCount || 0,
                    completionTokens: meta.candidatesTokenCount || 0,
                    totalTokens: meta.totalTokenCount || 0,
                };
            }
            if (extracted.text || extracted.thinking || extracted.thoughtSignature || groundingChunks || chunkResult.usage) {
                yield chunkResult;
            }
        }
    } else if (provider.type === 'openai-compatible') {
        const baseUrl = provider.baseUrl || 'https://api.openai.com/v1';
        let url = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl.replace(/\/$/, '')}/chat/completions`;

        const openAIMessages = [];
        if (systemInstruction) {
            openAIMessages.push({ role: 'system', content: systemInstruction });
        }

        for (const m of messages) {
            const role = m.role === 'model' ? 'assistant' : m.role;
            
            // Check if there are any inlineData (images/files)
            const hasAttachments = m.parts.some(p => p.inlineData);
            
            if (!hasAttachments) {
                const content = m.parts.map(p => p.text).join('');
                openAIMessages.push({ role, content });
            } else {
                const contentParts: any[] = [];
                for (const p of m.parts) {
                    if (p.text) {
                        contentParts.push({ type: 'text', text: p.text });
                    }
                    if (p.inlineData) {
                        if (p.inlineData.mimeType.startsWith('image/')) {
                            contentParts.push({
                                type: 'image_url',
                                image_url: {
                                    url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`
                                }
                            });
                        } else if (p.inlineData.mimeType === 'application/pdf') {
                            contentParts.push({
                                type: 'file',
                                file: {
                                    filename: p.inlineData.name || 'document.pdf',
                                    file_data: `data:application/pdf;base64,${p.inlineData.data}`,
                                }
                            });
                        } else {
                            console.warn(`OpenAI compatible provider ignores unsupported attachment: ${p.inlineData.name || 'file'}`);
                        }
                    }
                }
                openAIMessages.push({ role, content: contentParts });
            }
        }

        const bodyPayload: any = {
            model: modelId,
            messages: openAIMessages,
            stream: true,
            stream_options: { include_usage: true },
        };

        // Merge custom body parameters from provider settings if present
        if (provider.customBodyParams) {
            try {
                const parsedParams = JSON.parse(provider.customBodyParams);
                Object.assign(bodyPayload, parsedParams);
            } catch (e) {
                console.error("Failed to parse customBodyParams JSON:", e);
            }
        }

        // When useProxy is enabled, route through /api/proxy to avoid CORS
        let fetchUrl: string;
        let fetchHeaders: Record<string, string>;

        if (provider.useProxy) {
            fetchUrl = '/api/proxy';
            fetchHeaders = {
                'Content-Type': 'application/json',
                'x-target-url': url,
                'x-api-key': provider.apiKey,
            };
        } else {
            fetchUrl = url;
            fetchHeaders = {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${provider.apiKey}`,
            };
        }

        const response = await fetch(fetchUrl, {
            method: 'POST',
            headers: fetchHeaders,
            body: JSON.stringify(bodyPayload),
            signal
        });

        if (!response.ok) {
            const err = await response.text();
            throw new Error(`API Error: ${response.status} ${response.statusText} - ${err}`);
        }

        if (!response.body) throw new Error("No response body");

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        // Cancel the stream reader if abort is triggered
        const onAbort = () => {
            try {
                reader.cancel();
            } catch (e) {
                // ignore
            }
        };
        if (signal) {
            signal.addEventListener('abort', onAbort);
        }

        try {
            while (true) {
                if (signal?.aborted) break;
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                    const trimmed = line.trim();
                    if (trimmed === '') continue;
                    if (trimmed.startsWith('data: ')) {
                        const data = trimmed.slice(6);
                        if (data === '[DONE]') continue;
                        try {
                            const json = JSON.parse(data);
                            const delta = json.choices?.[0]?.delta;
                            const content = delta?.content || '';
                            const reasoning = delta?.reasoning_content || delta?.reasoning || '';
                            const chunkResult: GenerationChunk = {
                                text: content,
                                ...(reasoning ? { thinking: reasoning } : {}),
                            };
                            // Extract usage from the final SSE chunk (OpenAI stream_options.include_usage)
                            if (json.usage) {
                                chunkResult.usage = {
                                    promptTokens: json.usage.prompt_tokens || 0,
                                    completionTokens: json.usage.completion_tokens || 0,
                                    totalTokens: json.usage.total_tokens || 0,
                                };
                            }
                            if (content || reasoning || chunkResult.usage) yield chunkResult;
                        } catch (e) {
                            console.error("Error parsing SSE:", e);
                        }
                    }
                }
            }
        } finally {
            if (signal) {
                signal.removeEventListener('abort', onAbort);
            }
        }
    } else if (provider.type === 'anthropic-compatible') {
        const baseUrl = (provider.baseUrl || 'https://api.anthropic.com').trim().replace(/\/+$/, '');
        let url: string;
        if (baseUrl.endsWith('/v1/messages') || baseUrl.endsWith('/messages')) {
            url = baseUrl;
        } else if (baseUrl.endsWith('/v1')) {
            url = `${baseUrl}/messages`;
        } else {
            url = `${baseUrl}/v1/messages`;
        }

        const anthropicMessages: Array<{ role: 'user' | 'assistant'; content: any }> = [];

        for (const m of messages) {
            const role: 'user' | 'assistant' = m.role === 'model' ? 'assistant' : 'user';
            const hasAttachments = m.parts.some(p => p.inlineData);

            let content: any;
            if (!hasAttachments) {
                content = m.parts.map(p => p.text || '').join('');
                if (!content) continue;
            } else {
                const contentBlocks: any[] = [];
                for (const p of m.parts) {
                    if (p.inlineData) {
                        if (p.inlineData.mimeType.startsWith('image/')) {
                            contentBlocks.push({
                                type: 'image',
                                source: {
                                    type: 'base64',
                                    media_type: p.inlineData.mimeType,
                                    data: p.inlineData.data,
                                }
                            });
                        } else if (p.inlineData.mimeType === 'application/pdf') {
                            contentBlocks.push({
                                type: 'document',
                                source: {
                                    type: 'base64',
                                    media_type: 'application/pdf',
                                    data: p.inlineData.data,
                                }
                            });
                        } else {
                            console.warn(`Anthropic compatible provider ignores unsupported attachment: ${p.inlineData.name || 'file'}`);
                        }
                    }
                    if (p.text) {
                        contentBlocks.push({ type: 'text', text: p.text });
                    }
                }
                if (contentBlocks.length === 0) continue;
                content = contentBlocks;
            }

            // Anthropic requires alternating user/assistant roles; merge consecutive same-role messages
            const prev = anthropicMessages[anthropicMessages.length - 1];
            if (prev && prev.role === role) {
                const prevBlocks = Array.isArray(prev.content)
                    ? prev.content
                    : [{ type: 'text', text: prev.content }];
                const nextBlocks = Array.isArray(content)
                    ? content
                    : [{ type: 'text', text: content }];
                prev.content = [...prevBlocks, ...nextBlocks];
            } else {
                anthropicMessages.push({ role, content });
            }
        }

        const bodyPayload: any = {
            model: modelId,
            max_tokens: 16384,
            messages: anthropicMessages,
            stream: true,
        };

        if (systemInstruction) {
            bodyPayload.system = systemInstruction;
        }

        const resolvedThinkingLevel = resolveThinkingLevel(provider.type, modelId, thinkingLevel);
        if (resolvedThinkingLevel) {
            const effortMap: Record<string, string> = {
                LOW: 'low',
                MEDIUM: 'medium',
                HIGH: 'high',
                XHIGH: 'xhigh',
                MAX: 'max',
            };
            const effort = effortMap[resolvedThinkingLevel];
            if (effort) {
                bodyPayload.output_config = { effort };
            }
        }

        // Merge custom body parameters from provider settings if present
        if (provider.customBodyParams) {
            try {
                const parsedParams = JSON.parse(provider.customBodyParams);
                Object.assign(bodyPayload, parsedParams);
            } catch (e) {
                console.error("Failed to parse customBodyParams JSON:", e);
            }
        }

        let fetchUrl: string;
        let fetchHeaders: Record<string, string>;

        if (provider.useProxy) {
            fetchUrl = '/api/proxy';
            fetchHeaders = {
                'Content-Type': 'application/json',
                'x-target-url': url,
                'x-api-key': provider.apiKey,
                'x-auth-mode': 'anthropic',
                'anthropic-version': '2023-06-01',
            };
        } else {
            fetchUrl = url;
            fetchHeaders = {
                'Content-Type': 'application/json',
                'x-api-key': provider.apiKey,
                'anthropic-version': '2023-06-01',
            };
            try {
                const host = new URL(url).hostname;
                if (host === 'api.anthropic.com' || host.endsWith('.anthropic.com')) {
                    fetchHeaders['anthropic-dangerous-direct-browser-access'] = 'true';
                }
            } catch {
                // ignore invalid URL parse
            }
        }

        const response = await fetch(fetchUrl, {
            method: 'POST',
            headers: fetchHeaders,
            body: JSON.stringify(bodyPayload),
            signal
        });

        if (!response.ok) {
            const err = await response.text();
            throw new Error(`API Error: ${response.status} ${response.statusText} - ${err}`);
        }

        if (!response.body) throw new Error("No response body");

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let inputTokens = 0;
        let outputTokens = 0;

        const onAbort = () => {
            try {
                reader.cancel();
            } catch (e) {
                // ignore
            }
        };
        if (signal) {
            signal.addEventListener('abort', onAbort);
        }

        try {
            while (true) {
                if (signal?.aborted) break;
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                    const trimmed = line.trim();
                    if (!trimmed || !trimmed.startsWith('data:')) continue;
                    const data = trimmed.slice(5).trim();
                    if (!data || data === '[DONE]') continue;
                    try {
                        const json = JSON.parse(data);
                        if (json.type === 'error') {
                            throw new Error(json.error?.message || JSON.stringify(json.error || json));
                        }
                        if (json.type === 'message_start') {
                            const u = json.message?.usage;
                            if (u) {
                                inputTokens = (u.input_tokens || 0)
                                    + (u.cache_creation_input_tokens || 0)
                                    + (u.cache_read_input_tokens || 0);
                                if (typeof u.output_tokens === 'number') {
                                    outputTokens = u.output_tokens;
                                }
                            }
                        } else if (json.type === 'content_block_delta') {
                            if (json.delta?.type === 'thinking_delta' && json.delta.thinking) {
                                yield { text: '', thinking: json.delta.thinking };
                            } else if (json.delta?.type === 'text_delta' && json.delta.text) {
                                yield { text: json.delta.text };
                            }
                        } else if (json.type === 'message_delta') {
                            if (json.usage) {
                                if (typeof json.usage.input_tokens === 'number') {
                                    inputTokens = json.usage.input_tokens;
                                }
                                if (typeof json.usage.output_tokens === 'number') {
                                    outputTokens = json.usage.output_tokens;
                                }
                                yield {
                                    text: '',
                                    usage: {
                                        promptTokens: inputTokens,
                                        completionTokens: outputTokens,
                                        totalTokens: inputTokens + outputTokens,
                                    }
                                };
                            }
                        }
                    } catch (e: any) {
                        if (e instanceof SyntaxError) {
                            console.error("Error parsing Anthropic SSE:", e);
                        } else {
                            throw e;
                        }
                    }
                }
            }
        } finally {
            if (signal) {
                signal.removeEventListener('abort', onAbort);
            }
        }
    } else {
        throw new Error(`Unsupported provider type: ${provider.type}`);
    }
}

