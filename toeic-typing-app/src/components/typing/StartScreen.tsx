import { useEffect } from "react";
import type {
  PracticalText,
  TranslationDirection,
  TypingGenre,
  TypingTabMode,
} from "../../data/practicalTexts";
import {
  DIRECTION_META,
  getGenreDisplayName,
  TAB_MODE_LABELS,
} from "../../types/typing";
import "./StartScreen.css";

interface StartScreenProps {
  isActive: boolean;
  genre: TypingGenre;
  tabMode: TypingTabMode;
  currentText: PracticalText;
  direction: TranslationDirection;
  onSelectDirection: (next: TranslationDirection) => void;
  onStart: () => void;
}

export function StartScreen({
  isActive,
  genre,
  tabMode,
  currentText,
  direction,
  onSelectDirection,
  onStart,
}: StartScreenProps) {
  const tabMeta = TAB_MODE_LABELS[tabMode];
  const directionMeta = DIRECTION_META[direction];

  // 開始画面専用のキーボード操作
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

      if (
        e.key === "ArrowLeft" ||
        e.key === "1" ||
        e.key === "a" ||
        e.key === "A"
      ) {
        e.preventDefault();
        onSelectDirection("en-to-ja");
      } else if (
        e.key === "ArrowRight" ||
        e.key === "2" ||
        e.key === "b" ||
        e.key === "B"
      ) {
        e.preventDefault();
        onSelectDirection("ja-to-en");
      } else if (e.key === "Enter") {
        e.preventDefault();
        onStart();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isActive, onSelectDirection, onStart]);

  return (
    <div className="typing-stage-card is-start-phase">
      <div className="typing-start-screen">
        {/* ヘッダー帯 */}
        <div className="start-header-bar">
          <div className="start-header-main">
            <span className="start-mono-tag">
              {getGenreDisplayName(genre)} / {tabMeta.fieldName}
            </span>
            <div className="start-header-titles">
              <h2 className="start-screen-title">{currentText.title}</h2>
              <p className="start-screen-desc">{currentText.description}</p>
            </div>
          </div>
          <div className="start-header-meta">
            <span className="start-mono-tag start-total-tag">
              {String(currentText.sentences.length).padStart(2, "0")} 問
            </span>
          </div>
        </div>

        {/* 出題形式選択グリッド（1px 実線区切り・2列） */}
        <div className="start-section-bar">
          <span>MODE / 出題形式を選択</span>
          <span className="start-section-keyhint">← / → ・ A / B</span>
        </div>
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
                  className={`start-mode-option ${
                    isSelected ? "is-selected" : ""
                  }`}
                  onClick={() => onSelectDirection(dirKey)}
                >
                  <div className="start-mode-option-top">
                    <div className="start-mode-label-group">
                      <span className="start-key-tag">{meta.keyTag}</span>
                      <span className="start-mode-title">{meta.title}</span>
                    </div>
                    {isSelected && (
                      <span className="start-selected-mark">SELECTED</span>
                    )}
                  </div>
                  <p className="start-mode-desc">{meta.description}</p>
                  <div className="start-mode-preview">
                    <span className="start-preview-prompt">
                      {meta.samplePrompt}
                    </span>
                    <span className="start-preview-arrow">→</span>
                    <span className="start-preview-answer">
                      {meta.sampleAnswer}
                    </span>
                  </div>
                </button>
              );
            }
          )}
        </div>

        {/* アクションコマンドバー */}
        <div className="start-command-bar">
          <button
            type="button"
            className="start-cmd-btn is-primary"
            onClick={onStart}
          >
            {directionMeta.short}モードでスタート [Enter] →
          </button>
        </div>

        <div className="start-shortcut-bar">
          <span>[←/→] / [A/B] MODE</span>
          <span>[ENTER] START</span>
          <span>[TAB] HINT</span>
        </div>
      </div>
    </div>
  );
}
