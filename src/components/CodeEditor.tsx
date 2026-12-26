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
  indentUnit,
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
import { perl } from '@codemirror/legacy-modes/mode/perl';
import { tags } from '@lezer/highlight';
import type { LanguageId } from '../shared/types';

export interface CodeEditorHandle {
  insertText: (text: string) => void;
  focus: () => void;
}

interface CodeEditorProps {
  value: string;
  language: LanguageId;
  theme: 'dark' | 'light';
  fontSize: number;
  tabSize?: 2 | 4;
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
    case 'glsl':
      return cpp();
    case 'sql':
      return sql({ dialect: SQLite });
    case 'lua':
      return StreamLanguage.define(lua);
    case 'perl':
    case 'awk':
      return StreamLanguage.define(perl);
  }
}

const darkHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: '#ff7b72', fontWeight: '500' },
  { tag: [tags.name, tags.deleted, tags.character, tags.macroName], color: '#f0f6fc' },
  { tag: [tags.function(tags.variableName), tags.labelName], color: '#d2a8ff' },
  { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: '#79c0ff' },
  { tag: [tags.definition(tags.name), tags.separator], color: '#f0f6fc' },
  { tag: [tags.typeName, tags.className, tags.changed, tags.annotation, tags.self, tags.namespace], color: '#ffa657' },
  { tag: [tags.number, tags.bool, tags.null], color: '#79c0ff' },
  { tag: [tags.operator, tags.operatorKeyword, tags.url, tags.escape, tags.regexp], color: '#79c0ff' },
  { tag: [tags.meta, tags.comment], color: '#8b949e', fontStyle: 'italic' },
  { tag: tags.string, color: '#a5d6ff' },
  { tag: tags.tagName, color: '#7ee787' },
  { tag: tags.attributeName, color: '#79c0ff' },
  { tag: tags.invalid, color: '#f85149' },
]);

const lightHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: '#cf222e', fontWeight: '500' },
  { tag: [tags.name, tags.deleted, tags.character, tags.macroName], color: '#1f2328' },
  { tag: [tags.function(tags.variableName), tags.labelName], color: '#8250df' },
  { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: '#0550ae' },
  { tag: [tags.definition(tags.name), tags.separator], color: '#1f2328' },
  { tag: [tags.typeName, tags.className, tags.changed, tags.annotation, tags.self, tags.namespace], color: '#953800' },
  { tag: [tags.number, tags.bool, tags.null], color: '#0550ae' },
  { tag: [tags.operator, tags.operatorKeyword, tags.url, tags.escape, tags.regexp], color: '#0550ae' },
  { tag: [tags.meta, tags.comment], color: '#656d76', fontStyle: 'italic' },
  { tag: tags.string, color: '#0a3069' },
  { tag: tags.tagName, color: '#116329' },
  { tag: tags.attributeName, color: '#0550ae' },
  { tag: tags.invalid, color: '#cf222e' },
]);

function buildThemeExtension(theme: 'dark' | 'light', fontSize: number) {
  const isDark = theme === 'dark';
  const clampedSize = Math.max(14, Math.min(18, fontSize));
  return [
    EditorView.theme(
      {
        '&': {
          backgroundColor: isDark ? '#0D1117' : '#FFFFFF',
          color: isDark ? '#F0F6FC' : '#1F2328',
          fontSize: `${clampedSize}px`,
          fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        },
        '.cm-scroller': {
          fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
          lineHeight: '1.5',
        },
        '.cm-content': {
          caretColor: '#2F81F7',
          // Generous bottom scroll padding so the final lines are never covered by the quick-symbol bar
          padding: '12px 12px 112px 0',
        },
        '.cm-line': {
          paddingLeft: '8px',
        },
        '.cm-cursor, .cm-dropCursor': {
          borderLeftColor: '#2F81F7',
          borderLeftWidth: '2px',
        },
        '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
          backgroundColor: isDark ? 'rgba(47, 129, 247, 0.28)' : 'rgba(47, 129, 247, 0.18)',
        },
        '.cm-gutters': {
          backgroundColor: isDark ? '#0D1117' : '#F6F8FA',
          color: isDark ? '#484F58' : '#656D76',
          borderRight: isDark ? '1px solid #30363D' : '1px solid #D0D7DE',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        },
        '.cm-activeLineGutter': {
          backgroundColor: isDark ? 'rgba(56, 139, 253, 0.1)' : 'rgba(47, 129, 247, 0.08)',
          color: isDark ? '#F0F6FC' : '#1F2328',
          fontWeight: '600',
        },
        '.cm-activeLine': {
          backgroundColor: isDark ? 'rgba(56, 139, 253, 0.1)' : 'rgba(47, 129, 247, 0.07)',
        },
        '.cm-lineNumbers .cm-gutterElement': {
          paddingLeft: '8px',
          paddingRight: '8px',
          minWidth: '40px',
          textAlign: 'right',
          fontVariantNumeric: 'tabular-nums',
        },
        '.cm-foldGutter .cm-gutterElement': {
          paddingLeft: '2px',
          paddingRight: '4px',
        },
        '.cm-matchingBracket': {
          backgroundColor: isDark ? 'rgba(47, 129, 247, 0.25)' : 'rgba(47, 129, 247, 0.16)',
          outline: isDark ? '1px solid rgba(47, 129, 247, 0.5)' : '1px solid rgba(47, 129, 247, 0.4)',
        },
        '.cm-panels': {
          backgroundColor: isDark ? '#161B22' : '#F6F8FA',
          color: isDark ? '#F0F6FC' : '#1F2328',
          borderColor: isDark ? '#30363D' : '#D0D7DE',
        },
        '.cm-searchMatch': {
          backgroundColor: isDark ? 'rgba(210, 153, 34, 0.28)' : 'rgba(210, 153, 34, 0.35)',
        },
        '.cm-tooltip': {
          backgroundColor: isDark ? '#21262D' : '#FFFFFF',
          border: isDark ? '1px solid #30363D' : '1px solid #D0D7DE',
          color: isDark ? '#F0F6FC' : '#1F2328',
          borderRadius: '8px',
        },
      },
      { dark: isDark },
    ),
    syntaxHighlighting(isDark ? darkHighlightStyle : lightHighlightStyle),
  ];
}

function buildIndentExtension(tabSize: 2 | 4) {
  return [EditorState.tabSize.of(tabSize), indentUnit.of(' '.repeat(tabSize))];
}

export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  {
    value,
    language,
    theme,
    fontSize,
    tabSize = 2,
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
  const indentCompartment = useRef(new Compartment()).current;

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
      if (!view.hasFocus) {
        view.focus();
      }
    },
    focus() {
      viewRef.current?.focus();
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
        indentCompartment.of(buildIndentExtension(tabSize)),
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

  // Update tab size
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: indentCompartment.reconfigure(buildIndentExtension(tabSize)),
    });
  }, [tabSize, indentCompartment]);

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
      className="h-full w-full overflow-hidden bg-[#FFFFFF] dark:bg-[#0D1117]"
      aria-label="Code editor"
    />
  );
});
