import { useState, useEffect, useCallback, useMemo } from "react";
import {
  PRACTICAL_TEXTS,
  type TranslationDirection,
  type TypingGenre,
  type TypingTabMode,
} from "../../data/practicalTexts";
import {
  DEFAULT_GOALS,
  getRandomTextIndex,
  type CompletedSessionMetrics,
  type MistakeRecord,
  type SessionRecord,
  type TypingPhase,
  type UserGoals,
} from "../../types/typing";
import { StartScreen } from "./StartScreen";
import { PlayScreen } from "./PlayScreen";
import { ResultScreen } from "./ResultScreen";
import "./TypingSession.css";

interface TypingSessionProps {
  isActive: boolean;
  genre?: TypingGenre;
  tabMode?: TypingTabMode;
  goals?: UserGoals;
  sessions?: SessionRecord[];
  onSessionComplete?: (record: SessionRecord) => void;
  onMistakeRecord?: (mistake: MistakeRecord) => void;
}

export function TypingSession({
  isActive,
  genre = "toeic",
  tabMode = "func2",
  goals = DEFAULT_GOALS,
  sessions = [],
  onSessionComplete,
  onMistakeRecord,
}: TypingSessionProps) {
  const [phase, setPhase] = useState<TypingPhase>("start");
  const [direction, setDirection] = useState<TranslationDirection>("en-to-ja");
  const [selectedTextIdx, setSelectedTextIdx] = useState<number>(0);
  const [sessionNonce, setSessionNonce] = useState<number>(0);
  const [lastMetrics, setLastMetrics] =
    useState<CompletedSessionMetrics | null>(null);

  const filteredTexts = useMemo(() => {
    const targetGenre = genre === "toeic-recall" ? "toeic" : genre;
    const matched = PRACTICAL_TEXTS.filter(
      (t) => t.genre === targetGenre && t.tabMode === tabMode
    );
    return matched.length > 0 ? matched : PRACTICAL_TEXTS;
  }, [genre, tabMode]);

  const safeTextIdx = Math.min(
    selectedTextIdx,
    Math.max(0, filteredTexts.length - 1)
  );
  const currentText = filteredTexts[safeTextIdx] || filteredTexts[0];

  // ジャンル・分野が切り替わったらセットを先頭に戻し、開始画面へ戻る
  useEffect(() => {
    setSelectedTextIdx(0);
    setPhase("start");
    setLastMetrics(null);
  }, [genre, tabMode]);

  const handleStart = useCallback(() => {
    setLastMetrics(null);
    setSessionNonce((prev) => prev + 1);
    setPhase("playing");
  }, []);

  const handleReturnToStart = useCallback(() => {
    setLastMetrics(null);
    setPhase("start");
  }, []);

  const handleRetry = useCallback(() => {
    setLastMetrics(null);
    setSessionNonce((prev) => prev + 1);
    setPhase("playing");
  }, []);

  const handleNextSet = useCallback(() => {
    const nextIdx = getRandomTextIndex(filteredTexts.length, safeTextIdx);
    setSelectedTextIdx(nextIdx);
    setLastMetrics(null);
    setSessionNonce((prev) => prev + 1);
    setPhase("playing");
  }, [filteredTexts.length, safeTextIdx]);

  const handleComplete = useCallback(
    (metrics: CompletedSessionMetrics, record: SessionRecord) => {
      setLastMetrics(metrics);
      setPhase("completed");
      onSessionComplete?.(record);
    },
    [onSessionComplete]
  );

  return (
    <div className={`typing-session-container tab-mode-${tabMode}`}>
      {phase === "start" && (
        <StartScreen
          isActive={isActive}
          genre={genre}
          tabMode={tabMode}
          currentText={currentText}
          direction={direction}
          onSelectDirection={setDirection}
          onStart={handleStart}
        />
      )}

      {phase === "playing" && (
        <PlayScreen
          key={`${currentText.id}-${direction}-${sessionNonce}`}
          isActive={isActive}
          genre={genre}
          tabMode={tabMode}
          direction={direction}
          currentText={currentText}
          onReturnToStart={handleReturnToStart}
          onRetry={handleRetry}
          onComplete={handleComplete}
          onMistakeRecord={onMistakeRecord}
        />
      )}

      {phase === "completed" && lastMetrics && (
        <ResultScreen
          isActive={isActive}
          tabMode={tabMode}
          direction={direction}
          goals={goals}
          sessions={sessions}
          metrics={lastMetrics}
          onReturnToStart={handleReturnToStart}
          onRetry={handleRetry}
          onNextSet={handleNextSet}
        />
      )}
    </div>
  );
}
