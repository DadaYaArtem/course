import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { classificationLabel, describeError, queryTypeLabel } from "../lib/labels";
import Icon from "./Icon";

function AnswerMeta({ result }) {
  const entities = [...new Set(result.source_entities || [])]; // без повторов
  const source = classificationLabel(result.classification_source);
  const isUnknown = !result.query_type || result.query_type === "unknown";

  return (
    <div className="meta">
      <span className={`chip ${isUnknown ? "" : "chip-type"}`} title="Тип запроса, определённый классификатором">
        {queryTypeLabel(result.query_type)}
      </span>
      {entities.length > 0 ? (
        entities.map((entity, index) => (
          <span key={`${entity}-${index}`} className="chip chip-entity" title="Найденная сущность">
            {entity}
          </span>
        ))
      ) : (
        <span className="chip">Сущности не найдены</span>
      )}
      {result.from_kb ? (
        <span className="chip chip-ok">
          <Icon name="check" size={14} />
          Из базы знаний
        </span>
      ) : (
        <span className="chip chip-warn">
          <Icon name="info" size={14} />
          Нет данных в базе знаний
        </span>
      )}
      {source && (
        <span className="meta-source" title="Каким способом определён тип запроса">
          · классификация: {source}
        </span>
      )}
    </div>
  );
}

// Markdown с расширением GFM: таблицы, зачёркивание, списки задач.
// Таблица оборачивается в блок с горизонтальной прокруткой — на узком экране она не ломает вёрстку.
const MARKDOWN_PLUGINS = [remarkGfm];
const MARKDOWN_COMPONENTS = {
  table: ({ children }) => (
    <div className="table-wrap">
      <table>{children}</table>
    </div>
  ),
};

function Answer({ result }) {
  const [copied, setCopied] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const answer = String(result.answer || "").trim();

  async function copy() {
    try {
      await navigator.clipboard.writeText(answer);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // буфер обмена недоступен (например, не https) — просто ничего не делаем
    }
  }

  // Служебные поля ответа (сам текст ответа уже показан выше).
  const rawMeta = { ...result };
  delete rawMeta.answer;

  return (
    <>
      <AnswerMeta result={result} />
      <div className="prose">
        <ReactMarkdown remarkPlugins={MARKDOWN_PLUGINS} components={MARKDOWN_COMPONENTS}>
          {answer}
        </ReactMarkdown>
      </div>
      <div className="actions">
        <button type="button" className="action" onClick={copy}>
          <Icon name={copied ? "check" : "copy"} size={16} />
          {copied ? "Скопировано" : "Копировать"}
        </button>
        <button type="button" className="action" aria-expanded={showRaw} onClick={() => setShowRaw((v) => !v)}>
          <Icon name="code" size={16} />
          Ответ сервера
        </button>
      </div>
      {showRaw && <pre className="raw">{JSON.stringify(rawMeta, null, 2)}</pre>}
    </>
  );
}

function ErrorCard({ error, onRetry, disabled }) {
  const { title, text, code } = describeError(error);
  return (
    <div className="error-card" role="alert">
      <Icon name="alert" />
      <div>
        <b>{title}</b>
        <p>{text}</p>
        <div className="error-row">
          <button type="button" className="button-secondary" onClick={onRetry} disabled={disabled}>
            <Icon name="refresh" size={16} />
            Повторить
          </button>
          {code && <small>{code}</small>}
        </div>
      </div>
    </div>
  );
}

// Индикатор ожидания. Если ответ идёт дольше 8 с — поясняем, что это нормально.
function Thinking() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div role="status">
      <div className="thinking">
        <span className="pulse" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        {slow ? "Формирую ответ — это может занять до минуты…" : "Ищу ответ в базе знаний…"}
      </div>
      <div className="skeleton" style={{ width: "92%" }} />
      <div className="skeleton" style={{ width: "84%" }} />
      <div className="skeleton" style={{ width: "58%" }} />
    </div>
  );
}

// Одна пара «вопрос — ответ» в ленте диалога.
export default function Turn({ turn, isLast, onRetry, busy }) {
  return (
    <div className="turn">
      <div className="user-message">
        <div className="user-bubble">{turn.question}</div>
      </div>

      <article className="assistant-message">
        {turn.status === "loading" && <Thinking />}

        {turn.status === "error" && <ErrorCard error={turn.error} onRetry={() => onRetry(turn)} disabled={busy} />}

        {turn.status === "done" && <Answer result={turn.result} />}
      </article>

      {!isLast && <div className="turn-separator" />}
    </div>
  );
}
