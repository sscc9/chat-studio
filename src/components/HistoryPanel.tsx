/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useAtom, useSetAtom, useAtomValue } from 'jotai';
import './HistoryPanel.css';
import {
    // State Atoms
    currentChatIdAtom, editingChatIdAtom, editingTitleAtom, isHistoryPanelVisibleAtom,
    isHistoryPanelOpenAtom, setIsHistoryPanelOpenAtom, isTrashModalOpenAtom,
    isMobileAtom,

    // Action Atoms
    handleNewChatAtom, handleImportFileAtom, handleImportClickAtom, handleExportChatsAtom,
    handleSelectChatAtom,
    handleStartEditingAtom, handleTogglePinAtom, handleDeleteChatAtom, handleTitleUpdateAtom,

    // Derived Atoms
    sortedChatsAtom,
    trashedChatsAtom,

    // Ref Atoms
    importFileRefAtom,
} from '../store';
import { PlusIcon, TrashIcon } from './Icons';
import { PanelLeftClose, Upload, Download, Pin } from 'lucide-react';

export const HistoryPanel = () => {
    // Read/Write State
    const [currentChatId] = useAtom(currentChatIdAtom);
    const [editingChatId, setEditingChatId] = useAtom(editingChatIdAtom);
    const [editingTitle, setEditingTitle] = useAtom(editingTitleAtom);
    const [isHistoryPanelVisible, setIsHistoryPanelVisible] = useAtom(isHistoryPanelVisibleAtom);
    const [isHistoryPanelOpen, setIsHistoryPanelOpen] = useAtom(isHistoryPanelOpenAtom);
    const isMobile = useAtomValue(isMobileAtom);

    // Read-Only State
    const sortedChats = useAtomValue(sortedChatsAtom);
    const trashedChats = useAtomValue(trashedChatsAtom);

    // Write-Only Functions (Actions)
    const handleNewChat = useSetAtom(handleNewChatAtom);
    const handleImportFile = useSetAtom(handleImportFileAtom);
    const handleImportClick = useSetAtom(handleImportClickAtom);
    const handleExportChats = useSetAtom(handleExportChatsAtom);
    const handleSelectChat = useSetAtom(handleSelectChatAtom);
    const handleStartEditing = useSetAtom(handleStartEditingAtom);
    const handleTogglePin = useSetAtom(handleTogglePinAtom);
    const handleDeleteChat = useSetAtom(handleDeleteChatAtom);
    const handleTitleUpdate = useSetAtom(handleTitleUpdateAtom);
    const setIsTrashModalOpen = useSetAtom(isTrashModalOpenAtom);

    // Refs
    const importFileRef = useAtomValue(importFileRefAtom);
    const hasTrashedItems = trashedChats.length > 0;

    return (
        <aside className={`history-panel ${isHistoryPanelOpen ? 'mobile-open' : ''}`}>
            <div className="panel-content-wrapper">
                <div className="history-panel-header">
                    <div className="history-header-left">
                        <button
                            className="panel-toggle-btn"
                            onClick={() => {
                                setIsHistoryPanelOpen(false);
                                setIsHistoryPanelVisible(false);
                            }}
                            aria-label="隐藏历史面板"
                            title="隐藏历史面板"
                        >
                            <PanelLeftClose size={17} strokeWidth={1.75} />
                        </button>
                        <input type="file" ref={importFileRef} onChange={handleImportFile} accept=".json" style={{ display: 'none' }} />
                        <div className="history-header-utilities">
                            <button className="icon-btn" title="导入数据" onClick={handleImportClick}>
                                <Upload size={16} strokeWidth={1.75} />
                            </button>
                            <button className="icon-btn" title="导出所有数据" onClick={handleExportChats}>
                                <Download size={16} strokeWidth={1.75} />
                            </button>
                            <button
                                className="icon-btn trash-btn"
                                title="回收站"
                                onClick={() => setIsTrashModalOpen(true)}
                            >
                                <TrashIcon width={16} height={16} />
                            </button>
                        </div>
                    </div>
                    <button className="new-chat-btn" onClick={() => handleNewChat()}>
                        <PlusIcon width={16} height={16} style={{ marginRight: '6px' }} />
                        新建对话
                    </button>
                </div>
                <nav onDragOver={(e) => e.preventDefault()}>
                    {sortedChats.map((chat) => (
                        <div
                            key={chat.id}
                            className={`history-item ${chat.id === currentChatId ? "active" : ""}`}
                            onClick={() => editingChatId !== chat.id && handleSelectChat(chat.id)}
                            aria-current={chat.id === currentChatId}
                        >
                            {editingChatId === chat.id ? (
                                <input
                                    type="text"
                                    value={editingTitle}
                                    onChange={(e) => setEditingTitle(e.target.value)}
                                    onBlur={() => handleTitleUpdate(chat.id, editingTitle)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleTitleUpdate(chat.id, editingTitle);
                                        if (e.key === 'Escape') setEditingChatId(null);
                                    }}
                                    autoFocus
                                    onFocus={(e) => e.target.select()}
                                />
                            ) : (
                                <span onDoubleClick={() => handleStartEditing(chat)}>{chat.title}</span>
                            )}
                            <button
                                className={`pin-btn ${chat.isPinned ? "pinned" : ""}`}
                                onClick={(e) => { e.stopPropagation(); handleTogglePin(chat.id); }}
                                title={chat.isPinned ? "取消置顶" : "置顶对话"}
                            >
                                <Pin size={14} strokeWidth={1.75} fill={chat.isPinned ? 'currentColor' : 'none'} />
                            </button>
                            {!chat.isPinned && (
                                <button className="delete-btn" title="删除对话" onClick={(e) => { e.stopPropagation(); handleDeleteChat(chat.id); }}>
                                    <TrashIcon width={14} height={14} />
                                </button>
                            )}
                        </div>
                    ))}
                </nav>
            </div>
        </aside>
    );
};