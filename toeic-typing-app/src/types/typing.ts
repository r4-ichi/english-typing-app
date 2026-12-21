import type {
  PartOfSpeech,
  TranslationDirection,
  TypingGenre,
  TypingTabMode,
} from "../data/practicalTexts";

export interface UserGoals {
  firstTryAccuracy: number;
  normalAccuracy: number;
  wpm: number;
}

export interface SessionRecord {
  id: string;
  timestamp: string;
  genre: TypingGenre;
  tabMode: TypingTabMode;
  direction?: TranslationDirection;
  modeLabel: string;
  title: string;
  /** 正答率 (Answer Accuracy) */
  firstTryAccuracy: number;
  /** 正確率 (Typing Accuracy) */
  normalAccuracy: number;
  wpm: number;
  keystrokes: number;
  mistakes: number;
  backspaces?: number;
}

export interface MistakeRecord {
  id: string;
  timestamp: string;
  genre: TypingGenre;
  tabMode: TypingTabMode;
  direction: TranslationDirection;
  /** 出題されたお題（英和なら英語、和英なら日本語の意味） */
  prompt: string;
  /** 品詞（単語の品詞区別がある場合） */
  partOfSpeech?: PartOfSpeech;
  /** ユーザーが提出した誤答（英和なら入力ローマ字、和英なら入力英語） */
  wrongAnswer: string;
  /** 英和モード時のみ：誤答ローマ字のかな変換プレビュー */
  wrongAnswerPreview?: string;
  /** 正解表示（英和なら代表かな＋日本語意味、和英なら正解英語） */
  correctAnswer: string;
  /** セット名 */
  setTitle: string;
}

export type TypingPhase = "start" | "playing" | "completed";

export interface CompletedSessionMetrics {
  recordId: string;
  answerAccuracy: number;
  typingAccuracy: number;
  wpm: number;
  keystrokes: number;
  wrongSubmitCount: number;
  backspaceCount: number;
  deletedCharCount: number;
}

export const DEFAULT_GOALS: UserGoals = {
  firstTryAccuracy: 90,
  normalAccuracy: 95,
  wpm: 60,
};

export const TAB_MODE_LABELS: Record<
  TypingTabMode,
  { fieldName: string; modeTag: string }
> = {
  func1: { fieldName: "日本語", modeTag: "日本語" },
  func2: { fieldName: "単語", modeTag: "単語" },
  func3: { fieldName: "熟語", modeTag: "熟語" },
  func4: { fieldName: "実践文", modeTag: "実践文" },
};

export const DIRECTION_META: Record<
  TranslationDirection,
  {
    keyTag: string;
    short: string;
    title: string;
    badge: string;
    description: string;
    samplePrompt: string;
    sampleAnswer: string;
  }
> = {
  "en-to-ja": {
    keyTag: "[A]",
    short: "英和",
    title: "英和（英語 → 日本語）",
    badge: "英和 (英語)",
    description:
      "英語のみ表示されます。対応する日本語の意味をローマ字で入力し、Enter で提出します。",
    samplePrompt: "[動] book",
    sampleAnswer: "よやくする + Enter",
  },
  "ja-to-en": {
    keyTag: "[B]",
    short: "和英",
    title: "和英（日本語 → 英語）",
    badge: "和英 (日本語)",
    description:
      "日本語の意味のみ表示されます。伏せ字（_）の英語を自力で入力し、Enter で提出します。",
    samplePrompt: "[名] 本",
    sampleAnswer: "book + Enter",
  },
};

export function formatCurrentTimestamp(): string {
  const now = new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${month}/${day} ${hours}:${minutes}`;
}

export function getRandomTextIndex(
  length: number,
  previousIndex?: number
): number {
  if (length <= 1) return 0;

  let nextIndex = Math.floor(Math.random() * length);
  while (nextIndex === previousIndex) {
    nextIndex = Math.floor(Math.random() * length);
  }
  return nextIndex;
}

export function getGenreDisplayName(genre: TypingGenre): string {
  switch (genre) {
    case "toeic":
      return "English";
    case "linux":
      return "情報・IT";
    case "toeic-recall":
      return "English";
    default:
      return genre;
  }
}
