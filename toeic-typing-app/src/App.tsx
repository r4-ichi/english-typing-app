import { useState, useEffect, useRef } from "react";
import "./App.css";
import { TypingSession } from "./components/typing/TypingSession";
import type { MistakeRecord, SessionRecord } from "./types/typing";
import type {
  SelectableTypingGenre,
  TypingGenre,
  TypingTabMode,
} from "./data/practicalTexts";

type FunctionTabId = "func2" | "func3" | "func5";

interface TabItemInfo {
  id: FunctionTabId;
  code: string;
  label: string;
  subLabel: string;
}

const TABS_CONFIG: TabItemInfo[] = [
  {
    id: "func2",
    code: "01",
    label: "単語",
    subLabel: "Words",
  },
  {
    id: "func3",
    code: "02",
    label: "熟語",
    subLabel: "Phrases",
  },
  {
    id: "func5",
    code: "03",
    label: "記録",
    subLabel: "Records",
  },
];

type Theme = "light" | "slate";

const SESSIONS_STORAGE_KEY = "toeic_typing_session_records_v2";
const MISTAKES_STORAGE_KEY = "toeic_typing_mistake_records_v1";

function getGenreBadgeLabel(g: TypingGenre): string {
  switch (g) {
    case "toeic":
      return "English";
    case "linux":
      return "情報・IT";
    case "toeic-recall":
      return "English 和英";
    default:
      return g;
  }
}

function App() {
  const [theme, setTheme] = useState<Theme>("light");
  const [genre, setGenre] = useState<SelectableTypingGenre>("toeic");
  const [isGenreMenuOpen, setIsGenreMenuOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<FunctionTabId>("func2");

  // セッション履歴（localStorage永続化）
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

  // 誤答履歴（localStorage永続化）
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
                  <span className="genre-item-title">English</span>
                  {genre === "toeic" && <span className="genre-check">✓</span>}
                </div>
                <span className="genre-item-desc">
                  英語の単語・熟語（英和・和英対応）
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
                  <span className="genre-item-title">情報・IT 系</span>
                  {genre === "linux" && <span className="genre-check">✓</span>}
                </div>
                <span className="genre-item-desc">
                  プログラミング・Linux・開発などの情報系統専門用語
                </span>
              </button>
            </div>
          )}
        </div>

        {/* 上部バーの分野タブナビゲーション（スタート画面と同じ 1px 実線・反転選択 UI） */}
        <nav className="ribbon-nav" aria-label="分野ナビゲーション">
          {TABS_CONFIG.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`ribbon-tab-btn ${isActive ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span className="ribbon-tab-tag">{tab.code}</span>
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
          <section className="records-placeholder" aria-label="記録画面">
            <span className="records-placeholder-tag">RECORDS</span>
            <h2>記録画面は再設計中です</h2>
            <p>
              components/records/ 配下にて新しく作り直すため、現在の画面は一時的に外しています。
            </p>
            <div className="records-placeholder-meta">
              <span>セッション保存数: {sessions.length} 件</span>
              <span>誤答ログ保存数: {mistakes.length} 件</span>
            </div>
          </section>
        ) : (
          <TypingSession
            isActive={true}
            genre={genre}
            tabMode={activeTab as TypingTabMode}
            sessions={sessions}
            onSessionComplete={handleSessionComplete}
            onMistakeRecord={handleMistakeRecord}
          />
        )}
      </main>
    </div>
  );
}

export default App;
