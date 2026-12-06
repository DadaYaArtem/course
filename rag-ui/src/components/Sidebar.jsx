import { isToday, queryTypeLabel, shortWhen } from "../lib/labels";
import Icon from "./Icon";
import KnowledgeBase from "./KnowledgeBase";

const HEALTH_TEXT = {
  checking: "Проверка сервера…",
  ok: "Сервер работает",
  error: "Сервер недоступен",
};

function HistoryItem({ conversation, active, onSelect }) {
  // Тип — у первого вопроса (он же заголовок диалога), только если на него уже есть ответ.
  const first = conversation.turns[0];
  const type = first?.status === "done" ? queryTypeLabel(first.result?.query_type) : null;

  return (
    <button
      type="button"
      className={`history-item${active ? " active" : ""}`}
      aria-current={active ? "page" : undefined}
      onClick={() => onSelect(conversation.id)}
    >
      <span className="history-q">{conversation.title}</span>
      <span className="history-meta">
        {type ? `${type} · ` : ""}
        {shortWhen(conversation.createdAt)}
      </span>
    </button>
  );
}

export default function Sidebar({ conversations, activeId, onSelect, onNew, health, onRecheck }) {
  const today = conversations.filter((item) => isToday(item.createdAt));
  const earlier = conversations.filter((item) => !isToday(item.createdAt));
  const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform);

  return (
    <aside className="sidebar" aria-label="Навигация">
      <div className="brand">
        <div className="brand-mark">
          <Icon name="logo" />
        </div>
        <div>
          <b>Справочник ИИ</b>
          <span>RAG по графу знаний</span>
        </div>
      </div>

      <button type="button" className="new-chat" onClick={onNew}>
        <Icon name="plus" size={16} />
        Новый диалог
        <kbd>{isMac ? "⌘K" : "Ctrl K"}</kbd>
      </button>

      <nav className="history" aria-label="История диалогов">
        {conversations.length === 0 && <p className="history-empty">Здесь появятся ваши диалоги.</p>}

        {today.length > 0 && <div className="side-label">Сегодня</div>}
        {today.map((item) => (
          <HistoryItem key={item.id} conversation={item} active={item.id === activeId} onSelect={onSelect} />
        ))}

        {earlier.length > 0 && <div className="side-label">Ранее</div>}
        {earlier.map((item) => (
          <HistoryItem key={item.id} conversation={item} active={item.id === activeId} onSelect={onSelect} />
        ))}
      </nav>

      <div className="side-foot">
        <KnowledgeBase />
        <div className="health" role="status">
          <span className={`health-dot ${health}`} />
          {HEALTH_TEXT[health]}
          <button
            type="button"
            className="health-refresh"
            onClick={onRecheck}
            title="Проверить снова"
            aria-label="Проверить состояние сервера"
          >
            <Icon name="refresh" size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}
