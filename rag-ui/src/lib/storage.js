// Диалоги хранятся в localStorage браузера.
// Формат: [{ id, title, createdAt, turns: [{ id, question, language, status, result?, error? }] }]

const KEY = "rag_conversations_v2";
const MAX_CONVERSATIONS = 30;

export function loadConversations() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    // Запрос, прерванный перезагрузкой страницы, помечаем как ошибку — иначе он «висел» бы вечно.
    return parsed.map((conversation) => ({
      ...conversation,
      turns: (conversation.turns || []).map((turn) =>
        turn.status === "loading"
          ? { ...turn, status: "error", error: { status: 0, interrupted: true } }
          : turn
      ),
    }));
  } catch {
    return [];
  }
}

export function saveConversations(conversations) {
  try {
    localStorage.setItem(KEY, JSON.stringify(conversations.slice(0, MAX_CONVERSATIONS)));
  } catch {
    // Хранилище переполнено или недоступно — диалог просто не сохранится.
  }
}

export function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
