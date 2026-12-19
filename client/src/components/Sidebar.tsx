import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronRight,
  Command,
  Download,
  Gamepad2,
  Users,
  Folder as FolderIcon,
  FolderInput,
  FolderPlus,
  MessageSquare,
  MoreHorizontal,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  PinOff,
  Search,
  Settings,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import type { Conversation, Folder, ModeId } from "../types";
import { MODES } from "../lib/modes";
import { cn, dateGroup, exportConversation } from "../lib/utils";
import { Logo, LogoMark } from "./Logo";
import { IconButton } from "./ui/IconButton";
import { tr } from "../lib/i18n";

export type ServerStatus = "checking" | "online" | "no-key" | "offline";

interface Props {
  conversations: Conversation[];
  folders: Folder[];
  activeId: string | null;
  streamingId: string | null;
  mode: ModeId;
  collapsed: boolean;
  mobileOpen: boolean;
  serverStatus: ServerStatus;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string) => void;
  onMoveToFolder: (conversationId: string, folderId: string | null) => void;
  onCreateFolder: (name: string) => string;
  onRenameFolder: (id: string, name: string) => void;
  onDeleteFolder: (id: string) => void;
  onModeChange: (mode: ModeId) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onOpenSettings: () => void;
  onOpenThemes: () => void;
  onOpenPalette: () => void;
  onOpenCharacters: () => void;
  onOpenGames: () => void;
  /** Clicks on the logo (it's just a logo… right?) */
  onLogoClick?: () => void;
}

const STATUS: Record<ServerStatus, { label: string; color: string }> = {
  checking: { label: "Connecting…", color: "bg-subtle" },
  online: { label: "Connected to Gemini", color: "bg-emerald-400" },
  "no-key": { label: "API key missing", color: "bg-warn" },
  offline: { label: "Server offline", color: "bg-danger" },
};

interface SearchHit {
  conversation: Conversation;
  snippet?: string;
}

function search(conversations: Conversation[], query: string): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return conversations.map((conversation) => ({ conversation }));
  const hits: SearchHit[] = [];
  for (const c of conversations) {
    if (c.title.toLowerCase().includes(q)) {
      hits.push({ conversation: c });
      continue;
    }
    for (const m of c.messages) {
      const idx = m.content.toLowerCase().indexOf(q);
      if (idx >= 0) {
        const start = Math.max(0, idx - 24);
        const snippet = `${start > 0 ? "…" : ""}${m.content.slice(start, idx + q.length + 40).replace(/\s+/g, " ")}…`;
        hits.push({ conversation: c, snippet });
        break;
      }
    }
  }
  return hits;
}

// ---------- Small dropdown menu ----------

interface MenuItem {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  danger?: boolean;
  checked?: boolean;
}

function Dropdown({ items, onClose, anchorRef }: { items: (MenuItem | "divider" | { heading: string })[]; onClose: () => void; anchorRef: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  // Fixed positioning so the menu is never clipped by the scrolling list; flips up near the bottom.
  useLayoutEffect(() => {
    const anchor = anchorRef.current?.getBoundingClientRect();
    const menu = ref.current?.getBoundingClientRect();
    if (!anchor || !menu) return;
    const below = anchor.bottom + 4;
    const top = below + menu.height > window.innerHeight - 8 ? Math.max(8, anchor.top - menu.height - 4) : below;
    const left = Math.min(Math.max(8, anchor.right - menu.width), window.innerWidth - menu.width - 8);
    setPos({ top, left });
  }, [anchorRef]);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node) && !anchorRef.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose, anchorRef]);

  // Rendered on <body> so a tilted (3D) sidebar cannot shift or clip it.
  return createPortal(
    <div
      ref={ref}
      role="menu"
      style={{ position: "fixed", top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
      className="animate-fade-in z-[60] max-h-[70dvh] w-52 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-2xl"
    >
      {items.map((item, i) =>
        item === "divider" ? (
          <div key={i} className="my-1 h-px bg-line" />
        ) : "heading" in item ? (
          <p key={i} className="px-3 pt-1.5 pb-0.5 text-[10px] font-medium tracking-wider text-subtle uppercase">
            {item.heading}
          </p>
        ) : (
          <button
            key={i}
            type="button"
            role="menuitem"
            onClick={() => {
              item.onClick();
              onClose();
            }}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-sm transition-colors hover:bg-surface-2",
              item.danger ? "text-danger" : "text-fg",
            )}
          >
            <span className="flex size-4 items-center justify-center text-muted">{item.icon}</span>
            <span className="flex-1 truncate">{item.label}</span>
            {item.checked && <Check className="size-3.5 text-accent" />}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}

// ---------- One chat row ----------

function ConversationItem({
  hit,
  active,
  streaming,
  folders,
  onSelect,
  onRename,
  onDelete,
  onTogglePin,
  onMove,
  onNewFolderFor,
}: {
  hit: SearchHit;
  active: boolean;
  streaming: boolean;
  folders: Folder[];
  onSelect: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
  onTogglePin: () => void;
  onMove: (folderId: string | null) => void;
  onNewFolderFor: () => void;
}) {
  const { conversation, snippet } = hit;
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [draft, setDraft] = useState(conversation.title);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const Icon = MODES.find((m) => m.id === conversation.mode)?.icon ?? MessageSquare;

  const save = () => {
    if (draft.trim() && draft.trim() !== conversation.title) onRename(draft);
    setEditing(false);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") save();
    if (e.key === "Escape") {
      setDraft(conversation.title);
      setEditing(false);
    }
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1 rounded-lg bg-surface-2 px-2 py-1.5">
        <input
          autoFocus
          value={draft}
          maxLength={80}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          onBlur={save}
          aria-label={tr("Conversation title")}
          className="min-w-0 flex-1 bg-transparent text-sm text-fg focus:outline-none"
        />
        <IconButton label={tr("Save title")} size="sm" onMouseDown={(e) => e.preventDefault()} onClick={save}>
          <Check className="size-3.5" />
        </IconButton>
      </div>
    );
  }

  const menuItems: (MenuItem | "divider" | { heading: string })[] = [
    { label: conversation.pinned ? "Unpin" : "Pin to top", icon: conversation.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />, onClick: onTogglePin },
    {
      label: "Rename",
      icon: <Pencil className="size-3.5" />,
      onClick: () => {
        setDraft(conversation.title);
        setEditing(true);
      },
    },
    { label: "Export (.md)", icon: <Download className="size-3.5" />, onClick: () => exportConversation(conversation, "md") },
    "divider",
    { heading: "Move to folder" },
    { label: "No folder", icon: <MessageSquare className="size-3.5" />, onClick: () => onMove(null), checked: !conversation.folderId },
    ...folders.map((f) => ({ label: f.name, icon: <FolderIcon className="size-3.5" />, onClick: () => onMove(f.id), checked: conversation.folderId === f.id })),
    { label: "New folder…", icon: <FolderPlus className="size-3.5" />, onClick: onNewFolderFor },
    "divider",
    { label: "Delete", icon: <Trash2 className="size-3.5 text-danger" />, onClick: onDelete, danger: true },
  ];

  return (
    <div
      className={cn(
        "group relative flex items-center rounded-lg transition-colors",
        active ? "bg-surface-2 text-fg" : "text-muted hover:bg-surface-2/60 hover:text-fg",
      )}
    >
      {active && <span className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-accent" />}
      <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 items-start gap-2.5 px-3 py-2 text-left">
        <Icon className={cn("mt-0.5 size-4 shrink-0", active ? "text-accent" : "text-subtle")} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{conversation.title}</span>
          {snippet && <span className="block truncate text-xs text-subtle">{snippet}</span>}
        </span>
        {streaming && <span className="mt-1.5 size-1.5 shrink-0 animate-pulse rounded-full bg-accent" />}
        {conversation.pinned && !streaming && <Pin className="mt-0.5 size-3 shrink-0 text-subtle md:group-hover:hidden" />}
      </button>
      <div className={cn("shrink-0 pr-1", menuOpen ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100")}>
        <IconButton ref={menuButtonRef} label={tr("Chat options")} size="sm" onClick={() => setMenuOpen((o) => !o)} active={menuOpen}>
          <MoreHorizontal className="size-4" />
        </IconButton>
      </div>
      {menuOpen && <Dropdown items={menuItems} onClose={() => setMenuOpen(false)} anchorRef={menuButtonRef} />}
    </div>
  );
}

// ---------- Folder header ----------

function FolderHeader({
  folder,
  count,
  open,
  onToggle,
  onRename,
  onDelete,
}: {
  folder: Folder;
  count: number;
  open: boolean;
  onToggle: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(folder.name);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  if (editing) {
    return (
      <div className="flex items-center gap-1 rounded-lg bg-surface-2 px-2 py-1">
        <FolderIcon className="size-3.5 text-accent" />
        <input
          autoFocus
          value={draft}
          maxLength={40}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              onRename(draft);
              setEditing(false);
            }
            if (e.key === "Escape") setEditing(false);
          }}
          onBlur={() => {
            onRename(draft);
            setEditing(false);
          }}
          aria-label={tr("Folder name")}
          className="min-w-0 flex-1 bg-transparent text-sm text-fg focus:outline-none"
        />
      </div>
    );
  }

  return (
    <div className="group relative flex items-center rounded-lg text-muted hover:bg-surface-2/60 hover:text-fg">
      <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-sm" aria-expanded={open}>
        <ChevronRight className={cn("size-3.5 shrink-0 transition-transform", open && "rotate-90")} />
        <FolderIcon className="size-4 shrink-0 text-accent" />
        <span className="truncate">{folder.name}</span>
        <span className="text-[11px] text-subtle">{count}</span>
      </button>
      <div className={cn("shrink-0 pr-1", menuOpen ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100")}>
        <IconButton ref={menuButtonRef} label={tr("Folder options")} size="sm" onClick={() => setMenuOpen((o) => !o)}>
          <MoreHorizontal className="size-4" />
        </IconButton>
      </div>
      {menuOpen && (
        <Dropdown
          anchorRef={menuButtonRef}
          onClose={() => setMenuOpen(false)}
          items={[
            {
              label: "Rename folder",
              icon: <Pencil className="size-3.5" />,
              onClick: () => {
                setDraft(folder.name);
                setEditing(true);
              },
            },
            { label: "Delete folder (keep chats)", icon: <Trash2 className="size-3.5 text-danger" />, onClick: onDelete, danger: true },
          ]}
        />
      )}
    </div>
  );
}

// ---------- Sidebar ----------

export function Sidebar(props: Props) {
  const { conversations, folders, activeId, collapsed, mobileOpen, mode, serverStatus } = props;
  const [query, setQuery] = useState("");
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({});
  const [newFolderName, setNewFolderName] = useState<string | null>(null);
  /** Chat to move into the folder being created */
  const pendingMoveRef = useRef<string | null>(null);

  const sorted = useMemo(() => [...conversations].sort((a, b) => b.updatedAt - a.updatedAt), [conversations]);

  const sections = useMemo(() => {
    if (query.trim()) return { results: search(sorted, query), pinned: [], byFolder: new Map<string, SearchHit[]>(), dated: [] as [string, SearchHit[]][] };
    const pinned: SearchHit[] = [];
    const byFolder = new Map<string, SearchHit[]>();
    const datedMap = new Map<string, SearchHit[]>();
    const folderIds = new Set(folders.map((f) => f.id));
    for (const c of sorted) {
      const hit = { conversation: c };
      if (c.pinned) pinned.push(hit);
      else if (c.folderId && folderIds.has(c.folderId)) {
        if (!byFolder.has(c.folderId)) byFolder.set(c.folderId, []);
        byFolder.get(c.folderId)!.push(hit);
      } else {
        const label = dateGroup(c.updatedAt);
        if (!datedMap.has(label)) datedMap.set(label, []);
        datedMap.get(label)!.push(hit);
      }
    }
    return { results: null, pinned, byFolder, dated: Array.from(datedMap.entries()) };
  }, [sorted, folders, query]);

  const status = STATUS[serverStatus];

  const select = (id: string) => {
    props.onSelect(id);
    props.onCloseMobile();
  };

  const createFolder = () => {
    const name = (newFolderName ?? "").trim();
    if (name) {
      const id = props.onCreateFolder(name);
      setOpenFolders((o) => ({ ...o, [id]: true }));
      if (pendingMoveRef.current) props.onMoveToFolder(pendingMoveRef.current, id);
    }
    pendingMoveRef.current = null;
    setNewFolderName(null);
  };

  const renderItem = (hit: SearchHit) => (
    <ConversationItem
      key={hit.conversation.id}
      hit={hit}
      active={hit.conversation.id === activeId}
      streaming={hit.conversation.id === props.streamingId}
      folders={folders}
      onSelect={() => select(hit.conversation.id)}
      onRename={(title) => props.onRename(hit.conversation.id, title)}
      onDelete={() => props.onDelete(hit.conversation.id)}
      onTogglePin={() => props.onTogglePin(hit.conversation.id)}
      onMove={(folderId) => props.onMoveToFolder(hit.conversation.id, folderId)}
      onNewFolderFor={() => {
        pendingMoveRef.current = hit.conversation.id;
        setNewFolderName("");
      }}
    />
  );

  const groupLabel = (text: string, action?: ReactNode) => (
    <div className="flex items-center justify-between px-3 pt-2 pb-1">
      <p className="text-[11px] font-medium tracking-wider text-subtle uppercase">{tr(text)}</p>
      {action}
    </div>
  );

  // ---------- Collapsed rail (desktop only) ----------
  const rail = (
    <div className="hidden h-full w-16 flex-col items-center gap-2 border-r border-line bg-surface/70 py-3 md:flex">
      <div onClick={props.onLogoClick} className="select-none">
        <LogoMark className="mb-2 size-8" />
      </div>
      <IconButton label={tr("Expand sidebar (Ctrl+B)")} onClick={props.onToggleCollapse}>
        <PanelLeftOpen className="size-4" />
      </IconButton>
      <IconButton label={tr("New chat")} onClick={props.onNewChat}>
        <SquarePen className="size-4" />
      </IconButton>
      <IconButton label={tr("Command palette (Ctrl+K)")} onClick={props.onOpenPalette}>
        <Command className="size-4" />
      </IconButton>
      <div className="my-2 h-px w-8 bg-line" />
      {MODES.map((m) => {
        const Icon = m.icon;
        return (
          <IconButton key={m.id} label={`${m.label} mode`} onClick={() => props.onModeChange(m.id)} active={m.id === mode}>
            <Icon className={cn("size-4", m.id === mode && "text-accent")} />
          </IconButton>
        );
      })}
      <div className="flex-1" />
      <span className={cn("size-2 rounded-full", status.color)} title={status.label} />
      <IconButton label={tr("Characters")} onClick={props.onOpenCharacters}>
        <Users className="size-4" />
      </IconButton>
      <IconButton label={tr("Play a game")} onClick={props.onOpenGames}>
        <Gamepad2 className="size-4" />
      </IconButton>
      <IconButton label={tr("Themes")} onClick={props.onOpenThemes}>
        <Palette className="size-4" />
      </IconButton>
      <IconButton label={tr("Settings")} onClick={props.onOpenSettings}>
        <Settings className="size-4" />
      </IconButton>
    </div>
  );

  // ---------- Full sidebar ----------
  const panel = (
    <div className="flex h-full w-72 flex-col border-r border-line bg-surface/80 backdrop-blur-xl">
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <div onClick={props.onLogoClick} className="select-none">
          <Logo />
        </div>
        <div className="hidden md:block">
          <IconButton label={tr("Collapse sidebar (Ctrl+B)")} onClick={props.onToggleCollapse}>
            <PanelLeftClose className="size-4" />
          </IconButton>
        </div>
        <IconButton label={tr("Close sidebar")} onClick={props.onCloseMobile} className="md:hidden">
          <X className="size-4" />
        </IconButton>
      </div>

      <div className="space-y-3 px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            props.onNewChat();
            props.onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-accent/30 bg-gradient-to-r from-accent/15 to-accent-2/15 px-3 py-2.5 text-sm font-medium text-fg transition-all hover:border-accent/50 hover:from-accent/20 hover:to-accent-2/20"
        >
          <SquarePen className="size-4 text-accent" /> {tr("New chat")}
        </button>
        <label className="flex items-center gap-2 rounded-lg border border-line bg-bg/40 px-3 py-2 focus-within:border-accent/40">
          <Search className="size-4 text-subtle" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr("Search chats")}
            aria-label={tr("Search conversations")}
            data-nx-search=""
            className="min-w-0 flex-1 bg-transparent text-sm text-fg placeholder:text-subtle focus:outline-none"
          />
          {query ? (
            <button type="button" onClick={() => setQuery("")} aria-label={tr("Clear search")} className="text-subtle hover:text-fg">
              <X className="size-3.5" />
            </button>
          ) : (
            <button type="button" onClick={props.onOpenPalette} className="hidden rounded border border-line px-1.5 font-mono text-[10px] text-subtle hover:text-fg md:inline" title={tr("Command palette")}>
              Ctrl K
            </button>
          )}
        </label>
      </div>

      <nav className="flex-1 overflow-y-auto px-2" aria-label={tr("Conversations")}>
        {sections.results ? (
          <>
            {sections.results.length === 0 && <p className="px-3 py-6 text-center text-sm text-subtle">{tr("No chats match your search.")}</p>}
            <div className="space-y-0.5">{sections.results.map(renderItem)}</div>
          </>
        ) : (
          <>
            {sections.pinned.length > 0 && (
              <div className="mb-3">
                {groupLabel("Pinned")}
                <div className="space-y-0.5">{sections.pinned.map(renderItem)}</div>
              </div>
            )}

            <div className="mb-3">
              {groupLabel(
                "Folders",
                <IconButton label={tr("New folder")} size="sm" onClick={() => setNewFolderName("")}>
                  <FolderPlus className="size-3.5" />
                </IconButton>,
              )}
              {newFolderName !== null && (
                <div className="mb-1 flex items-center gap-1.5 rounded-lg bg-surface-2 px-2 py-1">
                  <FolderIcon className="size-3.5 text-accent" />
                  <input
                    autoFocus
                    value={newFolderName}
                    maxLength={40}
                    placeholder={tr("Folder name")}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") createFolder();
                      if (e.key === "Escape") {
                        pendingMoveRef.current = null;
                        setNewFolderName(null);
                      }
                    }}
                    onBlur={createFolder}
                    aria-label={tr("New folder name")}
                    className="min-w-0 flex-1 bg-transparent text-sm text-fg placeholder:text-subtle focus:outline-none"
                  />
                </div>
              )}
              {folders.length === 0 && newFolderName === null && (
                <p className="px-3 pb-1 text-xs text-subtle">
                  <FolderInput className="mr-1 inline size-3" />
                  Use a chat's ⋯ menu to file it.
                </p>
              )}
              {folders.map((f) => {
                const hits = sections.byFolder.get(f.id) ?? [];
                const open = openFolders[f.id] ?? false;
                return (
                  <div key={f.id}>
                    <FolderHeader
                      folder={f}
                      count={hits.length}
                      open={open}
                      onToggle={() => setOpenFolders((o) => ({ ...o, [f.id]: !open }))}
                      onRename={(name) => props.onRenameFolder(f.id, name)}
                      onDelete={() => props.onDeleteFolder(f.id)}
                    />
                    {open && (
                      <div className="ml-3 space-y-0.5 border-l border-line pl-1">
                        {hits.length === 0 ? <p className="px-3 py-1 text-xs text-subtle">{tr("Empty")}</p> : hits.map(renderItem)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {sections.dated.length === 0 && sections.pinned.length === 0 && folders.length === 0 && (
              <p className="px-3 py-6 text-center text-sm text-subtle">{tr("No conversations yet.")}</p>
            )}
            {sections.dated.map(([label, hits]) => (
              <div key={label} className="mb-3">
                {groupLabel(label)}
                <div className="space-y-0.5">{hits.map(renderItem)}</div>
              </div>
            ))}
          </>
        )}
      </nav>

      <div className="border-t border-line p-3">
        <p className="px-1 pb-2 text-[11px] font-medium tracking-wider text-subtle uppercase">Mode</p>
        <div className="grid grid-cols-3 gap-1.5">
          {MODES.map((m) => {
            const Icon = m.icon;
            const selected = m.id === mode;
            return (
              <button
                key={m.id}
                type="button"
                title={m.tagline}
                onClick={() => props.onModeChange(m.id)}
                aria-pressed={selected}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[11px] transition-colors",
                  selected ? "border-accent/40 bg-accent/10 text-fg" : "border-transparent text-muted hover:bg-surface-2 hover:text-fg",
                )}
              >
                <Icon className={cn("size-4", selected ? "text-accent" : "")} />
                {m.label}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="flex items-center gap-2 px-1 text-xs text-muted">
            <span className={cn("size-2 rounded-full", status.color)} />
            {status.label}
          </span>
          <div className="flex items-center">
            <IconButton label={tr("Command palette (Ctrl+K)")} onClick={props.onOpenPalette}>
              <Command className="size-4" />
            </IconButton>
            <IconButton label={tr("Characters")} onClick={props.onOpenCharacters}>
              <Users className="size-4" />
            </IconButton>
            <IconButton label={tr("Play a game")} onClick={props.onOpenGames}>
              <Gamepad2 className="size-4" />
            </IconButton>
            <IconButton label={tr("Themes")} onClick={props.onOpenThemes}>
              <Palette className="size-4" />
            </IconButton>
            <IconButton label={tr("Settings")} onClick={props.onOpenSettings}>
              <Settings className="size-4" />
            </IconButton>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside className="nx-sidebar hidden h-full shrink-0 md:block">{collapsed ? rail : panel}</aside>

      {/* Mobile drawer */}
      <div className={cn("fixed inset-0 z-40 md:hidden", mobileOpen ? "" : "pointer-events-none")}>
        <div className={cn("absolute inset-0 bg-black/60 transition-opacity", mobileOpen ? "opacity-100" : "opacity-0")} onClick={props.onCloseMobile} />
        <aside className={cn("absolute inset-y-0 left-0 transition-transform duration-200", mobileOpen ? "translate-x-0" : "-translate-x-full")}>
          {panel}
        </aside>
      </div>
    </>
  );
}
