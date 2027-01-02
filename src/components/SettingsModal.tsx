/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import {
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    Home,
    X,
    Type,
    Sparkles,
    Cloud,
    Cpu,
    Terminal,
    Plus,
    Pen,
    Trash2,
    Check,
} from 'lucide-react';
import { providersAtom, isSettingsModalOpenAtom, allModelsAtom, titleModelIdAtom } from '../store';
import { ProviderConfig, ModelConfig } from '../types';
import './SettingsModal.css';
import { localChatGPT } from '../chatgpt';
import { ChatGPTSettings } from './ChatGPTSettings';

export const SettingsModal = () => {
    const [isOpen, setIsOpen] = useAtom(isSettingsModalOpenAtom);
    const [providers, setProviders] = useAtom(providersAtom);
    const allModels = useAtomValue(allModelsAtom);
    const [titleModelId, setTitleModelId] = useAtom(titleModelIdAtom);
    const [selectedProviderId, setSelectedProviderId] = useState<string | 'general' | null>(null);
    const [isAddingProvider, setIsAddingProvider] = useState(false);
    const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');

    // Form states
    const [newModelId, setNewModelId] = useState('');
    const [newModelName, setNewModelName] = useState('');
    const [editingModelId, setEditingModelId] = useState<string | null>(null);

    // Custom dropdown for title generation model
    const [isTitleDropdownOpen, setIsTitleDropdownOpen] = useState(false);
    const titleDropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isOpen && !selectedProviderId && !isAddingProvider) {
            if (providers.length > 0) {
                setSelectedProviderId(providers[0].id);
            } else {
                setSelectedProviderId('general');
            }
        }
    }, [isOpen, providers, selectedProviderId, isAddingProvider]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (titleDropdownRef.current && !titleDropdownRef.current.contains(event.target as Node)) {
                setIsTitleDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (!isOpen) {
            setTimeout(() => setMobileView('list'), 300);
        }
    }, [isOpen]);

    useEffect(() => {
        if (localChatGPT && location.search === '?chatgpt') {
            history.replaceState(null, '', location.pathname);
            setSelectedProviderId('chatgpt-local');
            setMobileView('detail');
            setIsOpen(true);
        }
    }, []);
    if (!isOpen) return null;

    const handleAddProvider = (type: 'google' | 'vertex-ai' | 'openai-compatible' | 'anthropic-compatible') => {
        const defaultNameMap: Record<'google' | 'vertex-ai' | 'openai-compatible' | 'anthropic-compatible', string> = {
            'google': 'Google Gemini',
            'vertex-ai': 'Vertex AI',
            'openai-compatible': 'OpenAI Compatible',
            'anthropic-compatible': 'Anthropic Compatible',
        };
        const newProvider: ProviderConfig = {
            id: `${type}-${crypto.randomUUID()}`,
            name: defaultNameMap[type],
            type,
            apiKey: '',
            models: [],
            ...(type === 'vertex-ai' ? { useProxy: true } : {}),
        };
        setProviders([...providers, newProvider]);
        setSelectedProviderId(newProvider.id);
        setIsAddingProvider(false);
    };

    const updateProvider = (id: string, updates: Partial<ProviderConfig>) => {
        setProviders(providers.map(p => p.id === id ? { ...p, ...updates } : p));
    };

    const deleteProvider = (id: string) => {
        setProviders(providers.filter(p => p.id !== id));
        if (selectedProviderId === id) {
            setSelectedProviderId(null);
        }
    };

    const addModel = (providerId: string) => {
        if (!newModelId) return;
        const provider = providers.find(p => p.id === providerId);
        if (!provider) return;

        if (editingModelId) {
            const updatedModels = provider.models.map(m =>
                m.id === editingModelId
                    ? { ...m, id: newModelId, name: newModelName || newModelId }
                    : m
            );
            updateProvider(providerId, { models: updatedModels });
            setEditingModelId(null);
        } else {
            const newModel: ModelConfig = {
                id: newModelId,
                name: newModelName || newModelId
            };
            updateProvider(providerId, { models: [...provider.models, newModel] });
        }

        setNewModelId('');
        setNewModelName('');
    };

    const startEditModel = (model: ModelConfig) => {
        setEditingModelId(model.id);
        setNewModelId(model.id);
        setNewModelName(model.name || '');
    };

    const cancelEditModel = () => {
        setEditingModelId(null);
        setNewModelId('');
        setNewModelName('');
    };

    const removeModel = (providerId: string, modelId: string) => {
        const provider = providers.find(p => p.id === providerId);
        if (!provider) return;
        if (editingModelId === modelId) cancelEditModel();
        updateProvider(providerId, { models: provider.models.filter(m => m.id !== modelId) });
    };

    const selectedProvider = providers.find(p => p.id === selectedProviderId);

    return (
        <div className="settings-modal-overlay" onClick={() => setIsOpen(false)}>
            <div className="settings-modal" onClick={e => e.stopPropagation()}>
                <div className="settings-modal-header">
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                        {mobileView === 'detail' ? (
                            <button 
                                className="icon-btn mobile-only"
                                onClick={() => setMobileView('list')}
                                title="返回"
                                style={{ width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, margin: 0, marginRight: '0.4rem', color: 'var(--text-primary)' }}
                            >
                                <ChevronLeft size={20} strokeWidth={1.75} />
                            </button>
                        ) : (
                            <div 
                                className="mobile-only"
                                style={{ width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, margin: 0, marginRight: '0.4rem', color: 'var(--text-secondary)' }}
                            >
                                <Home size={19} strokeWidth={1.75} />
                            </div>
                        )}
                        <h3 className="modal-title-desktop">设置</h3>
                        <h3 className="modal-title-mobile">
                            {mobileView === 'list' ? '设置' : 
                                (isAddingProvider ? '添加模型商' : selectedProviderId === 'general' ? '标题生成模型' : selectedProvider?.name || '设置')}
                        </h3>
                    </div>
                    <button className="settings-modal-close-btn" onClick={() => setIsOpen(false)} title="关闭">
                        <X size={18} strokeWidth={1.75} />
                    </button>
                </div>
                <div className={`settings-modal-body ${mobileView === 'detail' ? 'show-detail' : ''}`}>
                    <div className="settings-sidebar">
                        <div className="settings-sidebar-list">
                            <div
                                className={`settings-provider-item ${selectedProviderId === 'general' ? 'active' : ''}`}
                                onClick={() => { setSelectedProviderId('general'); setIsAddingProvider(false); setMobileView('detail'); }}
                            >
                                <Type size={16} strokeWidth={1.75} />
                                <span style={{ flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>标题生成模型</span>
                                <ChevronRight className="provider-item-chevron mobile-only" size={18} strokeWidth={1.75} />
                            </div>
                            <div className="settings-sidebar-divider"></div>
                            {localChatGPT && <button className={`settings-provider-item ${selectedProviderId === 'chatgpt-local' ? 'active' : ''}`}
                                onClick={() => { setSelectedProviderId('chatgpt-local'); setIsAddingProvider(false); setMobileView('detail'); }}>
                                <Cpu size={16}/> ChatGPT 会员
                            </button>}
                            {providers.filter(p => p.type !== 'chatgpt-local').map(p => (
                                <div
                                    key={p.id}
                                    className={`settings-provider-item ${selectedProviderId === p.id ? 'active' : ''}`}
                                    onClick={() => { setSelectedProviderId(p.id); setIsAddingProvider(false); setMobileView('detail'); }}
                                >
                                    {p.type === 'google' ? (
                                        <Sparkles size={16} strokeWidth={1.75} />
                                    ) : p.type === 'vertex-ai' ? (
                                        <Cloud size={16} strokeWidth={1.75} />
                                    ) : p.type === 'anthropic-compatible' ? (
                                        <Terminal size={16} strokeWidth={1.75} />
                                    ) : (
                                        <Cpu size={16} strokeWidth={1.75} />
                                    )}
                                    <span style={{ flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                                    <ChevronRight className="provider-item-chevron mobile-only" size={18} strokeWidth={1.75} />
                                </div>
                            ))}
                        </div>
                        <div className="settings-sidebar-footer">
                            <button 
                                className={`add-provider-btn ${isAddingProvider ? 'active' : ''}`} 
                                onClick={() => { setIsAddingProvider(true); setSelectedProviderId(null); setMobileView('detail'); }}
                            >
                                <Plus size={16} strokeWidth={1.75} />
                                <span style={{ flexGrow: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>添加模型商</span>
                                <ChevronRight className="provider-item-chevron mobile-only" size={18} strokeWidth={1.75} />
                            </button>
                        </div>
                    </div>
                    <div className="settings-content">
                        {isAddingProvider ? (
                            <div className="provider-type-selection-container">
                                <h4 style={{ marginBottom: '1.5rem', fontSize: '1.1rem' }}>选择模型商类型</h4>
                                <div className="provider-type-selection">
                                    <div className="provider-type-card" onClick={() => handleAddProvider('google')}>
                                        <Sparkles size={28} strokeWidth={1.6} />
                                        <span className="provider-type-name">Google Gemini</span>
                                    </div>
                                    <div className="provider-type-card" onClick={() => handleAddProvider('vertex-ai')}>
                                        <Cloud size={28} strokeWidth={1.6} />
                                        <span className="provider-type-name">Vertex AI</span>
                                    </div>
                                    <div className="provider-type-card" onClick={() => handleAddProvider('openai-compatible')}>
                                        <Cpu size={28} strokeWidth={1.6} />
                                        <span className="provider-type-name">OpenAI Compatible</span>
                                    </div>
                                    <div className="provider-type-card" onClick={() => handleAddProvider('anthropic-compatible')}>
                                        <Terminal size={28} strokeWidth={1.6} />
                                        <span className="provider-type-name">Anthropic Compatible</span>
                                    </div>
                                </div>
                            </div>
                        ) : selectedProviderId === 'general' ? (
                            <div className="general-settings">
                                <div className="settings-form-group">
                                    <label>标题生成模型</label>
                                    <div className="settings-hint">请选择一个专门用于自动生成对话标题的模型。</div>
                                    <div className="custom-select-container" ref={titleDropdownRef}>
                                        <div
                                            className="custom-select-trigger"
                                            onClick={() => setIsTitleDropdownOpen(prev => !prev)}
                                            role="button"
                                            aria-haspopup="listbox"
                                            aria-expanded={isTitleDropdownOpen}
                                            tabIndex={0}
                                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setIsTitleDropdownOpen(prev => !prev); }}
                                        >
                                            <span>{allModels.find(m => m.id === titleModelId)?.name || titleModelId || '未选择'}</span>
                                            <ChevronDown size={15} strokeWidth={1.75} />
                                        </div>
                                        {isTitleDropdownOpen && (
                                            <div className="custom-select-options" role="listbox">
                                                {allModels.length > 0 ? (
                                                    allModels.map(m => (
                                                        <div
                                                            key={`${m.providerId}-${m.id}`}
                                                            className={`custom-select-option ${titleModelId === m.id ? 'selected' : ''}`}
                                                            onClick={() => { setTitleModelId(m.id); setIsTitleDropdownOpen(false); }}
                                                            role="option"
                                                            aria-selected={titleModelId === m.id}
                                                        >
                                                            {m.providerName}: {m.name || m.id}
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="no-models-message" style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                                                        无可用模型，请点管理添加。
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : localChatGPT && selectedProviderId === 'chatgpt-local' ? (
                            <ChatGPTSettings />
                        ) : selectedProvider ? (
                            <>
                                <div className="settings-form-group">
                                    <label>名称</label>
                                    <input
                                        type="text"
                                        className="settings-input"
                                        value={selectedProvider.name}
                                        onChange={(e) => updateProvider(selectedProvider.id, { name: e.target.value })}
                                    />
                                </div>
                                <div className="settings-form-group">
                                    <label>API Key</label>
                                    <input
                                        type="password"
                                        className="settings-input"
                                        value={selectedProvider.apiKey}
                                        onChange={(e) => updateProvider(selectedProvider.id, { apiKey: e.target.value })}
                                        placeholder="输入 API Key"
                                    />
                                </div>
                                {(selectedProvider.type === 'openai-compatible' || selectedProvider.type === 'anthropic-compatible' || selectedProvider.type === 'vertex-ai') && (
                                    <>
                                        <div className="settings-form-group">
                                            <label>接口地址 (选填)</label>
                                            <input
                                                type="text"
                                                className="settings-input"
                                                value={selectedProvider.baseUrl || ''}
                                                onChange={(e) => updateProvider(selectedProvider.id, { baseUrl: e.target.value })}
                                                placeholder={
                                                    selectedProvider.type === 'vertex-ai'
                                                        ? 'https://aiplatform.googleapis.com'
                                                        : selectedProvider.type === 'anthropic-compatible'
                                                            ? 'https://api.anthropic.com'
                                                            : 'https://api.openai.com/v1'
                                                }
                                            />
                                            {selectedProvider.type === 'vertex-ai' && (
                                                <div className="quick-add-models" style={{ marginTop: '0.25rem' }}>
                                                    <span className="quick-add-tag" onClick={() => updateProvider(selectedProvider.id, { baseUrl: 'https://aiplatform.googleapis.com' })}>全球节点 (默认)</span>
                                                    <span className="quick-add-tag" onClick={() => updateProvider(selectedProvider.id, { baseUrl: 'https://us-central1-aiplatform.googleapis.com' })}>us-central1</span>
                                                </div>
                                            )}
                                            {selectedProvider.type === 'anthropic-compatible' && (
                                                <div className="quick-add-models" style={{ marginTop: '0.25rem' }}>
                                                    <span className="quick-add-tag" onClick={() => updateProvider(selectedProvider.id, { baseUrl: 'https://api.minimax.cn/anthropic' })}>MiniMax (国内)</span>
                                                    <span className="quick-add-tag" onClick={() => updateProvider(selectedProvider.id, { baseUrl: 'https://api.minimax.io/anthropic' })}>MiniMax (国际)</span>
                                                    <span className="quick-add-tag" onClick={() => updateProvider(selectedProvider.id, { baseUrl: 'https://api.anthropic.com' })}>Anthropic 官方</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="settings-form-group">
                                            <label>自定义请求参数 (JSON 格式, 选填)</label>
                                            <textarea
                                                className="settings-input"
                                                style={{ fontFamily: 'var(--font-family-mono)', fontSize: '0.85rem', resize: 'vertical' }}
                                                value={selectedProvider.customBodyParams || ''}
                                                onChange={(e) => updateProvider(selectedProvider.id, { customBodyParams: e.target.value })}
                                                placeholder={
                                                    selectedProvider.type === 'vertex-ai'
                                                        ? '例如: {"generationConfig": {"temperature": 0.7}}'
                                                        : selectedProvider.type === 'anthropic-compatible'
                                                            ? '例如: {"output_config": {"effort": "high"}, "max_tokens": 16384}'
                                                            : '例如: {"thinking": {"type": "enabled"}, "max_tokens": 8000}'
                                                }
                                                rows={3}
                                            />
                                        </div>
                                        <div className="settings-form-group">
                                            <label className="toggle-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={selectedProvider.useProxy || false}
                                                    onChange={(e) => updateProvider(selectedProvider.id, { useProxy: e.target.checked })}
                                                />
                                                使用代理转发请求
                                            </label>
                                            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                                                {selectedProvider.type === 'vertex-ai'
                                                    ? 'Vertex AI 官方域名限制浏览器跨域，网页版使用建议保持开启'
                                                    : '若 API 因跨域 (CORS) 无法直连，可开启此选项通过服务端代理转发'}
                                            </p>
                                        </div>
                                    </>
                                )}
                                <div className="settings-form-group">
                                    <label>模型列表</label>
                                    <div className="models-list">
                                        {selectedProvider.models.map(m => (
                                            <div key={m.id} className={`model-item ${editingModelId === m.id ? 'editing' : ''}`}>
                                                <div className="model-item-name">
                                                    <span>{m.name || m.id}</span>
                                                    <span className="model-item-id">{m.id}</span>
                                                </div>
                                                <div className="model-item-actions">
                                                    <button className="model-edit-btn" onClick={() => startEditModel(m)} title="编辑">
                                                        <Pen size={14} strokeWidth={1.75} />
                                                    </button>
                                                    <button className="model-delete-btn" onClick={() => removeModel(selectedProvider.id, m.id)} title="删除">
                                                        <Trash2 size={14} strokeWidth={1.75} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        {selectedProvider.models.length === 0 && (
                                            <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-secondary)' }}>暂无已添加的模型</div>
                                        )}
                                    </div>
                                    <div className="add-model-section">
                                        <div className="add-model-section-title">添加新模型</div>
                                        <div className="add-model-row">
                                            <input
                                                type="text"
                                                className="settings-input add-model-input"
                                                placeholder="模型 ID (例如: claude-3-7-sonnet@20250219)"
                                                value={newModelId}
                                                onChange={(e) => setNewModelId(e.target.value)}
                                            />
                                            <input
                                                type="text"
                                                className="settings-input add-model-input"
                                                placeholder="显示名称 (选填)"
                                                value={newModelName}
                                                onChange={(e) => setNewModelName(e.target.value)}
                                            />
                                            <div style={{ display: 'flex', gap: '0.25rem' }}>
                                                {editingModelId && (
                                                    <button className="icon-btn add-model-cancel-btn" onClick={cancelEditModel} title="取消编辑">
                                                        <X size={18} strokeWidth={1.75} />
                                                    </button>
                                                )}
                                                <button className="icon-btn add-model-submit-btn" onClick={() => addModel(selectedProvider.id)} disabled={!newModelId} title={editingModelId ? "更新模型" : "添加模型"}>
                                                    {editingModelId ? (
                                                        <Check size={18} strokeWidth={2} />
                                                    ) : (
                                                        <Plus size={18} strokeWidth={2} />
                                                    )}
                                                </button>
                                            </div>
                                        </div>

                                        {!editingModelId && (selectedProvider.type === 'google' || selectedProvider.type === 'vertex-ai') && (
                                            <div className="quick-add-models">
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('gemini-3.1-pro-preview'); setNewModelName('Gemini 3.1 Pro'); }}>+ Gemini 3.1 Pro</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('gemini-3-flash-preview'); setNewModelName('Gemini 3.0 Flash'); }}>+ Gemini 3.0 Flash</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('gemini-3.1-flash-lite-preview'); setNewModelName('Gemini 3.1 Flash Lite'); }}>+ Gemini 3.1 Flash Lite</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('gemini-2.5-pro'); setNewModelName('Gemini 2.5 Pro'); }}>+ Gemini 2.5 Pro</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('gemini-2.5-flash'); setNewModelName('Gemini 2.5 Flash'); }}>+ Gemini 2.5 Flash</span>
                                            </div>
                                        )}
                                        {!editingModelId && selectedProvider.type === 'openai-compatible' && (
                                            <div className="quick-add-models">
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('deepseek-v4-pro'); setNewModelName('DeepSeek V4 Pro'); }}>+ DeepSeek V4 Pro</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('deepseek-v4-flash'); setNewModelName('DeepSeek V4 Flash'); }}>+ DeepSeek V4 Flash</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('gpt-4o'); setNewModelName('GPT-4o'); }}>+ GPT-4o</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('gpt-4-turbo'); setNewModelName('GPT-4 Turbo'); }}>+ GPT-4 Turbo</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('claude-3-5-sonnet-latest'); setNewModelName('Claude 3.5 Sonnet'); }}>+ Claude 3.5 Sonnet</span>
                                            </div>
                                        )}
                                        {!editingModelId && selectedProvider.type === 'anthropic-compatible' && (
                                            <div className="quick-add-models">
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('MiniMax-M4'); setNewModelName('MiniMax M4'); }}>+ MiniMax M4</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('MiniMax-M3.1-Flash'); setNewModelName('MiniMax M3.1 Flash'); }}>+ MiniMax M3.1 Flash</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('MiniMax-M3'); setNewModelName('MiniMax M3'); }}>+ MiniMax M3</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('claude-opus-4-6'); setNewModelName('Claude Opus 4.6'); }}>+ Claude Opus 4.6</span>
                                                <span className="quick-add-tag" onClick={() => { setNewModelId('claude-sonnet-4-6'); setNewModelName('Claude Sonnet 4.6'); }}>+ Claude Sonnet 4.6</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <button className="delete-provider-btn" onClick={() => deleteProvider(selectedProvider.id)}>
                                    删除模型商
                                </button>
                            </>
                        ) : (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-secondary)' }}>
                                请选择一个模型商或添加新模型商
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
