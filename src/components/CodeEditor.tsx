import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EditorState, Compartment, StateEffect, StateField } from '@codemirror/state';
import {
  EditorView,
  Decoration,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
  dropCursor,
  rectangularSelection,
  crosshairCursor,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  indentOnInput,
  bracketMatching,
  foldGutter,
  foldKeymap,
  syntaxHighlighting,
  HighlightStyle,
  StreamLanguage,
} from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap, autocompletion } from '@codemirror/autocomplete';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';
import { cpp } from '@codemirror/lang-cpp';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { sql, SQLite } from '@codemirror/lang-sql';
import { lua } from '@codemirror/legacy-modes/mode/lua';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { perl } from '@codemirror/legacy-modes/mode/perl';
import { gas } from '@codemirror/legacy-modes/mode/gas';
import { tags } from '@lezer/highlight';
import type { LanguageId } from '../shared/types';

export interface CodeEditorHandle {
  insertText: (text: string) => void;
}

interface CodeEditorProps {
  value: string;
  language: LanguageId;
  theme: 'dark' | 'light';
  fontSize: number;
  wordWrap: boolean;
  errorLine: number | null;
  onChange: (nextValue: string) => void;
  onRun: () => void;
  onSave?: () => void;
}

const setErrorLineEffect = StateEffect.define<number | null>();

const errorLineField = StateField.define({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    decorations = decorations.map(tr.changes);
    for (const effect of tr.effects) {
      if (effect.is(setErrorLineEffect)) {
        const lineNum = effect.value;
        if (lineNum !== null && lineNum >= 1 && lineNum <= tr.state.doc.lines) {
          const line = tr.state.doc.line(lineNum);
          decorations = Decoration.set([
            Decoration.line({ attributes: { class: 'cm-error-line' } }).range(line.from),
          ]);
        } else {
          decorations = Decoration.none;
        }
      }
    }
    return decorations;
  },
  provide: (f) => EditorView.decorations.from(f),
});

function getLanguageExtension(language: LanguageId) {
  switch (language) {
    case 'python':
      return python();
    case 'javascript':
    case 'canvas':
      return javascript();
    case 'typescript':
      return javascript({ typescript: true });
    case 'jsx':
      return javascript({ jsx: true });
    case 'react':
      return javascript({ jsx: true, typescript: true });
    case 'html':
    case 'svg':
      return html();
    case 'css':
      return css();
    case 'cpp':
    case 'c':
    case 'glsl':
      return cpp();
    case 'sql':
      return sql({ dialect: SQLite });
    case 'lua':
      return StreamLanguage.define(lua);
    case 'bash':
      return StreamLanguage.define(shell);
    case 'perl':
    case 'awk':
      return StreamLanguage.define(perl);
    case 'asm':
      return StreamLanguage.define(gas);
  }
}

const darkHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: '#93c5fd', fontWeight: '500' },
  { tag: [tags.name, tags.deleted, tags.character, tags.macroName], color: '#e2e8f0' },
  { tag: [tags.function(tags.variableName), tags.labelName], color: '#7dd3fc' },
  { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: '#f9a8d4' },
  { tag: [tags.definition(tags.name), tags.separator], color: '#f1f5f9' },
  { tag: [tags.typeName, tags.className, tags.changed, tags.annotation, tags.self, tags.namespace], color: '#fcd34d' },
  { tag: [tags.number, tags.bool, tags.null], color: '#fdba74' },
  { tag: [tags.operator, tags.operatorKeyword, tags.url, tags.escape, tags.regexp], color: '#94a3b8' },
  { tag: [tags.meta, tags.comment], color: '#64748b', fontStyle: 'italic' },
  { tag: tags.string, color: '#86efac' },
  { tag: tags.invalid, color: '#f87171' },
]);

const lightHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: '#1d4ed8', fontWeight: '500' },
  { tag: [tags.name, tags.deleted, tags.character, tags.macroName], color: '#0f172a' },
  { tag: [tags.function(tags.variableName), tags.labelName], color: '#0369a1' },
  { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: '#be185d' },
  { tag: [tags.definition(tags.name), tags.separator], color: '#0f172a' },
  { tag: [tags.typeName, tags.className, tags.changed, tags.annotation, tags.self, tags.namespace], color: '#b45309' },
  { tag: [tags.number, tags.bool, tags.null], color: '#c2410c' },
  { tag: [tags.operator, tags.operatorKeyword, tags.url, tags.escape, tags.regexp], color: '#475569' },
  { tag: [tags.meta, tags.comment], color: '#64748b', fontStyle: 'italic' },
  { tag: tags.string, color: '#15803d' },
  { tag: tags.invalid, color: '#dc2626' },
]);

function buildThemeExtension(theme: 'dark' | 'light', fontSize: number) {
  const isDark = theme === 'dark';
  return [
    EditorView.theme(
      {
        '&': {
          backgroundColor: isDark ? '#0b1120' : '#ffffff',
          color: isDark ? '#e2e8f0' : '#0f172a',
          fontSize: `${fontSize}px`,
        },
        '.cm-content': {
          caretColor: isDark ? '#60a5fa' : '#2563eb',
          padding: '14px 0',
        },
        '.cm-cursor, .cm-dropCursor': {
          borderLeftColor: isDark ? '#60a5fa' : '#2563eb',
          borderLeftWidth: '2px',
        },
        '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
          backgroundColor: isDark ? 'rgba(59, 130, 246, 0.25)' : 'rgba(37, 99, 235, 0.16)',
        },
        '.cm-gutters': {
          backgroundColor: isDark ? '#0b1120' : '#f8fafc',
          color: isDark ? '#475569' : '#94a3b8',
          borderRight: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
          paddingRight: '6px',
          userSelect: 'none',
        },
        '.cm-activeLineGutter': {
          backgroundColor: isDark ? '#111c33' : '#f1f5f9',
          color: isDark ? '#cbd5e1' : '#334155',
        },
        '.cm-activeLine': {
          backgroundColor: isDark ? 'rgba(30, 41, 59, 0.36)' : 'rgba(241, 245, 249, 0.72)',
        },
        '.cm-lineNumbers .cm-gutterElement': {
          paddingLeft: '14px',
          paddingRight: '8px',
          minWidth: '40px',
          fontVariantNumeric: 'tabular-nums',
        },
        '.cm-matchingBracket': {
          backgroundColor: isDark ? 'rgba(96, 165, 250, 0.22)' : 'rgba(37, 99, 235, 0.14)',
          outline: isDark ? '1px solid rgba(96, 165, 250, 0.45)' : '1px solid rgba(37, 99, 235, 0.35)',
        },
        '.cm-panels': {
          backgroundColor: isDark ? '#0f172a' : '#f8fafc',
          color: isDark ? '#e2e8f0' : '#0f172a',
          borderColor: isDark ? '#1e293b' : '#e2e8f0',
        },
        '.cm-searchMatch': {
          backgroundColor: isDark ? 'rgba(250, 204, 21, 0.22)' : 'rgba(250, 204, 21, 0.35)',
        },
        '.cm-tooltip': {
          backgroundColor: isDark ? '#1e293b' : '#ffffff',
          border: isDark ? '1px solid #334155' : '1px solid #cbd5e1',
          color: isDark ? '#f1f5f9' : '#0f172a',
        },
      },
      { dark: isDark },
    ),
    syntaxHighlighting(isDark ? darkHighlightStyle : lightHighlightStyle),
  ];
}

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  {
    value,
    language,
    theme,
    fontSize,
    wordWrap,
    errorLine,
    onChange,
    onRun,
    onSave,
  },
  ref,
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  const onSaveRef = useRef(onSave);

  const languageCompartment = useRef(new Compartment()).current;
  const themeCompartment = useRef(new Compartment()).current;
  const wrapCompartment = useRef(new Compartment()).current;

  onChangeRef.current = onChange;
  onRunRef.current = onRun;
  onSaveRef.current = onSave;

  useImperativeHandle(ref, () => ({
    insertText(text: string) {
      const view = viewRef.current;
      if (!view) return;
      const { from, to } = view.state.selection.main;
      view.dispatch({
        changes: { from, to, insert: text },
        selection: { anchor: from + text.length },
        scrollIntoView: true,
      });
      view.focus();
    },
  }));

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const runKeymap = keymap.of([
      {
        key: 'Mod-Enter',
        run: () => {
          onRunRef.current();
          return true;
        },
      },
      {
        key: 'Mod-s',
        run: () => {
          if (onSaveRef.current) {
            onSaveRef.current();
          }
          return true;
        },
      },
    ]);

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        history(),
        foldGutter(),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        autocompletion(),
        rectangularSelection(),
        crosshairCursor(),
        highlightActiveLine(),
        highlightSelectionMatches(),
        errorLineField,
        runKeymap,
        keymap.of([
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
          ...foldKeymap,
          indentWithTab,
        ]),
        languageCompartment.of(getLanguageExtension(language)),
        themeCompartment.of(buildThemeExtension(theme, fontSize)),
        wrapCompartment.of(wordWrap ? EditorView.lineWrapping : []),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: host,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Mount once; incremental updates flow through compartments below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external document changes (switching files or loading templates)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
        effects: setErrorLineEffect.of(null),
      });
    }
  }, [value]);

  // Update language syntax highlighting
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: languageCompartment.reconfigure(getLanguageExtension(language)),
    });
  }, [language, languageCompartment]);

  // Update theme and font size
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: themeCompartment.reconfigure(buildThemeExtension(theme, fontSize)),
    });
  }, [theme, fontSize, themeCompartment]);

  // Update word wrap
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: wrapCompartment.reconfigure(wordWrap ? EditorView.lineWrapping : []),
    });
  }, [wordWrap, wrapCompartment]);

  // Highlight compiler or runtime error line
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: setErrorLineEffect.of(errorLine),
    });
  }, [errorLine]);

  return (
    <div
      ref={hostRef}
      className="h-full w-full overflow-hidden bg-white dark:bg-[#0b1120]"
      aria-label="Code editor"
    />
  );
});
