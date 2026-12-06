/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useAtom, useSetAtom, useAtomValue } from 'jotai';
import { Trash2, X, RotateCcw } from 'lucide-react';
import './TrashModal.css';
import {
    isTrashModalOpenAtom,
    trashedChatsAtom,
    handleRestoreChatAtom,
    handleDeletePermanentlyAtom,
    handleEmptyTrashAtom
} from '../store';
import type { Chat } from '../types';

const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000;

export const TrashModal = () => {
    const [isOpen, setIsOpen] = useAtom(isTrashModalOpenAtom);
    const trashedChats = useAtomValue(trashedChatsAtom);
    const restoreChat = useSetAtom(handleRestoreChatAtom);
    const deletePermanently = useSetAtom(handleDeletePermanentlyAtom);
    const emptyTrash = useSetAtom(handleEmptyTrashAtom);

    const getTimeRemaining = (timestamp: number) => {
        const timeSinceDeletion = Date.now() - timestamp;
        const timeRemaining = FIFTEEN_DAYS_MS - timeSinceDeletion;
        if (timeRemaining <= 0) {
            return "即将删除";
        }
        const daysRemaining = Math.ceil(timeRemaining / (1000 * 60 * 60 * 24));
        return `${daysRemaining} 天后删除`;
    };

    if (!isOpen) return null;

    return (
        <div className="trash-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setIsOpen(false); }}>
            <div className="trash-modal">
                <div className="trash-modal-header">
                    <h3>回收站</h3>
                    <div className="trash-header-actions">
                        <button title="清空回收站" onClick={() => emptyTrash()} disabled={trashedChats.length === 0}>
                            <Trash2 size={16} strokeWidth={1.75} />
                        </button>
                        <button onClick={() => setIsOpen(false)} aria-label="关闭回收站查看器" title="关闭">
                            <X size={18} strokeWidth={1.75} />
                        </button>
                    </div>
                </div>
                <div className="trash-modal-content">
                    {trashedChats.length > 0 ? (
                        trashedChats.sort((a, b) => (b.deletedTimestamp || 0) - (a.deletedTimestamp || 0)).map((chat: Chat) => (
                            <div key={chat.id} className="trash-item">
                                <div className="trash-item-info">
                                    <span className="trash-item-title">{chat.title}</span>
                                    <span className="trash-item-countdown">{getTimeRemaining(chat.deletedTimestamp!)}</span>
                                </div>
                                <div className="trash-item-actions">
                                    <button title="恢复" onClick={() => restoreChat(chat.id)}>
                                        <RotateCcw size={15} strokeWidth={1.75} />
                                    </button>
                                    <button title="永久删除" onClick={() => deletePermanently(chat.id)}>
                                        <Trash2 size={15} strokeWidth={1.75} />
                                    </button>
                                </div>
                            </div>
                        ))
                    ) : (
                        <p className="trash-empty-message">回收站是空的。</p>
                    )}
                </div>
            </div>
        </div>
    );
};