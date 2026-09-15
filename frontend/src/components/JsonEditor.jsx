import { useEffect, useRef } from 'react';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { json } from '@codemirror/lang-json';
import { oneDark } from '@codemirror/theme-one-dark';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { bracketMatching, foldGutter, foldKeymap } from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';

export default function JsonEditor({ value, onChange, readOnly = false, minHeight = '300px' }) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current) return;

    // Clean up any existing editor (handles StrictMode double-mount)
    if (viewRef.current) {
      viewRef.current.destroy();
      viewRef.current = null;
    }

    const extensions = [
      lineNumbers(),
      history(),
      bracketMatching(),
      closeBrackets(),
      foldGutter(),
      json(),
      oneDark,
      EditorView.theme({
        '&': { minHeight, backgroundColor: '#0a0a0f', borderRadius: '12px', border: '1px solid #1f2937' },
        '.cm-content': { fontFamily: 'ui-monospace, monospace', fontSize: '13px', padding: '12px 0' },
        '.cm-gutters': { backgroundColor: '#0a0a0f', borderRight: '1px solid #1f2937', borderRadius: '12px 0 0 12px' },
        '.cm-activeLine': { backgroundColor: '#1f293740' },
        '&.cm-focused': { outline: '2px solid #7c3aed' },
      }),
      keymap.of([
        ...defaultKeymap,
        ...historyKeymap,
        ...foldKeymap,
        ...closeBracketsKeymap,
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && onChangeRef.current) {
          onChangeRef.current(update.state.doc.toString());
        }
      }),
    ];

    if (readOnly) {
      extensions.push(EditorState.readOnly.of(true));
    }

    const view = new EditorView({
      state: EditorState.create({
        doc: value || '',
        extensions,
      }),
      parent: containerRef.current,
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external value changes into the editor
  useEffect(() => {
    const view = viewRef.current;
    if (!view || value === undefined) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  return <div ref={containerRef} />;
}
