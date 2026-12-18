/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useAtom, useSetAtom, useAtomValue } from 'jotai';
import './HistoryPanel.css';
import {
    // State Atoms
    currentChatIdAtom, editingChatIdAtom, editingTitleAtom, isHistoryPanelVisibleAtom,
    isHistoryPanelOpenAtom, isTrashModalOpenAtom,

    // Action Atoms
    handleNewChatAtom, handleImportFileAtom, handleImportClickAtom, handleExportChatsAtom,
    handleSelectChatAtom,
    handleStartEditingAtom, handleTogglePinAtom, handleDeleteChatAtom, handleTitleUpdateAtom,

    // Derived Atoms
    sortedChatsAtom,

    // Ref Atoms
    importFileRefAtom,
} from '../store';
import { PlusIcon, TrashIcon } from './Icons';
import { PanelLeftClose, Upload, Download, Pin, Search, X, MoreHorizontal, Pen } from 'lucide-react';
import type { Chat } from '../types';

interface OpenMenuState {
    chat: Chat;
    top: number;
    left: number;
    openUp: boolean;
}

export const HistoryPanel = () => {
    // Read/Write State
    const [currentChatId] = useAtom(currentChatIdAtom);
    const [editingChatId, setEditingChatId] = useAtom(editingChatIdAtom);
    const [editingTitle, setEditingTitle] = useAtom(editingTitleAtom);
    const [, setIsHistoryPanelVisible] = useAtom(isHistoryPanelVisibleAtom);
    const [isHistoryPanelOpen, setIsHistoryPanelOpen] = useAtom(isHistoryPanelOpenAtom);

    // Local UI State
    const [searchQuery, setSearchQuery] = useState('');
    const [openMenu, setOpenMenu] = useState<OpenMenuState | null>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    // Read-Only State
    const sortedChats = useAtomValue(sortedChatsAtom);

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

    const normalizedQuery = searchQuery.trim().toLowerCase();
    const filteredChats = useMemo(() => {
        if (!normalizedQuery) return sortedChats;
        return sortedChats.filter((chat) =>
            chat.title.toLowerCase().includes(normalizedQuery)
        );
    }, [sortedChats, normalizedQuery]);

    // Close mobile action menu on outside click, Escape, or panel close
    useEffect(() => {
        if (!isHistoryPanelOpen) {
            setOpenMenu(null);
        }
    }, [isHistoryPanelOpen]);

    useEffect(() => {
        if (!openMenu) return;

        const handlePointerDown = (e: PointerEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                const target = e.target as HTMLElement | null;
                if (!target?.closest('.history-more-btn')) {
                    setOpenMenu(null);
                }
            }
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setOpenMenu(null);
            }
        };

        document.addEventListener('pointerdown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('pointerdown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [openMenu]);

    const handleToggleMoreMenu = (e: React.MouseEvent<HTMLButtonElement>, chat: Chat) => {
        e.stopPropagation();
        if (openMenu?.chat.id === chat.id) {
            setOpenMenu(null);
            return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        const menuWidth = 148;
        const estimatedMenuHeight = chat.isPinned ? 88 : 126;
        const spaceBelow = window.innerHeight - rect.bottom;
        const openUp = spaceBelow < estimatedMenuHeight + 16 && rect.top > estimatedMenuHeight;
        const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
        const top = openUp ? rect.top - 6 : rect.bottom + 6;
        setOpenMenu({ chat, top, left, openUp });
    };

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
                    <div className="history-search-box">
                        <Search size={14} strokeWidth={1.75} className="history-search-icon" />
                        <input
                            type="text"
                            className="history-search-input"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="搜索对话..."
                            aria-label="搜索历史对话"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                className="history-search-clear"
                                onClick={() => setSearchQuery('')}
                                aria-label="清空搜索"
                                title="清空搜索"
                            >
                                <X size={13} strokeWidth={1.75} />
                            </button>
                        )}
                    </div>
                </div>
                <nav
                    onDragOver={(e) => e.preventDefault()}
                    onScroll={() => {
                        if (openMenu) setOpenMenu(null);
                    }}
                >
                    {filteredChats.length === 0 && normalizedQuery ? (
                        <div className="history-empty-state">未找到匹配的对话</div>
                    ) : (
                        filteredChats.map((chat) => (
                            <div
                                key={chat.id}
                                className={`history-item ${chat.id === currentChatId ? "active" : ""} ${openMenu?.chat.id === chat.id ? "menu-open" : ""}`}
                                onClick={() => {
                                    if (editingChatId !== chat.id) {
                                        setOpenMenu(null);
                                        handleSelectChat(chat.id);
                                    }
                                }}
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
                                    <span className="history-item-title" onDoubleClick={() => handleStartEditing(chat)}>
                                        {chat.title}
                                    </span>
                                )}
                                {chat.isPinned && (
                                    <span className="mobile-pin-indicator" aria-label="已置顶">
                                        <Pin size={12} strokeWidth={1.75} fill="currentColor" />
                                    </span>
                                )}
                                <div className="history-desktop-actions">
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
                                <button
                                    type="button"
                                    className="history-more-btn"
                                    onClick={(e) => handleToggleMoreMenu(e, chat)}
                                    aria-label="更多操作"
                                    aria-expanded={openMenu?.chat.id === chat.id}
                                    title="更多操作"
                                >
                                    <MoreHorizontal size={16} strokeWidth={1.75} />
                                </button>
                            </div>
                        ))
                    )}
                </nav>
            </div>
            {openMenu && createPortal(
                <div
                    ref={menuRef}
                    className={`history-item-menu ${openMenu.openUp ? 'open-up' : ''}`}
                    style={{ top: `${openMenu.top}px`, left: `${openMenu.left}px` }}
                    role="menu"
                >
                    <button
                        type="button"
                        className="history-item-menu-btn"
                        role="menuitem"
                        onClick={(e) => {
                            e.stopPropagation();
                            handleTogglePin(openMenu.chat.id);
                            setOpenMenu(null);
                        }}
                    >
                        <Pin size={14} strokeWidth={1.75} fill={openMenu.chat.isPinned ? 'currentColor' : 'none'} />
                        <span>{openMenu.chat.isPinned ? '取消置顶' : '置顶对话'}</span>
                    </button>
                    <button
                        type="button"
                        className="history-item-menu-btn"
                        role="menuitem"
                        onClick={(e) => {
                            e.stopPropagation();
                            const targetChat = openMenu.chat;
                            setOpenMenu(null);
                            handleStartEditing(targetChat);
                        }}
                    >
                        <Pen size={14} strokeWidth={1.75} />
                        <span>重命名</span>
                    </button>
                    {!openMenu.chat.isPinned && (
                        <button
                            type="button"
                            className="history-item-menu-btn danger"
                            role="menuitem"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteChat(openMenu.chat.id);
                                setOpenMenu(null);
                            }}
                        >
                            <TrashIcon width={14} height={14} />
                            <span>删除对话</span>
                        </button>
                    )}
                </div>,
                document.body
            )}
        </aside>
    );
};