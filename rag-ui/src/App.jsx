import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { checkHealth, sendQuery } from "./api";
import Composer from "./components/Composer";
import Icon from "./components/Icon";
import Sidebar from "./components/Sidebar";
import Turn from "./components/Turn";
import Welcome from "./components/Welcome";
import { loadConversations, newId, saveConversations } from "./lib/storage";
import { useTheme } from "./lib/useTheme";

import "./App.css";

function App() {
  const { theme, toggleTheme } = useTheme();

  const [conversations, setConversations] = useState(loadConversations);
  const [activeId, setActiveId] = useState(null); // null — приветственный экран
  const [draft, setDraft] = useState("");
  const [language, setLanguage] = useState("ru");
  const [health, setHealth] = useState("checking");
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const scrollRef = useRef(null);
  const textareaRef = useRef(null);

  const active = useMemo(
    () => conversations.find((item) => item.id === activeId) || null,
    [conversations, activeId]
  );
  const busy = Boolean(active?.turns.some((turn) => turn.status === "loading"));

  // ---- сохранение истории ----
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  // ---- состояние сервера ----
  // silent — фоновая проверка: без промежуточного «Проверка сервера…»
  const recheckHealth = useCallback(async (silent = false) => {
    if (!silent) setHealth("checking");
    try {
      await checkHealth();
      setHealth("ok");
    } catch {
      setHealth("error");
    }
  }, []);

  useEffect(() => {
    // Проверка сервера при открытии страницы и далее раз в 30 с, пока вкладка видна.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    recheckHealth();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") recheckHealth(true);
    }, 30000);
    return () => clearInterval(timer);
  }, [recheckHealth]);

  // ---- прокрутка: пока ждём ответ — вниз, к индикатору; когда ответ пришёл —
  //      к началу последнего вопроса, чтобы длинный ответ читался с первой строки ----
  const turnsCount = active?.turns.length || 0;
  const lastStatus = active?.turns[turnsCount - 1]?.status;
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || !turnsCount) return;
    if (lastStatus === "loading") {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    } else {
      container.querySelector(".turn:last-child")?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }, [turnsCount, lastStatus, activeId]);

  // ---- новый диалог (кнопка и ⌘K / Ctrl+K) ----
  const startNew = useCallback(() => {
    setActiveId(null);
    setMenuOpen(false);
    setScrolled(false);
    setDraft("");
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  useEffect(() => {
    function onKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        startNew();
      } else if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [startNew]);

  // ---- отправка запроса ----
  function updateTurn(conversationId, turnId, patch) {
    setConversations((list) =>
      list.map((conversation) =>
        conversation.id !== conversationId
          ? conversation
          : {
              ...conversation,
              turns: conversation.turns.map((turn) => (turn.id === turnId ? { ...turn, ...patch } : turn)),
            }
      )
    );
  }

  async function runQuery(conversationId, turnId, question, questionLanguage) {
    try {
      const result = await sendQuery({ text: question, language: questionLanguage });
      updateTurn(conversationId, turnId, { status: "done", result, error: undefined });
      setHealth("ok");
    } catch (error) {
      updateTurn(conversationId, turnId, {
        status: "error",
        error: { status: error.status || 0, data: error.data },
      });
      if (!error.status) setHealth("error");
    }
  }

  function ask(text) {
    const question = text.trim();
    if (!question || busy) return;

    const turn = { id: newId(), question, language, status: "loading" };
    let conversationId = activeId;

    if (active) {
      setConversations((list) =>
        list.map((item) => (item.id === active.id ? { ...item, turns: [...item.turns, turn] } : item))
      );
    } else {
      conversationId = newId();
      const conversation = {
        id: conversationId,
        title: question,
        createdAt: new Date().toISOString(),
        turns: [turn],
      };
      setConversations((list) => [conversation, ...list]);
      setActiveId(conversationId);
    }

    setDraft("");
    runQuery(conversationId, turn.id, question, language);
  }

  function retry(turn) {
    if (!active || busy) return;
    updateTurn(active.id, turn.id, { status: "loading", error: undefined });
    runQuery(active.id, turn.id, turn.question, turn.language || language);
  }

  function selectConversation(id) {
    setActiveId(id);
    setMenuOpen(false);
    setScrolled(false);
  }

  return (
    <div className={`app${menuOpen ? " menu-open" : ""}`}>
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={selectConversation}
        onNew={startNew}
        health={health}
        onRecheck={() => recheckHealth()}
      />
      <div className="scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />

      <main className="main">
        <header className={`topbar${scrolled ? " scrolled" : ""}`}>
          <button
            type="button"
            className="icon-button menu-button"
            onClick={() => setMenuOpen(true)}
            aria-label="Открыть меню"
          >
            <Icon name="menu" />
          </button>
          <h1 className="topbar-title">
            {active?.title || <span className="visually-hidden">Справочник ИИ</span>}
          </h1>
          <span className="topbar-spacer" />
          <button
            type="button"
            className="icon-button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"}
            title={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
          >
            <Icon name={theme === "dark" ? "moon" : "sun"} className="theme-icon" key={theme} />
          </button>
        </header>

        <div className="scroll" ref={scrollRef} onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 4)}>
          {active ? (
            <section className="column feed" aria-live="polite">
              {active.turns.map((turn, index) => (
                <Turn
                  key={turn.id}
                  turn={turn}
                  isLast={index === active.turns.length - 1}
                  onRetry={retry}
                  busy={busy}
                />
              ))}
            </section>
          ) : (
            <Welcome onAsk={ask} disabled={busy} />
          )}
        </div>

        <Composer
          ref={textareaRef}
          value={draft}
          onChange={setDraft}
          onSubmit={() => ask(draft)}
          language={language}
          onLanguageChange={setLanguage}
          busy={busy}
        />
      </main>
    </div>
  );
}

export default App;
