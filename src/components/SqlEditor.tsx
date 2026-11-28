import React, { useRef } from 'react';
import Editor, { OnMount } from '@monaco-editor/react';
import type * as monacoType from 'monaco-editor';

interface SqlEditorProps {
  value: string;
  theme: 'dark' | 'light';
  onChange: (value: string) => void;
  onRunQuery: (selectionOnly: boolean) => void;
  onCursorChange: (line: number, column: number) => void;
}

const SQL_KEYWORDS = [
  'SELECT', 'FROM', 'WHERE', 'ORDER BY', 'GROUP BY', 'HAVING', 'LIMIT', 'OFFSET',
  'JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'ON', 'AS', 'AND', 'OR', 'NOT',
  'IN', 'IS NULL', 'IS NOT NULL', 'TRUE', 'FALSE', 'DISTINCT', 'CASE', 'WHEN',
  'THEN', 'ELSE', 'END', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM',
  'CREATE TABLE', 'ALTER TABLE', 'DROP TABLE', 'EXPLAIN ANALYZE', 'COUNT', 'SUM',
  'AVG', 'MIN', 'MAX', 'COALESCE', 'NOW'
];

export const SqlEditor: React.FC<SqlEditorProps> = ({
  value,
  theme,
  onChange,
  onRunQuery,
  onCursorChange
}) => {
  const editorRef = useRef<monacoType.editor.IStandaloneCodeEditor | null>(null);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;

    monaco.languages.registerCompletionItemProvider('sql', {
      provideCompletionItems: (model, position) => {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn
        };
        return {
          suggestions: SQL_KEYWORDS.map((kw) => ({
            label: kw,
            kind: monaco.languages.CompletionItemKind.Keyword,
            insertText: kw,
            range
          }))
        };
      }
    });

    editor.onDidChangeCursorPosition((e) => {
      onCursorChange(e.position.lineNumber, e.position.column);
    });

    // Ctrl+Enter -> Run full query
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      onRunQuery(false);
    });

    // Ctrl+Shift+Enter -> Run selected SQL
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter,
      () => {
        const selection = editor.getSelection();
        const selected = selection && !selection.isEmpty()
          ? editor.getModel()?.getValueInRange(selection)
          : '';
        if (selected) {
          onRunQuery(true);
        } else {
          onRunQuery(false);
        }
      }
    );
  };

  return (
    <div className="w-full h-full bg-ide-bg">
      <Editor
        height="100%"
        defaultLanguage="sql"
        value={value}
        theme={theme === 'dark' ? 'vs-dark' : 'vs'}
        onChange={(val) => onChange(val ?? '')}
        onMount={handleMount}
        options={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 13,
          tabSize: 2,
          wordWrap: 'on',
          minimap: { enabled: false },
          automaticLayout: true,
          scrollBeyondLastLine: false,
          renderLineHighlight: 'all',
          padding: { top: 12, bottom: 12 },
          smoothScrolling: true
        }}
      />
    </div>
  );
};