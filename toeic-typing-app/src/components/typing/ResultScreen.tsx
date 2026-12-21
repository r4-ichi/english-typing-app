import { useEffect, useMemo } from "react";
import type {
  TranslationDirection,
  TypingTabMode,
} from "../../data/practicalTexts";
import {
  DIRECTION_META,
  TAB_MODE_LABELS,
  type CompletedSessionMetrics,
  type SessionRecord,
  type UserGoals,
} from "../../types/typing";
import "./ResultScreen.css";

interface ResultScreenProps {
  isActive: boolean;
  tabMode: TypingTabMode;
  direction: TranslationDirection;
  goals: UserGoals;
  sessions: SessionRecord[];
  metrics: CompletedSessionMetrics;
  onReturnToStart: () => void;
  onRetry: () => void;
  onNextSet: () => void;
}

export function ResultScreen({
  isActive,
  tabMode,
  direction,
  goals,
  sessions,
  metrics,
  onReturnToStart,
  onRetry,
  onNextSet,
}: ResultScreenProps) {
  const tabMeta = TAB_MODE_LABELS[tabMode];
  const directionMeta = DIRECTION_META[direction];

  // 結果画面専用のキーボード操作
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

      if (e.key === "Enter") {
        e.preventDefault();
        onNextSet();
      } else if (e.key === "Escape") {
        e.preventDefault();
        onRetry();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isActive, onNextSet, onRetry]);

  // 過去セッション（今回の recordId を除いて重複防止）＋ 今回の WPM
  const completionWpmHistory = useMemo(() => {
    const matched = sessions.filter(
      (s) => s.tabMode === tabMode && s.id !== metrics.recordId
    );
    const sorted = [...matched].reverse();
    const pastSubset = sorted.slice(-7);
    const items = pastSubset.map((s, i) => ({
      label: `#${i + 1}`,
      wpm: s.wpm,
      isCurrent: false,
    }));
    items.push({
      label: "今回",
      wpm: metrics.wpm,
      isCurrent: true,
    });
    return items;
  }, [sessions, tabMode, metrics.recordId, metrics.wpm]);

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

  return (
    <div className="typing-stage-card single-line-stage">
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
              <span className="legend-dot current-dot" /> 今回: {metrics.wpm}{" "}
              WPM
              <span className="legend-line goal-line" /> 目標: {goals.wpm} WPM
            </span>
          </div>

          <div className="completion-svg-box">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="completion-trend-svg"
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <linearGradient id="compWpmGrad" x1="0" y1="0" x2="0" y2="1">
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

              {chartAreaD && <path d={chartAreaD} fill="url(#compWpmGrad)" />}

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
                    fill={pt.isCurrent ? "var(--char-caret)" : "var(--bg-card)"}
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
              {metrics.answerAccuracy}%
            </span>
            <span
              className={`comp-goal-badge ${
                metrics.answerAccuracy >= goals.firstTryAccuracy
                  ? "goal-pass"
                  : "goal-miss"
              }`}
            >
              目標 {goals.firstTryAccuracy}%{" "}
              {metrics.answerAccuracy >= goals.firstTryAccuracy
                ? "達成 ✓"
                : "未達"}
            </span>
          </div>

          <div className="completion-metric-card">
            <span className="comp-metric-label">正確率 (Typing)</span>
            <span className="comp-metric-val">{metrics.typingAccuracy}%</span>
            <span
              className={`comp-goal-badge ${
                metrics.typingAccuracy >= goals.normalAccuracy
                  ? "goal-pass"
                  : "goal-miss"
              }`}
            >
              目標 {goals.normalAccuracy}%{" "}
              {metrics.typingAccuracy >= goals.normalAccuracy
                ? "達成 ✓"
                : "未達"}
            </span>
          </div>

          <div className="completion-metric-card">
            <span className="comp-metric-label">速度 (WPM)</span>
            <span className="comp-metric-val">{metrics.wpm}</span>
            <span
              className={`comp-goal-badge ${
                metrics.wpm >= goals.wpm ? "goal-pass" : "goal-miss"
              }`}
            >
              目標 {goals.wpm} WPM {metrics.wpm >= goals.wpm ? "達成 ✓" : "未達"}
            </span>
          </div>

          <div className="completion-metric-card">
            <span className="comp-metric-label">打鍵 / 誤提出</span>
            <span className="comp-metric-val">
              {metrics.keystrokes} <small>/ {metrics.wrongSubmitCount}</small>
            </span>
            <span className="comp-goal-badge neutral">
              Backspace: {metrics.backspaceCount}回 ({metrics.deletedCharCount}
              文字修正)
            </span>
          </div>
        </div>

        <div className="completion-actions">
          <button
            type="button"
            className="btn-secondary-action"
            onClick={onReturnToStart}
          >
            ← 開始画面に戻る
          </button>
          <button
            type="button"
            className="btn-secondary-action"
            onClick={onRetry}
          >
            もう一度挑戦 (Esc)
          </button>
          <button
            type="button"
            className="btn-primary-action"
            onClick={onNextSet}
          >
            次のセットへ (Enter) →
          </button>
        </div>
      </div>
    </div>
  );
}
