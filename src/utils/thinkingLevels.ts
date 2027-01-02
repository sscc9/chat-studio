/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ProviderConfig, ThinkingLevelOption } from '../types';

export interface ThinkingLevelChoice {
    value: ThinkingLevelOption;
    label: string;
    title: string;
}

export interface ModelThinkingSpec {
    supported: boolean;
    levels: Exclude<ThinkingLevelOption, ''>[];
    defaultLabel?: string;
}

const LEVEL_META: Record<Exclude<ThinkingLevelOption, ''>, { label: string; title: string }> = {
    MINIMAL: { label: '极低', title: '极低思考量 (MINIMAL)' },
    LOW: { label: '低', title: '低思考量 (LOW)' },
    MEDIUM: { label: '中', title: '中等思考量 (MEDIUM)' },
    HIGH: { label: '高', title: '深度思考 (HIGH)' },
    XHIGH: { label: '超高', title: '最高深度思考 (XHIGH)' },
    MAX: { label: '最大', title: '最大思考深度 (MAX)' },
};

const LEVEL_RANK: Record<Exclude<ThinkingLevelOption, ''>, number> = {
    MINIMAL: 0,
    LOW: 1,
    MEDIUM: 2,
    HIGH: 3,
    XHIGH: 4,
    MAX: 5,
};

/**
 * Returns the officially supported thinking_level specification for a provider and model ID.
 * Aligns Gemini 3 & Gemini 4 models with Google AI / Vertex AI documentation, and handles
 * Anthropic-compatible providers (e.g. MiniMax M4 / M3.1-Flash / M3).
 */
export function getModelThinkingSpec(
    providerType: ProviderConfig['type'] | undefined,
    modelId: string
): ModelThinkingSpec {
    const id = (modelId || '').trim().toLowerCase();

    if (providerType === 'chatgpt-local' && id === 'gpt-6.3-astra') {
        return {
            supported: true,
            levels: ['LOW', 'MEDIUM', 'HIGH', 'XHIGH', 'MAX'],
            defaultLabel: '中',
        };
    }

    if (providerType === 'anthropic-compatible') {
        // MiniMax-M3 does not support effort tuning
        if (/(^|\/)minimax-m3($|[^.\d])/.test(id)) {
            return { supported: false, levels: [] };
        }
        return {
            supported: true,
            levels: ['LOW', 'MEDIUM', 'HIGH', 'XHIGH', 'MAX'],
            defaultLabel: '模型默认',
        };
    }

    if (providerType !== 'google' && providerType !== 'vertex-ai') {
        return { supported: false, levels: [] };
    }

    // Gemini 2.5 / 2.0 / 1.5 do not use thinking_level (2.5 uses legacy thinking_budget)
    if (/gemini-(1|2)(\.|[-]|$)/.test(id)) {
        return { supported: false, levels: [] };
    }

    // Gemini 4 family
    if (id.includes('helium')) {
        return {
            supported: true,
            levels: ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH', 'XHIGH'],
            defaultLabel: '高',
        };
    }
    if (id.includes('neon') || id.includes('hydrogen')) {
        return {
            supported: true,
            levels: ['LOW', 'MEDIUM', 'HIGH', 'XHIGH'],
            defaultLabel: '高',
        };
    }
    if (id.includes('argon') || id.includes('carbon')) {
        return {
            supported: true,
            levels: ['LOW', 'MEDIUM', 'HIGH'],
            defaultLabel: '中',
        };
    }

    // Gemini 3 family
    if (id.includes('gemini-3')) {
        if (id.includes('flash')) {
            return {
                supported: true,
                levels: ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'],
                defaultLabel: id.includes('lite') ? '极低' : '高',
            };
        }
        if (id.includes('3.1-pro') || /gemini-3\.[1-9]/.test(id)) {
            return {
                supported: true,
                levels: ['LOW', 'MEDIUM', 'HIGH'],
                defaultLabel: '高',
            };
        }
        if (id.includes('pro')) {
            // gemini-3-pro / gemini-3.0-pro supports LOW and HIGH only
            return {
                supported: true,
                levels: ['LOW', 'HIGH'],
                defaultLabel: '高',
            };
        }
        return {
            supported: true,
            levels: ['LOW', 'MEDIUM', 'HIGH'],
            defaultLabel: '高',
        };
    }

    // Fallback for future/custom Gemini 4+ models
    return {
        supported: true,
        levels: ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH', 'XHIGH'],
        defaultLabel: '模型默认',
    };
}

/**
 * Returns true if the Google/Vertex AI model supports `thinkingConfig.includeThoughts`
 * and `thoughtSignature` (Gemini 2.5, Gemini 3, Gemini 4 families; excludes legacy 1.x / 2.0).
 */
export function supportsGeminiThinkingSummary(
    providerType: ProviderConfig['type'] | undefined,
    modelId: string
): boolean {
    if (providerType !== 'google' && providerType !== 'vertex-ai') {
        return false;
    }
    const id = (modelId || '').trim().toLowerCase();
    if (!id) return false;
    // Exclude legacy Gemini 1.x and 2.0 models (which reject thinkingConfig)
    if (/gemini-1(\.|[-]|$)/.test(id) || /gemini-2\.0(\.|[-]|$)/.test(id)) {
        return false;
    }
    // Exclude non-chat specialized models if entered
    if (id.includes('embedding') || id.includes('imagen') || id.includes('veo') || id.includes('tts')) {
        return false;
    }
    return true;
}

/**
 * Resolves a stored thinkingLevel value to a valid value supported by the target model,
 * safely clamping out-of-range levels so switching models never triggers 400 errors.
 */
export function resolveThinkingLevel(
    providerType: ProviderConfig['type'] | undefined,
    modelId: string,
    requestedLevel: ThinkingLevelOption | undefined
): ThinkingLevelOption {
    if (!requestedLevel) return '';

    const spec = getModelThinkingSpec(providerType, modelId);
    if (!spec.supported || spec.levels.length === 0) return '';

    if (spec.levels.includes(requestedLevel)) {
        return requestedLevel;
    }

    const targetRank = LEVEL_RANK[requestedLevel];
    const minLevel = spec.levels[0];
    const maxLevel = spec.levels[spec.levels.length - 1];

    if (targetRank <= LEVEL_RANK[minLevel]) return minLevel;
    if (targetRank >= LEVEL_RANK[maxLevel]) return maxLevel;

    // If requested level falls in a gap (e.g. MEDIUM on gemini-3-pro which has LOW/HIGH),
    // pick the next higher supported level to preserve reasoning quality.
    for (const level of spec.levels) {
        if (LEVEL_RANK[level] > targetRank) {
            return level;
        }
    }
    return maxLevel;
}

/**
 * Builds the UI button choices (including the leading "默认" option) for a model.
 */
export function getThinkingLevelChoices(
    providerType: ProviderConfig['type'] | undefined,
    modelId: string
): ThinkingLevelChoice[] {
    const spec = getModelThinkingSpec(providerType, modelId);
    if (!spec.supported) return [];

    const defaultTitle = spec.defaultLabel && spec.defaultLabel !== '模型默认'
        ? `按模型默认思考等级（该模型默认：${spec.defaultLabel}）`
        : '按模型默认策略思考';

    return [
        { value: '', label: '默认', title: defaultTitle },
        ...spec.levels.map((level) => ({
            value: level,
            label: LEVEL_META[level].label,
            title: providerType === 'chatgpt-local' && level === 'XHIGH'
                ? '超高思考深度 (XHIGH)' : LEVEL_META[level].title,
        })),
    ];
}
