/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { useAtom, useSetAtom, useAtomValue } from 'jotai';
import {
    PanelRightClose,
    Sun,
    Moon,
    Monitor,
    Settings,
    ChevronDown,
    FileText,
    Plus,
    X,
    Trash2,
    Pen,
    Upload,
} from 'lucide-react';
import './ConfigPanel.css';
import {
    isConfigPanelVisibleAtom,
    isConfigPanelOpenAtom,
    isMobileAtom,
    activeConfigTabAtom,
    themeAtom,
    modelAtom,
    providerIdAtom,
    providersAtom,
    isModelDropdownOpenAtom,
    systemInstructionAtom,
    isSystemPromptEditorOpenAtom,
    useGoogleSearchAtom,
    thinkingLevelAtom,
    documentContentAtom,
    isDocumentEditorOpenAtom,
    activePresetGroupIdAtom,
    presetGroupsAtom,
    editingGroupIdAtom,
    editingGroupNameAtom,
    isCreatingGroupAtom,
    newGroupNameAtom,
    documentChaptersAtom,

    handleConfigChangeAtom,
    handleDocumentFileChangeAtom,
    handleDocumentUploadClickAtom,
    handleClearDocumentAtom,
    handleStartAddPresetAtom,
    handleStartRenameGroupAtom,
    handleUpdateGroupNameAtom,
    handleDeletePresetGroupAtom,
    handleAddPresetGroupAtom,
    handlePresetClickAtom,
    handleStartEditPresetAtom,
    handleDeletePresetPromptAtom,

    filteredPromptsAtom,

    modelDropdownRefAtom,
    renamingInputRefAtom,
    creatingInputRefAtom,
    documentFileInputRefAtom,
    isSettingsModalOpenAtom,
    isImportStudioModalOpenAtom,
    allModelsAtom,

    // System Presets
    activeSystemPresetGroupIdAtom,
    systemPresetGroupsAtom,
    editingSystemGroupIdAtom,
    editingSystemGroupNameAtom,
    isCreatingSystemGroupAtom,
    newSystemGroupNameAtom,
    filteredSystemPromptsAtom,
    renamingSystemInputRefAtom,
    creatingSystemInputRefAtom,

    handleAddSystemPresetGroupAtom,
    handleStartRenameSystemGroupAtom,
    handleUpdateSystemGroupNameAtom,
    handleDeleteSystemPresetGroupAtom,
    handleStartAddSystemPresetAtom,
    handleStartEditSystemPresetAtom,
    handleDeleteSystemPresetPromptAtom,
} from '../store';
import { SettingsModal } from './SettingsModal';
import { SystemPresetEditorModal } from './SystemPresetEditorModal';
import { ImportStudioModal } from './ImportStudioModal';


export const ConfigPanel = () => {
    // Read/Write State
    const [isConfigPanelVisible, setIsConfigPanelVisible] = useAtom(isConfigPanelVisibleAtom);
    const [isConfigPanelOpen, setIsConfigPanelOpen] = useAtom(isConfigPanelOpenAtom);
    const isMobile = useAtomValue(isMobileAtom);
    const [activeConfigTab, setActiveConfigTab] = useAtom(activeConfigTabAtom);
    const [theme, setTheme] = useAtom(themeAtom);
    const [isModelDropdownOpen, setIsModelDropdownOpen] = useAtom(isModelDropdownOpenAtom);
    const setIsSystemPromptEditorOpen = useSetAtom(isSystemPromptEditorOpenAtom);
    const setIsDocumentEditorOpen = useSetAtom(isDocumentEditorOpenAtom);
    const [activePresetGroupId, setActivePresetGroupId] = useAtom(activePresetGroupIdAtom);
    const [editingGroupId, setEditingGroupId] = useAtom(editingGroupIdAtom);
    const [editingGroupName, setEditingGroupName] = useAtom(editingGroupNameAtom);
    const [isCreatingGroup, setIsCreatingGroup] = useAtom(isCreatingGroupAtom);
    const [newGroupName, setNewGroupName] = useAtom(newGroupNameAtom);
    const [isDeletingPresetGroup, setIsDeletingPresetGroup] = useState(false);

    // Read/Write State (System Presets)
    const [activeSystemPresetGroupId, setActiveSystemPresetGroupId] = useAtom(activeSystemPresetGroupIdAtom);
    const [editingSystemGroupId, setEditingSystemGroupId] = useAtom(editingSystemGroupIdAtom);
    const [editingSystemGroupName, setEditingSystemGroupName] = useAtom(editingSystemGroupNameAtom);
    const [isCreatingSystemGroup, setIsCreatingSystemGroup] = useAtom(isCreatingSystemGroupAtom);
    const [newSystemGroupName, setNewSystemGroupName] = useAtom(newSystemGroupNameAtom);
    const [isDeletingSystemGroup, setIsDeletingSystemGroup] = useState(false);

    // Read-Only State
    const model = useAtomValue(modelAtom);
    const providerId = useAtomValue(providerIdAtom);
    const providers = useAtomValue(providersAtom);
    const systemInstruction = useAtomValue(systemInstructionAtom);
    const useGoogleSearch = useAtomValue(useGoogleSearchAtom);
    const thinkingLevel = useAtomValue(thinkingLevelAtom);
    const documentContent = useAtomValue(documentContentAtom);
    const presetGroups = useAtomValue(presetGroupsAtom);
    const filteredPrompts = useAtomValue(filteredPromptsAtom);
    const allModels = useAtomValue(allModelsAtom);

    // Read-Only State (System Presets)
    const systemPresetGroups = useAtomValue(systemPresetGroupsAtom);
    const filteredSystemPrompts = useAtomValue(filteredSystemPromptsAtom);

    // Write-Only Functions (Actions)
    const handleConfigChange = useSetAtom(handleConfigChangeAtom);
    const handleDocumentFileChange = useSetAtom(handleDocumentFileChangeAtom);
    const handleDocumentUploadClick = useSetAtom(handleDocumentUploadClickAtom);
    const handleClearDocument = useSetAtom(handleClearDocumentAtom);
    const setDocumentContent = useSetAtom(documentContentAtom);
    const handleStartAddPreset = useSetAtom(handleStartAddPresetAtom);
    const handleStartRenameGroup = useSetAtom(handleStartRenameGroupAtom);
    const handleUpdateGroupName = useSetAtom(handleUpdateGroupNameAtom);
    const handleDeletePresetGroup = useSetAtom(handleDeletePresetGroupAtom);
    const handleAddPresetGroup = useSetAtom(handleAddPresetGroupAtom);
    const handlePresetClick = useSetAtom(handlePresetClickAtom);
    const handleStartEditPreset = useSetAtom(handleStartEditPresetAtom);
    const handleDeletePresetPrompt = useSetAtom(handleDeletePresetPromptAtom);
    const setIsSettingsModalOpen = useSetAtom(isSettingsModalOpenAtom);
    const setIsImportStudioModalOpen = useSetAtom(isImportStudioModalOpenAtom);

    // Write-Only Functions (System Presets)
    const handleAddSystemPresetGroup = useSetAtom(handleAddSystemPresetGroupAtom);
    const handleStartRenameSystemGroup = useSetAtom(handleStartRenameSystemGroupAtom);
    const handleUpdateSystemGroupName = useSetAtom(handleUpdateSystemGroupNameAtom);
    const handleDeleteSystemPresetGroup = useSetAtom(handleDeleteSystemPresetGroupAtom);
    const handleStartAddSystemPreset = useSetAtom(handleStartAddSystemPresetAtom);
    const handleStartEditSystemPreset = useSetAtom(handleStartEditSystemPresetAtom);
    const handleDeleteSystemPresetPrompt = useSetAtom(handleDeleteSystemPresetPromptAtom);

    // Refs
    const modelDropdownRef = useAtomValue(modelDropdownRefAtom);
    const renamingInputRef = useAtomValue(renamingInputRefAtom);
    const creatingInputRef = useAtomValue(creatingInputRefAtom);
    const documentFileInputRef = useAtomValue(documentFileInputRefAtom);

    // Refs (System Presets)
    const renamingSystemInputRef = useAtomValue(renamingSystemInputRefAtom);
    const creatingSystemInputRef = useAtomValue(creatingSystemInputRefAtom);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (modelDropdownRef.current && !modelDropdownRef.current.contains(event.target as Node)) {
                setIsModelDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [modelDropdownRef, setIsModelDropdownOpen]);

    // Auto-focus logic for normal presets
    useEffect(() => {
        if (isCreatingGroup && creatingInputRef.current) {
            creatingInputRef.current.focus();
        }
    }, [isCreatingGroup, creatingInputRef]);

    useEffect(() => {
        if (editingGroupId && renamingInputRef.current) {
            renamingInputRef.current.focus();
            renamingInputRef.current.select();
        }
    }, [editingGroupId, renamingInputRef]);

    // Auto-focus logic for system presets
    useEffect(() => {
        if (isCreatingSystemGroup && creatingSystemInputRef.current) {
            creatingSystemInputRef.current.focus();
        }
    }, [isCreatingSystemGroup, creatingSystemInputRef]);

    useEffect(() => {
        if (editingSystemGroupId && renamingSystemInputRef.current) {
            renamingSystemInputRef.current.focus();
            renamingSystemInputRef.current.select();
        }
    }, [editingSystemGroupId, renamingSystemInputRef]);

    return (
        <>
            <aside className={`config-panel ${isConfigPanelOpen ? 'mobile-open' : ''}`}>
                <div className="panel-content-wrapper">
                    <div className="config-panel-tabs">
                        <button className={`config-tab ${activeConfigTab === 'configuration' ? 'active' : ''}`} onClick={() => setActiveConfigTab('configuration')}>
                            通用配置
                        </button>
                        <button className={`config-tab ${activeConfigTab === 'writing' ? 'active' : ''}`} onClick={() => setActiveConfigTab('writing')}>
                            辅助创作
                        </button>

                        <div className="config-panel-header-actions">
                            <button
                                className="panel-toggle-btn"
                                onClick={() => {
                                    setIsConfigPanelOpen(false);
                                    setIsConfigPanelVisible(false);
                                }}
                                aria-label="隐藏配置面板"
                                title="隐藏配置面板"
                            >
                                <PanelRightClose size={17} strokeWidth={1.75} />
                            </button>
                        </div>
                    </div>
                    <div className="config-content">
                        {activeConfigTab === 'configuration' && (
                            <>
                                <div className="config-item">
                                    <label>主题</label>
                                    <div className="theme-toggle">
                                        <button
                                            className={`theme-btn ${theme === 'light' ? 'active' : ''}`}
                                            onClick={() => setTheme('light')}
                                            title="亮色模式"
                                            aria-pressed={theme === 'light'}
                                        >
                                            <Sun size={16} strokeWidth={1.75} />
                                        </button>
                                        <button
                                            className={`theme-btn ${theme === 'dark' ? 'active' : ''}`}
                                            onClick={() => setTheme('dark')}
                                            title="暗色模式"
                                            aria-pressed={theme === 'dark'}
                                        >
                                            <Moon size={16} strokeWidth={1.75} />
                                        </button>
                                        <button
                                            className={`theme-btn ${theme === 'system' ? 'active' : ''}`}
                                            onClick={() => setTheme('system')}
                                            title="跟随系统"
                                            aria-pressed={theme === 'system'}
                                        >
                                            <Monitor size={16} strokeWidth={1.75} />
                                        </button>
                                    </div>
                                </div>
                                <div className="config-item">
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <label style={{ marginBottom: 0 }}>模型</label>
                                        <button
                                            className="icon-btn"
                                            onClick={() => setIsSettingsModalOpen(true)}
                                            title="管理模型"
                                            style={{ padding: '4px', borderRadius: '6px' }}
                                        >
                                            <Settings size={16} strokeWidth={1.75} />
                                        </button>
                                    </div>
                                    <div className="custom-select-container" ref={modelDropdownRef}>
                                        {(() => {
                                            const activeModelObj = allModels.find(m => m.id === model && (!providerId || m.providerId === providerId))
                                                || allModels.find(m => m.id === model);
                                            const hasDuplicateModelId = model && allModels.filter(m => m.id === model).length > 1;
                                            return (
                                                <>
                                                    <div
                                                        className="custom-select-trigger"
                                                        onClick={() => setIsModelDropdownOpen(prev => !prev)}
                                                        role="button"
                                                        aria-haspopup="listbox"
                                                        aria-expanded={isModelDropdownOpen}
                                                        tabIndex={0}
                                                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setIsModelDropdownOpen(prev => !prev); }}
                                                    >
                                                        <span className="model-trigger-label">
                                                            {activeModelObj?.name || model}
                                                            {hasDuplicateModelId && activeModelObj?.providerName && (
                                                                <span className="model-trigger-provider"> · {activeModelObj.providerName}</span>
                                                            )}
                                                        </span>
                                                        <ChevronDown size={15} strokeWidth={1.75} />
                                                    </div>
                                                    {isModelDropdownOpen && (
                                                        <div className="custom-select-options" role="listbox">
                                                            {allModels.length > 0 ? (
                                                                allModels.map(m => {
                                                                    const isSelected = model === m.id && (!providerId || m.providerId === providerId);
                                                                    return (
                                                                        <div
                                                                            key={`${m.providerId}-${m.id}`}
                                                                            className={`custom-select-option model-select-option ${isSelected ? 'selected' : ''}`}
                                                                            onClick={() => {
                                                                                handleConfigChange({ model: m.id, providerId: m.providerId });
                                                                                setIsModelDropdownOpen(false);
                                                                            }}
                                                                            role="option"
                                                                            aria-selected={isSelected}
                                                                        >
                                                                            <span className="model-option-name">{m.name || m.id}</span>
                                                                            {providers.length > 1 && (
                                                                                <span className="model-option-provider">{m.providerName}</span>
                                                                            )}
                                                                        </div>
                                                                    );
                                                                })
                                                            ) : (
                                                                <div className="no-models-message" style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                                                                    无可用模型，请点管理添加。
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </>
                                            );
                                        })()}
                                    </div>
                                </div>
                                {(() => {
                                    const activeModelObj = allModels.find(m => m.id === model && (!providerId || m.providerId === providerId))
                                        || allModels.find(m => m.id === model);
                                    const currentProviderType = activeModelObj?.providerType;
                                    const isGeminiProvider = currentProviderType === 'google' || currentProviderType === 'vertex-ai';
                                    if (!isGeminiProvider && currentProviderType !== 'anthropic-compatible') {
                                        return null;
                                    }
                                    const options = isGeminiProvider
                                        ? ([
                                            { value: '', label: '默认', title: '按模型默认策略思考' },
                                            { value: 'MINIMAL', label: '极低', title: '极低思考量 (Minimal)' },
                                            { value: 'LOW', label: '低', title: '低思考量 (Low)' },
                                            { value: 'MEDIUM', label: '中', title: '中等思考量 (Medium)' },
                                            { value: 'HIGH', label: '高', title: '深度思考 (High)' },
                                        ] as const)
                                        : ([
                                            { value: '', label: '默认', title: '按模型默认思考深度（MiniMax M4 默认 max）' },
                                            { value: 'LOW', label: '低', title: '低思考深度 (low)' },
                                            { value: 'MEDIUM', label: '中', title: '中等思考深度 (medium)' },
                                            { value: 'HIGH', label: '高', title: '高思考深度 (high)' },
                                            { value: 'XHIGH', label: '超高', title: '超高思考深度 (xhigh)' },
                                            { value: 'MAX', label: '最大', title: '最大思考深度 (max)' },
                                        ] as const);
                                    const effectiveThinkingLevel = isGeminiProvider
                                        ? ((thinkingLevel === 'XHIGH' || thinkingLevel === 'MAX') ? 'HIGH' : thinkingLevel)
                                        : (thinkingLevel === 'MINIMAL' ? 'LOW' : thinkingLevel);
                                    return (
                                        <div className="config-item">
                                            <label>思考等级</label>
                                            <div className="thinking-level-toggle">
                                                {options.map(opt => (
                                                    <button
                                                        key={opt.value}
                                                        className={`thinking-level-btn ${effectiveThinkingLevel === opt.value ? 'active' : ''}`}
                                                        onClick={() => handleConfigChange({ thinkingLevel: opt.value })}
                                                        title={opt.title}
                                                        aria-pressed={effectiveThinkingLevel === opt.value}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })()}
                                <div className="config-item">
                                    <label htmlFor="system-instruction">系统提示词</label>
                                    <div
                                        id="system-instruction"
                                        className={`system-prompt-preview ${!systemInstruction ? 'placeholder' : ''}`}
                                        onClick={() => setIsSystemPromptEditorOpen(true)}
                                        role="button"
                                        tabIndex={0}
                                    >
                                        {systemInstruction || "例如：你是一个乐于助人的助手，说话像个海盗。"}
                                    </div>
                                </div>

                                <div className="config-item">
                                    <label htmlFor="google-search">网页搜索</label>
                                    <label className="switch">
                                        <input
                                            id="google-search"
                                            type="checkbox"
                                            checked={useGoogleSearch}
                                            onChange={(e) => handleConfigChange({ useGoogleSearch: e.target.checked })}
                                        />
                                        <span className="slider round"></span>
                                    </label>
                                </div>

                                <div className="config-item">
                                    <label>导入对话</label>
                                    <button
                                        className="import-studio-upload-btn"
                                        onClick={() => setIsImportStudioModalOpen(true)}
                                        style={{ width: '100%', justifyContent: 'center', padding: '0.6rem 1rem' }}
                                    >
                                        <FileText size={15} strokeWidth={1.75} />
                                        从 AI Studio 导入对话
                                    </button>
                                </div>

                                <div className="config-item preset-prompts-manager">
                                    <div className="preset-prompts-header">
                                        <label>管理系统提示词</label>
                                        <button className="icon-btn" onClick={(e) => handleStartAddSystemPreset(e)} title="添加新系统提示词">
                                            <Plus size={16} strokeWidth={1.75} />
                                        </button>
                                    </div>
                                    <div className={`preset-group-tag-list ${isDeletingSystemGroup ? 'delete-mode' : ''}`}>
                                        <div
                                            className={`preset-group-tag ${activeSystemPresetGroupId === 'all' ? 'is-active' : ''}`}
                                            onClick={() => setActiveSystemPresetGroupId('all')}
                                            role="button"
                                            tabIndex={0}
                                        >
                                            未分组
                                        </div>
                                        {systemPresetGroups.map(group => (
                                            editingSystemGroupId === group.id ? (
                                                <input
                                                    type="text"
                                                    ref={renamingSystemInputRef}
                                                    key={group.id}
                                                    className="preset-group-tag-input"
                                                    value={editingSystemGroupName}
                                                    onChange={(e) => setEditingSystemGroupName(e.target.value)}
                                                    onBlur={handleUpdateSystemGroupName}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') { e.preventDefault(); handleUpdateSystemGroupName(); }
                                                        if (e.key === 'Escape') (setEditingSystemGroupId as any)(() => null);
                                                    }}
                                                />
                                            ) : (
                                                <div
                                                    key={group.id}
                                                    className={`preset-group-tag ${activeSystemPresetGroupId === group.id ? 'is-active' : ''}`}
                                                    onClick={() => setActiveSystemPresetGroupId(group.id)}
                                                    onDoubleClick={() => handleStartRenameSystemGroup(group)}
                                                    role="button"
                                                    tabIndex={0}
                                                >
                                                    <span className="preset-group-tag-name" title={group.name}>{group.name}</span>
                                                    <button className="preset-group-tag-delete" title="删除分组" onClick={(e) => { e.stopPropagation(); handleDeleteSystemPresetGroup(group.id); }}>
                                                        <X size={12} strokeWidth={2} />
                                                    </button>
                                                </div>
                                            )
                                        ))}
                                        {isCreatingSystemGroup ? (
                                            <input
                                                type="text"
                                                ref={creatingSystemInputRef}
                                                className="preset-group-tag-input"
                                                placeholder="新分组"
                                                value={newSystemGroupName}
                                                onChange={(e) => setNewSystemGroupName(e.target.value)}
                                                onBlur={() => { handleAddSystemPresetGroup(newSystemGroupName); setNewSystemGroupName(''); }}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') { e.preventDefault(); handleAddSystemPresetGroup(newSystemGroupName); setNewSystemGroupName(''); }
                                                    if (e.key === 'Escape') { setIsCreatingSystemGroup(false); setNewSystemGroupName(''); }
                                                }}
                                            />
                                        ) : (
                                            <div style={{ display: 'flex', gap: '0.25rem' }}>
                                                <button className="icon-btn" title="添加新分组" onClick={() => setIsCreatingSystemGroup(true)}>
                                                    <Plus size={16} strokeWidth={1.75} />
                                                </button>
                                                <button
                                                    className={`icon-btn ${isDeletingSystemGroup ? 'destructive-active' : ''}`}
                                                    onClick={() => setIsDeletingSystemGroup(!isDeletingSystemGroup)}
                                                    title="删除模式"
                                                >
                                                    <Trash2 size={15} strokeWidth={1.75} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                    <p className="preset-prompts-help">双击替换当前系统提示词。</p>
                                    <div className="preset-prompts-list">
                                        {filteredSystemPrompts.map(p => (
                                            <div key={p.id} className="preset-prompt-item" onDoubleClick={() => handleConfigChange({ systemInstruction: p.text })} title="双击替换">
                                                <span className="preset-prompt-text">{p.text}</span>
                                                <div className="preset-prompt-actions">
                                                    <button title="编辑" onClick={(e) => { e.stopPropagation(); handleStartEditSystemPreset(p, e); }}>
                                                        <Pen size={14} strokeWidth={1.75} />
                                                    </button>
                                                    <button title="删除" className="delete-preset-btn" onClick={(e) => { e.stopPropagation(); handleDeleteSystemPresetPrompt(p.id); }}>
                                                        <Trash2 size={14} strokeWidth={1.75} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        {filteredSystemPrompts.length === 0 && <div className="no-presets-message">暂无预设。</div>}
                                    </div>
                                </div>
                            </>
                        )}
                        {activeConfigTab === 'writing' && (
                            <>
                                <div className="config-item">
                                    <div className="local-document-header">
                                        <label>本地参考文档</label>
                                        <div className="local-document-actions">
                                            <input type="file" ref={documentFileInputRef} onChange={handleDocumentFileChange} accept=".txt,.md,text/*" style={{ display: 'none' }} />
                                            <button className="icon-btn" onClick={handleDocumentUploadClick} title="上传文档">
                                                <Upload size={15} strokeWidth={1.75} />
                                            </button>
                                            <button className="icon-btn" onClick={handleClearDocument} disabled={!documentContent} title="清除文档">
                                                <Trash2 size={15} strokeWidth={1.75} />
                                            </button>
                                        </div>
                                    </div>
                                    <div
                                        id="local-document"
                                        className={`local-document-preview ${!documentContent ? 'placeholder' : ''}`}
                                        onClick={() => setIsDocumentEditorOpen(true)}
                                        role="button"
                                        tabIndex={0}
                                    >
                                        {documentContent || "上传或粘贴文档作为本地上下文..."}
                                    </div>
                                    <p className="local-document-help">此文档仅存储在本地，不会发送给 AI。</p>
                                </div>

                            </>
                        )}

                    </div>
                </div>
            </aside>
            <SettingsModal />
            <SystemPresetEditorModal />
            <ImportStudioModal />
        </>
    );
};