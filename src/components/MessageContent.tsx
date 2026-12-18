/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useCallback } from "react";
import type { MessagePart } from '../types';
import { Marked, Renderer } from 'marked';
import type { Tokens, TokenizerAndRendererExtension } from 'marked';
import DOMPurify from 'dompurify';
import katex from 'katex';
import 'katex/dist/katex.min.css';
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

let currentParseNonce = '';
let activeKatexTokens: string[] = [];
let parseSequence = 0;

function renderKatexPlaceholder(latex: string, displayMode: boolean): string {
  let rendered: string;
  try {
    rendered = katex.renderToString(latex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    rendered = `<code>${escapeHtml(latex)}</code>`;
  }

  const idx = activeKatexTokens.length;
  activeKatexTokens.push(
    displayMode ? `<div class="katex-block-wrapper">${rendered}</div>` : rendered
  );
  const tag = displayMode ? 'div' : 'span';
  return `<${tag} data-katex-id="${currentParseNonce}-${idx}"></${tag}>`;
}

interface MathToken {
  type: 'mathBlock' | 'mathInline';
  raw: string;
  text: string;
  displayMode: boolean;
}

const mathBlockExtension: TokenizerAndRendererExtension = {
  name: 'mathBlock',
  level: 'block',
  start(src: string) {
    const dollarIdx = src.indexOf('$$');
    const bracketIdx = src.indexOf('\\[');
    if (dollarIdx === -1) return bracketIdx;
    if (bracketIdx === -1) return dollarIdx;
    return Math.min(dollarIdx, bracketIdx);
  },
  tokenizer(src: string) {
    const dollarMatch = /^[ \t]*\$\$([\s\S]+?)\$\$[ \t]*(?:\n+|$)/.exec(src);
    if (dollarMatch && dollarMatch[1].trim()) {
      return {
        type: 'mathBlock',
        raw: dollarMatch[0],
        text: dollarMatch[1].trim(),
        displayMode: true,
      } as MathToken;
    }
    const bracketMatch = /^[ \t]*\\\[([\s\S]+?)\\\][ \t]*(?:\n+|$)/.exec(src);
    if (bracketMatch && bracketMatch[1].trim()) {
      return {
        type: 'mathBlock',
        raw: bracketMatch[0],
        text: bracketMatch[1].trim(),
        displayMode: true,
      } as MathToken;
    }
    return undefined;
  },
  renderer(token) {
    const t = token as unknown as MathToken;
    return `${renderKatexPlaceholder(t.text, true)}\n`;
  },
};

const mathInlineExtension: TokenizerAndRendererExtension = {
  name: 'mathInline',
  level: 'inline',
  start(src: string) {
    const indices = [
      src.indexOf('$'),
      src.indexOf('\\('),
      src.indexOf('\\['),
    ].filter((i) => i !== -1);
    return indices.length > 0 ? Math.min(...indices) : -1;
  },
  tokenizer(src: string) {
    const displayDollar = /^\$\$([^\n]+?)\$\$/.exec(src);
    if (displayDollar && displayDollar[1].trim()) {
      return {
        type: 'mathInline',
        raw: displayDollar[0],
        text: displayDollar[1].trim(),
        displayMode: true,
      } as MathToken;
    }
    const displayBracket = /^\\\[([\s\S]+?)\\\]/.exec(src);
    if (displayBracket && displayBracket[1].trim()) {
      return {
        type: 'mathInline',
        raw: displayBracket[0],
        text: displayBracket[1].trim(),
        displayMode: true,
      } as MathToken;
    }
    const parenInline = /^\\\(([\s\S]+?)\\\)/.exec(src);
    if (parenInline && parenInline[1].trim()) {
      return {
        type: 'mathInline',
        raw: parenInline[0],
        text: parenInline[1].trim(),
        displayMode: false,
      } as MathToken;
    }
    const dollarInline = /^\$(?!\$|\s)((?:\\.|[^$\\\n])*?(?:\\.|[^$\\\s\n]))\$(?![0-9])/.exec(src);
    if (dollarInline && dollarInline[1].trim()) {
      return {
        type: 'mathInline',
        raw: dollarInline[0],
        text: dollarInline[1],
        displayMode: false,
      } as MathToken;
    }
    return undefined;
  },
  renderer(token) {
    const t = token as unknown as MathToken;
    return renderKatexPlaceholder(t.text, t.displayMode);
  },
};

const markedInstance = new Marked({
  breaks: true,
  gfm: true,
  renderer: customRenderer,
});
markedInstance.use({ extensions: [mathBlockExtension, mathInlineExtension] });

const MarkdownPart = React.memo(({ text }: { text: string }) => {
  const cleanHtml = useMemo(() => {
    const nonce = `k${++parseSequence}`;
    currentParseNonce = nonce;
    activeKatexTokens = [];
    let rawHtml = '';
    let katexTokens: string[] = [];
    try {
      rawHtml = markedInstance.parse(text) as string;
      katexTokens = activeKatexTokens;
    } finally {
      activeKatexTokens = [];
      currentParseNonce = '';
    }

    const sanitized = DOMPurify.sanitize(rawHtml, {
      ADD_TAGS: ['button', 'svg', 'path', 'rect'],
      ADD_ATTR: ['viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'xmlns', 'width', 'height', 'x', 'y', 'rx', 'ry', 'd', 'title', 'type', 'data-katex-id'],
    });

    if (katexTokens.length === 0) {
      return sanitized;
    }

    const placeholderRegex = new RegExp(`<(div|span) data-katex-id="${nonce}-(\\d+)"><\\/\\1>`, 'g');
    return sanitized.replace(placeholderRegex, (_match, _tag, idx) => {
      return katexTokens[Number(idx)] ?? '';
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