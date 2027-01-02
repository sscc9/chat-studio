/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface AttachedFile {
    name: string;
    type: string;
    data: string;
}

export interface MessagePart {
    text?: string;
    inlineData?: {
        mimeType: string;
        data: string;
        name?: string;
    };
    // FIX: Add functionResponse property to support tool/function call responses.
    functionResponse?: {
        name: string;
        response: object;
    };
}

export interface TokenUsage {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
}

export interface Message {
    // FIX: Add 'tool' to the role to support function call responses.
    role: 'user' | 'model' | 'tool';
    parts: MessagePart[];
    thinking?: string;
    thinkingDurationMs?: number;
    thoughtSignature?: string;
    thoughtSignatureModel?: string;
    thoughtSignatureProviderType?: ProviderConfig['type'];
    groundingChunks?: any[];
    usage?: TokenUsage;
}

export interface PresetPrompt {
    id: string;
    text: string;
    groupId?: string;
}

export interface PresetGroup {
    id: string;
    name: string;
}

export interface DocumentChapter {
    number: string;
    startIndex: number;
    endIndex: number;
}

export interface SystemPrompt {
    id: string;
    title: string;
    text: string;
}

export type ThinkingLevelOption = '' | 'MINIMAL' | 'LOW' | 'MEDIUM' | 'HIGH' | 'XHIGH' | 'MAX';

export interface ChatConfig {
    systemInstruction?: string;
    useGoogleSearch?: boolean;
    thinkingLevel?: ThinkingLevelOption;
    model: string;
    providerId?: string;
}

export interface ModelConfig {
    id: string;
    name?: string;
}

export interface ProviderConfig {
    id: string;
    name: string;
    type: 'google' | 'vertex-ai' | 'openai-compatible' | 'anthropic-compatible' | 'chatgpt-local';
    apiKey: string;
    baseUrl?: string;
    models: ModelConfig[];
    customBodyParams?: string;
    useProxy?: boolean;
}

export type ActionLogEntryType =
    | 'new_chat'
    | 'rename_chat'
    | 'fork_chat'
    | 'edit_message'
    | 'edit_and_regenerate'
    | 'delete_message'
    | 'regenerate_response'
    | 'change_system_prompt'
    | 'change_model'
    | 'toggle_web_search'
    | 'change_thinking_level';

export interface ActionLogEntry {
    id: string;
    timestamp: number;
    type: ActionLogEntryType;
    payload: Record<string, any>;
}

export interface Chat {
    id: string;
    title: string;
    messages: Message[];
    isPinned: boolean;
    config: ChatConfig;
    actionLog: ActionLogEntry[];
    autoTitled?: boolean;
    deletedTimestamp?: number;
    updatedAt: number;
}
