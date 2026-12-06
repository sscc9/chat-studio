/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useAtom, useSetAtom, useAtomValue } from 'jotai';
import { PanelLeftOpen, PanelRightOpen, Plus } from 'lucide-react';
import './ChatHeader.css';
import {
    isHistoryPanelVisibleAtom,
    setIsHistoryPanelVisibleAtom,
    isConfigPanelVisibleAtom,
    setIsConfigPanelVisibleAtom,
    isHistoryPanelOpenAtom,
    setIsHistoryPanelOpenAtom,
    isConfigPanelOpenAtom,
    setIsConfigPanelOpenAtom,
    currentChatAtom,
    tokenCountAtom,
    handleNewChatAtom,
} from '../store';

export const ChatHeader = () => {
    const [isHistoryPanelVisible, setIsHistoryPanelVisible] = useAtom(isHistoryPanelVisibleAtom);
    const [isConfigPanelVisible, setIsConfigPanelVisible] = useAtom(isConfigPanelVisibleAtom);
    const setIsHistoryPanelOpen = useSetAtom(setIsHistoryPanelOpenAtom);
    const setIsConfigPanelOpen = useSetAtom(setIsConfigPanelOpenAtom);
    const handleNewChat = useSetAtom(handleNewChatAtom);

    const currentChat = useAtomValue(currentChatAtom);
    const tokenCount = useAtomValue(tokenCountAtom);

    return (
        <header className="chat-header">
            <div className="header-side-controls">
                {!isHistoryPanelVisible && (
                    <button
                        className="panel-toggle-btn panel-show-btn history-show-btn"
                        onClick={() => setIsHistoryPanelVisible(true)}
                        aria-label="显示历史面板"
                        title="显示历史面板"
                    >
                        <PanelLeftOpen size={17} strokeWidth={1.75} />
                    </button>
                )}
                <button
                    className="mobile-menu-btn"
                    onClick={() => setIsHistoryPanelOpen(true)}
                    aria-label="打开历史记录"
                >
                    <PanelLeftOpen size={17} strokeWidth={1.75} />
                </button>
            </div>
            <div className="header-main-content">
                <h2>{currentChat?.title || "对话"}</h2>
                <div className="header-actions">
                    {tokenCount > 0 && <div className="token-count">Token 数量: {tokenCount}</div>}
                    <button className="icon-btn new-chat-header-btn" onClick={() => handleNewChat()} title="新建对话">
                        <Plus size={17} strokeWidth={1.75} />
                    </button>
                </div>
            </div>
            <div className="header-side-controls">
                <button
                    className="mobile-config-btn"
                    onClick={() => setIsConfigPanelOpen(true)}
                    aria-label="打开配置"
                >
                    <PanelRightOpen size={17} strokeWidth={1.75} />
                </button>
                {!isConfigPanelVisible && (
                    <button
                        className="panel-toggle-btn panel-show-btn config-show-btn"
                        onClick={() => setIsConfigPanelVisible(true)}
                        aria-label="显示配置面板"
                        title="显示配置面板"
                    >
                        <PanelRightOpen size={17} strokeWidth={1.75} />
                    </button>
                )}
            </div>
        </header>
    );
};