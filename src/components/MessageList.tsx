/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Sparkles } from 'lucide-react';
import { ChatMessage } from './ChatMessage';
import './MessageList.css';
import {
    currentChatAtom,
    isLoadingAtom,
    isAIReadyAtom,
    updateTokenCountAtom,
    chatMessagesRefAtom,
} from '../store';
export const MessageList = () => {
    const currentChat = useAtomValue(currentChatAtom);
    const isLoading = useAtomValue(isLoadingAtom);
    const isAIReady = useAtomValue(isAIReadyAtom);
    const updateTokenCount = useSetAtom(updateTokenCountAtom);
    const chatMessagesRef = useAtomValue(chatMessagesRefAtom);
    const contentRef = useRef<HTMLDivElement>(null);

    // --- Refactored & Robust Scroll Logic ---
    const autoScrollEnabled = useRef(true);
    const lastScrollTop = useRef(0);

    // Memoized function to programmatically scroll to the bottom.
    const scrollToBottom = useCallback(() => {
        const el = chatMessagesRef.current;
        if (!el) return;

        const targetScrollTop = Math.max(0, el.scrollHeight - el.clientHeight);
        if (Math.abs(el.scrollTop - targetScrollTop) <= 1) {
            lastScrollTop.current = el.scrollTop;
            return;
        }

        el.scrollTop = targetScrollTop;
        lastScrollTop.current = el.scrollTop;
    }, [chatMessagesRef]);

    const handleScroll = useCallback(() => {
        const el = chatMessagesRef.current;
        if (!el) return;

        const currentScrollTop = el.scrollTop;
        // Ignore tiny subpixel/layout jitter (< 4px) so auto-scroll doesn't erroneously pause
        const isScrollingUp = lastScrollTop.current - currentScrollTop > 4;

        // Logic: 
        // 1. If user scrolls UP, disable auto-scroll.
        // 2. If user is AT THE BOTTOM, enable auto-scroll.
        const isAtBottom = el.scrollHeight - currentScrollTop - el.clientHeight <= 24;

        if (isScrollingUp) {
            autoScrollEnabled.current = false;
        } else if (isAtBottom) {
            autoScrollEnabled.current = true;
        }

        lastScrollTop.current = currentScrollTop;
    }, [chatMessagesRef]);

    // Reset auto-scroll when switching to another chat
    useEffect(() => {
        autoScrollEnabled.current = true;
    }, [currentChat?.id]);

    // Effect to attach and clean up the scroll event listener.
    useEffect(() => {
        const el = chatMessagesRef.current;
        if (el) {
            el.addEventListener('scroll', handleScroll, { passive: true });
            return () => el.removeEventListener('scroll', handleScroll);
        }
    }, [chatMessagesRef, handleScroll]);

    // Effect to scroll to bottom when new messages are added.
    useLayoutEffect(() => {
        if (autoScrollEnabled.current) {
            scrollToBottom();
        }
    }, [currentChat?.messages, scrollToBottom]);

    // Effect to observe content size changes (e.g., images loading) and scroll if needed.
    useEffect(() => {
        const contentEl = contentRef.current;
        if (!contentEl) return;

        const observer = new ResizeObserver(() => {
            if (autoScrollEnabled.current) {
                scrollToBottom();
            }
        });

        observer.observe(contentEl);
        return () => observer.disconnect();
    }, [scrollToBottom]);
    // --- End of Refactored Scroll Logic ---

    useEffect(() => {
        updateTokenCount();
    }, [currentChat?.messages, updateTokenCount]);
    return (
        <div className="chat-messages" ref={chatMessagesRef}>
            <div className="scroll-fog top-scroll-fog"></div>
            {currentChat?.messages.length === 0 && !isLoading ? (
                <div className="welcome-container">
                    <div className="welcome-icon">
                        <Sparkles size={24} strokeWidth={1.6} />
                    </div>
                    <h1 className="welcome-title">Chat Studio</h1>
                    <p className="welcome-subtitle">
                        {!isAIReady ? "由于未配置 API Key，应用暂时无法提供服务。" : "您好！今天我能为您做些什么？"}
                    </p>
                </div>
            ) : (
                <div className="message-list-content" ref={contentRef}>
                    {currentChat?.messages.map((msg, index) => (
                        <div className="message-list-item" key={`${currentChat?.id}-${index}`}>
                            <ChatMessage
                                msg={msg}
                                index={index}
                            />
                        </div>
                    ))}
                </div>
            )}
            <div className="scroll-fog bottom-scroll-fog"></div>
        </div>
    );
};
