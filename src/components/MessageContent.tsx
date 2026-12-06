/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useCallback } from "react";
import type { MessagePart } from '../types';
import { Marked, Renderer } from 'marked';
import type { Tokens } from 'marked';
import DOMPurify from 'dompurify';
import { FileText } from 'lucide-react';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import python from 'highlight.js/lib/languages/python';
import bash from 'highlight.js/lib/languages/bash';
import shell from 'highlight.js/lib/languages/shell';
import json from 'highlight.js/lib/languages/json';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import scss from 'highlight.js/lib/languages/scss';
import sql from 'highlight.js/lib/languages/sql';
import java from 'highlight.js/lib/languages/java';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import csharp from 'highlight.js/lib/languages/csharp';
import go from 'highlight.js/lib/languages/go';
import rust from 'highlight.js/lib/languages/rust';
import ruby from 'highlight.js/lib/languages/ruby';
import php from 'highlight.js/lib/languages/php';
import swift from 'highlight.js/lib/languages/swift';
import kotlin from 'highlight.js/lib/languages/kotlin';
import yaml from 'highlight.js/lib/languages/yaml';
import markdown from 'highlight.js/lib/languages/markdown';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import diff from 'highlight.js/lib/languages/diff';
import graphql from 'highlight.js/lib/languages/graphql';
import ini from 'highlight.js/lib/languages/ini';
import powershell from 'highlight.js/lib/languages/powershell';
import lua from 'highlight.js/lib/languages/lua';
import r from 'highlight.js/lib/languages/r';
import plaintext from 'highlight.js/lib/languages/plaintext';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('js', javascript);
hljs.registerLanguage('jsx', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('ts', typescript);
hljs.registerLanguage('tsx', typescript);
hljs.registerLanguage('python', python);
hljs.registerLanguage('py', python);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sh', bash);
hljs.registerLanguage('zsh', bash);
hljs.registerLanguage('shell', shell);
hljs.registerLanguage('json', json);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('svg', xml);
hljs.registerLanguage('css', css);
hljs.registerLanguage('scss', scss);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('java', java);
hljs.registerLanguage('c', c);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('c++', cpp);
hljs.registerLanguage('csharp', csharp);
hljs.registerLanguage('cs', csharp);
hljs.registerLanguage('go', go);
hljs.registerLanguage('golang', go);
hljs.registerLanguage('rust', rust);
hljs.registerLanguage('rs', rust);
hljs.registerLanguage('ruby', ruby);
hljs.registerLanguage('rb', ruby);
hljs.registerLanguage('php', php);
hljs.registerLanguage('swift', swift);
hljs.registerLanguage('kotlin', kotlin);
hljs.registerLanguage('kt', kotlin);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('yml', yaml);
hljs.registerLanguage('markdown', markdown);
hljs.registerLanguage('md', markdown);
hljs.registerLanguage('dockerfile', dockerfile);
hljs.registerLanguage('docker', dockerfile);
hljs.registerLanguage('diff', diff);
hljs.registerLanguage('graphql', graphql);
hljs.registerLanguage('ini', ini);
hljs.registerLanguage('toml', ini);
hljs.registerLanguage('powershell', powershell);
hljs.registerLanguage('ps1', powershell);
hljs.registerLanguage('lua', lua);
hljs.registerLanguage('r', r);
hljs.registerLanguage('plaintext', plaintext);
hljs.registerLanguage('text', plaintext);
hljs.registerLanguage('txt', plaintext);

const COPY_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
const CHECK_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;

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
  const language = (lang || '').trim().split(/\s+/)[0].toLowerCase();
  const displayLang = language ? escapeHtml(language) : 'code';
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

  return `<div class="code-block-wrapper"><div class="code-block-header"><span class="code-block-lang">${displayLang}</span><button type="button" class="copy-code-btn" title="复制代码">${COPY_ICON_SVG}<span class="copy-code-label">复制</span></button></div><pre><code class="hljs${langClass}">${highlighted}</code></pre></div>\n`;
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
      ADD_TAGS: ['button', 'svg', 'path', 'rect'],
      ADD_ATTR: ['viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'xmlns', 'width', 'height', 'x', 'y', 'rx', 'ry', 'd', 'title', 'type'],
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
      button.innerHTML = `${CHECK_ICON_SVG}<span class="copy-code-label">已复制</span>`;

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
          button.innerHTML = `${COPY_ICON_SVG}<span class="copy-code-label">复制</span>`;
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
              <FileText size={16} strokeWidth={1.75} />
              <span>{part.inlineData.name || '文件'}</span>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
});