export type VoiceProfile = {
  tone: string;
  principles: string[];
  avoid: string[];
  exemplars: string[];
  avgLength: number;
  learnedSummary: string;
};

export type VoiceScore = {
  score: number;
  notes: string[];
};

export function scoreVoice(text: string, profile: VoiceProfile): VoiceScore {
  let score = 78;
  const notes: string[] = [];
  const lower = text.toLowerCase();
  for (const word of profile.avoid) {
    const needle = word.trim().toLowerCase();
    if (needle && lower.includes(needle)) {
      score -= 22;
      notes.push(`Drop “${word}”. It is on this brand’s avoid list.`);
    }
  }
  const exemplarWords = new Set(
    profile.exemplars
      .join(" ")
      .toLowerCase()
      .split(/\W+/)
      .filter((word) => word.length > 4),
  );
  const words = lower.split(/\W+/).filter((word) => word.length > 4);
  const hits = words.filter((word) => exemplarWords.has(word)).length;
  if (profile.exemplars.length === 0) {
    notes.push("No saved posts yet, so this score only checks the avoid list.");
  } else if (hits >= 2) {
    score += 12;
    notes.push("Shares words with posts this brand already shipped.");
  } else {
    score -= 6;
    notes.push("Little overlap with the brand’s own posts.");
  }
  if (profile.avgLength > 0 && Math.abs(text.length - profile.avgLength) > profile.avgLength) {
    score -= 8;
    notes.push("Much longer or shorter than the usual post.");
  }
  if (profile.tone && lower.length > 0) {
    notes.push(`Voice on file: ${profile.tone}`);
  }
  return { score: Math.max(0, Math.min(100, score)), notes };
}

export function emptyVoice(): VoiceProfile {
  return {
    tone: "",
    principles: [],
    avoid: [],
    exemplars: [],
    avgLength: 0,
    learnedSummary: "",
  };
}
