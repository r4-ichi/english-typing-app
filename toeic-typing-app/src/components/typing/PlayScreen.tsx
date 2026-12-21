import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  PART_OF_SPEECH_LABELS,
  type PracticalText,
  type TranslationDirection,
  type TypingGenre,
  type TypingTabMode,
} from "../../data/practicalTexts";
import {
  matchMultiRomajiSubmit,
  romajiToHiraganaPreview,
} from "../../utils/romaji";
import {
  DIRECTION_META,
  formatCurrentTimestamp,
  TAB_MODE_LABELS,
  type CompletedSessionMetrics,
  type MistakeRecord,
  type SessionRecord,
} from "../../types/typing";
import "./PlayScreen.css";

interface PlayScreenProps {
  isActive: boolean;
  genre: TypingGenre;
  tabMode: TypingTabMode;
  direction: TranslationDirection;
  currentText: PracticalText;
  onReturnToStart: () => void;
  onRetry: () => void;
  onComplete: (metrics: CompletedSessionMetrics, record: SessionRecord) => void;
  onMistakeRecord?: (mistake: MistakeRecord) => void;
}

export function PlayScreen({
  isActive,
  genre,
  tabMode,
  direction,
  currentText,
  onReturnToStart,
  onRetry,
  onComplete,
  onMistakeRecord,
}: PlayScreenProps) {
  const sentences = currentText.sentences;
  const tabMeta = TAB_MODE_LABELS[tabMode];
  const directionMeta = DIRECTION_META[direction];
  const isEnToJa = direction === "en-to-ja";

  const [currentItemIdx, setCurrentItemIdx] = useState<number>(0);
  const [currentInput, setCurrentInput] = useState<string>("");
  const [submitFeedback, setSubmitFeedback] = useState<"idle" | "wrong">("idle");
  const [hintRevealed, setHintRevealed] = useState<boolean>(false);

  // 打鍵・提出・Backspace 分離計測メトリクス
  const [startTime, setStartTime] = useState<number | null>(null);
  const [keystrokes, setKeystrokes] = useState<number>(0);
  const [backspaceCount, setBackspaceCount] = useState<number>(0);
  const [deletedCharCount, setDeletedCharCount] = useState<number>(0);
  const [wrongSubmitCount, setWrongSubmitCount] = useState<number>(0);
  const [totalSubmitCount, setTotalSubmitCount] = useState<number>(0);
  const [hasErrorFlash, setHasErrorFlash] = useState<boolean>(false);

  const activeCharRef = useRef<HTMLSpanElement>(null);
  const errorTimeoutRef = useRef<number | null>(null);
  const currentSentence = sentences[currentItemIdx] || sentences[0];

  const triggerErrorFlash = useCallback(() => {
    setHasErrorFlash(true);
    if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    errorTimeoutRef.current = window.setTimeout(() => {
      setHasErrorFlash(false);
    }, 240);
  }, []);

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

  // 長い語句が横幅を超えた場合のみ、アクティブ文字をレーン中央へスクロール追従
  useEffect(() => {
    activeCharRef.current?.scrollIntoView({
      inline: "center",
      block: "nearest",
    });
  }, [currentInput, currentItemIdx, direction]);

  // クリーンアップ
  useEffect(() => {
    return () => {
      if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    };
  }, []);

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
        const finishNow = Date.now();
        const durSec = Math.max(1, (finishNow - effectiveStartTime) / 1000);
        const calcWpm = Math.round(keystrokes / 5 / (durSec / 60));
        // 正答率 (Answer Accuracy) = 問題数 / 総提出数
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
        // 正確率 (Typing Accuracy) = (総打鍵数 - 削除修正文字数) / 総打鍵数
        const calcTypingAcc =
          keystrokes > 0
            ? Math.max(
                0,
                Math.min(
                  100,
                  Math.round(
                    ((keystrokes - deletedCharCount) / keystrokes) * 100
                  )
                )
              )
            : 100;

        const recordId = `${finishNow}`;
        const record: SessionRecord = {
          id: recordId,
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
        };

        onComplete(
          {
            recordId,
            answerAccuracy: calcAnswerAcc,
            typingAccuracy: calcTypingAcc,
            wpm: calcWpm,
            keystrokes,
            wrongSubmitCount,
            backspaceCount,
            deletedCharCount,
          },
          record
        );
      } else {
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
    onComplete,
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

  // 回答画面専用のキーボード操作
  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.isComposing ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        onRetry();
        return;
      }

      if (e.key === "Tab") {
        e.preventDefault();
        setHintRevealed((prev) => !prev);
        return;
      }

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

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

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
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isActive, onRetry, handleSubmitAnswer, currentInput, isEnToJa, startTime]);

  // 和英モード用スロット配列の生成（アンダーバー・スペース枠は維持、文字ごとの緑色ハイライトは行わない）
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
    <>
      <div
        className={`typing-stage-card single-line-stage ${
          hasErrorFlash ? "mistake-flash" : ""
        }`}
      >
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
                className={`hint-bar-text ${!isEnToJa ? "hint-text-mono" : ""}`}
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
                      {slot.isCurrent && <span className="target-char-caret" />}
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
                  入力したら <strong>Enter</strong> で提出（Backspace で修正 /
                  Tab でヒント）
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* 最下部コントロールバー */}
      <div className="longtext-top-bar longtext-bottom-bar">
        <div className="longtext-top-actions">
          <button
            type="button"
            className="btn-secondary-action"
            onClick={onReturnToStart}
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
            onClick={onRetry}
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
    </>
  );
}
