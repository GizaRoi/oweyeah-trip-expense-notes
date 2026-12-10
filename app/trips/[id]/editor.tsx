"use client";
// The notepad: CodeMirror bound to the trip's Y.Text. Comments are grey; each entry gets a chip with how it was read.
import { defaultKeymap } from "@codemirror/commands";
import { EditorState, StateField } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, WidgetType, keymap, placeholder, type DecorationSet } from "@codemirror/view";
import { useEffect, useRef, type RefObject } from "react";
import { yCollab, yUndoManagerKeymap } from "y-codemirror.next";
import type { Awareness } from "y-protocols/awareness";
import type * as Y from "yjs";
import { chip } from "@/lib/chip";
import { closestName, typoEdits } from "@/lib/members";
import { comments, paidTypo, parseNotes, type Entry, type Member } from "@/lib/parse";

/** What the buttons on a `?` chip do; a ref, so new handlers don't rebuild the editor. */
export type ChipActions = RefObject<{ fix: (e: Entry) => void; add: (name: string) => void }>;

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

/** A question under a line, with a button that turns the line into a note (`# `). */
class NoteWarn extends WidgetType {
  constructor(readonly text: string) {
    super();
  }
  eq(o: NoteWarn) {
    return o.text === this.text;
  }
  toDOM(view: EditorView) {
    const d = document.createElement("div");
    d.className = "cm-chip cm-chip-warn";
    d.textContent = this.text + " ";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cm-chip-action";
    b.textContent = "It's a note";
    b.onmousedown = (e) => e.preventDefault(); // keep the keyboard where it is
    b.onclick = () => {
      const line = view.state.doc.lineAt(view.posAtDOM(d));
      view.dispatch({ changes: { from: line.from, insert: "# " }, userEvent: "input" });
    };
    d.append(b);
    return d;
  }
}

/** A `?` chip with what can be done about it: Fix (the form), and for an unknown name, Add or Typo of. */
class ErrorChip extends WidgetType {
  constructor(
    readonly text: string,
    readonly unknown: string | undefined,
    readonly typo: string | null,
    readonly members: Member[],
    readonly actions: ChipActions,
  ) {
    super();
  }
  eq(o: ErrorChip) {
    return o.text === this.text && o.unknown === this.unknown && o.typo === this.typo;
  }
  toDOM(view: EditorView) {
    const d = document.createElement("div");
    d.className = "cm-chip cm-chip-warn";
    d.textContent = this.text + " ";
    // The entry this chip belongs to, found again at tap time (the text may have changed since it was drawn).
    const entry = () => {
      const n = view.state.doc.lineAt(view.posAtDOM(d)).number - 1;
      return parseNotes(view.state.doc.toString(), this.members).find((e) => e.to === n && e.type === "error");
    };
    const button = (label: string, act: () => void) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cm-chip-action";
      b.textContent = label;
      b.onmousedown = (e) => e.preventDefault(); // keep the keyboard where it is
      b.onclick = act;
      d.append(b, " ");
    };
    if (this.unknown) {
      const name = this.unknown;
      if (this.typo) {
        const to = this.typo;
        button(`It's ${to}`, () => {
          const e = entry();
          if (e) view.dispatch({ changes: typoEdits(view.state.doc.toString(), e, name, to), userEvent: "input" });
        });
      }
      button(`Add ${name}`, () => this.actions.current.add(name));
    }
    button("Fix", () => {
      const e = entry();
      if (e) this.actions.current.fix(e);
    });
    return d;
  }
}

const grey = Decoration.mark({ class: "cm-comment" });

function decorate(state: EditorState, members: Member[], actions: ChipActions): DecorationSet {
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
    if (e.type === "note" && e.warn) out.push(Decoration.widget({ widget: new NoteWarn(e.warn), block: true, side: 1 }).range(at));
    if (e.type === "error") {
      const typo = e.unknown ? closestName(e.unknown, members) : null;
      out.push(Decoration.widget({ widget: new ErrorChip(text!, e.unknown, typo, members, actions), block: true, side: 1 }).range(at));
    } else if (text) out.push(Decoration.widget({ widget: new Chip(text, false), block: true, side: 1 }).range(at));
  }
  return Decoration.set(
    out.filter((d) => d.from < d.to || d.value.spec.widget),
    true,
  );
}

/** `(` adds its `)`, typing `)` steps over it, and a misspelled "paid" after the payers is fixed when the word ends. */
const typingHelp = (members: Member[]) =>
  EditorView.inputHandler.of((view, from, to, text) => {
    const doc = view.state.doc;
    if (text === "(" && from === to) {
      view.dispatch({ changes: { from, insert: "()" }, selection: { anchor: from + 1 }, userEvent: "input.type" });
      return true;
    }
    if (text === ")" && from === to && doc.sliceString(from, from + 1) === ")") {
      view.dispatch({ selection: { anchor: from + 1 } });
      return true;
    }
    if (/^[\s,.;]$/.test(text) && from === to) {
      const line = doc.lineAt(from);
      const at = paidTypo(line.text.slice(0, from - line.from), members);
      if (at === null) return false;
      const insert = "paid" + text;
      view.dispatch({
        changes: { from: line.from + at, to, insert },
        selection: { anchor: line.from + at + insert.length },
        userEvent: "input.type",
      });
      return true;
    }
    return false;
  });

// Other people's name tags sit above their cursor, inside the scrolling box, so near an edge they'd be cut off.
// After every change or scroll: slide each tag sideways to fit, and put it under the cursor if there's no room above.
const keepTagsInside = ViewPlugin.fromClass(
  class {
    constructor(readonly view: EditorView) {
      this.fit();
    }
    update() {
      this.fit();
    }
    fit() {
      const view = this.view;
      view.requestMeasure({
        read: () => {
          const box = view.scrollDOM.getBoundingClientRect();
          return [...view.contentDOM.querySelectorAll<HTMLElement>(".cm-ySelectionInfo")].map((tag) => {
            const caret = tag.parentElement!.getBoundingClientRect();
            const left = caret.left - 2; // the tag starts at the caret line
            const pad = 4;
            const dx = Math.max(box.left + pad - left, Math.min(0, box.right - pad - (left + tag.offsetWidth)));
            return { tag, dx, below: caret.top - tag.offsetHeight < box.top };
          });
        },
        write: (tags) => {
          for (const { tag, dx, below } of tags) {
            tag.style.transform = dx ? `translateX(${dx}px)` : "";
            tag.classList.toggle("cm-ySelectionInfo-below", below);
          }
        },
      });
    }
  },
  { eventHandlers: { scroll() { this.fit(); } } },
);

type Props = { text: Y.Text; awareness: Awareness; members: Member[]; viewRef: RefObject<EditorView | null>; actions: ChipActions };

export function Editor({ text, awareness, members, viewRef, actions }: Props) {
  const parent = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const field = StateField.define<DecorationSet>({
      create: (s) => decorate(s, members, actions),
      update: (d, tr) => (tr.docChanged ? decorate(tr.state, members, actions) : d),
      provide: (f) => EditorView.decorations.from(f),
    });
    const v = new EditorView({
      parent: parent.current!,
      state: EditorState.create({
        doc: text.toString(),
        extensions: [
          keymap.of([...yUndoManagerKeymap, ...defaultKeymap]),
          yCollab(text, awareness), // also draws the others' cursors with their names
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ "aria-label": "Notes", autocapitalize: "none", autocorrect: "off", spellcheck: "false" }),
          placeholder("roi paid grab 600"),
          field,
          typingHelp(members),
          keepTagsInside,
        ],
      }),
    });
    viewRef.current = v;
    return () => {
      viewRef.current = null;
      v.destroy();
    };
  }, [text, awareness, members, viewRef, actions]);

  return <div ref={parent} className="h-full" />;
}
