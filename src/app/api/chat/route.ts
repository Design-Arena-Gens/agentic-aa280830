import { NextRequest, NextResponse } from "next/server";
import { Chronicle, chronicles } from "@/data/hindu-history";

type ClientMessage = {
  role: "user" | "agent";
  content: string;
};

const SYNONYM_SETS: string[][] = [
  ["vedic", "rigveda", "yajna", "shruti"],
  ["upanishad", "vedanta", "brahman", "atman"],
  ["epic", "mahabharata", "ramayana", "itihasa"],
  ["gupta", "classical", "golden age", "sanskrit"],
  ["bhakti", "devotion", "alvar", "nayanmar"],
  ["maurya", "ashoka", "magadha", "nanda"],
  ["iron", "agriculture", "agrarian", "mahajanapada"],
];

const QUESTION_PATTERNS: { pattern: RegExp; prompt: string }[] = [
  { pattern: /(timeline|chronolog|when|period)/i, prompt: "Timeline" },
  { pattern: /(source|evidence|inscription|archaeolog|text)/i, prompt: "Primary Sources" },
  { pattern: /(culture|society|daily|ritual|practice)/i, prompt: "Cultural Context" },
  { pattern: /(philosophy|thought|doctrine|metaphysics|dharma)/i, prompt: "Philosophical Insight" },
  { pattern: /(compare|contrast|difference|similar)/i, prompt: "Comparative Lens" },
];

const MAX_CHRONICLES = 3;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function synonymBoost(tokens: string[], theme: string): number {
  const group = SYNONYM_SETS.find((set) => set.includes(theme));
  if (!group) return 0;
  return tokens.some((token) => group.includes(token)) ? 3 : 0;
}

function scoreChronicle(query: string, chronicle: Chronicle): number {
  const tokens = tokenize(query);
  if (!tokens.length) return 0;

  const haystack = (
    chronicle.title + " " + chronicle.period + " " + chronicle.synopsis + " " + chronicle.detail + " " + chronicle.themes.join(" ")
  ).toLowerCase();

  let score = 0;
  for (const token of tokens) {
    if (haystack.includes(token)) {
      score += 2;
    }
  }

  for (const theme of chronicle.themes) {
    score += synonymBoost(tokens, theme);
  }

  if (/source|evidence|archaeolog/i.test(query)) {
    score += chronicle.primarySources.length;
  }

  if (/philosophy|vedanta|bhakti|tantra/i.test(query) && chronicle.themes.some((t) => ["vedanta", "bhakti", "tantra"].includes(t))) {
    score += 5;
  }

  if (/empire|politic|king|dynasty/i.test(query) && chronicle.themes.some((t) => ["maurya", "gupta", "state formation"].includes(t))) {
    score += 4;
  }

  return score;
}

function detectPrompts(query: string): string[] {
  return QUESTION_PATTERNS.filter(({ pattern }) => pattern.test(query)).map(({ prompt }) => prompt);
}

function formatChronicle(chronicle: Chronicle): string {
  const sources = chronicle.primarySources.map((source) => `- ${source}`).join("\n");
  return [
    `- ${chronicle.title} (${chronicle.period})`,
    `  ${chronicle.synopsis}`,
    `  ${chronicle.detail}`,
    `  Primary attestations:\n${sources}`,
  ].join("\n");
}

function buildResponse(userMessage: string, history: ClientMessage[]): string {
  const ranked = [...chronicles]
    .map((chronicle) => ({ chronicle, score: scoreChronicle(userMessage, chronicle) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_CHRONICLES)
    .map(({ chronicle }) => chronicle);

  const prompts = detectPrompts(userMessage);
  const intro = prompts.length
    ? `Let us approach this through ${prompts.join(", ")}.`
    : "Here is how the chronicles align with your question.";

  const contextLens = history
    .filter((message) => message.role === "user")
    .slice(-3, -1)
    .map((message) => message.content)
    .join(" | ");

  const contextLine = contextLens
    ? `I am keeping in mind your earlier curiosities: ${contextLens}.`
    : "";

  if (!ranked.length) {
    return [
      intro,
      contextLine,
      "The available chronicles do not directly answer that phrasing, but consider specifying a dynasty, text, or philosophical school. I can then draw from Vedic, epic, or classical corpora with citations.",
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  const formatted = ranked.map(formatChronicle).join("\n\n");
  const synthesis = generateSynthesis(userMessage, ranked);

  return [intro, contextLine, formatted, synthesis]
    .filter((segment) => segment.trim().length > 0)
    .join("\n\n");
}

function generateSynthesis(query: string, items: Chronicle[]): string {
  const periods = items.map((item) => item.period).join(" | ");
  const themes = Array.from(new Set(items.flatMap((item) => item.themes))).slice(0, 6).join(", ");

  const orientation = /future|modern|today|contemporary/i.test(query)
    ? "While these accounts are rooted in antiquity, their ethical debates continue to influence modern Hindu thought."
    : "These strata illustrate how ritual, polity, and philosophy evolve across epochs while maintaining continuity.";

  return [
    `Synthesis: The relevant strata span ${periods}.`,
    `Key motifs: ${themes}.`,
    orientation,
    "If you wish to probe further, I can juxtapose these with material culture, philosophical commentaries, or regional retellings.",
  ].join("\n");
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { messages?: ClientMessage[] };
    const conversation = body.messages ?? [];
    const lastUser = [...conversation].reverse().find((message) => message.role === "user");

    if (!lastUser) {
      return NextResponse.json(
        {
          message:
            "I will gladly respond once you share a question about the epics, Vedic literature, or historical lineages.",
        },
        { status: 200 }
      );
    }

    const message = buildResponse(lastUser.content, conversation);

    return NextResponse.json({ message });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      {
        message:
          "An internal mantra faltered. Please try again; I will reconsult the chronicles.",
      },
      { status: 500 }
    );
  }
}
