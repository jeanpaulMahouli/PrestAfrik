"use client";

import { useEffect, useId, useRef, useState, type ClipboardEvent, type FormEvent, type ReactNode } from "react";
import { parseRichText, type InlineSegment } from "@/modules/catalog/rich-text";

type RichTextEditorProps = {
  name: string;
  defaultValue?: string;
  maxLength?: number;
  placeholder?: string;
  label: string;
  help?: string;
  invalid?: boolean;
  describedBy?: string;
  /** Petit repère affiché à l'extrémité du champ (ex. texte écrit par l'IA). */
  adornment?: ReactNode;
  /** Appelé quand le vendeur modifie lui-même le texte. */
  onUserEdit?: () => void;
};

const icons = {
  bold: <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zm0 7h7a3.5 3.5 0 0 1 0 7H7z" />,
  italic: <path d="M10 5h8M6 19h8M14 5l-4 14" />,
  heading: <path d="M5 5v14M15 5v14M5 12h10M19 12v7" />,
  bullets: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
  numbers: <path d="M10 6h10M10 12h10M10 18h10M4 6h1v4M4 10h2M4 14h2l-2 3h2" />,
};

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function inlineHtml(segments: InlineSegment[]) {
  return segments.map((s) => (s.bold ? `<strong>${escape(s.text)}</strong>` : s.italic ? `<em>${escape(s.text)}</em>` : escape(s.text))).join("");
}

/** Texte stocké (sous-ensemble de Markdown) → contenu affiché dans l'éditeur. */
function toHtml(source: string) {
  return parseRichText(source)
    .map((block) => {
      if (block.type === "heading") return `<h3>${inlineHtml(block.segments)}</h3>`;
      if (block.type === "bullets") return `<ul>${block.items.map((item) => `<li>${inlineHtml(item)}</li>`).join("")}</ul>`;
      if (block.type === "numbers") return `<ol>${block.items.map((item) => `<li>${inlineHtml(item)}</li>`).join("")}</ol>`;
      return `<p>${block.lines.map(inlineHtml).join("<br>")}</p>`;
    })
    .join("");
}

/** Contenu de l'éditeur → texte stocké : **gras**, *italique*, ## sous-titre, - puces, 1. numéros. */
function inlineSource(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? "").replace(/ /g, " ").replace(/\*/g, "");
  if (!(node instanceof HTMLElement)) return "";
  if (node.tagName === "BR") return "\n";
  const inner = Array.from(node.childNodes).map(inlineSource).join("");
  const tag = node.tagName;
  const weight = node.style.fontWeight;
  const wrap = (marker: string) => {
    const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner)!;
    return match[2] ? `${match[1]}${marker}${match[2].replace(/\n/g, `${marker}\n${marker}`)}${marker}${match[3]}` : inner;
  };
  if (tag === "B" || tag === "STRONG" || weight === "bold" || Number(weight) >= 600) return wrap("**");
  if (tag === "I" || tag === "EM" || node.style.fontStyle === "italic") return wrap("*");
  return inner;
}

const BLOCKS = new Set(["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "BLOCKQUOTE"]);

function toSource(root: HTMLElement) {
  const blocks: string[] = [];
  let loose: Node[] = [];
  const line = (nodes: Node[]) => nodes.map(inlineSource).join("").replace(/\n+$/, "").trim();
  const flush = () => {
    const text = line(loose);
    if (text) blocks.push(text);
    loose = [];
  };
  const walk = (container: Node) => {
    for (const node of Array.from(container.childNodes)) {
      if (!(node instanceof HTMLElement) || !BLOCKS.has(node.tagName)) {
        loose.push(node);
        continue;
      }
      flush();
      const kids = Array.from(node.childNodes);
      if (/^H\d$/.test(node.tagName)) {
        const text = line(kids).replace(/\n/g, " ");
        if (text) blocks.push(`## ${text}`);
      } else if (node.tagName === "UL" || node.tagName === "OL") {
        const items = Array.from(node.children)
          .map((li) => line(Array.from(li.childNodes)).replace(/\n/g, " "))
          .filter(Boolean)
          .map((text, index) => (node.tagName === "UL" ? `- ${text}` : `${index + 1}. ${text}`));
        if (items.length) blocks.push(items.join("\n"));
      } else if (kids.some((kid) => kid instanceof HTMLElement && BLOCKS.has(kid.tagName))) {
        // Bloc qui en contient d'autres (le navigateur range parfois une liste dans un <div>).
        walk(node);
        flush();
      } else {
        const text = line(kids);
        if (text) blocks.push(text);
      }
    }
  };
  walk(root);
  flush();
  return blocks.join("\n\n");
}

/** Mini éditeur : la mise en forme (gras, italique, sous-titre, listes) se voit directement. Aucun HTML n'est stocké. */
export function RichTextEditor({ name, defaultValue = "", maxLength = 2000, placeholder, label, help, invalid, describedBy, adornment, onUserEdit }: RichTextEditorProps) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [active, setActive] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = toHtml(defaultValue);
    // Contenu initial seulement : ensuite, c'est le vendeur qui écrit (remonté avec une nouvelle clé si l'IA remplit).
  }, [defaultValue]);

  useEffect(() => {
    const update = () => {
      const editor = ref.current;
      const selection = document.getSelection();
      if (!editor || !selection?.anchorNode || !editor.contains(selection.anchorNode)) return;
      const block = (tag: string) => Boolean(selection.anchorNode && (selection.anchorNode instanceof Element ? selection.anchorNode : selection.anchorNode.parentElement)?.closest(tag));
      setActive({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        heading: block("h1,h2,h3,h4,h5,h6"),
        bullets: block("ul"),
        numbers: block("ol"),
      });
    };
    document.addEventListener("selectionchange", update);
    return () => document.removeEventListener("selectionchange", update);
  }, []);

  function sync() {
    if (!ref.current) return;
    setValue(toSource(ref.current));
    onUserEdit?.();
  }

  function run(command: keyof typeof icons) {
    ref.current?.focus();
    document.execCommand("defaultParagraphSeparator", false, "p");
    if (command === "bold") document.execCommand("bold");
    else if (command === "italic") document.execCommand("italic");
    else if (command === "heading") document.execCommand("formatBlock", false, active.heading ? "p" : "h3");
    else if (command === "bullets") document.execCommand("insertUnorderedList");
    else document.execCommand("insertOrderedList");
    sync();
  }

  function onBeforeInput(event: FormEvent<HTMLDivElement>) {
    const native = event.nativeEvent as InputEvent;
    if (native.inputType?.startsWith("insert") && value.length >= maxLength) event.preventDefault();
  }

  function onPaste(event: ClipboardEvent<HTMLDivElement>) {
    // Collage en texte simple : pas de styles ni de liens venus d'ailleurs.
    event.preventDefault();
    const text = event.clipboardData.getData("text/plain").slice(0, Math.max(0, maxLength - value.length));
    document.execCommand("insertText", false, text);
  }

  const tools: { key: keyof typeof icons; label: string }[] = [
    { key: "bold", label: "Gras (Ctrl+B)" },
    { key: "italic", label: "Italique (Ctrl+I)" },
    { key: "heading", label: "Sous-titre" },
    { key: "bullets", label: "Liste à puces" },
    { key: "numbers", label: "Liste numérotée" },
  ];

  return (
    <div className="v-field rich-editor-field">
      <label id={`${id}-label`} onClick={() => ref.current?.focus()}>
        {label}
      </label>
      <div className={`rich-editor ${invalid ? "is-invalid" : ""}`}>
        <div aria-label="Mise en forme" className="rich-editor-toolbar" role="toolbar">
          {tools.map((tool) => (
            <button
              aria-label={tool.label}
              aria-pressed={Boolean(active[tool.key])}
              key={tool.key}
              onClick={() => run(tool.key)}
              onMouseDown={(event) => event.preventDefault()}
              title={tool.label}
              type="button"
            >
              <svg aria-hidden="true" fill="none" height="18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="18">
                {icons[tool.key]}
              </svg>
            </button>
          ))}
        </div>
        <div
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          aria-labelledby={`${id}-label`}
          aria-multiline="true"
          className={`rich-text rich-editor-area${value.trim() ? "" : " is-empty"}`}
          contentEditable
          data-placeholder={placeholder}
          id={id}
          onBeforeInput={onBeforeInput}
          onFocus={() => document.execCommand("defaultParagraphSeparator", false, "p")}
          onInput={sync}
          onPaste={onPaste}
          ref={ref}
          role="textbox"
          suppressContentEditableWarning
          tabIndex={0}
        />
        <input name={name} type="hidden" value={value} />
        {adornment && <span className="field-adornment field-adornment--area">{adornment}</span>}
      </div>
      <span className="v-field-help">
        {help} {value.length} / {maxLength}
      </span>
    </div>
  );
}
