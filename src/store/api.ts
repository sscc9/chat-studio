/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { atom, PrimitiveAtom } from 'jotai';
import { providersAtom } from './settings';
import { streamGenerateContent } from '../llm';
import type { Message, Chat, TokenUsage } from '../types';
import { chatsAtom, currentChatAtom, handleAutoRenameChatAtom } from './chat';
import { isLoadingAtom, regeneratingIndexAtom, tokenCountAtom, showToastAtom } from './ui';

// =================================================================
// API ATOMS
// =================================================================
export const activeRequestRefAtom = atom(React.createRef<number | null>());
export const activeAbortControllerAtom: PrimitiveAtom<AbortController | null> = atom<AbortController | null>(null);

export const isAIReadyAtom = atom((get) => {
    const providers = get(providersAtom);
    return providers.some(p => p.type === 'chatgpt-local' ? p.models.length > 0 : !!p.apiKey);
});

// A complex atom that encapsulates the streaming logic and returns the final text
export const streamAndGetResponseAtom = atom(null, (get, set, { chat, contents, targetIndex, requestId }: { chat: Chat, contents: Message[], targetIndex: number, requestId: number }): Promise<string> => {
    return new Promise(async (resolve, reject) => {
        const activeRequestRef = get(activeRequestRefAtom);

        const providers = get(providersAtom);
        const modelId = chat.config.model;
        let provider = chat.config.providerId
            ? providers.find(p => p.id === chat.config.providerId && p.models.some(m => m.id === modelId))
            : undefined;
        if (!provider) {
            provider = providers.find(p => p.models.some(m => m.id === modelId));
        }

        if (!provider) {
            set(isLoadingAtom, false);
            set(regeneratingIndexAtom, null);
            return reject(new Error("此模型未配置供应商。请检查设置。"));
        }

        // Check if OpenAI/Anthropic compatible provider is receiving unsupported attachments
        if (provider.type === 'openai-compatible') {
            const hasUnsupportedAttachment = contents.some(msg =>
                msg.parts.some(p => p.inlineData && !p.inlineData.mimeType.startsWith('image/') && p.inlineData.mimeType !== 'application/pdf')
            );
            if (hasUnsupportedAttachment) {
                set(showToastAtom, "OpenAI 兼容模型目前仅支持图片和 PDF 附件，其他格式文件已被忽略。");
            }
        } else if (provider.type === 'anthropic-compatible') {
            const hasUnsupportedAttachment = contents.some(msg =>
                msg.parts.some(p => p.inlineData && !p.inlineData.mimeType.startsWith('image/') && p.inlineData.mimeType !== 'application/pdf')
            );
            if (hasUnsupportedAttachment) {
                set(showToastAtom, "Anthropic 兼容模型目前仅支持图片和 PDF 附件，其他格式文件已被忽略。");
            }
        }

        // Initialize a new AbortController
        const controller = new AbortController();
        set(activeAbortControllerAtom, controller);

        try {
            set(chatsAtom, prevChats => prevChats.map(c =>
                c.id === chat.id
                    ? {
                        ...c,
                        updatedAt: Date.now(),
                        messages: c.messages.map((msg: Message, idx: number) =>
                            idx === targetIndex
                                ? {
                                    ...msg,
                                    parts: [{ text: "" }],
                                    thinking: undefined,
                                    thinkingDurationMs: undefined,
                                    thoughtSignature: undefined,
                                    thoughtSignatureModel: undefined,
                                    thoughtSignatureProviderType: undefined,
                                    groundingChunks: [],
                                }
                                : msg
                        )
                    } : c
            ));

            const stream = streamGenerateContent(
                provider, 
                modelId, 
                contents, 
                chat.config.systemInstruction, 
                chat.config.useGoogleSearch,
                controller.signal,
                chat.config.thinkingLevel
            );

            if (activeRequestRef.current !== requestId) return reject(new Error('Request cancelled'));

            let text = "";
            let thinking = "";
            let thinkingStartTime: number | null = null;
            let thinkingDurationMs: number | undefined;
            let thoughtSignature: string | undefined;
            let allGroundingChunks: any[] = [];
            let lastUsage: TokenUsage | undefined;
            let renameTriggered = false;
            let rafId: number | null = null;
            let hasPendingUpdate = false;

            const flushStreamUpdate = (isFinal = false) => {
                if (rafId !== null) {
                    window.cancelAnimationFrame(rafId);
                    rafId = null;
                }
                if ((!hasPendingUpdate && !isFinal) || activeRequestRef.current !== requestId) return;
                hasPendingUpdate = false;

                if (isFinal && thinkingStartTime !== null && thinkingDurationMs === undefined) {
                    thinkingDurationMs = Math.max(100, Date.now() - thinkingStartTime);
                }

                const currentText = text;
                const currentThinking = thinking;
                const currentThinkingDurationMs = thinkingDurationMs;
                const currentThoughtSignature = thoughtSignature;
                const currentChunks = allGroundingChunks.length > 0 ? [...allGroundingChunks] : [];

                set(chatsAtom, (prevChats) => prevChats.map((c) => {
                    if (c.id === chat.id) {
                        const newMessages = [...c.messages];
                        const messageToUpdate = { ...newMessages[targetIndex] };
                        messageToUpdate.parts = [{ text: currentText }];
                        messageToUpdate.thinking = currentThinking || undefined;
                        messageToUpdate.thinkingDurationMs = currentThinkingDurationMs;
                        messageToUpdate.thoughtSignature = currentThoughtSignature;
                        messageToUpdate.thoughtSignatureModel = currentThoughtSignature ? modelId : undefined;
                        messageToUpdate.thoughtSignatureProviderType = currentThoughtSignature ? provider.type : undefined;
                        messageToUpdate.groundingChunks = currentChunks;
                        if (isFinal && lastUsage) {
                            messageToUpdate.usage = lastUsage;
                        }
                        newMessages[targetIndex] = messageToUpdate;
                        return isFinal
                            ? { ...c, messages: newMessages, updatedAt: Date.now() }
                            : { ...c, messages: newMessages };
                    }
                    return c;
                }));

                // Trigger auto-rename after the first bit of text is committed to state.
                if (!renameTriggered && currentText.trim()) {
                    set(handleAutoRenameChatAtom, chat.id);
                    renameTriggered = true;
                }
            };

            const scheduleStreamUpdate = () => {
                hasPendingUpdate = true;
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(() => {
                        rafId = null;
                        flushStreamUpdate(false);
                    });
                }
            };

            try {
                for await (const chunk of stream) {
                    if (activeRequestRef.current !== requestId) break;

                    let contentChanged = false;
                    if (chunk.thinking) {
                        if (thinkingStartTime === null) {
                            thinkingStartTime = Date.now();
                        }
                        thinking += chunk.thinking;
                        contentChanged = true;
                    }

                    if (chunk.text) {
                        if (thinkingStartTime !== null && thinkingDurationMs === undefined) {
                            thinkingDurationMs = Math.max(100, Date.now() - thinkingStartTime);
                        }
                        text += chunk.text;
                        contentChanged = true;
                    }

                    if (chunk.thoughtSignature) {
                        thoughtSignature = chunk.thoughtSignature;
                    }

                    if (chunk.groundingChunks) {
                        const newChunks = chunk.groundingChunks;
                        newChunks.forEach((newChunk: any) => {
                            if (newChunk.web?.uri && !allGroundingChunks.some(existing => existing.web?.uri === newChunk.web?.uri)) {
                                allGroundingChunks.push(newChunk);
                                contentChanged = true;
                            }
                        });
                    }

                    // Track the latest usage data (typically arrives on the last chunk)
                    if (chunk.usage) {
                        lastUsage = chunk.usage;
                    }

                    if (contentChanged) {
                        scheduleStreamUpdate();
                    }
                }
            } finally {
                if (rafId !== null) {
                    window.cancelAnimationFrame(rafId);
                    rafId = null;
                }
            }

            if (activeRequestRef.current === requestId) {
                // Flush any remaining buffered text + usage data in a single state update
                flushStreamUpdate(true);
                if (lastUsage) {
                    set(tokenCountAtom, lastUsage.totalTokens);
                }
                // Fallback for empty streams etc. (handleAutoRenameChatAtom has its own guards)
                set(handleAutoRenameChatAtom, chat.id);
                resolve(text);
            } else {
                reject(new Error('Request cancelled'));
            }
        } catch (error: any) {
            console.error("Error streaming response:", error);
            if (activeRequestRef.current === requestId) {
                set(chatsAtom, (prevChats) => prevChats.map((c) => {
                    if (c.id === chat.id) {
                        const newMessages = [...c.messages];
                        newMessages[targetIndex] = { ...newMessages[targetIndex], parts: [{ text: `**错误:** ${error.message}` }] };
                        return { ...c, messages: newMessages, updatedAt: Date.now() };
                    }
                    return c;
                }));
            }
            reject(error);
        } finally {
            if (activeRequestRef.current === requestId) {
                set(isLoadingAtom, false);
                set(regeneratingIndexAtom, null);
                activeRequestRef.current = null;
                set(activeAbortControllerAtom, null);
            }
        }
    });
});

export const handleStopGenerationAtom = atom(null, (get, set) => {
    const activeRequestRef = get(activeRequestRefAtom);
    activeRequestRef.current = null;
    set(isLoadingAtom, false);
    set(regeneratingIndexAtom, null);

    const controller = get(activeAbortControllerAtom);
    if (controller) {
        controller.abort();
        set(activeAbortControllerAtom, null);
    }
});

// Reads token count from the last model message's stored usage data.
// This is called when switching chats to restore the displayed token count.
export const updateTokenCountAtom = atom(null, (get, set) => {
    const currentChat = get(currentChatAtom);

    if (!currentChat || currentChat.messages.length === 0) {
        set(tokenCountAtom, 0);
        return;
    }

    // Find the last model message with usage data
    for (let i = currentChat.messages.length - 1; i >= 0; i--) {
        const msg = currentChat.messages[i];
        if (msg.role === 'model' && msg.usage) {
            set(tokenCountAtom, msg.usage.totalTokens);
            return;
        }
    }

    set(tokenCountAtom, 0);
});
