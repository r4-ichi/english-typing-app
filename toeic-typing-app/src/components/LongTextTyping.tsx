import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import type { ChangeEvent, DragEvent } from "react";
import {
  PART_OF_SPEECH_LABELS,
  PartOfSpeech,
  PRACTICAL_TEXTS,
  PracticalText,
  TranslationDirection,
  TypingGenre,
  TypingTabMode,
} from "../data/practicalTexts";
import {
  ParsedImportResult,
  parseImportedFile,
  SAMPLE_CSV_TEMPLATE,
} from "../utils/importTexts";
import {
  matchMultiRomajiSubmit,
  romajiToHiraganaPreview,
} from "../utils/romaji";
import "./LongTextTyping.css";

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
  firstTryAccuracy: number;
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

interface LongTextTypingProps {
  isActive: boolean;
  genre?: TypingGenre;
  tabMode?: TypingTabMode;
  goals?: UserGoals;
  sessions?: SessionRecord[];
  customTexts?: PracticalText[];
  onSessionComplete?: (record: SessionRecord) => void;
  onMistakeRecord?: (mistake: MistakeRecord) => void;
  onAddCustomText?: (text: PracticalText) => void;
  onDeleteCustomText?: (id: string) => void;
}

function formatCurrentTimestamp(): string {
  const now = new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${month}/${day} ${hours}:${minutes}`;
}

type TypingPhase = "start" | "playing" | "completed";

function getRandomTextIndex(length: number, previousIndex?: number): number {
  if (length <= 1) return 0;

  let nextIndex = Math.floor(Math.random() * length);
  while (nextIndex === previousIndex) {
    nextIndex = Math.floor(Math.random() * length);
  }
  return nextIndex;
}

const DEFAULT_GOALS: UserGoals = {
  firstTryAccuracy: 90,
  normalAccuracy: 95,
  wpm: 60,
};

const TAB_MODE_LABELS: Record<
  TypingTabMode,
  { fieldName: string; modeTag: string }
> = {
  func1: { fieldName: "日本語", modeTag: "日本語" },
  func2: { fieldName: "単語", modeTag: "単語" },
  func3: { fieldName: "熟語", modeTag: "熟語" },
  func4: { fieldName: "実践文", modeTag: "実践文" },
};

const DIRECTION_META: Record<
  TranslationDirection,
  {
    short: string;
    title: string;
    badge: string;
    description: string;
    samplePrompt: string;
    sampleAnswer: string;
  }
> = {
  "en-to-ja": {
    short: "英和",
    title: "英和（英語 → 日本語）",
    badge: "英和 (英語)",
    description:
      "英語のみ表示されます。対応する日本語の意味をローマ字で入力し、Enter で提出します。",
    samplePrompt: "[動] book",
    sampleAnswer: "よやくする + Enter",
  },
  "ja-to-en": {
    short: "和英",
    title: "和英（日本語 → 英語）",
    badge: "和英 (日本語)",
    description:
      "日本語の意味のみ表示されます。伏せ字（_）の英語を自力で入力し、Enter で提出します。",
    samplePrompt: "[名] 本",
    sampleAnswer: "book + Enter",
  },
};

function getGenreDisplayName(genre: TypingGenre): string {
  switch (genre) {
    case "toeic":
      return "TOEIC";
    case "linux":
      return "Linux";
    case "toeic-recall":
      return "TOEIC";
    default:
      return genre;
  }
}

export function LongTextTyping({
  isActive,
  genre = "toeic",
  tabMode = "func2",
  goals = DEFAULT_GOALS,
  sessions = [],
  customTexts = [],
  onSessionComplete,
  onMistakeRecord,
  onAddCustomText,
  onDeleteCustomText,
}: LongTextTypingProps) {
  const [phase, setPhase] = useState<TypingPhase>("start");
  const [direction, setDirection] = useState<TranslationDirection>("en-to-ja");
  const [selectedTextIdx, setSelectedTextIdx] = useState<number>(0);

  // インポートパネル状態
  const [isImportOpen, setIsImportOpen] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [importDraft, setImportDraft] = useState<ParsedImportResult | null>(
    null
  );
  const [importTitle, setImportTitle] = useState<string>("");
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 1問ごとの回答状態
  const [currentItemIdx, setCurrentItemIdx] = useState<number>(0);
  const [currentInput, setCurrentInput] = useState<string>("");
  const [submitFeedback, setSubmitFeedback] = useState<"idle" | "wrong">("idle");
  const [hintRevealed, setHintRevealed] = useState<boolean>(false);

  // 打鍵・提出・Backspace 分離計測メトリクス
  const [startTime, setStartTime] = useState<number | null>(null);
  const [endTime, setEndTime] = useState<number | null>(null);
  const [keystrokes, setKeystrokes] = useState<number>(0);
  const [backspaceCount, setBackspaceCount] = useState<number>(0);
  const [deletedCharCount, setDeletedCharCount] = useState<number>(0);
  const [wrongSubmitCount, setWrongSubmitCount] = useState<number>(0);
  const [totalSubmitCount, setTotalSubmitCount] = useState<number>(0);
  const [hasErrorFlash, setHasErrorFlash] = useState<boolean>(false);

  // DOM参照（長い語句の中央スクロール追従用）
  const activeCharRef = useRef<HTMLSpanElement>(null);
  const errorTimeoutRef = useRef<number | null>(null);

  // 現在のジャンル・分野（単語 / 熟語）に対応するセット一覧を抽出（カスタム教材を先頭に表示）
  const filteredTexts = useMemo(() => {
    const targetGenre = genre === "toeic-recall" ? "toeic" : genre;
    const allTexts = [...customTexts, ...PRACTICAL_TEXTS];
    const matched = allTexts.filter(
      (t) => t.genre === targetGenre && t.tabMode === tabMode
    );
    return matched.length > 0 ? matched : PRACTICAL_TEXTS;
  }, [customTexts, genre, tabMode]);

  const safeTextIdx = Math.min(
    selectedTextIdx,
    Math.max(0, filteredTexts.length - 1)
  );
  const currentText = filteredTexts[safeTextIdx] || filteredTexts[0];
  const isCurrentCustom = currentText.id.startsWith("custom-");
  const sentences = currentText.sentences;
  const currentSentence = sentences[currentItemIdx] || sentences[0];
  const tabMeta = TAB_MODE_LABELS[tabMode];
  const directionMeta = DIRECTION_META[direction];

  const isEnToJa = direction === "en-to-ja";

  // 英和モード入力中のリアルタイムかなプレビュー（正解は参照しない）
  const kanaPreview = useMemo(() => {
    if (!isEnToJa) return "";
    return romajiToHiraganaPreview(currentInput);
  }, [isEnToJa, currentInput]);

  // 現在の問題のヒント文言
  const hintContent = useMemo(() => {
    if (!currentSentence) return "";
    if (isEnToJa) {
      const readings = currentSentence.readings ?? [];
      const primary = readings[0];
      const alts = readings.slice(1, 3);
      if (primary) {
        const altSuffix = alts.length > 0 ? ` / 別解: ${alts.join("・")}` : "";
        return `${primary}（${currentSentence.translation}）${altSuffix}`;
      }
      return currentSentence.translation;
    }
    return currentSentence.text;
  }, [currentSentence, isEnToJa]);

  // プレイ状態の初期化
  const resetPlayingState = useCallback(() => {
    setCurrentItemIdx(0);
    setCurrentInput("");
    setSubmitFeedback("idle");
    setHintRevealed(false);
    setStartTime(null);
    setEndTime(null);
    setKeystrokes(0);
    setBackspaceCount(0);
    setDeletedCharCount(0);
    setWrongSubmitCount(0);
    setTotalSubmitCount(0);
    setHasErrorFlash(false);
  }, []);

  const triggerErrorFlash = useCallback(() => {
    setHasErrorFlash(true);
    if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    errorTimeoutRef.current = window.setTimeout(() => {
      setHasErrorFlash(false);
    }, 240);
  }, []);

  // タイピング開始（開始画面からプレイへ / やり直し）
  const startSession = useCallback(() => {
    resetPlayingState();
    setPhase("playing");
  }, [resetPlayingState]);

  // 開始画面へ戻る（英和・和英を切り替え直す）
  const returnToStart = useCallback(() => {
    resetPlayingState();
    setPhase("start");
  }, [resetPlayingState]);

  // 開始画面で別セットへ切り替え
  const handleShuffleSetOnStart = useCallback(() => {
    setSelectedTextIdx((prev) => getRandomTextIndex(filteredTexts.length, prev));
  }, [filteredTexts.length]);

  // 完了画面から次のセットへ移動してそのまま開始
  const handleNextText = useCallback(() => {
    const nextIdx = getRandomTextIndex(filteredTexts.length, selectedTextIdx);
    setSelectedTextIdx(nextIdx);
    resetPlayingState();
    setPhase("playing");
  }, [selectedTextIdx, filteredTexts.length, resetPlayingState]);

  // ジャンルや分野（単語 / 熟語）が切り替わったらセットを先頭に戻し、開始画面へ戻る
  useEffect(() => {
    setSelectedTextIdx(0);
    setIsImportOpen(false);
    setImportDraft(null);
    setImportError(null);
    resetPlayingState();
    setPhase("start");
  }, [genre, tabMode, resetPlayingState]);

  // CSV / JSON ファイル読み込み処理
  const handleLoadImportFile = useCallback((file: File) => {
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === "string" ? reader.result : "";
        const parsed = parseImportedFile(file.name, text);
        if (parsed.sentences.length === 0) {
          setImportDraft(null);
          setImportError(
            "有効な問題行が見つかりませんでした。text と translation 列を確認してください。"
          );
          return;
        }
        setImportDraft(parsed);
        setImportTitle(parsed.suggestedTitle);
      } catch (err) {
        setImportDraft(null);
        setImportError(
          err instanceof Error ? err.message : "ファイルの読み込みに失敗しました。"
        );
      }
    };
    reader.onerror = () => {
      setImportDraft(null);
      setImportError("ファイルの読み取り中にエラーが発生しました。");
    };
    reader.readAsText(file, "UTF-8");
  }, []);

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleLoadImportFile(file);
    }
    e.target.value = "";
  };

  const handleDropFile = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleLoadImportFile(file);
    }
  };

  const handleConfirmImport = () => {
    if (!importDraft || !onAddCustomText) return;
    const targetGenre: TypingGenre =
      genre === "toeic-recall" ? "toeic" : genre;
    const trimmedTitle =
      importTitle.trim() || importDraft.suggestedTitle || "インポート教材";

    const newText: PracticalText = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      genre: targetGenre,
      tabMode,
      title: trimmedTitle,
      category: `${getGenreDisplayName(targetGenre)} / インポート`,
      description:
        importDraft.description || "ローカルからインポートした教材セット",
      sentences: importDraft.sentences,
    };

    onAddCustomText(newText);
    setSelectedTextIdx(0);
    setImportDraft(null);
    setImportTitle("");
    setImportError(null);
    setIsImportOpen(false);
  };

  const handleDeleteCurrentCustomSet = () => {
    if (!isCurrentCustom || !onDeleteCustomText) return;
    if (window.confirm(`「${currentText.title}」を削除しますか？`)) {
      onDeleteCustomText(currentText.id);
      setSelectedTextIdx(0);
    }
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_CSV_TEMPLATE], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sample-words.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 長い語句が横幅を超えた場合のみ、アクティブ文字をレーン中央へスクロール追従
  useEffect(() => {
    if (phase !== "playing") return;
    activeCharRef.current?.scrollIntoView({
      inline: "center",
      block: "nearest",
    });
  }, [phase, currentInput, currentItemIdx, direction]);

  // Enter 押下時の回答提出・正誤判定
  const handleSubmitAnswer = useCallback(() => {
    if (!currentSentence) return;

    const trimmed = currentInput.trim();
    if (trimmed.length === 0) {
      triggerErrorFlash();
      return;
    }

    const now = Date.now();
    const effectiveStartTime = startTime === null ? now : startTime;
    if (startTime === null) {
      setStartTime(now);
    }

    const nextTotalSubmits = totalSubmitCount + 1;
    setTotalSubmitCount(nextTotalSubmits);

    let isCorrect = false;
    if (isEnToJa) {
      const readings =
        currentSentence.readings && currentSentence.readings.length > 0
          ? currentSentence.readings
          : [currentSentence.translation];
      isCorrect = matchMultiRomajiSubmit(readings, currentInput).matched;
    } else {
      isCorrect = trimmed === currentSentence.text.trim();
    }

    if (isCorrect) {
      if (currentItemIdx + 1 >= sentences.length) {
        // 全問クリア：完了画面へ遷移＆セッション記録
        const finishNow = Date.now();
        setEndTime(finishNow);
        setPhase("completed");

        if (onSessionComplete) {
          const durSec = Math.max(1, (finishNow - effectiveStartTime) / 1000);
          const calcWpm = Math.round(keystrokes / 5 / (durSec / 60));
          // firstTryAccuracy: 正答率 (Answer Accuracy) = 問題数 / 総提出数
          const calcAnswerAcc =
            nextTotalSubmits > 0
              ? Math.max(
                  0,
                  Math.min(
                    100,
                    Math.round((sentences.length / nextTotalSubmits) * 100)
                  )
                )
              : 100;
          // normalAccuracy: 正確率 (Typing Accuracy) = (総打鍵数 - 削除修正文字数) / 総打鍵数
          const calcTypingAcc =
            keystrokes > 0
              ? Math.max(
                  0,
                  Math.min(
                    100,
                    Math.round(((keystrokes - deletedCharCount) / keystrokes) * 100)
                  )
                )
              : 100;

          onSessionComplete({
            id: `${Date.now()}`,
            timestamp: formatCurrentTimestamp(),
            genre,
            tabMode,
            direction,
            modeLabel: `${tabMeta.fieldName} (${directionMeta.short})`,
            title: currentText.title,
            firstTryAccuracy: calcAnswerAcc,
            normalAccuracy: calcTypingAcc,
            wpm: calcWpm,
            keystrokes,
            mistakes: wrongSubmitCount,
            backspaces: backspaceCount,
          });
        }
      } else {
        // 次の問題へ進む
        setCurrentItemIdx((prev) => prev + 1);
        setCurrentInput("");
        setSubmitFeedback("idle");
        setHintRevealed(false);
      }
    } else {
      // 誤提出：提出ミスを加算し、入力を全クリアして打ち直しやすくする
      setWrongSubmitCount((prev) => prev + 1);
      setCurrentInput("");
      setSubmitFeedback("wrong");
      triggerErrorFlash();

      if (onMistakeRecord) {
        const prompt = isEnToJa
          ? currentSentence.text
          : currentSentence.translation;
        const primaryReading = currentSentence.readings?.[0];
        const correctAnswer = isEnToJa
          ? primaryReading
            ? `${primaryReading}（${currentSentence.translation}）`
            : currentSentence.translation
          : currentSentence.text;

        onMistakeRecord({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: formatCurrentTimestamp(),
          genre,
          tabMode,
          direction,
          prompt,
          partOfSpeech: currentSentence.partOfSpeech,
          wrongAnswer: trimmed,
          wrongAnswerPreview: isEnToJa
            ? romajiToHiraganaPreview(trimmed)
            : undefined,
          correctAnswer,
          setTitle: currentText.title,
        });
      }
    }
  }, [
    currentSentence,
    currentInput,
    triggerErrorFlash,
    startTime,
    totalSubmitCount,
    isEnToJa,
    currentItemIdx,
    sentences.length,
    onSessionComplete,
    onMistakeRecord,
    keystrokes,
    deletedCharCount,
    genre,
    tabMode,
    direction,
    tabMeta.fieldName,
    directionMeta.short,
    currentText.title,
    wrongSubmitCount,
    backspaceCount,
  ]);

  // キーボードイベントハンドラ（開始画面 / プレイ中 / 完了画面）
  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // フォーム入力中やIME変換中はスキップ
      if (
        e.isComposing ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      // 1. 開始画面での操作
      if (phase === "start") {
        if (e.key === "ArrowLeft" || e.key === "1") {
          e.preventDefault();
          setDirection("en-to-ja");
        } else if (e.key === "ArrowRight" || e.key === "2") {
          e.preventDefault();
          setDirection("ja-to-en");
        } else if (e.key === "Enter") {
          e.preventDefault();
          startSession();
        }
        return;
      }

      // 2. 完了画面での操作
      if (phase === "completed") {
        if (e.key === "Enter") {
          e.preventDefault();
          handleNextText();
        } else if (e.key === "Escape") {
          e.preventDefault();
          startSession();
        }
        return;
      }

      // 3. タイピング中の操作
      if (e.key === "Escape") {
        e.preventDefault();
        startSession();
        return;
      }

      // Tab キーでヒントの表示/非表示をトグル
      if (e.key === "Tab") {
        e.preventDefault();
        setHintRevealed((prev) => !prev);
        return;
      }

      // Enter キーで回答提出・正誤判定
      if (e.key === "Enter") {
        e.preventDefault();
        handleSubmitAnswer();
        return;
      }

      // Backspace 処理（編集操作として提出ミスとは別にカウント・処理）
      if (e.key === "Backspace") {
        e.preventDefault();
        if (currentInput.length > 0) {
          let nextInput = currentInput;
          if (e.ctrlKey || e.metaKey || e.altKey) {
            if (!isEnToJa) {
              const trimmed = currentInput.replace(/\s+$/, "");
              const lastSpaceIdx = trimmed.lastIndexOf(" ");
              nextInput =
                lastSpaceIdx === -1 ? "" : trimmed.slice(0, lastSpaceIdx + 1);
            } else {
              nextInput = "";
            }
          } else {
            nextInput = currentInput.slice(0, -1);
          }
          const removedLen = currentInput.length - nextInput.length;
          if (removedLen > 0) {
            setDeletedCharCount((prev) => prev + removedLen);
          }
          setBackspaceCount((prev) => prev + 1);
          setSubmitFeedback("idle");
          setCurrentInput(nextInput);
        }
        return;
      }

      // 修飾キー付きショートカットは無視
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      // 通常の1文字入力（提出前なのでネタバレ判定はせずそのまま入力）
      if (e.key.length === 1) {
        if (e.key === " ") {
          e.preventDefault();
        }

        const now = Date.now();
        if (startTime === null) {
          setStartTime(now);
        }

        const charToAppend = isEnToJa ? e.key.toLowerCase() : e.key;
        setCurrentInput((prev) => prev + charToAppend);
        setKeystrokes((prev) => prev + 1);
        setSubmitFeedback("idle");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    };
  }, [
    isActive,
    phase,
    startSession,
    handleNextText,
    handleSubmitAnswer,
    currentInput,
    isEnToJa,
    startTime,
  ]);

  // 成績計算（正答率・タイピング正確率・WPM）
  const durationSec = Math.max(
    1,
    ((endTime || Date.now()) - (startTime || Date.now())) / 1000
  );
  const durationMin = durationSec / 60;
  const wpm = startTime ? Math.round(keystrokes / 5 / durationMin) : 0;

  const answerAccuracy =
    totalSubmitCount > 0
      ? Math.max(
          0,
          Math.min(100, Math.round((sentences.length / totalSubmitCount) * 100))
        )
      : 100;

  const typingAccuracy =
    keystrokes > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(((keystrokes - deletedCharCount) / keystrokes) * 100)
          )
        )
      : 100;

  // 結果画面用の WPM 推移データ（同じ分野の過去セッション + 今回の完了セッション）
  const completionWpmHistory = useMemo(() => {
    const matched = sessions.filter((s) => s.tabMode === tabMode);
    const sorted = [...matched].reverse();
    const pastSubset = sorted.slice(-7);
    const items = pastSubset.map((s, i) => ({
      label: `#${i + 1}`,
      wpm: s.wpm,
      isCurrent: false,
    }));
    items.push({
      label: "今回",
      wpm: wpm,
      isCurrent: true,
    });
    return items;
  }, [sessions, tabMode, wpm]);

  // WPM 推移グラフ SVG 座標計算
  const chartWidth = 640;
  const chartHeight = 150;
  const padLeft = 44;
  const padRight = 36;
  const padTop = 22;
  const padBottom = 26;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const wpmVals = completionWpmHistory.map((d) => d.wpm);
  const minWpm = Math.max(0, Math.min(goals.wpm - 15, ...wpmVals) - 5);
  const maxWpm = Math.max(goals.wpm + 15, ...wpmVals) + 5;
  const rangeWpm = Math.max(10, maxWpm - minWpm);

  const getChartX = (idx: number) => {
    if (completionWpmHistory.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (completionWpmHistory.length - 1)) * plotW;
  };

  const getChartY = (val: number) => {
    const clamped = Math.max(minWpm, Math.min(maxWpm, val));
    return padTop + plotH - ((clamped - minWpm) / rangeWpm) * plotH;
  };

  const goalY = getChartY(goals.wpm);
  const chartPoints = completionWpmHistory.map((d, i) => ({
    x: getChartX(i),
    y: getChartY(d.wpm),
    wpm: d.wpm,
    label: d.label,
    isCurrent: d.isCurrent,
  }));

  const chartPathD = chartPoints
    .map(
      (pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
    )
    .join(" ");

  const chartAreaD =
    chartPoints.length > 0
      ? `${chartPathD} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${(
          padTop + plotH
        ).toFixed(1)} L ${chartPoints[0].x.toFixed(1)} ${(
          padTop + plotH
        ).toFixed(1)} Z`
      : "";

  // 和英モード用スロット配列の生成
  const jaToEnSlots = useMemo(() => {
    if (isEnToJa || !currentSentence) return [];
    const expected = currentSentence.text;
    const totalLen = Math.max(expected.length, currentInput.length);
    return Array.from({ length: totalLen }, (_, index) => {
      const expectedChar = expected[index];
      const typedChar = currentInput[index];
      const isTyped = index < currentInput.length;
      const isCurrent = index === currentInput.length;
      const isSpaceSlot = isTyped ? typedChar === " " : expectedChar === " ";

      let charState = "char-untyped";
      let displayChar = "_";
      let isMasked = false;

      if (isTyped) {
        displayChar = typedChar;
        charState = "char-draft";
      } else if (expectedChar === " ") {
        displayChar = " ";
      } else {
        displayChar = "_";
        isMasked = true;
      }

      return {
        index,
        charState,
        displayChar,
        isMasked,
        isSpaceSlot,
        isCurrent,
      };
    });
  }, [isEnToJa, currentSentence, currentInput]);

  return (
    <div className={`longtext-container tab-mode-${tabMode}`}>
      {/* メインステージカード */}
      <div
        className={`typing-stage-card single-line-stage ${
          hasErrorFlash ? "mistake-flash" : ""
        }`}
      >
        {phase === "start" ? (
          /* ==========================================================
             タイピング開始画面（英和 / 和英 モード選択）
             ========================================================== */
          <div className="typing-start-screen">
            <div className="start-screen-header">
              <div className="start-screen-badges">
                <span className="start-field-badge">
                  {getGenreDisplayName(genre)} / {tabMeta.fieldName}
                </span>
                <span className="start-count-badge">
                  全 {sentences.length} 問
                </span>
              </div>
              <h2 className="start-screen-title">{currentText.title}</h2>
              <p className="start-screen-desc">{currentText.description}</p>

              {/* セット直接選択＆カスタムセット削除 */}
              <div className="start-set-toolbar">
                <select
                  className="start-set-select"
                  aria-label="出題セットを選択"
                  value={safeTextIdx}
                  onChange={(e) => setSelectedTextIdx(Number(e.target.value))}
                >
                  {filteredTexts.map((t, idx) => (
                    <option key={t.id} value={idx}>
                      {t.id.startsWith("custom-") ? "★ [インポート] " : ""}
                      {t.title}（{t.sentences.length}問）
                    </option>
                  ))}
                </select>
                {isCurrentCustom && onDeleteCustomText && (
                  <button
                    type="button"
                    className="btn-secondary-action btn-delete-set"
                    onClick={handleDeleteCurrentCustomSet}
                  >
                    🗑️ 削除
                  </button>
                )}
              </div>
            </div>

            {/* 英和 / 和英 のモード選択カード */}
            <div
              className="start-mode-grid"
              role="radiogroup"
              aria-label="出題形式を選択"
            >
              {(["en-to-ja", "ja-to-en"] as TranslationDirection[]).map(
                (dirKey) => {
                  const meta = DIRECTION_META[dirKey];
                  const isSelected = direction === dirKey;
                  return (
                    <button
                      key={dirKey}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      className={`mode-select-card mode-${dirKey} ${
                        isSelected ? "is-selected" : ""
                      }`}
                      onClick={() => setDirection(dirKey)}
                    >
                      <div className="mode-card-top">
                        <span className={`mode-card-pill pill-${dirKey}`}>
                          {meta.short}
                        </span>
                        {isSelected && (
                          <span className="mode-selected-check">選択中 ✓</span>
                        )}
                      </div>
                      <h3 className="mode-card-title">{meta.title}</h3>
                      <p className="mode-card-desc">{meta.description}</p>
                      <div className="mode-card-preview">
                        <span className="preview-prompt">
                          {meta.samplePrompt}
                        </span>
                        <span className="preview-arrow">→</span>
                        <span className="preview-answer">
                          {meta.sampleAnswer}
                        </span>
                      </div>
                    </button>
                  );
                }
              )}
            </div>

            <div className="start-screen-actions">
              {filteredTexts.length > 1 && (
                <button
                  type="button"
                  className="btn-secondary-action"
                  onClick={handleShuffleSetOnStart}
                >
                  🔀 別のセットに変更
                </button>
              )}
              {onAddCustomText && (
                <button
                  type="button"
                  className={`btn-secondary-action ${
                    isImportOpen ? "is-hint-active" : ""
                  }`}
                  onClick={() => {
                    setIsImportOpen((prev) => !prev);
                    setImportError(null);
                  }}
                >
                  📥 教材をインポート (CSV/JSON)
                </button>
              )}
              <button
                type="button"
                className="btn-primary-action start-launch-btn"
                onClick={startSession}
              >
                {directionMeta.short}モードでスタート (Enter) →
              </button>
            </div>

            {isImportOpen && onAddCustomText && (
              <div className="import-panel">
                <div className="import-panel-header">
                  <div>
                    <h3>教材ファイルをインポート（完全ローカル保存）</h3>
                    <p>
                      CSV / JSON をこのブラウザ（localStorage）に保存して、
                      <strong>
                        {getGenreDisplayName(genre)} / {tabMeta.fieldName}
                      </strong>{" "}
                      のセットとして追加します。外部送信は行いません。
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary-action"
                    onClick={handleDownloadSampleCsv}
                  >
                    📄 テンプレートCSVを保存
                  </button>
                </div>

                <div
                  className={`import-dropzone ${
                    isDraggingFile ? "is-dragging" : ""
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={handleDropFile}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.json,.txt"
                    hidden
                    onChange={handleFileInputChange}
                  />
                  <span className="dropzone-main">
                    ここをクリックしてファイルを選択、またはドラッグ＆ドロップ
                  </span>
                  <span className="dropzone-sub">
                    対応形式: CSV（text,partOfSpeech,translation,readings）/ JSON
                  </span>
                </div>

                {importError && (
                  <div className="import-error-msg" role="alert">
                    {importError}
                  </div>
                )}

                {importDraft && (
                  <div className="import-preview-box">
                    <div className="import-title-row">
                      <label className="import-title-label">
                        セット名:
                        <input
                          type="text"
                          className="import-title-input"
                          value={importTitle}
                          onChange={(e) => setImportTitle(e.target.value)}
                          placeholder="セット名を入力"
                        />
                      </label>
                      <span className="start-count-badge">
                        {importDraft.sentences.length} 問を検出
                      </span>
                    </div>

                    <ul className="import-preview-list">
                      {importDraft.sentences.slice(0, 3).map((item, idx) => (
                        <li key={idx}>
                          {item.partOfSpeech && (
                            <span
                              className={`pos-badge pos-${item.partOfSpeech}`}
                            >
                              {PART_OF_SPEECH_LABELS[item.partOfSpeech]}
                            </span>
                          )}
                          <strong className="preview-word">{item.text}</strong>
                          <span className="preview-arrow">→</span>
                          <span>{item.translation}</span>
                          {item.readings && item.readings.length > 0 && (
                            <span className="preview-readings">
                              （かな: {item.readings.join(" / ")}）
                            </span>
                          )}
                        </li>
                      ))}
                      {importDraft.sentences.length > 3 && (
                        <li className="preview-more">
                          … ほか {importDraft.sentences.length - 3} 問
                        </li>
                      )}
                    </ul>

                    {importDraft.warnings.length > 0 && (
                      <div className="import-warning-msg">
                        {importDraft.warnings.slice(0, 3).join(" / ")}
                        {importDraft.warnings.length > 3
                          ? `（ほか ${importDraft.warnings.length - 3} 件）`
                          : ""}
                      </div>
                    )}

                    <div className="import-panel-actions">
                      <button
                        type="button"
                        className="btn-secondary-action"
                        onClick={() => {
                          setImportDraft(null);
                          setImportTitle("");
                          setImportError(null);
                        }}
                      >
                        キャンセル
                      </button>
                      <button
                        type="button"
                        className="btn-primary-action"
                        onClick={handleConfirmImport}
                      >
                        このセットを追加
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="start-shortcut-hint">
              ← / → キーで英和・和英を切替 ・ Enter で開始 ・ プレイ中は Enter
              で提出 / Tab でヒント
            </div>
          </div>
        ) : phase === "completed" ? (
          /* ==========================================================
             完了画面（結果・WPM推移グラフ・メトリクス）
             ========================================================== */
          <div className="completion-container">
            <div className="completion-top-header">
              <h2 className="completion-title">結果</h2>
              <span className={`completion-mode-pill pill-${direction}`}>
                {tabMeta.fieldName} / {directionMeta.short}
              </span>
            </div>

            {/* 上部：WPM の推移グラフ */}
            <div className="completion-chart-wrapper">
              <div className="completion-chart-header">
                <span className="completion-chart-sub">
                  WPM 打鍵速度の推移（{tabMeta.fieldName}）
                </span>
                <span className="completion-chart-legend">
                  <span className="legend-dot current-dot" /> 今回: {wpm} WPM
                  <span className="legend-line goal-line" /> 目標: {goals.wpm}{" "}
                  WPM
                </span>
              </div>

              <div className="completion-svg-box">
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="completion-trend-svg"
                  preserveAspectRatio="xMidYMid meet"
                >
                  <defs>
                    <linearGradient
                      id="compWpmGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--char-caret)"
                        stopOpacity="0.22"
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--char-caret)"
                        stopOpacity="0.0"
                      />
                    </linearGradient>
                  </defs>

                  <line
                    x1={padLeft}
                    y1={goalY}
                    x2={chartWidth - padRight}
                    y2={goalY}
                    stroke="#ea580c"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                    opacity="0.8"
                  />
                  <text
                    x={chartWidth - padRight + 4}
                    y={goalY + 3}
                    className="svg-goal-label"
                    fill="#ea580c"
                  >
                    目標 {goals.wpm}
                  </text>

                  {chartAreaD && (
                    <path d={chartAreaD} fill="url(#compWpmGrad)" />
                  )}

                  <path
                    d={chartPathD}
                    fill="none"
                    stroke="var(--char-caret)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {chartPoints.map((pt, i) => (
                    <g key={`pt-${i}`}>
                      {pt.isCurrent && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="8"
                          fill="var(--char-caret)"
                          opacity="0.25"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={pt.isCurrent ? 5.5 : 3.8}
                        fill={
                          pt.isCurrent ? "var(--char-caret)" : "var(--bg-card)"
                        }
                        stroke="var(--char-caret)"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 8}
                        textAnchor="middle"
                        className={`svg-wpm-label ${
                          pt.isCurrent ? "is-current-wpm" : ""
                        }`}
                      >
                        {pt.wpm}
                      </text>
                      <text
                        x={pt.x}
                        y={chartHeight - 6}
                        textAnchor="middle"
                        className={`svg-session-label ${
                          pt.isCurrent ? "is-current-session" : ""
                        }`}
                      >
                        {pt.label}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </div>

            <div className="completion-metrics-grid">
              <div className="completion-metric-card">
                <span className="comp-metric-label">正答率 (Answer)</span>
                <span className="comp-metric-val highlight-acc">
                  {answerAccuracy}%
                </span>
                <span
                  className={`comp-goal-badge ${
                    answerAccuracy >= goals.firstTryAccuracy
                      ? "goal-pass"
                      : "goal-miss"
                  }`}
                >
                  目標 {goals.firstTryAccuracy}%{" "}
                  {answerAccuracy >= goals.firstTryAccuracy ? "達成 ✓" : "未達"}
                </span>
              </div>

              <div className="completion-metric-card">
                <span className="comp-metric-label">正確率 (Typing)</span>
                <span className="comp-metric-val">{typingAccuracy}%</span>
                <span
                  className={`comp-goal-badge ${
                    typingAccuracy >= goals.normalAccuracy
                      ? "goal-pass"
                      : "goal-miss"
                  }`}
                >
                  目標 {goals.normalAccuracy}%{" "}
                  {typingAccuracy >= goals.normalAccuracy ? "達成 ✓" : "未達"}
                </span>
              </div>

              <div className="completion-metric-card">
                <span className="comp-metric-label">速度 (WPM)</span>
                <span className="comp-metric-val">{wpm}</span>
                <span
                  className={`comp-goal-badge ${
                    wpm >= goals.wpm ? "goal-pass" : "goal-miss"
                  }`}
                >
                  目標 {goals.wpm} WPM {wpm >= goals.wpm ? "達成 ✓" : "未達"}
                </span>
              </div>

              <div className="completion-metric-card">
                <span className="comp-metric-label">打鍵 / 誤提出</span>
                <span className="comp-metric-val">
                  {keystrokes} <small>/ {wrongSubmitCount}</small>
                </span>
                <span className="comp-goal-badge neutral">
                  Backspace: {backspaceCount}回 ({deletedCharCount}文字修正)
                </span>
              </div>
            </div>

            <div className="completion-actions">
              <button
                type="button"
                className="btn-secondary-action"
                onClick={returnToStart}
              >
                ← 開始画面に戻る
              </button>
              <button
                type="button"
                className="btn-secondary-action"
                onClick={startSession}
              >
                もう一度挑戦 (Esc)
              </button>
              <button
                type="button"
                className="btn-primary-action"
                onClick={handleNextText}
              >
                次のセットへ (Enter) →
              </button>
            </div>
          </div>
        ) : (
          /* ==========================================================
             タイピング中画面（1問ごとに入力 → Enter で提出）
             ========================================================== */
          <div className="single-stream-window">
            {/* 上部：お題バナー（英和は英語のみ / 和英は日本語のみ） */}
            <div
              className={`stream-translation-banner ${
                isEnToJa ? "is-en-to-ja-mode" : "is-recall-mode"
              }`}
            >
              <span className="translation-badge">{directionMeta.badge}</span>
              <span className="translation-text">
                <span className="prompt-inline-row">
                  {currentSentence?.partOfSpeech && (
                    <span
                      className={`pos-badge pos-${currentSentence.partOfSpeech}`}
                    >
                      {PART_OF_SPEECH_LABELS[currentSentence.partOfSpeech]}
                    </span>
                  )}
                  <span>
                    {isEnToJa
                      ? currentSentence?.text || "..."
                      : currentSentence?.translation || "..."}
                  </span>
                </span>
              </span>
              <span className="stream-progress-pill">
                {currentItemIdx + 1} / {sentences.length}
              </span>
            </div>

            {/* ヒント表示バー（Tab またはヒントボタンでトグル） */}
            {hintRevealed && (
              <div className="stream-hint-bar" role="status">
                <span className="hint-bar-label">💡 ヒント</span>
                <span
                  className={`hint-bar-text ${
                    !isEnToJa ? "hint-text-mono" : ""
                  }`}
                >
                  {hintContent}
                </span>
              </div>
            )}

            {/* 中央：1行入力レーン */}
            <div className="stream-conveyor-viewport">
              <div className="stream-text-track">
                {isEnToJa ? (
                  <>
                    {currentInput.length === 0 ? (
                      <>
                        <span
                          ref={activeCharRef}
                          className="typing-char char-untyped char-masked char-active-target"
                        >
                          <span className="target-char-caret" />_
                        </span>
                        <span className="typing-char char-untyped char-masked">
                          _
                        </span>
                        <span className="typing-char char-untyped char-masked">
                          _
                        </span>
                      </>
                    ) : (
                      <>
                        {currentInput.split("").map((ch, idx) => (
                          <span
                            key={idx}
                            className={`typing-char char-draft ${
                              ch === " " ? "char-space" : ""
                            }`}
                          >
                            {ch}
                          </span>
                        ))}
                        <span
                          ref={activeCharRef}
                          className="typing-char char-trailing-end char-active-target"
                        >
                          <span className="target-char-caret" />
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    {jaToEnSlots.map((slot) => (
                      <span
                        key={slot.index}
                        ref={slot.isCurrent ? activeCharRef : null}
                        className={`typing-char ${slot.charState} ${
                          slot.isSpaceSlot ? "char-space" : ""
                        } ${slot.isCurrent ? "char-active-target" : ""} ${
                          slot.isMasked ? "char-masked" : ""
                        }`}
                      >
                        {slot.isCurrent && (
                          <span className="target-char-caret" />
                        )}
                        {slot.displayChar}
                      </span>
                    ))}
                    {currentInput.length >= (currentSentence?.text.length || 0) && (
                      <span
                        ref={activeCharRef}
                        className="typing-char char-trailing-end"
                      >
                        <span className="target-char-caret" />
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* 入力補助＆提出フィードバック行 */}
            <div className="typing-sub-status-row">
              {isEnToJa && (
                <div className="en-ja-kana-preview">
                  <span className="kana-preview-label">かな変換</span>
                  <span
                    className={`kana-preview-value ${
                      !kanaPreview ? "is-empty" : ""
                    }`}
                  >
                    {kanaPreview || "ローマ字で意味を入力して Enter で提出"}
                  </span>
                </div>
              )}

              {submitFeedback === "wrong" ? (
                <div className="submit-feedback-banner" role="alert">
                  不正解です — もう一度入力して Enter で提出（Tab でヒント）
                </div>
              ) : (
                !isEnToJa && (
                  <div className="submit-guide-note">
                    入力したら <strong>Enter</strong> で提出（Backspace
                    で修正 / Tab でヒント）
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </div>

      {/* 最下部コントロールバー（プレイ中のみ操作ボタンを表示） */}
      {phase === "playing" && (
        <div className="longtext-top-bar longtext-bottom-bar">
          <div className="longtext-top-actions">
            <button
              type="button"
              className="btn-secondary-action"
              onClick={returnToStart}
              title="開始画面に戻って英和/和英を切り替え"
            >
              ← 開始画面に戻る
            </button>
            <button
              type="button"
              className={`btn-secondary-action ${
                hintRevealed ? "is-hint-active" : ""
              }`}
              onClick={() => setHintRevealed((prev) => !prev)}
              title="現在問題のヒントを表示/非表示 (Tab)"
            >
              💡 {hintRevealed ? "ヒントを隠す" : "ヒント"} (Tab)
            </button>
            <button
              type="button"
              className="btn-secondary-action"
              onClick={startSession}
              title="最初からやり直す (Esc)"
            >
              ↻ 最初から
            </button>
          </div>

          <div className="longtext-bottom-hints">
            <button
              type="button"
              className="btn-primary-action btn-submit-inline"
              onClick={handleSubmitAnswer}
            >
              提出 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
