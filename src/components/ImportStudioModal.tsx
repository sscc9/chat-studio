/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useMemo } from 'react';
import { useAtom, useSetAtom } from 'jotai';
import { FileText, X, Upload, User, Bot } from 'lucide-react';
import './ImportStudioModal.css';
import {
    isImportStudioModalOpenAtom,
    handleImportFromStudioAtom,
} from '../store';
import type { Message } from '../types';

/**
 * Parses AI Studio conversation text into Message[] array.
 * Format: Lines starting with "User:" or "Model:" delimit messages.
 * Everything between delimiters belongs to that message.
 */
function parseStudioConversation(text: string): Message[] {
    const messages: Message[] = [];
    if (!text.trim()) return messages;

    const lines = text.split('\n');
    let currentRole: 'user' | 'model' | null = null;
    let currentContent: string[] = [];

    const flushCurrent = () => {
        if (currentRole && currentContent.length > 0) {
            const text = currentContent.join('\n').trim();
            if (text) {
                messages.push({
                    role: currentRole,
                    parts: [{ text }],
                });
            }
        }
        currentContent = [];
    };

    for (const line of lines) {
        // Check if line starts with "User:" or "Model:" (case-insensitive for the marker)
        const userMatch = line.match(/^User:\s?(.*)/i);
        const modelMatch = line.match(/^Model:\s?(.*)/i);

        if (userMatch) {
            flushCurrent();
            currentRole = 'user';
            if (userMatch[1]) currentContent.push(userMatch[1]);
        } else if (modelMatch) {
            flushCurrent();
            currentRole = 'model';
            if (modelMatch[1]) currentContent.push(modelMatch[1]);
        } else if (currentRole) {
            currentContent.push(line);
        }
    }
    flushCurrent();

    return messages;
}

export const ImportStudioModal = () => {
    const [isOpen, setIsOpen] = useAtom(isImportStudioModalOpenAtom);
    const handleImport = useSetAtom(handleImportFromStudioAtom);

    const [rawText, setRawText] = useState('');
    const [title, setTitle] = useState('');
    const [fileName, setFileName] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const parsedMessages = useMemo(() => parseStudioConversation(rawText), [rawText]);

    const userCount = parsedMessages.filter(m => m.role === 'user').length;
    const modelCount = parsedMessages.filter(m => m.role === 'model').length;

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setFileName(file.name);
        const reader = new FileReader();
        reader.onload = (ev) => {
            const text = ev.target?.result;
            if (typeof text === 'string') {
                setRawText(text);
            }
        };
        reader.readAsText(file);
        if (e.target) e.target.value = '';
    };

    const handleConfirm = () => {
        handleImport(parsedMessages, title);
        handleClose();
    };

    const handleClose = () => {
        setIsOpen(false);
        setRawText('');
        setTitle('');
        setFileName('');
    };

    if (!isOpen) return null;

    return (
        <div className="import-studio-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) handleClose(); }}>
            <div className="import-studio-modal">
                <div className="import-studio-header">
                    <h3>
                        <FileText size={18} strokeWidth={1.75} />
                        从 AI Studio 导入对话
                    </h3>
                    <div className="import-studio-header-actions">
                        <button onClick={handleClose} aria-label="关闭" title="关闭">
                            <X size={18} strokeWidth={1.75} />
                        </button>
                    </div>
                </div>

                <div className="import-studio-content">
                    <input
                        type="text"
                        className="import-studio-title-input"
                        placeholder="对话标题（可选，留空自动生成）"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                    />

                    <div className="import-studio-upload-area">
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleFileUpload}
                            accept=".txt"
                            style={{ display: 'none' }}
                        />
                        <button
                            className="import-studio-upload-btn"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <Upload size={14} strokeWidth={1.75} />
                            上传 .txt 文件
                        </button>
                        {fileName && <span className="import-studio-file-name">{fileName}</span>}
                    </div>

                    <div className="import-studio-textarea-wrapper">
                        <label>对话内容（格式：User: ... / Model: ...）</label>
                        <textarea
                            className="import-studio-textarea"
                            placeholder={'粘贴或编辑对话内容...\n\n格式示例：\nUser: 你好\nModel: 你好！有什么可以帮助你的吗？\nUser: 请写一首诗\nModel: 春风拂面柳丝长...'}
                            value={rawText}
                            onChange={(e) => setRawText(e.target.value)}
                        />
                    </div>
                </div>

                <div className="import-studio-footer">
                    <div className="import-studio-preview">
                        {parsedMessages.length > 0 ? (
                            <>
                                <span className="import-studio-preview-tag user">
                                    <User size={12} strokeWidth={1.75} />
                                    {userCount} 条用户消息
                                </span>
                                <span className="import-studio-preview-tag model">
                                    <Bot size={12} strokeWidth={1.75} />
                                    {modelCount} 条AI消息
                                </span>
                            </>
                        ) : (
                            <span>请上传文件或粘贴对话内容</span>
                        )}
                    </div>
                    <div className="import-studio-actions">
                        <button className="import-studio-cancel-btn" onClick={handleClose}>取消</button>
                        <button
                            className="import-studio-confirm-btn"
                            onClick={handleConfirm}
                            disabled={parsedMessages.length === 0}
                        >
                            导入 {parsedMessages.length > 0 ? `(${parsedMessages.length})` : ''}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
