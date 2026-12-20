import { useState, useEffect, useRef } from "react";
import "./App.css";
import {
  LongTextTyping,
  UserGoals,
  SessionRecord,
} from "./components/LongTextTyping";
import { GrowthForecastPanel } from "./components/GrowthForecastPanel";
import {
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

const GOALS_STORAGE_KEY = "toeic_typing_user_goals_v1";
const SESSIONS_STORAGE_KEY = "toeic_typing_session_records_v1";

const DEFAULT_GOALS: UserGoals = {
  firstTryAccuracy: 92,
  normalAccuracy: 97,
  wpm: 60,
};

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

const INITIAL_SESSIONS: SessionRecord[] = [
  {
    id: "init-1",
    timestamp: "本日 13:42",
    genre: "toeic",
    tabMode: "func2",
    direction: "en-to-ja",
    modeLabel: "単語 (英和)",
    title: "会議・スケジュール頻出単語",
    firstTryAccuracy: 86,
    normalAccuracy: 93,
    wpm: 64,
    keystrokes: 118,
    mistakes: 1,
    backspaces: 4,
  },
  {
    id: "init-2",
    timestamp: "本日 11:20",
    genre: "toeic",
    tabMode: "func2",
    direction: "ja-to-en",
    modeLabel: "単語 (和英)",
    title: "契約・財務・業績頻出単語",
    firstTryAccuracy: 100,
    normalAccuracy: 100,
    wpm: 68,
    keystrokes: 142,
    mistakes: 0,
    backspaces: 3,
  },
  {
    id: "init-3",
    timestamp: "昨日 19:15",
    genre: "toeic",
    tabMode: "func3",
    direction: "en-to-ja",
    modeLabel: "熟語 (英和)",
    title: "ビジネスメール必須イディオム",
    firstTryAccuracy: 86,
    normalAccuracy: 88,
    wpm: 58,
    keystrokes: 165,
    mistakes: 1,
    backspaces: 6,
  },
  {
    id: "init-4",
    timestamp: "昨日 13:28",
    genre: "linux",
    tabMode: "func2",
    direction: "ja-to-en",
    modeLabel: "単語 (和英)",
    title: "Linux権限・ファイルシステム用語",
    firstTryAccuracy: 71,
    normalAccuracy: 78,
    wpm: 55,
    keystrokes: 134,
    mistakes: 2,
    backspaces: 8,
  },
  {
    id: "init-5",
    timestamp: "3日前 18:10",
    genre: "toeic",
    tabMode: "func3",
    direction: "ja-to-en",
    modeLabel: "熟語 (和英)",
    title: "進捗・契約・合意に関する熟語",
    firstTryAccuracy: 83,
    normalAccuracy: 86,
    wpm: 61,
    keystrokes: 188,
    mistakes: 1,
    backspaces: 5,
  },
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
  const [analyticsSubView, setAnalyticsSubView] = useState<"summary" | "detail">(
    "summary"
  );
  // 記録タブの2軸フィルター（分野: 全体 / 単語 / 熟語、出題形式: すべて / 英和 / 和英）
  const [analyticsFilterTab, setAnalyticsFilterTab] =
    useState<AnalyticsFilterTabId>("all");
  const [analyticsDirectionFilter, setAnalyticsDirectionFilter] =
    useState<AnalyticsDirectionFilterId>("all");

  // 目標設定ステート（localStorage永続化）
  const [goals, setGoals] = useState<UserGoals>(() => {
    try {
      const saved = localStorage.getItem(GOALS_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_GOALS, ...JSON.parse(saved) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_GOALS;
  });

  // セッション履歴ステート（localStorage永続化）
  const [sessions, setSessions] = useState<SessionRecord[]>(() => {
    try {
      const saved = localStorage.getItem(SESSIONS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_SESSIONS;
  });

  const genreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify(goals));
    } catch {
      // ignore storage errors
    }
  }, [goals]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // ignore storage errors
    }
  }, [sessions]);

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
    if (tabId === "func5") {
      setAnalyticsSubView("summary");
    }
  };

  const handleSelectGenre = (nextGenre: SelectableTypingGenre) => {
    setGenre(nextGenre);
    setIsGenreMenuOpen(false);
  };

  const handleGoalChange = (key: keyof UserGoals, rawValue: string) => {
    const num = Number(rawValue);
    if (Number.isNaN(num)) return;
    const clamped =
      key === "wpm"
        ? Math.max(10, Math.min(300, num))
        : Math.max(1, Math.min(100, num));
    setGoals((prev) => ({
      ...prev,
      [key]: clamped,
    }));
  };

  const handleSessionComplete = (record: SessionRecord) => {
    setSessions((prev) => [record, ...prev]);
  };

  // 選択中の分野 × 出題形式フィルターに応じたセッション一覧
  const filteredSessions = sessions.filter((s) => {
    const matchField =
      analyticsFilterTab === "all" || s.tabMode === analyticsFilterTab;
    const matchDirection =
      analyticsDirectionFilter === "all" ||
      resolveSessionDirection(s) === analyticsDirectionFilter;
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

  // 統計サマリー計算（選択中のフィルターに基づいて算出）
  const avgFirstTryAccuracy =
    filteredSessions.length > 0
      ? Math.round(
          filteredSessions.reduce((sum, s) => sum + s.firstTryAccuracy, 0) /
            filteredSessions.length
        )
      : 0;
  const avgNormalAccuracy =
    filteredSessions.length > 0
      ? Math.round(
          filteredSessions.reduce((sum, s) => sum + s.normalAccuracy, 0) /
            filteredSessions.length
        )
      : 0;
  const avgWpm =
    filteredSessions.length > 0
      ? Math.round(
          filteredSessions.reduce((sum, s) => sum + s.wpm, 0) /
            filteredSessions.length
        )
      : 0;
  const totalKeystrokes = filteredSessions.reduce(
    (sum, s) => sum + s.keystrokes,
    0
  );
  const totalWrongSubmits = filteredSessions.reduce(
    (sum, s) => sum + s.mistakes,
    0
  );
  const totalBackspaces = filteredSessions.reduce(
    (sum, s) => sum + (s.backspaces ?? 0),
    0
  );
  const peakWpm =
    filteredSessions.length > 0
      ? Math.max(...filteredSessions.map((s) => s.wpm))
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
                  <span className="genre-item-title">
                    Linux 系
                  </span>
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
          analyticsSubView === "detail" ? (
            /* ==========================================================
               機能5：詳細記録 & 成績画面（画面切り替え表示）
               ========================================================== */
            <div className="analytics-detail-page">
              {/* ナビゲーション・戻るバー */}
              <div className="detail-page-header">
                <button
                  type="button"
                  className="back-btn"
                  onClick={() => setAnalyticsSubView("summary")}
                >
                  ← 記録サマリーに戻る
                </button>
                <div className="detail-status-pill">
                  <span className="status-dot-pulse" />
                  リアルタイム打鍵ログ蓄積中
                </div>
              </div>

              <div className="analytics-detail-title-block">
                <h2>
                  詳細記録 & 成績
                  <span className="analytics-current-scope-badge">
                    {scopeLabel}
                  </span>
                </h2>
                <p>
                  {scopeLabel} の一発正解率・提出正答率の内訳、誤提出 /
                  Backspace 回数、苦手キー傾向、およびセッション詳細履歴を確認できます。
                </p>
              </div>

              {/* 苦手キー・誤打率分析 */}
              <section className="detail-panel">
                <div className="panel-title-row">
                  <h3>苦手キー・誤打率分析 (ミス率 TOP 4)</h3>
                  <span className="panel-hint">
                    打鍵ミスの発生頻度が高いキーと傾向
                  </span>
                </div>

                <div className="weak-keys-grid-expanded">
                  <div className="weak-key-card-expanded">
                    <div className="key-header">
                      <span className="key-char">B</span>
                      <span className="key-miss-rate">ミス率 6.8%</span>
                    </div>
                    <div className="key-desc">
                      <strong>人差し指の到達ミス</strong>
                      <p>
                        V/Nキーからの運指でホームポジションから離れやすい傾向があります。
                      </p>
                    </div>
                  </div>

                  <div className="weak-key-card-expanded">
                    <div className="key-header">
                      <span className="key-char">P</span>
                      <span className="key-miss-rate">ミス率 5.4%</span>
                    </div>
                    <div className="key-desc">
                      <strong>右小指の上段伸ばし</strong>
                      <p>
                        O/P間の距離移動で右手全体の軸が右上にブレています。
                      </p>
                    </div>
                  </div>

                  <div className="weak-key-card-expanded">
                    <div className="key-header">
                      <span className="key-char">C</span>
                      <span className="key-miss-rate">ミス率 4.9%</span>
                    </div>
                    <div className="key-desc">
                      <strong>左手中指の内側曲げ</strong>
                      <p>Dからの引き込みで薬指(X)との誤打が散見されます。</p>
                    </div>
                  </div>

                  <div className="weak-key-card-expanded">
                    <div className="key-header">
                      <span className="key-char">X</span>
                      <span className="key-miss-rate">ミス率 4.1%</span>
                    </div>
                    <div className="key-desc">
                      <strong>左手薬指の下段引き</strong>
                      <p>
                        S段からの下降時に人差し指側の巻き込みが起きています。
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* パフォーマンス詳細メトリクス */}
              <section className="detail-panel">
                <div className="panel-title-row">
                  <h3>パフォーマンス詳細メトリクス</h3>
                  <span className="panel-hint">
                    {scopeLabel} の一発正解率・提出正答率・入力操作の集計結果
                  </span>
                </div>

                <div className="detail-metrics-grid">
                  <div className="metric-box">
                    <span className="metric-title">
                      平均 一発正解率 (First-Try)
                    </span>
                    <span className="metric-value highlight">
                      {avgFirstTryAccuracy}%
                    </span>
                    <span className="metric-sub">
                      1回目の Enter 提出で正解できた問題の割合（目標:{" "}
                      {goals.firstTryAccuracy}%）
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-title">
                      平均 提出正答率 (Accuracy)
                    </span>
                    <span className="metric-value success">
                      {avgNormalAccuracy}%
                    </span>
                    <span className="metric-sub">
                      総提出数に対する正解提出の割合（目標:{" "}
                      {goals.normalAccuracy}%）
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-title">最高打鍵速度 (Peak WPM)</span>
                    <span className="metric-value">
                      {peakWpm} <small>WPM</small>
                    </span>
                    <span className="metric-sub">
                      絞り込み対象セッション内の最大打鍵速度
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-title">
                      総打鍵数 (Total Keystrokes)
                    </span>
                    <span className="metric-value">
                      {totalKeystrokes.toLocaleString()} <small>打鍵</small>
                    </span>
                    <span className="metric-sub">
                      完了セッション数: {filteredSessions.length} セット
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-title">
                      累積誤提出数 (Wrong Submits)
                    </span>
                    <span className="metric-value error">
                      {totalWrongSubmits} <small>回</small>
                    </span>
                    <span className="metric-sub">
                      Enter 提出での誤答回数（Backspace 修正とは別計測）
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-title">
                      総 Backspace 回数 (Edits)
                    </span>
                    <span className="metric-value">
                      {totalBackspaces} <small>回</small>
                    </span>
                    <span className="metric-sub">
                      入力途中の編集修正回数（誤提出とは分離計測）
                    </span>
                  </div>
                </div>
              </section>

              {/* セッション詳細ログ */}
              <section className="detail-panel">
                <div className="panel-title-row">
                  <h3>セッション詳細履歴ログ（{scopeLabel}）</h3>
                  <span className="panel-hint">
                    各セッションごとの一発正解率・提出正答率・WPM・誤提出 / BS
                  </span>
                </div>

                {filteredSessions.length === 0 ? (
                  <div className="empty-history-notice">
                    まだ {scopeLabel} のプレイ記録がありません。
                  </div>
                ) : (
                  <div className="detail-table-wrapper">
                    <table className="detail-table">
                      <thead>
                        <tr>
                          <th>日時</th>
                          <th>ジャンル / モード</th>
                          <th>一発正解率</th>
                          <th>提出正答率</th>
                          <th>WPM</th>
                          <th>打鍵 / 誤提出 / BS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredSessions.map((s) => {
                          const dir = resolveSessionDirection(s);
                          const dirLabel = getDirectionBadgeLabel(dir);
                          return (
                            <tr key={s.id}>
                              <td>{s.timestamp}</td>
                              <td>
                                <span
                                  className={`genre-mini-tag genre-${s.genre}`}
                                >
                                  {getGenreBadgeLabel(s.genre)}
                                </span>{" "}
                                {dirLabel && (
                                  <>
                                    <span
                                      className={`direction-mini-tag dir-${dir}`}
                                    >
                                      {dirLabel}
                                    </span>{" "}
                                  </>
                                )}
                                <span className="type-tag">{s.modeLabel}</span>{" "}
                                {s.title}
                              </td>
                              <td className="highlight-cell">
                                {s.firstTryAccuracy}%
                              </td>
                              <td className="normal-acc-cell">
                                {s.normalAccuracy}%
                              </td>
                              <td>{s.wpm}</td>
                              <td>
                                {s.keystrokes} / {s.mistakes} /{" "}
                                {s.backspaces ?? "-"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* 詳細データ設定・管理 */}
              <section className="detail-panel">
                <div className="panel-title-row">
                  <h3>詳細データ設定・管理</h3>
                  <span className="panel-hint">
                    ログのエクスポートおよび履歴リセット
                  </span>
                </div>

                <div className="detail-action-row">
                  <button
                    type="button"
                    className="action-btn-secondary"
                    onClick={() =>
                      alert("CSVエクスポート機能はフェーズ3で実装予定です。")
                    }
                  >
                    📊 成績データをCSV形式で出力
                  </button>
                  <button
                    type="button"
                    className="action-btn-secondary danger"
                    onClick={() => {
                      if (
                        window.confirm("セッション履歴を初期状態にリセットしますか？")
                      ) {
                        setSessions(INITIAL_SESSIONS);
                      }
                    }}
                  >
                    🗑️ 記録ログのリセット
                  </button>
                </div>
              </section>
            </div>
          ) : (
            /* ==========================================================
               機能5：記録サマリー（統計 & グラフ & 目標設定）画面
               ========================================================== */
            <div className="analytics-view">
              {/* 記録タブ最上部：分野フィルター（全体 / 単語 / 熟語）＋ 出題形式フィルター（すべて / 英和 / 和英） */}
              <div className="analytics-filter-ribbon">
                <nav className="analytics-filter-nav" aria-label="記録対象分野の選択">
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

              <div className="analytics-header-row">
                <div className="analytics-header">
                  <h2>
                    学習記録 & パフォーマンス分析
                    <span className="analytics-current-scope-badge">
                      {scopeLabel}
                    </span>
                  </h2>
                  <p>
                    {scopeLabel} の WPM
                    推移・成長予想曲線および打鍵成績を表示しています。
                  </p>
                </div>
              </div>

              {/* サマリーカード（一発正解率・提出正答率・WPM・打鍵数） */}
              <div className="analytics-cards-grid">
                <div className="analytics-card">
                  <span className="card-label">
                    一発正解率 (First-Try)
                  </span>
                  <span className="card-value highlight-accent">
                    {avgFirstTryAccuracy}%
                  </span>
                  <span
                    className={`card-caption ${
                      avgFirstTryAccuracy >= goals.firstTryAccuracy
                        ? "caption-pass"
                        : "caption-miss"
                    }`}
                  >
                    目標: {goals.firstTryAccuracy}%以上{" "}
                    {avgFirstTryAccuracy >= goals.firstTryAccuracy
                      ? "（達成 ✓）"
                      : "（あと " +
                        (goals.firstTryAccuracy - avgFirstTryAccuracy) +
                        "%）"}
                  </span>
                </div>

                <div className="analytics-card">
                  <span className="card-label">提出正答率 (Accuracy)</span>
                  <span className="card-value highlight-emerald">
                    {avgNormalAccuracy}%
                  </span>
                  <span
                    className={`card-caption ${
                      avgNormalAccuracy >= goals.normalAccuracy
                        ? "caption-pass"
                        : "caption-miss"
                    }`}
                  >
                    目標: {goals.normalAccuracy}%以上{" "}
                    {avgNormalAccuracy >= goals.normalAccuracy
                      ? "（達成 ✓）"
                      : "（あと " +
                        (goals.normalAccuracy - avgNormalAccuracy) +
                        "%）"}
                  </span>
                </div>

                <div className="analytics-card">
                  <span className="card-label">平均速度 (WPM)</span>
                  <span className="card-value">{avgWpm}</span>
                  <span
                    className={`card-caption ${
                      avgWpm >= goals.wpm ? "caption-pass" : "caption-miss"
                    }`}
                  >
                    目標: {goals.wpm} WPM以上{" "}
                    {avgWpm >= goals.wpm
                      ? "（達成 ✓）"
                      : `（あと ${goals.wpm - avgWpm} WPM）`}
                  </span>
                </div>

                <div className="analytics-card">
                  <span className="card-label">総打鍵数 / 完了数</span>
                  <span className="card-value">
                    {totalKeystrokes.toLocaleString()}
                  </span>
                  <span className="card-caption">
                    完了: {filteredSessions.length} セット（誤提出{" "}
                    {totalWrongSubmits} / BS {totalBackspaces}）
                  </span>
                </div>
              </div>

              {/* 成長予想曲線 & 統合推論グラフ（選択されたフィルターの WPM 推移） */}
              <GrowthForecastPanel
                sessions={filteredSessions}
                goals={goals}
                scopeLabel={scopeLabel}
              />

              {/* 履歴テーブル */}
              <div className="analytics-history-box">
                <div className="history-header-row">
                  <h3>直近のセッション履歴（{scopeLabel}）</h3>
                  <span className="history-count-badge">
                    {filteredSessions.length} 件
                  </span>
                </div>

                {filteredSessions.length === 0 ? (
                  <div className="empty-history-notice">
                    まだ {scopeLabel} のプレイ記録がありません。
                  </div>
                ) : (
                  <table className="history-table">
                    <thead>
                      <tr>
                        <th>ジャンル / 分野・形式</th>
                        <th>セット名</th>
                        <th>一発正解率</th>
                        <th>提出正答率</th>
                        <th>速度 (WPM)</th>
                        <th>打鍵 / BS</th>
                        <th>日時</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSessions.slice(0, 6).map((s) => {
                        const dir = resolveSessionDirection(s);
                        const dirLabel = getDirectionBadgeLabel(dir);
                        return (
                          <tr key={s.id}>
                            <td>
                              <span
                                className={`genre-mini-tag genre-${s.genre}`}
                              >
                                {getGenreBadgeLabel(s.genre)}
                              </span>{" "}
                              {dirLabel && (
                                <>
                                  <span
                                    className={`direction-mini-tag dir-${dir}`}
                                  >
                                    {dirLabel}
                                  </span>{" "}
                                </>
                              )}
                              <span className="type-tag">{s.modeLabel}</span>
                            </td>
                            <td className="session-title-cell">{s.title}</td>
                            <td className="highlight-cell">
                              {s.firstTryAccuracy}%
                            </td>
                            <td className="normal-acc-cell">
                              {s.normalAccuracy}%
                            </td>
                            <td>{s.wpm}</td>
                            <td>
                              {s.keystrokes} / {s.backspaces ?? "-"}
                            </td>
                            <td>{s.timestamp}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}

                {/* 成績右下の案内リンク（詳細画面へ画面切り替え） */}
                <div className="analytics-history-footer">
                  <button
                    type="button"
                    className="analytics-detail-link"
                    onClick={() => setAnalyticsSubView("detail")}
                  >
                    &gt;&gt; 詳細な分析（苦手キー・全履歴）
                  </button>
                </div>
              </div>

              {/* 最下部の詳細設定パネル（目標値のカスタム変更 ＆ データ管理） */}
              <section className="analytics-advanced-settings-panel">
                <div className="panel-title-row">
                  <h3>⚙️ 詳細設定（目標値の変更・データ管理）</h3>
                  <span className="panel-hint">
                    自分の目標数値を自由に設定できます（自動保存）
                  </span>
                </div>

                <div className="advanced-settings-body">
                  <div className="goals-inputs-grid">
                    <label className="goal-input-card">
                      <span className="goal-input-card-label">
                        一発正解率の目標
                      </span>
                      <div className="goal-input-wrap">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={goals.firstTryAccuracy}
                          onChange={(e) =>
                            handleGoalChange("firstTryAccuracy", e.target.value)
                          }
                        />
                        <span className="goal-unit">%</span>
                      </div>
                      <span className="goal-input-card-desc">
                        1回目の Enter 提出で正解できた問題の目標割合
                      </span>
                    </label>

                    <label className="goal-input-card">
                      <span className="goal-input-card-label">
                        提出正答率の目標
                      </span>
                      <div className="goal-input-wrap">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={goals.normalAccuracy}
                          onChange={(e) =>
                            handleGoalChange("normalAccuracy", e.target.value)
                          }
                        />
                        <span className="goal-unit">%</span>
                      </div>
                      <span className="goal-input-card-desc">
                        総提出数に対する正解提出の目標割合
                      </span>
                    </label>

                    <label className="goal-input-card">
                      <span className="goal-input-card-label">速度 (WPM) の目標</span>
                      <div className="goal-input-wrap">
                        <input
                          type="number"
                          min={10}
                          max={300}
                          value={goals.wpm}
                          onChange={(e) =>
                            handleGoalChange("wpm", e.target.value)
                          }
                        />
                        <span className="goal-unit">WPM</span>
                      </div>
                      <span className="goal-input-card-desc">
                        1分間あたりのワード入力スピード目標
                      </span>
                    </label>
                  </div>

                  <div className="advanced-settings-actions">
                    <button
                      type="button"
                      className="action-btn-secondary danger"
                      onClick={() => {
                        if (
                          window.confirm(
                            "セッション履歴を初期状態にリセットしますか？"
                          )
                        ) {
                          setSessions(INITIAL_SESSIONS);
                        }
                      }}
                    >
                      🗑️ 記録ログのリセット
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )
        ) : (
          /* ==========================================================
             機能1〜機能4：全タブ共通の1行ストリームタイピング画面
             （左上の Typing から TOEIC系 / Linux系 を切り替え可能）
             ========================================================== */
          <LongTextTyping
            isActive={true}
            genre={genre}
            tabMode={activeTab as TypingTabMode}
            goals={goals}
            sessions={sessions}
            onSessionComplete={handleSessionComplete}
          />
        )}
      </main>
    </div>
  );
}

export default App;
