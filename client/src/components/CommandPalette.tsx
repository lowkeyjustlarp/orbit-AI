import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Command, CornerDownLeft, MessageSquare, Search } from "lucide-react";
import type { Conversation } from "../types";
import { cn } from "../lib/utils";
import { tr } from "../lib/i18n";

export interface PaletteAction {
  id: string;
  label: string;
  group: string;
  icon: ReactNode;
  hint?: string;
  keywords?: string;
  run: () => void;
}

interface Props {
  open: boolean;
  onClose: () => void;
  actions: PaletteAction[];
  conversations: Conversation[];
  onSelectConversation: (id: string) => void;
}

/** Ctrl+K: one search box for every action, theme and chat. */
export function CommandPalette({ open, onClose, actions, conversations, onSelectConversation }: Props) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setIndex(0);
    }
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = (text: string) => !q || q.split(/\s+/).every((word) => text.toLowerCase().includes(word));
    const actionItems = actions.filter((a) => matches(`${a.label} ${a.group} ${a.keywords ?? ""}`));
    const chatItems: PaletteAction[] = [...conversations]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .filter((c) => (q ? matches(`${c.title} ${c.messages.map((m) => m.content).join(" ").slice(0, 4000)}`) : true))
      .slice(0, q ? 12 : 5)
      .map((c) => ({
        id: `chat-${c.id}`,
        label: c.title,
        group: q ? "Chats" : "Recent chats",
        icon: <MessageSquare className="size-4" />,
        run: () => onSelectConversation(c.id),
      }));
    return [...actionItems, ...chatItems];
  }, [query, actions, conversations, onSelectConversation]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  if (!open) return null;

  const run = (item: PaletteAction | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  let lastGroup = "";

  return (
    <div className="animate-fade-in fixed inset-0 z-[65] flex items-start justify-center bg-black/55 p-4 pt-[12vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr("Command palette")}
        onMouseDown={(e) => e.stopPropagation()}
        className="animate-fade-up w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-4 text-subtle" />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((i) => Math.min(items.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(items[index]);
              } else if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder={tr("Type a command, theme, or chat…")}
            aria-label="Search commands"
            className="h-12 flex-1 bg-transparent text-fg placeholder:text-subtle focus:outline-none focus-visible:outline-none"
          />
          <kbd className="rounded border border-line px-1.5 font-mono text-[10px] text-subtle">Esc</kbd>
        </div>
        <div ref={listRef} className="max-h-[55vh] overflow-y-auto p-1.5">
          {items.length === 0 && <p className="px-3 py-8 text-center text-sm text-subtle">Nothing found.</p>}
          {items.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <div key={item.id}>
                {header && <p className="px-3 pt-2.5 pb-1 text-[10px] font-medium tracking-wider text-subtle uppercase">{header}</p>}
                <button
                  type="button"
                  data-index={i}
                  onMouseMove={() => setIndex(i)}
                  onClick={() => run(item)}
                  className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm", i === index ? "bg-surface-2 text-fg" : "text-muted")}
                >
                  <span className={cn("flex size-4 items-center justify-center", i === index && "text-accent")}>{item.icon}</span>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.hint && <kbd className="font-mono text-[10px] text-subtle">{item.hint}</kbd>}
                  {i === index && <CornerDownLeft className="size-3.5 text-subtle" />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 border-t border-line px-4 py-2 text-[11px] text-subtle">
          <Command className="size-3" /> <span>↑↓ to move · Enter to run · type / in the message box for quick commands</span>
        </div>
      </div>
    </div>
  );
}
