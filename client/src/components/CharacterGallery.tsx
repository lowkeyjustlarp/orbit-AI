import { useState } from "react";
import { Lock, Medal, Palette, RotateCcw, Sparkles, Users, Wand2 } from "lucide-react";
import type { AccessoryId, CustomCharacter, PersonalityId, Settings } from "../types";
import {
  ACCESSORIES,
  FRIENDSHIP_LEVELS,
  FRIENDSHIP_NAMES,
  PERSONALITIES,
  friendshipLevel,
  friendshipProgress,
  getPersonality,
} from "../lib/appearance";
import { cn } from "../lib/utils";
import { ACHIEVEMENTS } from "../lib/fun";
import { Modal } from "./ui/Modal";
import { BUILDER_EYES, BUILDER_MOUTHS, BUILDER_SHAPES, Mascot } from "./Mascot";
import { tr } from "../lib/i18n";

interface Props {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  friendship: Record<string, number>;
  initialTab?: Tab;
  /** Earned achievements (id -> time) and the visit streak */
  achievements: Record<string, number>;
  streak: { count: number; best: number };
}

type Tab = "collection" | "create" | "badges";

const GROUPS = ["Classic", "Dere", "Chess", "Secret", "Mine"] as const;

const DEFAULT_CUSTOM: CustomCharacter = { name: "", shape: "slime", eyes: "round", mouth: "smile", hue: 0, description: "" };

function FriendshipBar({ count }: { count: number }) {
  const level = friendshipLevel(count);
  const next = FRIENDSHIP_LEVELS[level];
  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-[10px] text-subtle">
        <span>
          ♥ {FRIENDSHIP_NAMES[level]}
        </span>
        <span>{next ? `${count}/${next}` : "MAX"}</span>
      </div>
      <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2" style={{ width: `${Math.round(friendshipProgress(count) * 100)}%` }} />
      </div>
    </div>
  );
}

/** Your character collection: pick, dress up, recolor, duet, or make your own. */
export function CharacterGallery({ open, onClose, settings, onChange, friendship, initialTab = "collection", achievements, streak }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [selected, setSelected] = useState<PersonalityId>(settings.personality);
  const [draft, setDraft] = useState<CustomCharacter>(settings.customCharacter ?? DEFAULT_CUSTOM);
  const [lastOpen, setLastOpen] = useState(false);

  // Reset to the current character each time the window opens.
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setTab(initialTab);
      setSelected(settings.personality);
      setDraft(settings.customCharacter ?? DEFAULT_CUSTOM);
    }
  }

  const isUnlocked = (id: PersonalityId) => {
    const p = PERSONALITIES.find((x) => x.id === id);
    if (p?.secret) return settings.unlockedCharacters.includes(id);
    if (id === "mine") return !!settings.customCharacter;
    return true;
  };

  const info = getPersonality(selected);
  const count = friendship[selected] ?? 0;
  const level = friendshipLevel(count);
  const look = settings.looks[selected] ?? {};
  const setLook = (patch: Partial<{ accessory: AccessoryId; hue: number }>) =>
    onChange({ looks: { ...settings.looks, [selected]: { ...look, ...patch } } });

  const unlockedCount = PERSONALITIES.filter((p) => p.id !== "mine" && isUnlocked(p.id)).length;
  const total = PERSONALITIES.filter((p) => p.id !== "mine").length;
  const duetOn = settings.duetWith === selected;

  return (
    <Modal open={open} onClose={onClose} title={tr("Characters")} size="lg">
      <div className="flex gap-1 border-b border-line px-4 pt-2">
        {(
          [
            ["collection", "Collection", Users],
            ["create", "Create your own", Wand2],
            ["badges", "Badges", Medal],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition",
              tab === id ? "border-accent text-fg" : "border-transparent text-muted hover:text-fg",
            )}
          >
            <Icon className="size-4" /> {tr(label)}
          </button>
        ))}
        <span className="ml-auto self-center text-xs text-subtle">
          {unlockedCount}/{total} found
        </span>
      </div>

      {tab === "collection" ? (
        <div className="grid gap-0 md:grid-cols-[1fr_260px]">
          {/* Grid of all characters */}
          <div className="max-h-[60dvh] space-y-4 overflow-y-auto p-4 md:max-h-[64dvh]">
            {GROUPS.map((group) => {
              const items = PERSONALITIES.filter((p) => p.group === group);
              return (
                <section key={group}>
                  <h3 className="mb-2 text-xs font-semibold tracking-wide text-subtle uppercase">{group === "Mine" ? "Your character" : group}</h3>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {items.map((p) => {
                      const unlocked = isUnlocked(p.id);
                      const shown = getPersonality(p.id);
                      if (p.id === "mine" && !unlocked) {
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setTab("create")}
                            className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-line p-2 text-xs text-muted hover:border-accent/40 hover:text-fg"
                          >
                            <Wand2 className="my-3 size-7 text-accent" />
                            Create yours
                          </button>
                        );
                      }
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelected(p.id)}
                          title={unlocked ? `${shown.helper} · ${shown.label}` : p.unlockHint ? `Secret: ${p.unlockHint}` : "Secret: ???"}
                          className={cn(
                            "relative flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition",
                            selected === p.id ? "border-accent bg-accent/10" : "border-line hover:border-accent/40 hover:bg-surface-2/60",
                          )}
                        >
                          {settings.personality === p.id && <span className="absolute top-1 right-1 size-2 rounded-full bg-emerald-400" title="Current" />}
                          {settings.duetWith === p.id && <span className="absolute top-1 left-1 text-[10px]" title="Duet partner">🎤</span>}
                          <div className={cn(!unlocked && "nx-silhouette")}>
                            <Mascot personality={p.id} animated={false} className="size-12" />
                          </div>
                          <span className="w-full truncate text-xs font-medium">{unlocked ? shown.helper : "???"}</span>
                          {unlocked ? <FriendshipBar count={friendship[p.id] ?? 0} /> : <Lock className="size-3 text-subtle" />}
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Selected character */}
          <aside className="border-t border-line p-4 md:border-t-0 md:border-l">
            {isUnlocked(selected) ? (
              <div className="flex flex-col items-center text-center">
                <Mascot key={`${selected}-${look.accessory}-${look.hue}`} entrance personality={selected} className="size-24" pixelable />
                <p className="mt-1 font-semibold">
                  {info.emoji} {info.helper}
                </p>
                <p className="text-xs text-muted">{info.label}</p>
                <p className="mt-2 text-xs text-muted italic">“{info.sample}”</p>
                {info.disclaimer && <p className="mt-1 text-[10px] text-subtle">⚠ {info.disclaimer}</p>}
                <div className="mt-3 w-full">
                  <FriendshipBar count={count} />
                </div>

                <div className="mt-3 flex w-full gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onChange({ personality: selected, duetWith: settings.duetWith === selected ? null : settings.duetWith });
                      onClose();
                    }}
                    disabled={settings.personality === selected}
                    className="text-on-accent flex-1 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium disabled:opacity-50"
                  >
                    {settings.personality === selected ? "Chatting now" : "Talk"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ duetWith: duetOn ? null : selected })}
                    disabled={settings.personality === selected || selected === "mine"}
                    title={selected === "mine" ? "Your own character can't join a duet yet" : `Answer together with ${getPersonality(settings.personality).helper}`}
                    className={cn(
                      "flex-1 rounded-lg border px-3 py-1.5 text-sm disabled:opacity-40",
                      duetOn ? "border-accent bg-accent/15 text-fg" : "border-line text-muted hover:text-fg",
                    )}
                  >
                    {duetOn ? "Stop duet" : "Duet 🎤"}
                  </button>
                </div>

                {/* Accessories (unlocked by friendship) */}
                <div className="mt-4 w-full text-left">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted">
                    <Sparkles className="size-3.5" /> {tr("Accessory")}
                  </p>
                  <div className="grid grid-cols-5 gap-1">
                    {ACCESSORIES.map((a) => {
                      const locked = a.level > level;
                      const active = (look.accessory ?? "auto") === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          disabled={locked}
                          onClick={() => setLook({ accessory: a.id })}
                          title={locked ? `${a.label}: reach friendship level ${a.level} (${FRIENDSHIP_NAMES[a.level]})` : a.label}
                          aria-label={a.label}
                          className={cn(
                            "relative flex aspect-square items-center justify-center rounded-lg border text-base",
                            active ? "border-accent bg-accent/15" : "border-line hover:border-accent/40",
                            locked && "cursor-not-allowed opacity-35",
                          )}
                        >
                          {a.emoji}
                          {locked && <span className="absolute right-0.5 bottom-0 text-[8px] font-bold text-subtle">{a.level}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Color */}
                <div className="mt-3 w-full text-left">
                  <p className="mb-1 flex items-center justify-between text-xs font-semibold text-muted">
                    <span className="flex items-center gap-1.5">
                      <Palette className="size-3.5" /> {tr("Color")}
                    </span>
                    <button type="button" onClick={() => setLook({ hue: 0 })} className="flex items-center gap-1 font-normal text-subtle hover:text-fg" title="Original colors">
                      <RotateCcw className="size-3" /> {tr("reset")}
                    </button>
                  </p>
                  <input
                    type="range"
                    min={0}
                    max={359}
                    value={look.hue ?? 0}
                    onChange={(e) => setLook({ hue: Number(e.target.value) })}
                    aria-label="Character color"
                    className="nx-hue-slider w-full"
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center py-6 text-center">
                <div className="nx-silhouette">
                  <Mascot personality={selected} animated={false} className="size-24" />
                </div>
                <p className="mt-2 font-semibold">{tr("Secret character")}</p>
                <p className="mt-1 text-xs text-muted">{PERSONALITIES.find((p) => p.id === selected)?.unlockHint ?? "No hints for this one. Keep exploring…"}</p>
              </div>
            )}
          </aside>
        </div>
      ) : tab === "badges" ? (
        <Badges achievements={achievements} streak={streak} />
      ) : (
        <Builder
          draft={draft}
          setDraft={setDraft}
          onSave={() => {
            const saved = { ...draft, name: draft.name.trim().slice(0, 30) || "Buddy", description: draft.description.trim().slice(0, 600) };
            onChange({ customCharacter: saved, personality: "mine", duetWith: null });
            onClose();
          }}
        />
      )}
    </Modal>
  );
}

function Builder({ draft, setDraft, onSave }: { draft: CustomCharacter; setDraft: (c: CustomCharacter) => void; onSave: () => void }) {
  const set = (patch: Partial<CustomCharacter>) => setDraft({ ...draft, ...patch });
  // The preview uses a temporary copy through the "mine" slot, so show it with plain options instead.
  return (
    <div className="grid gap-4 p-4 md:grid-cols-[200px_1fr]">
      <div className="flex flex-col items-center gap-2">
        <BuilderPreview draft={draft} />
        <p className="text-sm font-semibold">{draft.name.trim() || "Buddy"}</p>
        <button
          type="button"
          onClick={() => {
            const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
            set({ shape: pick(BUILDER_SHAPES).id, eyes: pick(BUILDER_EYES), mouth: pick(BUILDER_MOUTHS), hue: Math.floor(Math.random() * 360) });
          }}
          className="rounded-lg border border-line px-3 py-1 text-xs text-muted hover:text-fg"
        >
          🎲 Randomize
        </button>
      </div>
      <div className="space-y-3">
        <label className="block">
          <span className="text-xs font-semibold text-muted">Name</span>
          <input
            value={draft.name}
            maxLength={30}
            onChange={(e) => set({ name: e.target.value })}
            placeholder="Buddy"
            className="mt-1 w-full rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-sm outline-none focus:border-accent"
          />
        </label>
        <div>
          <span className="text-xs font-semibold text-muted">Body</span>
          <div className="mt-1 flex flex-wrap gap-1">
            {BUILDER_SHAPES.map((sh) => (
              <button
                key={sh.id}
                type="button"
                onClick={() => set({ shape: sh.id })}
                className={cn("rounded-full border px-2.5 py-0.5 text-xs", draft.shape === sh.id ? "border-accent bg-accent/15 text-fg" : "border-line text-muted hover:text-fg")}
              >
                {sh.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <span className="text-xs font-semibold text-muted">Eyes</span>
            <div className="mt-1 flex flex-wrap gap-1">
              {BUILDER_EYES.map((e) => (
                <button key={e} type="button" onClick={() => set({ eyes: e })} className={cn("rounded-full border px-2.5 py-0.5 text-xs", draft.eyes === e ? "border-accent bg-accent/15 text-fg" : "border-line text-muted hover:text-fg")}>
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="text-xs font-semibold text-muted">Mouth</span>
            <div className="mt-1 flex flex-wrap gap-1">
              {BUILDER_MOUTHS.map((m) => (
                <button key={m} type="button" onClick={() => set({ mouth: m })} className={cn("rounded-full border px-2.5 py-0.5 text-xs", draft.mouth === m ? "border-accent bg-accent/15 text-fg" : "border-line text-muted hover:text-fg")}>
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
        <label className="block">
          <span className="text-xs font-semibold text-muted">{tr("Color")}</span>
          <input type="range" min={0} max={359} value={draft.hue} onChange={(e) => set({ hue: Number(e.target.value) })} className="nx-hue-slider mt-1 w-full" aria-label={tr("Color")} />
        </label>
        <label className="block">
          <span className="flex justify-between text-xs font-semibold text-muted">
            {tr("Personality")} <span className="font-normal text-subtle">{draft.description.length}/600</span>
          </span>
          <textarea
            value={draft.description}
            maxLength={600}
            rows={3}
            onChange={(e) => set({ description: e.target.value })}
            placeholder="e.g. A sleepy space slime who loves puns and explains things with food examples."
            className="mt-1 w-full resize-none rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <span className="text-[11px] text-subtle">Keep it friendly. Orbit's safety rules still apply (no flirting, no harmful stuff).</span>
        </label>
        <button type="button" onClick={onSave} className="text-on-accent w-full rounded-lg bg-accent px-4 py-2 text-sm font-medium">
          Save & chat with {draft.name.trim() || "Buddy"}
        </button>
      </div>
    </div>
  );
}

/** Live preview of the character being designed. */
function BuilderPreview({ draft }: { draft: CustomCharacter }) {
  return (
    <div style={{ filter: draft.hue ? `hue-rotate(${draft.hue}deg)` : undefined }}>
      <Mascot custom={{ ...draft, hue: 0 }} className="size-32" />
    </div>
  );
}

function Badges({ achievements, streak }: { achievements: Record<string, number>; streak: { count: number; best: number } }) {
  const earned = ACHIEVEMENTS.filter((a) => achievements[a.id]).length;
  return (
    <div className="max-h-[64dvh] overflow-y-auto p-4">
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <span className="rounded-full border border-line px-3 py-1">
          🏆 {earned}/{ACHIEVEMENTS.length} badges
        </span>
        <span className="rounded-full border border-line px-3 py-1">🔥 {streak.count}-day streak</span>
        <span className="rounded-full border border-line px-3 py-1 text-muted">Best: {streak.best} days</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {ACHIEVEMENTS.map((a) => {
          const got = achievements[a.id];
          const hidden = a.hidden && !got;
          return (
            <div
              key={a.id}
              data-testid={`badge-${a.id}`}
              className={cn("flex items-start gap-2.5 rounded-xl border p-3", got ? "border-accent/40 bg-accent/10" : "border-line opacity-60")}
            >
              <span className={cn("text-2xl", !got && "grayscale")}>{hidden ? "❔" : a.emoji}</span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{hidden ? "???" : a.title}</span>
                <span className="block text-xs text-muted">{hidden ? "A hidden badge" : a.description}</span>
                {got && <span className="block text-[10px] text-subtle">{new Date(got).toLocaleDateString()}</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
