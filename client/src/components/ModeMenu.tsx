import type { ModeId, StyleId } from "../types";
import { MODES } from "../lib/modes";
import { CHAT_STYLES } from "../lib/appearance";
import { ChipMenu } from "./ui/ChipMenu";

const MODE_ITEMS = MODES.map((m) => ({ id: m.id, label: m.label, description: m.tagline, icon: m.icon }));

/** Composer chip that shows and changes the current mode. */
export function ModeMenu({ mode, onChange, disabled }: { mode: ModeId; onChange: (mode: ModeId) => void; disabled?: boolean }) {
  return <ChipMenu value={mode} items={MODE_ITEMS} onChange={onChange} title="Mode" disabled={disabled} />;
}

/** Composer chip that shows and changes the chat style (tone/length of replies). */
export function StyleMenu({ style, onChange, disabled }: { style: StyleId; onChange: (style: StyleId) => void; disabled?: boolean }) {
  return <ChipMenu value={style} items={CHAT_STYLES} onChange={onChange} title="Chat style" tone="subtle" disabled={disabled} compactOnMobile />;
}
