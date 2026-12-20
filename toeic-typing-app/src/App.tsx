import { useState, useEffect, useRef } from "react";
import "./App.css";
import {
  LongTextTyping,
  MistakeRecord,
  SessionRecord,
} from "./components/LongTextTyping";
import {
  PART_OF_SPEECH_LABELS,
  PracticalText,
  SelectableTypingGenre,
  TranslationDirection,
  TypingGenre,
  TypingTabMode,
} from "./data/practicalTexts";

type FunctionTabId = "func2" | "func3" | "func5";

interface TabItemInfo {
  id: FunctionTabId;
  label: string;
  subLabel: string;
}

const TABS_CONFIG: TabItemInfo[] = [
  {
    id: "func2",
    label: "単語",
    subLabel: "Words",
  },
  {
    id: "func3",
    label: "熟語",
    subLabel: "Phrases",
  },
  {
    id: "func5",
    label: "記録",
    subLabel: "Analytics",
  },
];

type Theme = "light" | "slate";

const SESSIONS_STORAGE_KEY = "toeic_typing_session_records_v2";
const MISTAKES_STORAGE_KEY = "toeic_typing_mistake_records_v1";
const CUSTOM_TEXTS_STORAGE_KEY = "toeic_typing_custom_texts_v1";

type AnalyticsFilterTabId = "all" | "func2" | "func3";
type AnalyticsDirectionFilterId = "all" | TranslationDirection;

interface AnalyticsFilterTabInfo {
  id: AnalyticsFilterTabId;
  label: string;
  subLabel: string;
}

const ANALYTICS_FILTER_TABS: AnalyticsFilterTabInfo[] = [
  { id: "all", label: "全体", subLabel: "すべての記録" },
  { id: "func2", label: "単語", subLabel: "Words" },
  { id: "func3", label: "熟語", subLabel: "Phrases" },
];

const ANALYTICS_DIRECTION_FILTERS: {
  id: AnalyticsDirectionFilterId;
  label: string;
}[] = [
  { id: "all", label: "すべて" },
  { id: "en-to-ja", label: "英和 (英語 → 日本語)" },
  { id: "ja-to-en", label: "和英 (日本語 → 英語)" },
];

function resolveSessionDirection(
  s: SessionRecord
): TranslationDirection | undefined {
  if (s.direction) return s.direction;
  if (s.genre === "toeic-recall" || s.modeLabel.includes("和英")) {
    return "ja-to-en";
  }
  if (s.modeLabel.includes("英和")) {
    return "en-to-ja";
  }
  return undefined;
}

function getDirectionBadgeLabel(dir?: TranslationDirection): string | null {
  if (dir === "en-to-ja") return "英和";
  if (dir === "ja-to-en") return "和英";
  return null;
}

function getFieldBadgeLabel(tabMode: TypingTabMode): string {
  switch (tabMode) {
    case "func2":
      return "単語";
    case "func3":
      return "熟語";
    case "func1":
      return "日本語";
    case "func4":
      return "実践文";
    default:
      return tabMode;
  }
}

function getGenreBadgeLabel(g: TypingGenre): string {
  switch (g) {
    case "toeic":
      return "TOEIC";
    case "linux":
      return "Linux";
    case "toeic-recall":
      return "TOEIC 和英";
    default:
      return g;
  }
}

function App() {
  const [theme, setTheme] = useState<Theme>("light");
  const [genre, setGenre] = useState<SelectableTypingGenre>("toeic");
  const [isGenreMenuOpen, setIsGenreMenuOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<FunctionTabId>("func2");

  // 記録タブの2軸フィルター（分野: 全体 / 単語 / 熟語、出題形式: すべて / 英和 / 和英）
  const [analyticsFilterTab, setAnalyticsFilterTab] =
    useState<AnalyticsFilterTabId>("all");
  const [analyticsDirectionFilter, setAnalyticsDirectionFilter] =
    useState<AnalyticsDirectionFilterId>("all");

  // セッション履歴ステート（localStorage永続化）
  const [sessions, setSessions] = useState<SessionRecord[]>(() => {
    try {
      const saved = localStorage.getItem(SESSIONS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  // 間違えた問題の履歴（誤答付き・localStorage永続化）
  const [mistakes, setMistakes] = useState<MistakeRecord[]>(() => {
    try {
      const saved = localStorage.getItem(MISTAKES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  // ユーザーがインポートした教材セット（localStorage永続化・完全ローカル）
  const [customTexts, setCustomTexts] = useState<PracticalText[]>(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_TEXTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const genreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // ignore storage errors
    }
  }, [sessions]);

  useEffect(() => {
    try {
      localStorage.setItem(MISTAKES_STORAGE_KEY, JSON.stringify(mistakes));
    } catch {
      // ignore storage errors
    }
  }, [mistakes]);

  useEffect(() => {
    try {
      localStorage.setItem(
        CUSTOM_TEXTS_STORAGE_KEY,
        JSON.stringify(customTexts)
      );
    } catch {
      // ignore storage errors
    }
  }, [customTexts]);

  // メニュー外クリックでジャンルメニューを閉じる
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        genreMenuRef.current &&
        !genreMenuRef.current.contains(e.target as Node)
      ) {
        setIsGenreMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleTabClick = (tabId: FunctionTabId) => {
    setActiveTab(tabId);
  };

  const handleSelectGenre = (nextGenre: SelectableTypingGenre) => {
    setGenre(nextGenre);
    setIsGenreMenuOpen(false);
  };

  const handleSessionComplete = (record: SessionRecord) => {
    setSessions((prev) => [record, ...prev]);
  };

  const handleMistakeRecord = (record: MistakeRecord) => {
    setMistakes((prev) => [record, ...prev]);
  };

  const handleAddCustomText = (text: PracticalText) => {
    setCustomTexts((prev) => [text, ...prev]);
  };

  const handleDeleteCustomText = (id: string) => {
    setCustomTexts((prev) => prev.filter((item) => item.id !== id));
  };

  const handleResetRecords = () => {
    if (window.confirm("正答率・正確率の記録と誤答履歴をすべて削除しますか？")) {
      setSessions([]);
      setMistakes([]);
      try {
        localStorage.removeItem(SESSIONS_STORAGE_KEY);
        localStorage.removeItem(MISTAKES_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
    }
  };

  // 選択中の分野 × 出題形式フィルターに応じたセッション・誤答一覧
  const filteredSessions = sessions.filter((s) => {
    const matchField =
      analyticsFilterTab === "all" || s.tabMode === analyticsFilterTab;
    const matchDirection =
      analyticsDirectionFilter === "all" ||
      resolveSessionDirection(s) === analyticsDirectionFilter;
    return matchField && matchDirection;
  });

  const filteredMistakes = mistakes.filter((m) => {
    const matchField =
      analyticsFilterTab === "all" || m.tabMode === analyticsFilterTab;
    const matchDirection =
      analyticsDirectionFilter === "all" ||
      m.direction === analyticsDirectionFilter;
    return matchField && matchDirection;
  });

  // 選択中の表示ラベル
  const activeFilterInfo =
    ANALYTICS_FILTER_TABS.find((t) => t.id === analyticsFilterTab) ||
    ANALYTICS_FILTER_TABS[0];
  const fieldScope =
    analyticsFilterTab === "all" ? "全体" : activeFilterInfo.label;
  const dirScope =
    analyticsDirectionFilter === "all"
      ? ""
      : analyticsDirectionFilter === "en-to-ja"
        ? "英和"
        : "和英";
  const scopeLabel = dirScope ? `${fieldScope} / ${dirScope}` : fieldScope;

  // 正答率（Answer Accuracy）と正確率（Typing Accuracy）の平均
  const avgAnswerAccuracy =
    filteredSessions.length > 0
      ? Math.round(
          filteredSessions.reduce((sum, s) => sum + s.firstTryAccuracy, 0) /
            filteredSessions.length
        )
      : 0;
  const avgTypingAccuracy =
    filteredSessions.length > 0
      ? Math.round(
          filteredSessions.reduce((sum, s) => sum + s.normalAccuracy, 0) /
            filteredSessions.length
        )
      : 0;

  return (
    <div className="app-container" data-theme={theme}>
      {/* 上部リボン（ヘッダー） */}
      <header className="ribbon-header">
        <div className="ribbon-left" ref={genreMenuRef}>
          <button
            type="button"
            className={`brand-logo-btn ${isGenreMenuOpen ? "is-open" : ""}`}
            onClick={() => setIsGenreMenuOpen((prev) => !prev)}
            title="クリックして出題ジャンルを切り替え"
          >
            <span className="brand-logo-text">Typing</span>
            <span className={`brand-genre-pill genre-${genre}`}>
              {getGenreBadgeLabel(genre)}
            </span>
            <span className="brand-chevron">▾</span>
          </button>

          {isGenreMenuOpen && (
            <div className="genre-dropdown-menu" role="menu">
              <div className="genre-dropdown-header">
                出題ジャンルを切り替え
              </div>
              <button
                type="button"
                className={`genre-dropdown-item ${
                  genre === "toeic" ? "is-selected" : ""
                }`}
                onClick={() => handleSelectGenre("toeic")}
              >
                <div className="genre-item-top">
                  <span className="genre-item-title">TOEIC ビジネス系</span>
                  {genre === "toeic" && <span className="genre-check">✓</span>}
                </div>
                <span className="genre-item-desc">
                  TOEIC頻出の単語・熟語（英和・和英対応）
                </span>
              </button>

              <button
                type="button"
                className={`genre-dropdown-item ${
                  genre === "linux" ? "is-selected" : ""
                }`}
                onClick={() => handleSelectGenre("linux")}
              >
                <div className="genre-item-top">
                  <span className="genre-item-title">Linux 系</span>
                  {genre === "linux" && <span className="genre-check">✓</span>}
                </div>
                <span className="genre-item-desc">
                  uv / Python / Docker 等のデバッグ解説（source/uv.md）
                </span>
              </button>
            </div>
          )}
        </div>

        {/* 上部バーの機能タブナビゲーション */}
        <nav className="ribbon-nav" aria-label="機能ナビゲーション">
          {TABS_CONFIG.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`ribbon-tab-btn ${isActive ? "active" : ""}`}
                onClick={() => handleTabClick(tab.id)}
              >
                <span className="ribbon-tab-title">{tab.label}</span>
                <span className="ribbon-tab-sub">{tab.subLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* テーマ切り替え */}
        <div className="ribbon-right">
          <div className="theme-toggle-group">
            <button
              type="button"
              className={`theme-pill ${theme === "light" ? "active" : ""}`}
              onClick={() => setTheme("light")}
            >
              Light
            </button>
            <button
              type="button"
              className={`theme-pill ${theme === "slate" ? "active" : ""}`}
              onClick={() => setTheme("slate")}
            >
              Slate
            </button>
          </div>
        </div>
      </header>

      {/* メイン画面 */}
      <main
        className={`main-content ${
          activeTab !== "func5" ? "main-content-wide" : ""
        }`}
      >
        {activeTab === "func5" ? (
          /* ==========================================================
             記録タブ（フィルター・正答率・正確率・誤答履歴・リセット）
             ========================================================== */
          <div className="analytics-view">
            {/* 分野フィルター（全体 / 単語 / 熟語） */}
            <div className="analytics-filter-ribbon">
              <nav
                className="analytics-filter-nav"
                aria-label="記録対象分野の選択"
              >
                {ANALYTICS_FILTER_TABS.map((tab) => {
                  const isActive = analyticsFilterTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      className={`analytics-filter-tab-btn ${
                        isActive ? "active" : ""
                      }`}
                      onClick={() => setAnalyticsFilterTab(tab.id)}
                    >
                      <span className="filter-tab-title">{tab.label}</span>
                      <span className="filter-tab-sub">{tab.subLabel}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* 出題形式フィルター（すべて / 英和 / 和英） */}
            <div className="analytics-direction-filter-bar">
              <span className="direction-filter-label">出題形式:</span>
              <div
                className="direction-filter-pills"
                role="group"
                aria-label="出題形式フィルター"
              >
                {ANALYTICS_DIRECTION_FILTERS.map((item) => {
                  const isActive = analyticsDirectionFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`direction-filter-pill ${
                        item.id !== "all" ? `pill-${item.id}` : ""
                      } ${isActive ? "active" : ""}`}
                      onClick={() => setAnalyticsDirectionFilter(item.id)}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ヘッダー行 & リセットボタン */}
            <div className="analytics-header-row">
              <div className="analytics-header">
                <h2>
                  学習記録
                  <span className="analytics-current-scope-badge">
                    {scopeLabel}
                  </span>
                </h2>
                <p>
                  {scopeLabel} の正答率・正確率（タイピング）と、間違えた問題の誤答履歴を表示しています。
                </p>
              </div>
              <button
                type="button"
                className="action-btn-secondary danger"
                onClick={handleResetRecords}
                disabled={sessions.length === 0 && mistakes.length === 0}
              >
                🗑️ 記録をリセット
              </button>
            </div>

            {/* サマリーカード（2枚：正答率 / 正確率） */}
            <div className="analytics-cards-grid analytics-cards-grid-2col">
              <div className="analytics-card">
                <span className="card-label">正答率 (Answer)</span>
                <span className="card-value highlight-accent">
                  {filteredSessions.length > 0 ? `${avgAnswerAccuracy}%` : "--"}
                </span>
                <span className="card-caption">
                  完了セット: {filteredSessions.length} 件（問題に正しく答えられた割合）
                </span>
              </div>

              <div className="analytics-card">
                <span className="card-label">正確率 (Typing)</span>
                <span className="card-value highlight-emerald">
                  {filteredSessions.length > 0 ? `${avgTypingAccuracy}%` : "--"}
                </span>
                <span className="card-caption">
                  Backspace での打ち直しを含めたタイピングの正確さ
                </span>
              </div>
            </div>

            {/* 間違えた問題の履歴（誤答付き） */}
            <div className="analytics-history-box">
              <div className="history-header-row">
                <h3>間違えた問題の履歴（{scopeLabel}）</h3>
                <span className="history-count-badge">
                  {filteredMistakes.length} 件
                </span>
              </div>

              {filteredMistakes.length === 0 ? (
                <div className="empty-history-notice">
                  まだ {scopeLabel} で間違えた問題の履歴はありません。
                </div>
              ) : (
                <div className="detail-table-wrapper">
                  <table className="history-table mistake-history-table">
                    <thead>
                      <tr>
                        <th>日時</th>
                        <th>ジャンル / 分野・形式</th>
                        <th>お題</th>
                        <th>誤答（あなたの入力）</th>
                        <th>正解</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredMistakes.map((m) => {
                        const dirLabel = getDirectionBadgeLabel(m.direction);
                        return (
                          <tr key={m.id}>
                            <td className="mistake-time-cell">{m.timestamp}</td>
                            <td>
                              <span
                                className={`genre-mini-tag genre-${m.genre}`}
                              >
                                {getGenreBadgeLabel(m.genre)}
                              </span>{" "}
                              {dirLabel && (
                                <>
                                  <span
                                    className={`direction-mini-tag dir-${m.direction}`}
                                  >
                                    {dirLabel}
                                  </span>{" "}
                                </>
                              )}
                              <span className="type-tag">
                                {getFieldBadgeLabel(m.tabMode)}
                              </span>
                            </td>
                            <td className="mistake-prompt-cell">
                              {m.partOfSpeech && (
                                <span
                                  className={`pos-mini-badge pos-${m.partOfSpeech}`}
                                >
                                  {PART_OF_SPEECH_LABELS[m.partOfSpeech]}
                                </span>
                              )}
                              <span>{m.prompt}</span>
                            </td>
                            <td>
                              {m.wrongAnswerPreview ? (
                                <>
                                  <span className="mistake-wrong-chip">
                                    {m.wrongAnswerPreview}
                                  </span>{" "}
                                  <span className="mistake-wrong-raw">
                                    ({m.wrongAnswer})
                                  </span>
                                </>
                              ) : (
                                <span className="mistake-wrong-chip mistake-mono">
                                  {m.wrongAnswer}
                                </span>
                              )}
                            </td>
                            <td>
                              <span
                                className={`mistake-correct-text ${
                                  m.direction === "ja-to-en"
                                    ? "mistake-mono"
                                    : ""
                                }`}
                              >
                                {m.correctAnswer}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ==========================================================
             タイピング画面（単語 / 熟語 × 英和 / 和英）
             ========================================================== */
          <LongTextTyping
            isActive={true}
            genre={genre}
            tabMode={activeTab as TypingTabMode}
            sessions={sessions}
            customTexts={customTexts}
            onSessionComplete={handleSessionComplete}
            onMistakeRecord={handleMistakeRecord}
            onAddCustomText={handleAddCustomText}
            onDeleteCustomText={handleDeleteCustomText}
          />
        )}
      </main>
    </div>
  );
}

export default App;
