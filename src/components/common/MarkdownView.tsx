import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { MathFormula } from './MathFormula';

interface MarkdownViewProps {
  content: string;
  className?: string;
}

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^(https?:\/\/|mailto:)/i.test(trimmed);
}

export const MarkdownView: React.FC<MarkdownViewProps> = ({ content, className = '' }) => {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const copyCode = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  // Inline formatting helper: code, inline math ($...$ or \(...\)), bold, italic, links
  const renderInlineFormatting = (text: string): React.ReactNode => {
    const pattern =
      /(`[^`\n]+`|\\\([\s\S]+?\\\)|\$(?!\s)[^$\n]+?(?<!\s)\$|\*\*[^*\n]+?\*\*|\*(?!\s)[^*\n]+?(?<!\s)\*|\[[^\]\n]+\]\([^)\s]+\))/g;
    const parts = text.split(pattern);

    return parts.map((part, index) => {
      if (!part) return null;

      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return (
          <code
            key={index}
            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800/90 text-blue-700 dark:text-blue-300 font-mono text-[0.88em] border border-slate-200 dark:border-slate-700/60"
          >
            {part.slice(1, -1)}
          </code>
        );
      }

      if (part.startsWith('\\(') && part.endsWith('\\)') && part.length > 4) {
        return (
          <MathFormula
            key={index}
            expression={part.slice(2, -2)}
            displayMode={false}
            className="inline-block align-baseline mx-0.5"
          />
        );
      }

      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        const inner = part.slice(1, -1);
        // Avoid turning currency amounts like "$15,000" into math
        if (/^\d[\d.,]*$/.test(inner) && !text.includes('$$')) {
          return part;
        }
        return (
          <MathFormula
            key={index}
            expression={inner}
            displayMode={false}
            className="inline-block align-baseline mx-0.5"
          />
        );
      }

      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={index} className="font-semibold text-slate-900 dark:text-slate-100">
            {renderInlineFormatting(part.slice(2, -2))}
          </strong>
        );
      }

      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return (
          <em key={index} className="italic text-slate-800 dark:text-slate-200">
            {renderInlineFormatting(part.slice(1, -1))}
          </em>
        );
      }

      const linkMatch = part.match(/^\[([^\]\n]+)\]\(([^)\s]+)\)$/);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        if (isSafeUrl(href)) {
          return (
            <a
              key={index}
              href={href}
              target="_blank"
              rel="noreferrer noopener"
              className="text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 underline decoration-blue-500/40 underline-offset-2"
            >
              {label}
            </a>
          );
        }
        return label;
      }

      return part;
    });
  };

  const renderMathBlock = (expr: string, key: string, indented = false) => (
    <div
      key={key}
      className={`my-3.5 px-4 py-3.5 rounded-lg bg-blue-50/60 dark:bg-slate-900/70 border border-blue-200/80 dark:border-slate-800/90 text-center overflow-x-auto ${
        indented ? 'ml-4' : ''
      }`}
    >
      <MathFormula expression={expr} displayMode={true} />
    </div>
  );

  const renderBlocks = () => {
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    const blocks: React.ReactNode[] = [];
    let inCodeBlock = false;
    let codeLanguage = '';
    let codeBuffer: string[] = [];
    let codeBlockCount = 0;

    let inMathBlock = false;
    let mathDelimiter: '$$' | '\\]' = '$$';
    let mathBuffer: string[] = [];
    let mathIndented = false;

    let listBuffer: string[] = [];
    let listType: 'ul' | 'ol' = 'ul';

    const flushList = () => {
      if (listBuffer.length === 0) return;
      const items = listBuffer.map((item, idx) => (
        <li key={idx} className="leading-relaxed pl-1">
          {renderInlineFormatting(item)}
        </li>
      ));
      if (listType === 'ol') {
        blocks.push(
          <ol
            key={`list-${blocks.length}`}
            className="list-decimal list-outside ml-5 space-y-1.5 my-3 text-sm md:text-[15px] text-slate-700 dark:text-slate-300"
          >
            {items}
          </ol>
        );
      } else {
        blocks.push(
          <ul
            key={`list-${blocks.length}`}
            className="list-disc list-outside ml-5 space-y-1.5 my-3 text-sm md:text-[15px] text-slate-700 dark:text-slate-300"
          >
            {items}
          </ul>
        );
      }
      listBuffer = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();
      const isIndented = rawLine.length - rawLine.trimStart().length >= 2;

      // Inside fenced code block
      if (inCodeBlock) {
        if (trimmed.startsWith('```')) {
          const codeText = codeBuffer.join('\n');
          const idx = codeBlockCount++;
          blocks.push(
            <div
              key={`code-${blocks.length}`}
              className="relative my-4 rounded-lg bg-slate-100 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 overflow-hidden font-mono text-xs"
            >
              <div className="flex items-center justify-between px-4 py-2 bg-slate-200/70 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                <span className="font-mono text-[11px] uppercase tracking-wider">{codeLanguage || 'code'}</span>
                <button
                  onClick={() => copyCode(codeText, idx)}
                  className="flex items-center gap-1.5 px-2 py-1 rounded text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-300/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Salin kode"
                >
                  {copiedIndex === idx ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span className="text-[11px]">{copiedIndex === idx ? 'Tersalin' : 'Salin'}</span>
                </button>
              </div>
              <pre className="p-4 overflow-x-auto text-slate-800 dark:text-slate-200 leading-relaxed">
                <code>{codeText}</code>
              </pre>
            </div>
          );
          codeBuffer = [];
          inCodeBlock = false;
        } else {
          codeBuffer.push(rawLine);
        }
        continue;
      }

      // Inside multi-line math block
      if (inMathBlock) {
        if (trimmed.endsWith(mathDelimiter)) {
          const before = trimmed.slice(0, trimmed.length - mathDelimiter.length).trim();
          if (before) mathBuffer.push(before);
          blocks.push(renderMathBlock(mathBuffer.join('\n'), `math-${blocks.length}`, mathIndented));
          mathBuffer = [];
          inMathBlock = false;
        } else {
          mathBuffer.push(trimmed);
        }
        continue;
      }

      // Start fenced code block
      if (trimmed.startsWith('```')) {
        flushList();
        inCodeBlock = true;
        codeLanguage = trimmed.replace('```', '').trim();
        continue;
      }

      // Single-line display math: $$ ... $$ (supports leading indentation inside lists!)
      if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) {
        flushList();
        const mathExpr = trimmed.slice(2, -2).trim();
        blocks.push(renderMathBlock(mathExpr, `math-${blocks.length}`, isIndented));
        continue;
      }

      // Multi-line display math start: $$
      if (trimmed.startsWith('$$')) {
        flushList();
        inMathBlock = true;
        mathDelimiter = '$$';
        mathIndented = isIndented;
        const after = trimmed.slice(2).trim();
        if (after) mathBuffer.push(after);
        continue;
      }

      // Single-line \[ ... \] display math
      if (trimmed.startsWith('\\[') && trimmed.endsWith('\\]') && trimmed.length > 4) {
        flushList();
        blocks.push(renderMathBlock(trimmed.slice(2, -2).trim(), `math-${blocks.length}`, isIndented));
        continue;
      }

      // Multi-line \[ ... \] start
      if (trimmed.startsWith('\\[')) {
        flushList();
        inMathBlock = true;
        mathDelimiter = '\\]';
        mathIndented = isIndented;
        const after = trimmed.slice(2).trim();
        if (after) mathBuffer.push(after);
        continue;
      }

      // Markdown table detection
      if (
        trimmed.startsWith('|') &&
        trimmed.endsWith('|') &&
        i + 1 < lines.length &&
        /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())
      ) {
        flushList();
        const parseRow = (rowLine: string) =>
          rowLine
            .trim()
            .slice(1, -1)
            .split('|')
            .map((cell) => cell.trim());

        const headers = parseRow(rawLine);
        const rows: string[][] = [];
        i += 2; // skip separator row
        while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        i -= 1;

        blocks.push(
          <div key={`table-${blocks.length}`} className="my-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                <tr>
                  {headers.map((h, idx) => (
                    <th key={idx} className="px-3.5 py-2.5 whitespace-nowrap">
                      {renderInlineFormatting(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 bg-white dark:bg-slate-950/40 text-slate-700 dark:text-slate-300">
                {rows.map((r, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                    {r.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3.5 py-2.5">
                        {renderInlineFormatting(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }

      // Headings
      if (trimmed.startsWith('#### ')) {
        flushList();
        blocks.push(
          <h4 key={`h4-${blocks.length}`} className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-4 mb-1.5">
            {renderInlineFormatting(trimmed.slice(5))}
          </h4>
        );
        continue;
      }
      if (trimmed.startsWith('### ')) {
        flushList();
        blocks.push(
          <h3 key={`h3-${blocks.length}`} className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-5 mb-2">
            {renderInlineFormatting(trimmed.slice(4))}
          </h3>
        );
        continue;
      }
      if (trimmed.startsWith('## ')) {
        flushList();
        blocks.push(
          <h2 key={`h2-${blocks.length}`} className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white mt-6 mb-2.5 pb-1.5 border-b border-slate-200 dark:border-slate-800/60">
            {renderInlineFormatting(trimmed.slice(3))}
          </h2>
        );
        continue;
      }
      if (trimmed.startsWith('# ')) {
        flushList();
        blocks.push(
          <h1 key={`h1-${blocks.length}`} className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-5 mb-3">
            {renderInlineFormatting(trimmed.slice(2))}
          </h1>
        );
        continue;
      }

      // Horizontal rule
      if (trimmed === '---' || trimmed === '***') {
        flushList();
        blocks.push(<hr key={`hr-${blocks.length}`} className="border-t border-slate-200 dark:border-slate-800/80 my-5" />);
        continue;
      }

      // Blockquote (subtle surface + all-around hairline border)
      if (trimmed.startsWith('> ')) {
        flushList();
        blocks.push(
          <div
            key={`quote-${blocks.length}`}
            className="px-4 py-3 my-3 rounded-lg bg-slate-100/80 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-sm leading-relaxed"
          >
            {renderInlineFormatting(trimmed.slice(2))}
          </div>
        );
        continue;
      }

      // Unordered list
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        if (listBuffer.length > 0 && listType !== 'ul') flushList();
        listType = 'ul';
        listBuffer.push(trimmed.slice(2));
        continue;
      }

      // Ordered list
      const olMatch = trimmed.match(/^\d+\.\s+(.*)/);
      if (olMatch) {
        if (listBuffer.length > 0 && listType !== 'ol') flushList();
        listType = 'ol';
        listBuffer.push(olMatch[1]);
        continue;
      }

      // Paragraph / blank line
      flushList();
      if (!trimmed) continue;

      blocks.push(
        <p key={`p-${blocks.length}`} className="my-2.5 text-slate-700 dark:text-slate-300 leading-relaxed text-sm md:text-[15px]">
          {renderInlineFormatting(trimmed)}
        </p>
      );
    }

    // Flush unclosed buffers cleanly
    if (inMathBlock && mathBuffer.length > 0) {
      blocks.push(renderMathBlock(mathBuffer.join('\n'), `math-end`, mathIndented));
    }
    flushList();
    return blocks;
  };

  return <div className={`font-sans ${className}`}>{renderBlocks()}</div>;
};
