/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { useAtom, useSetAtom, useAtomValue } from 'jotai';
import { Paperclip, Square, ArrowUp } from 'lucide-react';
import './ChatInputArea.css';
import {
    userInputAtom,
    attachedFilesAtom,
    handleRemoveFileAtom,
    chatInputRefAtom,
    fileInputRefAtom,
    handleFileChangeAtom,
    isLoadingAtom,
    handleStopGenerationAtom,
    handleSendMessageAtom,
    handleSendUserMessageOnlyAtom,

    isAIReadyAtom,
    editingMessageIndexAtom,
    trackActiveInputAtom,
    currentChatAtom,
    isMac,
} from '../store';

export const ChatInputArea = () => {
    const [userInput, setUserInput] = useAtom(userInputAtom);
    const [attachedFiles] = useAtom(attachedFilesAtom);
    const handleRemoveFile = useSetAtom(handleRemoveFileAtom);
    const chatInputRef = useAtom(chatInputRefAtom)[0];
    const fileInputRef = useAtom(fileInputRefAtom)[0];
    const handleFileChange = useSetAtom(handleFileChangeAtom);
    const [isLoading] = useAtom(isLoadingAtom);
    const handleStopGeneration = useSetAtom(handleStopGenerationAtom);
    const handleSendMessage = useSetAtom(handleSendMessageAtom);
    const handleSendUserMessageOnly = useSetAtom(handleSendUserMessageOnlyAtom);
    const isAIReady = useAtomValue(isAIReadyAtom);
    const [editingMessageIndex] = useAtom(editingMessageIndexAtom);
    const trackActiveInput = useSetAtom(trackActiveInputAtom);
    const [currentChat] = useAtom(currentChatAtom);

    const lastMessage = currentChat?.messages[currentChat.messages.length - 1];

    useEffect(() => {
        if (chatInputRef.current) {
            const textarea = chatInputRef.current;
            textarea.style.height = 'auto';
            textarea.style.height = `${textarea.scrollHeight}px`;
        }
    }, [userInput, chatInputRef]);

    return (
        <div className="chat-input-area">
            {attachedFiles.length > 0 && (
                <div className="file-previews">
                    {attachedFiles.map((file, index) => (
                        <div key={index} className="file-pill">
                            <span>{file.name}</span>
                            <button onClick={() => handleRemoveFile(file.name)}>×</button>
                        </div>
                    ))}
                </div>
            )}
            <div className={`input-row${!userInput ? ' is-empty' : ''}`} style={{ position: 'relative' }}>
                <textarea
                    ref={chatInputRef}
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    placeholder={!isAIReady ? "请先在设置中配置 API Key" : "输入消息..."}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            if ((isMac && e.metaKey) || (!isMac && e.ctrlKey)) {
                                e.preventDefault();
                                handleSendMessage();
                            } else if (e.altKey) {
                                e.preventDefault();
                                handleSendUserMessageOnly();
                            }
                        }
                    }}
                    onFocus={(e) => trackActiveInput(e, 'main')}
                    onKeyUp={(e) => trackActiveInput(e, 'main')}
                    onMouseUp={(e) => trackActiveInput(e, 'main')}
                    onSelect={(e) => trackActiveInput(e, 'main')}
                    rows={1}
                    disabled={!isAIReady}
                ></textarea>
                <div className="input-controls">
                    <div className="input-controls-left">
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={(e) => handleFileChange(e)}
                            multiple
                            accept="image/*,audio/*,video/*,application/pdf,.pdf,text/plain"
                            style={{ display: 'none' }}
                            disabled={!isAIReady}
                        />
                        <button
                            className="attach-btn"
                            onClick={() => fileInputRef.current?.click()}
                            title="上传文件（图片 / PDF / 音视频 / 文本）"
                            disabled={!isAIReady}
                        >
                            <Paperclip size={17} strokeWidth={1.75} />
                        </button>
                    </div>
                    <div className="input-controls-right">
                        {isLoading ? (
                            <button onClick={handleStopGeneration} className="stop-generating-btn" title="停止生成">
                                <Square size={12} fill="currentColor" strokeWidth={1.75} className="stop-icon" />
                            </button>
                        ) : (
                            <button
                                onClick={() => handleSendMessage()}
                                className="send-btn"
                                disabled={!isAIReady || (!userInput.trim() && attachedFiles.length === 0 && lastMessage?.role !== 'user') || editingMessageIndex !== null}
                                title="发送消息"
                            >
                                <ArrowUp size={18} strokeWidth={2.2} />
                            </button>
                        )
                        }
                    </div>
                </div>
            </div>
        </div>
    );
}