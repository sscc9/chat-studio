/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { useAtom, useSetAtom, useAtomValue } from 'jotai';
import { Trash2, X } from 'lucide-react';
import './ActionLogViewerModal.css';
import {
    currentChatAtom,
    isActionLogViewerOpenAtom,
    handleClearActionLogAtom,
} from '../store';
import type { ActionLogEntry } from "../types";

export const ActionLogViewerModal = () => {
    const [isOpen, setIsOpen] = useAtom(isActionLogViewerOpenAtom);
    const currentChat = useAtomValue(currentChatAtom);
    const handleClearLog = useSetAtom(handleClearActionLogAtom);

    const getRolePrefix = (payload: Record<string, any>): string => {
        const message = payload.content || payload.originalContent;
        if (message && message.role) {
            return message.role === 'user' ? '用户' : 'AI';
        }
        return '';
    };

    const formatLogSummary = (log: ActionLogEntry) => {
        const role = getRolePrefix(log.payload);
        switch (log.type) {
            case 'new_chat': return `创建了新对话`;
            case 'rename_chat': return `重命名了对话`;
            case 'fork_chat': return `派生了对话`;
            case 'edit_message': return `编辑了 ${role} 消息`;
            case 'edit_and_regenerate': return `编辑并重新生成了 ${role} 消息`;
            case 'delete_message': return `删除了 ${role} 消息`;
            case 'regenerate_response': return `重新生成了回答`;
            case 'change_system_prompt': return `修改了系统提示词`;
            case 'change_model': return `将模型切换为 <strong>${log.payload.to}</strong>`;
            case 'toggle_web_search': return `网页搜索已${log.payload.value ? '开启' : '关闭'}`;
            case 'change_thinking_level': {
                const levelNames: Record<string, string> = { '': '默认', 'MINIMAL': '极低', 'LOW': '低', 'MEDIUM': '中', 'HIGH': '高', 'XHIGH': '超高', 'MAX': '最大' };
                return `将思考等级切换为 <strong>${levelNames[log.payload.to] || log.payload.to || '默认'}</strong>`;
            }
            default: return `操作: ${log.type}`;
        }
    };

    if (!isOpen) return null;

    return (
        <div className={`action-log-viewer-overlay ${isOpen ? "visible" : ""}`} onMouseDown={(e) => { if (e.target === e.currentTarget) setIsOpen(false); }}>
            <div className="action-log-viewer">
                <div className="action-log-viewer-header">
                    <h3>"{currentChat?.title}" 的操作日志</h3>
                    <div className="action-log-header-actions">
                        <button onClick={() => handleClearLog()} title="清空所有日志">
                            <Trash2 size={16} strokeWidth={1.75} />
                        </button>
                        <button onClick={() => setIsOpen(false)} aria-label="关闭操作日志查看器" title="关闭">
                            <X size={18} strokeWidth={1.75} />
                        </button>
                    </div>
                </div>
                <div className="action-log-viewer-content">
                    {currentChat?.actionLog?.map((log) => (
                        <details key={log.id} className="action-log-item">
                            <summary>
                                <span className="action-log-summary-content">
                                    <span className="action-log-time">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                                    <span className="action-log-text" dangerouslySetInnerHTML={{ __html: formatLogSummary(log) }}></span>
                                </span>
                            </summary>
                            <div className="action-log-details">
                                <pre><code>{JSON.stringify(log.payload, null, 2)}</code></pre>
                            </div>
                        </details>
                    ))}
                    {(!currentChat?.actionLog || currentChat.actionLog.length === 0) && (
                        <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginTop: '2rem' }}>此对话暂无操作记录。</p>
                    )}
                </div>
            </div>
        </div>
    );
};
