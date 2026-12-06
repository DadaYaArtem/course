const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

async function parseResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  return contentType.includes("json") ? response.json() : response.text();
}

// Единая обёртка: сетевой сбой → status 0, ответ с ошибкой → status и тело (RFC 7807).
async function request(path, options) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options);
  } catch {
    const error = new Error("Network error");
    error.status = 0;
    throw error;
  }

  const data = await parseResponse(response);

  if (!response.ok) {
    const error = new Error(data?.detail || data?.title || "Request failed");
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export function checkHealth() {
  return request("/health");
}

export function sendQuery({ text, language }) {
  return request("/query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
  });
}

export function getDocuments() {
  return request("/documents");
}

// Загрузка PDF через фоновое задание: сервер сразу отвечает 202 с идентификатором,
// разбор и импорт в Neo4j выполняет отдельный исполнитель (document-worker).
export function createDocumentJob(file) {
  const formData = new FormData();
  formData.append("file", file);
  return request("/document-jobs", { method: "POST", body: formData });
}

export function getDocumentJob(id, signal) {
  return request(`/document-jobs/${id}`, { signal });
}

export function retryDocumentJob(id) {
  return request(`/document-jobs/${id}/retry`, { method: "POST" });
}
