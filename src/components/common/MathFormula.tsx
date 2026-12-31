import React, { useMemo } from 'react';
import katex from 'katex';

interface MathFormulaProps {
  expression: string;
  displayMode?: boolean;
  className?: string;
  /** Converts plain-text ASCII math like "F = m * a" into cleaner KaTeX ("\cdot") for display */
  normalizePlainText?: boolean;
}

function normalizeEquation(expr: string, normalizePlainText: boolean): string {
  const trimmed = expr.trim();
  if (!normalizePlainText) return trimmed;
  // Convert standalone multiplication asterisks ("m * a") to \cdot without touching LaTeX commands
  return trimmed.replace(/(\S)\s*\*\s*(\S)/g, '$1 \\cdot $2');
}

export const MathFormula: React.FC<MathFormulaProps> = ({
  expression,
  displayMode = false,
  className = '',
  normalizePlainText = false,
}) => {
  const html = useMemo(() => {
    const cleaned = normalizeEquation(expression, normalizePlainText);
    try {
      return katex.renderToString(cleaned, {
        displayMode,
        throwOnError: false,
        strict: false,
        trust: false,
        output: 'htmlAndMathml',
      });
    } catch {
      return null;
    }
  }, [expression, displayMode, normalizePlainText]);

  if (!html) {
    return (
      <code className={`font-mono text-blue-200 ${className}`}>
        {expression}
      </code>
    );
  }

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
