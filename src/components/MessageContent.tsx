/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useCallback } from "react";
import type { MessagePart } from '../types';
import { Marked, Renderer } from 'marked';
import type { Tokens } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js';

const COPY_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><path d="M19,21H8V7H19M19,5H8A2,2 0 0,0 6,7V21A2,2 0 0,0 8,23H19A2,2 0 0,0 21,21V7A2,2 0 0,0 19,5M16,1H4A2,2 0 0,0 2,3V17H4V3H16V1Z" /></svg>`;
const CHECK_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><path d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z" /></svg>`;

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const customRenderer = new Renderer();

customRenderer.code = function ({ text, lang }: Tokens.Code): string {
  const language = (lang || '').trim().split(/\s+/)[0];
  let highlighted: string;
  let langClass = '';

  if (language && hljs.getLanguage(language)) {
    try {
      highlighted = hljs.highlight(text, { language, ignoreIllegals: true }).value;
      langClass = ` language-${escapeHtml(language)}`;
    } catch {
      highlighted = escapeHtml(text);
    }
  } else {
    highlighted = escapeHtml(text);
  }

  return `<div class="code-block-wrapper"><button type="button" class="copy-code-btn" title="复制代码">${COPY_ICON_SVG}</button><pre><code class="hljs${langClass}">${highlighted}</code></pre></div>\n`;
};

const defaultTableRenderer = Renderer.prototype.table;
customRenderer.table = function (token: Tokens.Table): string {
  const tableHtml = defaultTableRenderer.call(this, token);
  return `<div class="table-scroll-wrapper">${tableHtml}</div>\n`;
};

const markedInstance = new Marked({
  breaks: true,
  gfm: true,
  renderer: customRenderer,
});

const MarkdownPart = React.memo(({ text }: { text: string }) => {
  const cleanHtml = useMemo(() => {
    const rawHtml = markedInstance.parse(text) as string;
    return DOMPurify.sanitize(rawHtml, {
      ADD_TAGS: ['button', 'svg', 'path'],
      ADD_ATTR: ['viewBox', 'fill', 'xmlns', 'width', 'height', 'd', 'title', 'type'],
    });
  }, [text]);

  return <div className="prose" dangerouslySetInnerHTML={{ __html: cleanHtml }} />;
});

export const MessageContent = React.memo(({ parts }: { parts: MessagePart[] }) => {
  const handleClick = useCallback(async (e: React.MouseEvent<HTMLDivElement>) => {
    const button = (e.target as HTMLElement).closest('.copy-code-btn') as HTMLButtonElement | null;
    if (!button) return;

    const wrapper = button.closest('.code-block-wrapper');
    const code = wrapper?.querySelector('pre code') as HTMLElement | null;
    if (!code) return;

    try {
      await navigator.clipboard.writeText(code.innerText);

      button.classList.add('copied');
      button.innerHTML = CHECK_ICON_SVG;

      let toast = document.querySelector('.code-copy-toast') as HTMLElement;
      if (!toast) {
        toast = document.createElement('div');
        toast.className = 'toast code-copy-toast';
        document.body.appendChild(toast);
      }
      toast.innerText = '已复制到剪贴板';
      toast.classList.add('show');

      window.setTimeout(() => {
        if (button.isConnected) {
          button.classList.remove('copied');
          button.innerHTML = COPY_ICON_SVG;
        }
        toast.classList.remove('show');
      }, 2000);
    } catch (err) {
      console.error('Failed to copy: ', err);
    }
  }, []);

  return (
    <div onClick={handleClick}>
      {parts.map((part, partIndex) => {
        if (part.text) {
          return <MarkdownPart key={partIndex} text={part.text} />;
        }
        if (part.inlineData) {
          const src = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          if (part.inlineData.mimeType.startsWith('image/')) {
            return <img key={partIndex} src={src} alt="Uploaded content" className="message-image-attachment" />;
          }
          if (part.inlineData.mimeType.startsWith('audio/')) {
            return <audio key={partIndex} controls src={src} className="message-audio-attachment" />;
          }
          if (part.inlineData.mimeType.startsWith('video/')) {
            return <video key={partIndex} controls src={src} className="message-video-attachment" />;
          }
          return (
            <div key={partIndex} className="message-file-attachment">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><path d="M13,9V3.5L18.5,9M6,2C4.89,2 4,2.89 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2H6Z" /></svg>
              <span>{part.inlineData.name || '文件'}</span>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
});