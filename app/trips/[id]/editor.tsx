"use client";
// The notepad: CodeMirror bound to the trip's Y.Text. Comments are grey; each entry gets a chip with how it was read.
import { defaultKeymap } from "@codemirror/commands";
import { EditorState, StateField } from "@codemirror/state";
import { Decoration, EditorView, WidgetType, keymap, placeholder, type DecorationSet } from "@codemirror/view";
import { useEffect, useRef, type RefObject } from "react";
import { yCollab, yUndoManagerKeymap } from "y-codemirror.next";
import type * as Y from "yjs";
import { chip } from "@/lib/chip";
import { comments, parseNotes, type Member } from "@/lib/parse";

class Chip extends WidgetType {
  constructor(
    readonly text: string,
    readonly warn: boolean,
  ) {
    super();
  }
  eq(o: Chip) {
    return o.text === this.text && o.warn === this.warn;
  }
  toDOM() {
    const d = document.createElement("div");
    d.className = this.warn ? "cm-chip cm-chip-warn" : "cm-chip";
    d.textContent = this.text;
    return d;
  }
}

const grey = Decoration.mark({ class: "cm-comment" });

function decorate(state: EditorState, members: Member[]): DecorationSet {
  const doc = state.doc;
  const out = [];
  for (let n = 1; n <= doc.lines; n++) {
    const line = doc.line(n);
    if (line.text.trimStart().startsWith("#")) out.push(grey.range(line.from, line.to));
    else for (const [a, b] of comments(line.text)) out.push(grey.range(line.from + a, line.from + b));
  }
  for (const e of parseNotes(doc.toString(), members)) {
    const text = chip(e, members.length);
    const at = doc.line(e.to + 1).to;
    if (text) out.push(Decoration.widget({ widget: new Chip(text, e.type === "error"), block: true, side: 1 }).range(at));
  }
  return Decoration.set(
    out.filter((d) => d.from < d.to || d.value.spec.widget),
    true,
  );
}

export function Editor({ text, members, viewRef }: { text: Y.Text; members: Member[]; viewRef: RefObject<EditorView | null> }) {
  const parent = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const field = StateField.define<DecorationSet>({
      create: (s) => decorate(s, members),
      update: (d, tr) => (tr.docChanged ? decorate(tr.state, members) : d),
      provide: (f) => EditorView.decorations.from(f),
    });
    const v = new EditorView({
      parent: parent.current!,
      state: EditorState.create({
        doc: text.toString(),
        extensions: [
          keymap.of([...yUndoManagerKeymap, ...defaultKeymap]),
          yCollab(text, null),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ "aria-label": "Notes", autocapitalize: "none", autocorrect: "off", spellcheck: "false" }),
          placeholder("roi paid grab 600"),
          field,
        ],
      }),
    });
    viewRef.current = v;
    return () => {
      viewRef.current = null;
      v.destroy();
    };
  }, [text, members, viewRef]);

  return <div ref={parent} className="h-full" />;
}
