// Человекочитаемые подписи для значений, которые приходят от backend.

export const QUERY_TYPE_LABELS = {
  definition: "Определение",
  comparison: "Сравнение",
  capabilities: "Возможности",
  methods: "Методы",
  recommendation: "Рекомендация",
  unknown: "Тип не определён",
};

export function queryTypeLabel(type) {
  return QUERY_TYPE_LABELS[type] || QUERY_TYPE_LABELS.unknown;
}

export function classificationLabel(source) {
  if (source === "llm") return "LLM";
  if (source === "rules") return "правила";
  return null;
}

// Примеры на приветственном экране — по одному на каждый тип запроса.
export const EXAMPLES = [
  { type: "definition", text: "Что такое Transformer?" },
  { type: "comparison", text: "Чем BERT отличается от GPT?" },
  { type: "capabilities", text: "Для чего используется BERT?" },
  { type: "methods", text: "Какие методы использует GPT?" },
  { type: "recommendation", text: "Какой инструмент выбрать для NLP?" },
];

// Источник в БЗ: «manual_seed» и имена файлов с 32-символьным хэшем в начале.
export function sourceInfo(source) {
  const raw = String(source || "");
  if (raw === "manual_seed") return { name: "Начальные данные", kind: "seed" };
  const name = raw.replace(/^[0-9a-f]{32}_/i, "");
  return { name: name || raw, kind: /\.pdf$/i.test(name) ? "PDF" : "" };
}

export function pluralSources(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} источник`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} источника`;
  return `${n} источников`;
}

// Понятное описание ошибки запроса. Технические подробности — отдельной строкой.
export function describeError(error) {
  const status = error?.status || 0;
  const detail = typeof error?.data?.detail === "string" ? error.data.detail : "";

  if (error?.interrupted) {
    return {
      title: "Запрос прерван",
      text: "Страница была перезагружена до получения ответа. Повторите запрос.",
      code: "",
    };
  }

  let text;
  if (!status) {
    text = "Сервер не отвечает. Проверьте, что backend запущен, и повторите запрос.";
  } else if (status === 422) {
    text = "Запрос не прошёл проверку: он должен быть непустым и не длиннее 500 символов.";
  } else if (status >= 500) {
    text = "Сервер не смог обработать запрос. Повторите попытку чуть позже.";
  } else {
    text = "Сервер вернул ошибку. Повторите запрос или измените формулировку.";
  }

  return {
    title: "Не удалось получить ответ",
    text,
    code: status ? `Код ${status}${detail ? ` · ${detail}` : ""}` : "Нет соединения",
  };
}

const timeFormat = new Intl.DateTimeFormat("ru", { hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat("ru", { day: "numeric", month: "short" });

export function isToday(iso) {
  const date = new Date(iso);
  const now = new Date();
  return date.toDateString() === now.toDateString();
}

export function shortWhen(iso) {
  const date = new Date(iso);
  return isToday(iso) ? timeFormat.format(date) : dateFormat.format(date);
}
