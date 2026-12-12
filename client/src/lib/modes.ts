import { Code2, FlaskConical, GraduationCap, Palette, SlidersHorizontal, Sparkles, type LucideIcon } from "lucide-react";
import type { ModeId } from "../types";

// Display information for each mode. The actual system instructions
// live on the server (server/src/lib/modes.ts) so users can't tamper with them.

export interface Suggestion {
  title: string;
  prompt: string;
}

export interface ModeInfo {
  id: ModeId;
  label: string;
  tagline: string;
  icon: LucideIcon;
  suggestions: Suggestion[];
}

export const MODES: ModeInfo[] = [
  {
    id: "general",
    label: "General",
    tagline: "Everyday questions, ideas and conversation",
    icon: Sparkles,
    suggestions: [
      { title: "Explain simply", prompt: "Explain how the internet works as if I'm 12 years old." },
      { title: "Brainstorm", prompt: "Give me 10 creative weekend project ideas I can do with a laptop." },
      { title: "Plan my day", prompt: "Help me make a realistic study and rest schedule for a busy school day." },
      { title: "Compare options", prompt: "What are the pros and cons of learning Python vs JavaScript first?" },
    ],
  },
  {
    id: "developer",
    label: "Developer",
    tagline: "Explain, debug and write code",
    icon: Code2,
    suggestions: [
      { title: "Debug an error", prompt: "I get `TypeError: Cannot read properties of undefined (reading 'map')` in React. What usually causes this and how do I fix it?" },
      { title: "Write a function", prompt: "Write a TypeScript function that debounces another function, with types and a usage example." },
      { title: "Explain code", prompt: "Explain what async/await does in JavaScript with a small example." },
      { title: "Review security", prompt: "What are the most common security mistakes in a Node.js Express API?" },
    ],
  },
  {
    id: "study",
    label: "Study",
    tagline: "Learn concepts, quizzes and summaries",
    icon: GraduationCap,
    suggestions: [
      { title: "Teach me", prompt: "Teach me photosynthesis step by step, then check my understanding." },
      { title: "Make a quiz", prompt: "Create a 5-question multiple-choice quiz about the solar system." },
      { title: "Summarize", prompt: "Summarize the causes of World War I in key points I can memorize." },
      { title: "Math help", prompt: "Explain how to solve quadratic equations with the quadratic formula, with one worked example." },
    ],
  },
  {
    id: "creative",
    label: "Creative",
    tagline: "Stories, characters and worlds",
    icon: Palette,
    suggestions: [
      { title: "Story seeds", prompt: "Give me 3 story ideas for a cyberpunk mystery set in a floating city." },
      { title: "Build a character", prompt: "Create a morally gray hacker character with a backstory, motivations and a secret." },
      { title: "Worldbuilding", prompt: "Design a magic system based on sound and music, with rules and costs." },
      { title: "Write dialogue", prompt: "Write a tense dialogue between a rogue AI and the engineer who created it." },
    ],
  },
  {
    id: "research",
    label: "Research",
    tagline: "Analyze and organize information you provide",
    icon: FlaskConical,
    suggestions: [
      { title: "Summarize a source", prompt: "I'll paste an article next. Summarize it into Summary, Key Findings and Open Questions." },
      { title: "Compare sources", prompt: "Help me compare two viewpoints I'll paste below and list where they agree and disagree." },
      { title: "Research plan", prompt: "Help me create a research plan for a school report on renewable energy." },
      { title: "Organize notes", prompt: "Turn messy notes I paste next into a clear, structured outline." },
    ],
  },
  {
    id: "custom",
    label: "Custom",
    tagline: "Your own instructions (set in Settings)",
    icon: SlidersHorizontal,
    suggestions: [
      { title: "Introduce yourself", prompt: "Introduce yourself and tell me how you're configured to help me." },
      { title: "Test my setup", prompt: "Give me an example answer that shows your configured style." },
    ],
  },
];

export function getMode(id: ModeId): ModeInfo {
  return MODES.find((m) => m.id === id) ?? MODES[0];
}
