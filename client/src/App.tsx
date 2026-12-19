import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CinematicScene } from "./components/CinematicScene";
import { Columns2, KeyRound, Download, FileDown, Gamepad2, Globe, ImagePlus, Map as MapIcon, Medal, Mic, Keyboard, Palette, PanelLeft, Settings as SettingsIcon, Smile, Sparkles, SquarePen, Users, Volume2, Wand2 } from "lucide-react";
import type { Message, ModeId, PersonalityId, ServerConfig, Settings, StyleId, ThemeId } from "./types";
import { fetchHealth, fetchServerConfig } from "./lib/api";
import { storage } from "./lib/storage";
import { useToast } from "./lib/toast";
import { playSound } from "./lib/sounds";
import { MODES } from "./lib/modes";
import { CHAT_STYLES, FRIENDSHIP_NAMES, friendshipLevel, getPersonality, getTheme, setCustomPersonalityInfo, visiblePersonalities, visibleThemes } from "./lib/appearance";
import { setMascotLook } from "./lib/mascotStore";
import { setUiLanguage } from "./lib/i18n";
import { isLateNight } from "./lib/characterLife";
import { exportConversation } from "./lib/utils";
import type { ProcessedFile } from "./lib/attachments";
import { useConversations } from "./hooks/useConversations";
import { FALLBACK_LIMITS, useChat } from "./hooks/useChat";
import { Sidebar, type ServerStatus } from "./components/Sidebar";
import { ChatView } from "./components/ChatView";
import { SettingsModal, type SettingsTab } from "./components/SettingsModal";
import { Onboarding } from "./components/Onboarding";
import { ConfirmDialog } from "./components/ui/ConfirmDialog";
import { CommandPalette, type PaletteAction } from "./components/CommandPalette";
import { EasterEggs, useKonami, type EggId } from "./components/EasterEggs";
import { MascotDefs } from "./components/Mascot";
import { CharacterGallery } from "./components/CharacterGallery";
import { GamesModal } from "./components/GamesModal";
import { CodePreview } from "./components/CodePreview";
import { CompareModal } from "./components/CompareModal";
import { ShareCard } from "./components/ShareCard";
import { VoiceMode } from "./components/VoiceMode";
import { useFun } from "./hooks/useFun";
import { LoginScreen } from "./components/LoginScreen";
import { fetchAuth, logOut, type AuthInfo } from "./lib/api";
import { currentSeason } from "./lib/fun";

export default function App() {
  const notify = useToast();

  // ---------- Settings & appearance ----------
  const [settings, setSettings] = useState<Settings>(() => storage.loadSettings());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const updateSettings = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);
  const sound = useCallback((event: Parameters<typeof playSound>[0]) => playSound(event, settings.theme, settings.sounds), [settings.theme, settings.sounds]);

  setUiLanguage(settings.uiLanguage);
  useEffect(() => {
    storage.saveSettings(settings);
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.accent = settings.accent;
    root.dataset.font = settings.fontSize;
    root.dataset.fontfamily = settings.fontFamily;
    root.dataset.layout = settings.layout;
    root.dataset.cinematic = settings.cinematic ? "on" : "off";
    // Match the browser/PWA title bar to the theme.
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getTheme(settings.theme).swatch.bg);
  }, [settings]);

  // ---------- Achievements, streak, holiday events ----------
  const fun = useFun(notify, () => playSound("secret", settingsRef.current.theme, settingsRef.current.sounds));
  const { achieve, bumpStat } = fun;
  const season = settings.seasonal ? currentSeason() : null;

  // ---------- Characters: looks, friendship, secrets ----------
  setCustomPersonalityInfo(settings.customCharacter ? { name: settings.customCharacter.name, description: settings.customCharacter.description } : null);
  const [friendship, setFriendship] = useState<Record<string, number>>(() => storage.loadFriendship());
  const legends = useMemo(() => Object.keys(friendship).filter((id) => friendshipLevel(friendship[id]) >= 4) as PersonalityId[], [friendship]);
  useLayoutEffect(() => {
    setMascotLook({ theme: settings.theme, looks: settings.looks, custom: settings.customCharacter, pixel: settings.pixelArt, season, legends });
  }, [settings.theme, settings.looks, settings.customCharacter, settings.pixelArt, season, legends]);

  const friendshipRef = useRef(friendship);
  friendshipRef.current = friendship;

  /** +1 friendship point; announces level-ups. */
  const addFriendship = useCallback(
    (ids: PersonalityId[]) => {
      const next = { ...friendshipRef.current };
      for (const id of ids) {
        const before = friendshipLevel(next[id] ?? 0);
        next[id] = (next[id] ?? 0) + 1;
        const after = friendshipLevel(next[id]);
        if (after > before) {
          notify(
            after === 4
              ? `🌟 ${getPersonality(id).helper} evolved into a Legend! Look at that golden glow.`
              : `♥ ${getPersonality(id).helper} is now your ${FRIENDSHIP_NAMES[after]}! New accessories unlocked.`,
          );
          playSound("secret", settings.theme, settings.sounds);
          if (after >= 3) achieve("best-friend");
          if (after >= 4) achieve("legend");
        }
      }
      const total = Object.values(next).reduce((a, b) => a + b, 0);
      if (total >= 1) achieve("first-chat");
      if (total >= 100) achieve("chatterbox");
      friendshipRef.current = next;
      setFriendship(next);
      storage.saveFriendship(next);
    },
    [notify, settings.theme, settings.sounds, achieve],
  );

  const unlockCharacter = useCallback(
    (id: PersonalityId, how: string) => {
      setSettings((s) => (s.unlockedCharacters.includes(id) ? s : { ...s, unlockedCharacters: [...s.unlockedCharacters, id] }));
      if (!settings.unlockedCharacters.includes(id)) {
        notify(`🔓 ${how} Secret character unlocked: ${getPersonality(id).helper}! Find them in Characters.`);
        playSound("secret", settings.theme, settings.sounds);
      }
    },
    [notify, settings.unlockedCharacters, settings.theme, settings.sounds],
  );

  // ---------- Secret characters (how to find them is a secret too) ----------
  const secrets = useRef(storage.loadSecrets());
  const saveSecrets = () => storage.saveSecrets(secrets.current);
  const logoClicks = useRef<number[]>([]);

  const onPoke = () => {
    sound("click");
    secrets.current.pokes++;
    saveSecrets();
    if (secrets.current.pokes >= 20) unlockCharacter("duck", "Quack?!");
  };

  const onLogoClick = () => {
    const now = Date.now();
    logoClicks.current = [...logoClicks.current.filter((t) => now - t < 3000), now];
    if (logoClicks.current.length >= 7) {
      logoClicks.current = [];
      unlockCharacter("cosmo", "Something fell out of orbit…");
    }
  };

  const onGameResult = (r: { game: "rps"; outcome: "win" | "lose" | "tie" } | { game: "guess"; tries: number }) => {
    if (r.game === "rps") {
      if (r.outcome === "tie") return;
      secrets.current.rpsStreak = r.outcome === "win" ? secrets.current.rpsStreak + 1 : 0;
      saveSecrets();
      if (secrets.current.rpsStreak >= 5) unlockCharacter("ember", "Something is rising from the ashes…");
    } else if (r.tries <= 5) {
      unlockCharacter("inky", "Splash! Something inky appeared…");
    }
  };

  useEffect(() => {
    const seen = secrets.current.themes;
    if (!seen.includes(settings.theme)) {
      seen.push(settings.theme);
      saveSecrets();
    }
    const allThemes = visibleThemes([]).map((t) => t.id);
    if (allThemes.every((t) => seen.includes(t))) unlockCharacter("mimic", "A treasure chest just… blinked?");
  }, [settings.theme]); // eslint-disable-line react-hooks/exhaustive-deps

  // Achievements that follow from settings
  useEffect(() => {
    const secretIds = ["glitch", "nyx", "xyzzy", "duck", "cosmo", "ember", "inky", "mimic"];
    const found = settings.unlockedCharacters.filter((id) => secretIds.includes(id)).length;
    if (found >= 1) achieve("secret-hunter");
    if (found >= secretIds.length) achieve("all-secrets");
  }, [settings.unlockedCharacters, achieve]);
  useEffect(() => {
    if (Object.values(settings.looks).some((l) => l?.accessory && l.accessory !== "auto" && l.accessory !== "none")) achieve("fashionista");
  }, [settings.looks, achieve]);
  useEffect(() => {
    if (settings.customCharacter) achieve("creator");
  }, [settings.customCharacter, achieve]);
  useEffect(() => {
    if (secrets.current.themes.length >= 5) achieve("theme-hopper");
  }, [settings.theme, achieve]);
  useEffect(() => {
    const onRun = () => achieve("coder");
    window.addEventListener("nx-preview", onRun);
    window.addEventListener("nx-code-run", onRun);
    return () => {
      window.removeEventListener("nx-preview", onRun);
      window.removeEventListener("nx-code-run", onRun);
    };
  }, [achieve]);

  const [charactersOpen, setCharactersOpen] = useState(false);
  const [charactersTab, setCharactersTab] = useState<"collection" | "create" | "badges">("collection");
  const [gamesOpen, setGamesOpen] = useState(false);
  const openCharacters = (tab: "collection" | "create" | "badges" = "collection") => {
    setCharactersTab(tab);
    setCharactersOpen(true);
    setMobileSidebar(false);
  };

  // ---------- Server status ----------
  const [serverConfig, setServerConfig] = useState<ServerConfig | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerStatus>("checking");

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        const health = await fetchHealth();
        if (cancelled) return;
        setServerStatus(health.apiKeyConfigured ? "online" : "no-key");
        if (!serverConfig) setServerConfig(await fetchServerConfig());
      } catch {
        if (!cancelled) setServerStatus("offline");
      }
    };
    void check();
    const timer = setInterval(check, serverStatus === "online" ? 30_000 : 5_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [serverStatus, serverConfig]);

  // ---------- Login / access code / daily limits ----------
  const [auth, setAuth] = useState<AuthInfo | null>(null);
  const refreshAuth = useCallback(() => {
    fetchAuth()
      .then(setAuth)
      .catch(() => undefined);
  }, []);
  // Check once the server answers, and again whenever it says "please log in".
  useEffect(() => {
    if (serverStatus === "online" || serverStatus === "no-key") refreshAuth();
  }, [serverStatus, refreshAuth]);
  useEffect(() => {
    window.addEventListener("nx-auth-required", refreshAuth);
    return () => window.removeEventListener("nx-auth-required", refreshAuth);
  }, [refreshAuth]);
  const locked = !!auth && auth.mode !== "off" && !auth.user;
  const quotaNote = (() => {
    const c = auth?.usage.chat;
    if (!c?.limit) return null;
    const left = Math.max(0, c.limit - c.used);
    const reset = new Date(new Date(auth!.usage.resetsAt).getTime() + 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return left === 0 ? `Daily message limit reached. It resets at ${reset}.` : `${left} of ${c.limit} messages left today`;
  })();
  const signOut = async (everywhere = false) => {
    await logOut(everywhere);
    notify(everywhere ? "Logged out on every device" : "Logged out");
    refreshAuth();
  };

  // If the saved model is no longer allowed by the server, fall back to the server default.
  const effectiveSettings = useMemo<Settings>(() => {
    if (settings.model && serverConfig && !serverConfig.allowedModels.includes(settings.model)) return { ...settings, model: null };
    return settings;
  }, [settings, serverConfig]);

  const limits = { ...FALLBACK_LIMITS, ...serverConfig?.limits };

  // ---------- Conversations & chat ----------
  const store = useConversations(
    useCallback(() => notify("Browser storage is full. Export and delete old chats to keep saving.", "error"), [notify]),
  );
  const [draftMode, setDraftMode] = useState<ModeId>(settings.defaultMode);
  const currentMode = store.active?.mode ?? draftMode;

  const chat = useChat({
    store,
    settings: effectiveSettings,
    limits,
    draftMode,
    onEvent: (event) => {
      sound(event);
      if (event === "receive" || event === "error") refreshAuth();
      if (event === "receive") {
        const duet = settings.duetWith && settings.duetWith !== settings.personality;
        addFriendship(duet ? [settings.personality, settings.duetWith!] : [settings.personality]);
        if (duet) achieve("duet");
      }
    },
    onMemory: (facts) => {
      const current = settingsRef.current;
      const known = new Set(current.memory.map((m) => m.toLowerCase()));
      const fresh = [...new Set(facts.map((f) => f.trim()).filter((f) => f && !known.has(f.toLowerCase())))];
      if (fresh.length === 0) return;
      notify(`📝 ${getPersonality(current.personality).helper} will remember: ${fresh.join("; ")}`);
      setSettings((s) => ({ ...s, memory: [...s.memory, ...fresh.filter((f) => !s.memory.includes(f))].slice(-20) }));
    },
  });

  const changeMode = (mode: ModeId) => {
    if (store.active) store.setConversationMode(store.active.id, mode);
    else setDraftMode(mode);
  };

  const newChat = () => {
    store.setActiveId(null);
    setDraftMode(settings.defaultMode);
    setTimeout(() => document.getElementById("nx-composer")?.focus(), 0);
  };

  const send = (text: string, files: ProcessedFile[]) => {
    sound("send");
    const hour = new Date().getHours();
    if (isLateNight()) {
      unlockCharacter("nyx", "Night owl!");
      achieve("night-owl");
    }
    if (hour >= 5 && hour < 7) achieve("early-bird");
    if (settings.webSearch) achieve("web-surfer");
    if (/\b(bug|error|exception|crash|traceback|gagal|rusak)\b/i.test(text) && bumpStat("bugs") >= 10) achieve("bug-slayer");
    void chat.send(text, files, settings.webSearch);
  };

  const makeImage = (prompt: string) => {
    if (serverConfig && !serverConfig.imageEnabled) {
      notify("Image generation is turned off on this server.", "error");
      return;
    }
    sound("send");
    void chat.generateImage(prompt).then((ok) => {
      if (ok) achieve("artist");
      refreshAuth();
    });
  };

  const startAdventure = (setting: string) => {
    achieve("adventurer");
    chat.startAdventure(setting);
  };

  const switchBranch = (messageId: string, to: number) => {
    chat.switchBranch(messageId, to);
    achieve("time-traveler");
  };

  // ---------- Voice mode, model compare, share image ----------
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [sharing, setSharing] = useState<{ message: Message; question: string } | null>(null);
  const shareMessage = (message: Message) => {
    const list = store.active?.messages ?? [];
    const i = list.findIndex((m) => m.id === message.id);
    const question = [...list.slice(0, Math.max(0, i))].reverse().find((m) => m.role === "user")?.content ?? "";
    setSharing({ message, question });
  };
  const lastAssistant = [...(store.active?.messages ?? [])].reverse().find((m) => m.role === "assistant");

  const openVoice = () => {
    achieve("voice");
    setVoiceOpen(true);
  };

  // ---------- UI state ----------
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => storage.loadSidebarCollapsed());
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("model");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [onboarded, setOnboarded] = useState(() => storage.isOnboarded());
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [egg, setEgg] = useState<EggId>(null);

  useEffect(() => {
    storage.saveSidebarCollapsed(sidebarCollapsed);
  }, [sidebarCollapsed]);

  const openSettings = (tab: SettingsTab = "model") => {
    setSettingsTab(tab);
    setSettingsOpen(true);
    setMobileSidebar(false);
  };

  const toggleSidebar = () => {
    if (window.matchMedia("(max-width: 767px)").matches) setMobileSidebar((o) => !o);
    else setSidebarCollapsed((c) => !c);
  };

  const setTheme = (theme: ThemeId) => {
    updateSettings({ theme, accent: "auto" });
    playSound("click", theme, settings.sounds);
  };

  const flip = () => {
    const root = document.getElementById("root");
    if (!root) return;
    root.classList.remove("nx-flip");
    void root.offsetWidth; // restart the animation
    root.classList.add("nx-flip");
    setTimeout(() => root.classList.remove("nx-flip"), 1200);
  };

  // ---------- Easter egg: Konami code unlocks the secret theme ----------
  useKonami(() => {
    const already = settings.unlockedThemes.includes("vapor");
    updateSettings({ unlockedThemes: already ? settings.unlockedThemes : [...settings.unlockedThemes, "vapor"], theme: "vapor", accent: "auto" });
    playSound("secret", "vapor", true);
    setEgg("party");
    notify(already ? "ａｅｓｔｈｅｔｉｃ　ｍｏｄｅ" : "Cheat code accepted! Secret theme unlocked: Vaporwave");
    setTimeout(() => unlockCharacter("glitch", "A pixel glitched out of the game…"), 1500);
  });

  // ---------- Slash commands (typed in the message box) ----------
  const themes = visibleThemes(settings.unlockedThemes);
  const pickable = visiblePersonalities(settings.unlockedCharacters, !!settings.customCharacter);
  const runCommand = (name: string, arg?: string): boolean => {
    switch (name) {
      case "new":
        newChat();
        return true;
      case "theme": {
        const t = themes.find((x) => x.id === arg || x.label.toLowerCase() === arg);
        if (!t) {
          notify(`Unknown theme. Try: ${themes.map((x) => x.id).join(", ")}`, "error");
          return true;
        }
        setTheme(t.id);
        notify(`Theme: ${t.label}`);
        return true;
      }
      case "style": {
        const st = CHAT_STYLES.find((x) => x.id === arg);
        if (!st) {
          notify(`Unknown style. Try: ${CHAT_STYLES.map((x) => x.id).join(", ")}`, "error");
          return true;
        }
        updateSettings({ chatStyle: st.id as StyleId });
        notify(`Chat style: ${st.label}`);
        return true;
      }
      case "personality": {
        const pe = pickable.find((x) => x.id === arg || x.label.toLowerCase() === arg || x.helper.toLowerCase() === arg);
        if (!pe) {
          notify(`Unknown personality. Try: ${pickable.map((x) => x.id).join(", ")}`, "error");
          return true;
        }
        updateSettings({ personality: pe.id, duetWith: settings.duetWith === pe.id ? null : settings.duetWith });
        sound("click");
        notify(`${pe.emoji} ${pe.helper} (${pe.label}): “${pe.sample}”`);
        return true;
      }
      case "mode": {
        const m = MODES.find((x) => x.id === arg);
        if (!m) {
          notify(`Unknown mode. Try: ${MODES.map((x) => x.id).join(", ")}`, "error");
          return true;
        }
        changeMode(m.id);
        notify(`Mode: ${m.label}`);
        return true;
      }
      case "web":
        updateSettings({ webSearch: !settings.webSearch });
        notify(settings.webSearch ? "Web search off" : "Web search on");
        return true;
      case "sounds":
        updateSettings({ sounds: !settings.sounds });
        if (!settings.sounds) playSound("receive", settings.theme, true);
        notify(settings.sounds ? "Sounds off" : "Sounds on");
        return true;
      case "export":
        if (store.active) exportConversation(store.active, "md");
        else notify("Open a chat first.", "error");
        return true;
      case "help":
        setPaletteOpen(true);
        return true;
      case "matrix":
        setEgg("matrix");
        playSound("secret", "hacker", settings.sounds);
        return true;
      case "party":
        setEgg("party");
        sound("secret");
        return true;
      case "flip":
        flip();
        return true;
      case "duet": {
        if (!arg || arg === "off") {
          updateSettings({ duetWith: null });
          notify("Duet off");
          return true;
        }
        const pe = pickable.find((x) => x.id === arg || x.helper.toLowerCase() === arg);
        if (!pe || pe.id === "mine") {
          notify(`Unknown character. Try: ${pickable.filter((x) => x.id !== "mine").map((x) => x.id).join(", ")}`, "error");
          return true;
        }
        if (pe.id === settings.personality) {
          notify(`${pe.helper} is already chatting. Pick a different partner.`, "error");
          return true;
        }
        updateSettings({ duetWith: pe.id });
        notify(`🎤 Duet: ${getPersonality(settings.personality).helper} & ${pe.helper} will answer together`);
        return true;
      }
      case "characters":
        openCharacters();
        return true;
      case "badges":
        openCharacters("badges");
        return true;
      case "image":
        if (!arg) {
          notify("Describe the picture, e.g. /image a pixel-art dragon", "error");
          return true;
        }
        makeImage(arg);
        return true;
      case "compare":
        setCompareOpen(true);
        return true;
      case "voice":
        openVoice();
        return true;
      case "adventure":
        startAdventure(arg ?? "");
        return true;
      case "pdf":
        setTimeout(() => window.print(), 50);
        return true;
      case "play":
        setGamesOpen(true);
        return true;
      case "companion":
        updateSettings({ companion: !settings.companion });
        notify(settings.companion ? "Companion hidden" : "Companion on (shows during chats)");
        return true;
      case "xyzzy":
        unlockCharacter("xyzzy", "A hollow voice says “Plugh.”");
        return true;
      case "sudo":
        notify("Nice try. This incident will be reported. 😏");
        sound("error");
        return true;
      default:
        return false;
    }
  };

  // ---------- Command palette actions ----------
  const paletteActions: PaletteAction[] = [
    { id: "new", group: "Actions", label: "New chat", icon: <SquarePen className="size-4" />, hint: "Ctrl+Alt+N", run: newChat },
    { id: "web", group: "Actions", label: settings.webSearch ? "Turn web search off" : "Turn web search on", icon: <Globe className="size-4" />, run: () => runCommand("web") },
    { id: "sidebar", group: "Actions", label: "Toggle sidebar", icon: <PanelLeft className="size-4" />, hint: "Ctrl+B", run: toggleSidebar },
    { id: "settings", group: "Actions", label: "Open settings", icon: <SettingsIcon className="size-4" />, hint: "Ctrl+,", run: () => openSettings() },
    { id: "themes", group: "Actions", label: "Browse themes", icon: <Palette className="size-4" />, run: () => openSettings("appearance") },
    { id: "export", group: "Actions", label: "Export this chat (.md)", icon: <Download className="size-4" />, run: () => runCommand("export") },
    { id: "sounds", group: "Actions", label: settings.sounds ? "Turn sound effects off" : "Turn sound effects on", icon: <Volume2 className="size-4" />, run: () => runCommand("sounds") },
    {
      id: "effects",
      group: "Actions",
      label: settings.effects ? "Turn animated background off" : "Turn animated background on",
      icon: <Sparkles className="size-4" />,
      run: () => updateSettings({ effects: !settings.effects }),
    },
    { id: "shortcuts", group: "Actions", label: "Keyboard shortcuts", icon: <Keyboard className="size-4" />, run: () => openSettings("shortcuts") },
    ...(serverConfig?.imageEnabled ? [{ id: "image", group: "Actions", label: "Make a picture (/image)", icon: <ImagePlus className="size-4" />, run: () => document.getElementById("nx-composer")?.focus() }] : []),
    { id: "voice", group: "Actions", label: "Hands-free voice mode", icon: <Mic className="size-4" />, run: openVoice },
    { id: "compare", group: "Actions", label: "Compare models", icon: <Columns2 className="size-4" />, run: () => setCompareOpen(true) },
    { id: "pdf", group: "Actions", label: "Save this chat as PDF", icon: <FileDown className="size-4" />, run: () => setTimeout(() => window.print(), 50) },
    { id: "prompts", group: "Actions", label: "Manage saved prompts", icon: <Wand2 className="size-4" />, run: () => openSettings("prompts") },
    ...(auth?.mode !== "off" && auth?.user ? [{ id: "logout", group: "Actions", label: "Log out", icon: <KeyRound className="size-4" />, run: () => void signOut() }] : []),
    { id: "badges", group: "Characters", label: "Badges & streak", icon: <Medal className="size-4" />, run: () => openCharacters("badges") },
    { id: "adventure", group: "Characters", label: "Start a text adventure", icon: <MapIcon className="size-4" />, run: () => startAdventure("") },
    ...themes.map((t) => ({
      id: `theme-${t.id}`,
      group: "Themes",
      label: `Theme: ${t.label}`,
      keywords: `${t.category} ${t.description}`,
      icon: <span className="size-3 rounded-full" style={{ background: `linear-gradient(135deg, ${t.swatch.accent[0]}, ${t.swatch.accent[1]})` }} />,
      run: () => setTheme(t.id),
    })),
    ...MODES.map((m) => ({ id: `mode-${m.id}`, group: "Modes", label: `Mode: ${m.label}`, icon: <m.icon className="size-4" />, run: () => changeMode(m.id) })),
    { id: "characters", group: "Characters", label: "Character collection", icon: <Users className="size-4" />, run: () => openCharacters() },
    { id: "create-character", group: "Characters", label: "Create your own character", icon: <Smile className="size-4" />, run: () => openCharacters("create") },
    { id: "play", group: "Characters", label: "Play a mini-game", icon: <Gamepad2 className="size-4" />, run: () => setGamesOpen(true) },
    ...(settings.duetWith ? [{ id: "duet-off", group: "Characters", label: "Turn duet off", icon: <Users className="size-4" />, run: () => runCommand("duet", "off") }] : []),
    ...pickable.map((pe) => ({
      id: `personality-${pe.id}`,
      group: "Personalities",
      label: `Personality: ${pe.group === "Mine" ? pe.helper : pe.label}`,
      keywords: `${pe.helper} ${pe.description}`,
      icon: <span className="text-sm leading-none">{pe.emoji}</span>,
      run: () => updateSettings({ personality: pe.id }),
    })),
    ...CHAT_STYLES.map((st) => ({
      id: `style-${st.id}`,
      group: "Chat styles",
      label: `Style: ${st.label}`,
      icon: <st.icon className="size-4" />,
      run: () => updateSettings({ chatStyle: st.id }),
    })),
    { id: "egg-party", group: "Fun", label: "Party time", icon: <Wand2 className="size-4" />, run: () => runCommand("party") },
  ];

  // ---------- Keyboard shortcuts ----------
  const anyModalOpen = locked || settingsOpen || pendingDelete !== null || !onboarded || paletteOpen || charactersOpen || gamesOpen || compareOpen || voiceOpen;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (onboarded) setPaletteOpen((o) => !o);
        return;
      }
      if (anyModalOpen) return;
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

      if (ctrl && e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        newChat();
      } else if (ctrl && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      } else if (ctrl && e.key === ",") {
        e.preventDefault();
        openSettings();
      } else if (e.key === "Escape" && chat.isStreaming) {
        e.preventDefault();
        chat.stop();
      } else if (e.key === "/" && !typing && !ctrl) {
        e.preventDefault();
        document.getElementById("nx-composer")?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const serverNotice =
    serverStatus === "offline"
      ? "Server offline. Start the backend with npm run dev in the server folder."
      : serverStatus === "no-key"
        ? "No Gemini API key on the server. Add GEMINI_API_KEY to server/.env and restart it."
        : null;

  const deleteTarget = store.conversations.find((c) => c.id === pendingDelete);
  const clearEgg = useCallback(() => setEgg(null), []);

  return (
    <div className="nx-app flex h-dvh overflow-hidden bg-bg text-fg">
      <MascotDefs />
      {settings.cinematic && <CinematicScene theme={settings.theme} colorKey={`${settings.theme}-${settings.accent}`} />}
      <Sidebar
        conversations={store.conversations}
        folders={store.folders}
        activeId={store.activeId}
        streamingId={chat.streamingConversationId}
        mode={currentMode}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileSidebar}
        serverStatus={serverStatus}
        onSelect={store.setActiveId}
        onNewChat={newChat}
        onRename={store.renameConversation}
        onDelete={setPendingDelete}
        onTogglePin={store.togglePin}
        onMoveToFolder={store.moveToFolder}
        onCreateFolder={store.createFolder}
        onRenameFolder={store.renameFolder}
        onDeleteFolder={store.deleteFolder}
        onModeChange={changeMode}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileSidebar(false)}
        onOpenSettings={() => openSettings()}
        onOpenThemes={() => openSettings("appearance")}
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenCharacters={() => openCharacters()}
        onOpenGames={() => setGamesOpen(true)}
        onLogoClick={onLogoClick}
      />

      <ChatView
        conversation={store.active}
        mode={currentMode}
        onModeChange={changeMode}
        settings={settings}
        onSettingsChange={updateSettings}
        limits={limits}
        onSend={send}
        onEdit={chat.editMessage}
        onCommand={runCommand}
        onStop={chat.stop}
        onRegenerate={chat.regenerate}
        onNewChat={newChat}
        onOpenSidebar={() => setMobileSidebar(true)}
        onOpenSettings={() => openSettings("instructions")}
        onPoke={onPoke}
        onOpenCharacters={() => openCharacters()}
        onImage={makeImage}
        imageEnabled={!!serverConfig?.imageEnabled}
        onSwitchBranch={switchBranch}
        onShare={shareMessage}
        onVoiceMode={openVoice}
        onManagePrompts={() => openSettings("prompts")}
        streak={fun.streak.count}
        season={season}
        isStreaming={chat.isStreaming}
        serverNotice={serverNotice}
        quotaNote={quotaNote}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={updateSettings}
        serverConfig={serverConfig}
        conversations={store.conversations}
        onClearAll={() => {
          chat.stop();
          store.clearAll();
        }}
        onImport={store.importConversations}
        initialTab={settingsTab}
        account={auth && auth.mode !== "off" ? { mode: auth.mode, user: auth.user, usage: auth.usage } : null}
        onLogOut={(everywhere) => void signOut(everywhere)}
        onOpenCharacters={() => {
          setSettingsOpen(false);
          openCharacters();
        }}
      />

      <CharacterGallery
        open={charactersOpen}
        onClose={() => setCharactersOpen(false)}
        settings={settings}
        onChange={updateSettings}
        friendship={friendship}
        initialTab={charactersTab}
        achievements={fun.achievements}
        streak={fun.streak}
      />

      <GamesModal
        open={gamesOpen}
        onClose={() => setGamesOpen(false)}
        personality={settings.personality}
        onSound={sound}
        onWin={() => {
          addFriendship([settings.personality]);
          if (bumpStat("wins") >= 10) achieve("gamer");
        }}
        onResult={onGameResult}
        onAdventure={startAdventure}
        onQuiz={(topic) =>
          send(
            topic
              ? `Let's play a quiz about ${topic}! Ask me one multiple-choice question at a time (A–D), wait for my answer, tell me if I'm right, keep score, and stop after 5 questions.`
              : "Let's play a quiz on a surprise fun topic! Ask me one multiple-choice question at a time (A–D), wait for my answer, tell me if I'm right, keep score, and stop after 5 questions.",
            [],
          )
        }
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        actions={paletteActions}
        conversations={store.conversations}
        onSelectConversation={(id) => {
          store.setActiveId(id);
          setMobileSidebar(false);
        }}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete conversation?"
        description={`"${deleteTarget?.title ?? ""}" will be permanently deleted from this browser, including its attachments.`}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete === chat.streamingConversationId) chat.stop();
          if (pendingDelete) store.deleteConversation(pendingDelete);
          setPendingDelete(null);
        }}
      />

      <EasterEggs egg={egg} onDone={clearEgg} />

      <CodePreview />

      <CompareModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        models={serverConfig?.allowedModels ?? [settings.model ?? "gemini-3.8-flash"]}
        defaultModel={settings.model ?? serverConfig?.defaultModel ?? "gemini-3.8-flash"}
        style={settings.chatStyle}
        language={settings.responseLanguage}
      />

      {voiceOpen && (
        <VoiceMode
          personality={settings.personality}
          language={settings.responseLanguage}
          lastAssistant={lastAssistant}
          isStreaming={chat.isStreaming}
          onSend={(text) => send(text, [])}
          onClose={() => setVoiceOpen(false)}
        />
      )}

      {sharing && (
        <ShareCard
          message={sharing.message}
          question={sharing.question}
          onDone={(ok) => {
            setSharing(null);
            notify(ok ? "Saved the reply as an image 🖼️" : "Couldn't create the image.", ok ? "success" : "error");
          }}
        />
      )}

      {locked && auth && <LoginScreen auth={auth} personality={settings.personality} onDone={refreshAuth} />}

      {!onboarded && !locked && (
        <Onboarding
          serverStatus={serverStatus}
          theme={settings.theme}
          onThemeChange={(theme) => updateSettings({ theme, accent: "auto" })}
          onFinish={(mode) => {
            storage.setOnboarded();
            setOnboarded(true);
            updateSettings({ defaultMode: mode });
            setDraftMode(mode);
          }}
        />
      )}
    </div>
  );
}
