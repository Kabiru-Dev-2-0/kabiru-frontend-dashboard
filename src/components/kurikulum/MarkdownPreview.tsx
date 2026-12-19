"use client";

import * as React from "react";

/**
 * Renderer Markdown (GFM dasar) murni React tanpa `dangerouslySetInnerHTML`,
 * sehingga 100% aman dari injeksi XSS meski merender input bebas dari guru/admin.
 * Mendukung: heading (# - ####), paragraf, fenced code block, blockquote,
 * list (unordered & ordered), tabel GFM, horizontal rule, serta inline code/bold/italic.
 */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Tokenize: inline code (`...`), bold (**...**), italic (*...*)
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const tokenKey = `${keyPrefix}-tok-${idx++}`;

    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={tokenKey}
          className="rounded border border-[#E2E8F0] bg-[#F4F6F9] px-1.5 py-0.5 font-mono text-[12px] text-[#1C5788]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={tokenKey} className="font-semibold text-[#11181C]">
          {renderInline(token.slice(2, -2), `${tokenKey}-b`)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={tokenKey} className="italic text-[#3A3F48]">
          {token.slice(1, -1)}
        </em>,
      );
    } else {
      nodes.push(token);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

export interface MarkdownPreviewProps {
  content: string;
  className?: string;
}

export function MarkdownPreview({ content, className = "" }: MarkdownPreviewProps) {
  const blocks = React.useMemo(() => {
    const normalized = (content || "").replace(/\r\n/g, "\n");
    if (!normalized.trim()) return [];

    const lines = normalized.split("\n");
    const elements: React.ReactNode[] = [];
    let i = 0;
    let blockKey = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      // 1. Fenced code block (```lang ... ```)
      if (trimmed.startsWith("```")) {
        const lang = trimmed.slice(3).trim();
        const codeLines: string[] = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith("```")) {
          codeLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) i += 1; // skip closing ```

        elements.push(
          <div
            key={`md-code-${blockKey++}`}
            className="overflow-hidden rounded-lg border border-[#242B35] bg-[#11181C]"
          >
            {lang && (
              <div className="border-b border-[#242B35] bg-[#1A212B] px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                {lang}
              </div>
            )}
            <pre className="m-0 overflow-x-auto p-3.5 font-mono text-[12px] leading-relaxed text-[#E6F8F2]">
              <code>{codeLines.join("\n")}</code>
            </pre>
          </div>,
        );
        continue;
      }

      // 2. Horizontal rule (--- or ***)
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        elements.push(<hr key={`md-hr-${blockKey++}`} className="my-3 border-0 border-t border-[#E8E8E8]" />);
        i += 1;
        continue;
      }

      // 3. Headings (# .. ####)
      const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const text = headingMatch[2].trim();
        const key = `md-h-${blockKey++}`;
        if (level === 1) {
          elements.push(
            <h1 key={key} className="font-encode mt-1 border-b border-[#ECEFF4] pb-2 text-lg font-bold text-[#11181C]">
              {renderInline(text, key)}
            </h1>,
          );
        } else if (level === 2) {
          elements.push(
            <h2 key={key} className="font-encode mt-3 text-[15px] font-bold text-[#11181C]">
              {renderInline(text, key)}
            </h2>,
          );
        } else if (level === 3) {
          elements.push(
            <h3 key={key} className="font-encode mt-2 text-sm font-semibold text-[#1C5788]">
              {renderInline(text, key)}
            </h3>,
          );
        } else {
          elements.push(
            <h4 key={key} className="mt-2 text-xs font-semibold uppercase tracking-wide text-[#606876]">
              {renderInline(text, key)}
            </h4>,
          );
        }
        i += 1;
        continue;
      }

      // 4. Blockquote (> ...)
      if (trimmed.startsWith(">")) {
        const quoteLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i += 1;
        }
        const key = `md-bq-${blockKey++}`;
        elements.push(
          <blockquote
            key={key}
            className="m-0 rounded-r-lg border-l-[3px] border-[#277BC0] bg-[#F5F9FD] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#3A3F48]"
          >
            {quoteLines.map((qLine, qIdx) => (
              <p key={`${key}-${qIdx}`} className={qIdx > 0 ? "mt-1.5" : "m-0"}>
                {renderInline(qLine, `${key}-${qIdx}`)}
              </p>
            ))}
          </blockquote>,
        );
        continue;
      }

      // 5. GFM Table
      if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
        const headers = splitTableRow(lines[i]);
        i += 2; // skip header & separator
        const rows: string[][] = [];
        while (i < lines.length && lines[i].trim().includes("|") && !lines[i].trim().startsWith("```")) {
          rows.push(splitTableRow(lines[i]));
          i += 1;
        }
        const key = `md-tbl-${blockKey++}`;
        elements.push(
          <div key={key} className="overflow-x-auto rounded-lg border border-[#E8E8E8]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E8E8] bg-[#F7F9FB]">
                  {headers.map((h, hIdx) => (
                    <th key={`${key}-th-${hIdx}`} className="px-3 py-2 font-semibold text-[#11181C]">
                      {renderInline(h, `${key}-th-${hIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5] bg-white">
                {rows.map((row, rIdx) => (
                  <tr key={`${key}-tr-${rIdx}`}>
                    {headers.map((_, cIdx) => (
                      <td key={`${key}-td-${rIdx}-${cIdx}`} className="px-3 py-2 text-[#3A3F48]">
                        {renderInline(row[cIdx] ?? "", `${key}-td-${rIdx}-${cIdx}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
        continue;
      }

      // 6. Unordered list (- / *)
      if (/^[-*+]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
          i += 1;
        }
        const key = `md-ul-${blockKey++}`;
        elements.push(
          <ul key={key} className="m-0 list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#3A3F48]">
            {items.map((item, idx) => (
              <li key={`${key}-${idx}`}>{renderInline(item, `${key}-${idx}`)}</li>
            ))}
          </ul>,
        );
        continue;
      }

      // 7. Ordered list (1. 2. ...)
      if (/^\d+\.\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
          i += 1;
        }
        const key = `md-ol-${blockKey++}`;
        elements.push(
          <ol key={key} className="m-0 list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#3A3F48]">
            {items.map((item, idx) => (
              <li key={`${key}-${idx}`}>{renderInline(item, `${key}-${idx}`)}</li>
            ))}
          </ol>,
        );
        continue;
      }

      // 8. Paragraph (collect contiguous plain lines)
      const paraLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() !== "" &&
        !lines[i].trim().startsWith("```") &&
        !/^(#{1,4})\s+/.test(lines[i].trim()) &&
        !lines[i].trim().startsWith(">") &&
        !/^[-*+]\s+/.test(lines[i].trim()) &&
        !/^\d+\.\s+/.test(lines[i].trim()) &&
        !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim()) &&
        !(lines[i].trim().includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        paraLines.push(lines[i].trim());
        i += 1;
      }

      if (paraLines.length > 0) {
        const key = `md-p-${blockKey++}`;
        elements.push(
          <p key={key} className="m-0 text-[13px] leading-relaxed text-[#3A3F48]">
            {renderInline(paraLines.join(" "), key)}
          </p>,
        );
      } else {
        i += 1;
      }
    }

    return elements;
  }, [content]);

  if (blocks.length === 0) {
    return (
      <div className={`rounded-lg border border-dashed border-[#D5DBE3] bg-[#FAFCFF] p-6 text-center text-xs text-[#888E9B] ${className}`}>
        Belum ada konten Markdown untuk ditampilkan.
      </div>
    );
  }

  return <div className={`space-y-3 ${className}`}>{blocks}</div>;
}
