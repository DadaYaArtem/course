import { useCallback, useEffect, useRef, useState } from "react";

import { createDocumentJob, getDocumentJob, getDocuments, retryDocumentJob } from "../api";
import { pluralSources, sourceInfo } from "../lib/labels";
import Icon from "./Icon";

// Идентификатор незавершённого задания хранится в браузере, чтобы после перезагрузки
// страницы продолжить следить за обработкой (ключ тот же, что в прежнем интерфейсе).
const JOB_KEY = "rag_active_document_job";
const POLL_INTERVAL_MS = 1500;
const BUSY_STATES = ["uploading", "queued", "running"];

function uploadErrorMessage(error) {
  if (!error.status) return "Сервер не отвечает.";
  if (error.status === 503) return "Обработка документов отключена на сервере.";
  if (error.status === 413) return "Файл больше допустимого размера.";
  return "Сервер не принял файл.";
}

// Свёрнутый блок «База знаний»: список источников и загрузка PDF (перетаскиванием или выбором).
// Загрузка выполняется фоновым заданием: файл ставится в очередь, интерфейс опрашивает его состояние.
export default function KnowledgeBase() {
  const [documents, setDocuments] = useState([]);
  const [listError, setListError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  // idle | uploading | queued | running | done | error
  const [upload, setUpload] = useState(() =>
    localStorage.getItem(JOB_KEY) ? { state: "queued", name: "Документ" } : { state: "idle" }
  );
  const [activeJobId, setActiveJobId] = useState(() => localStorage.getItem(JOB_KEY));
  const inputRef = useRef(null);

  const loadDocuments = useCallback(async () => {
    try {
      const data = await getDocuments();
      setDocuments(Array.isArray(data) ? data : []);
      setListError(null);
    } catch {
      setListError("Не удалось получить список источников.");
    }
  }, []);

  useEffect(() => {
    // Первичная загрузка списка источников с сервера.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadDocuments();
  }, [loadDocuments]);

  // Опрос состояния активного задания, пока оно не завершится.
  useEffect(() => {
    if (!activeJobId) return undefined;
    const controller = new AbortController();
    let timer;

    function finishJob() {
      localStorage.removeItem(JOB_KEY);
      setActiveJobId(null);
    }

    async function pollJob() {
      try {
        const job = await getDocumentJob(activeJobId, controller.signal);
        if (controller.signal.aborted) return;

        if (job.status === "completed") {
          setUpload({ state: "done", message: `${job.filename}: документ обработан и добавлен в базу знаний.` });
          finishJob();
          await loadDocuments();
          return;
        }
        if (job.status === "failed") {
          setUpload({
            state: "error",
            message: `${job.filename}: обработка завершилась ошибкой.`,
            details: job.error || "",
            retryJobId: job.attempts < job.max_attempts ? job.id : null,
          });
          finishJob();
          return;
        }
        setUpload({ state: job.status, name: job.filename });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error.status === 404) {
          setUpload({ state: "error", message: "Задание на обработку не найдено." });
          finishJob();
          return;
        }
        setUpload((current) => ({ ...current, offline: true }));
      }
      timer = setTimeout(pollJob, POLL_INTERVAL_MS);
    }

    pollJob();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [activeJobId, loadDocuments]);

  function startPolling(job) {
    localStorage.setItem(JOB_KEY, job.id);
    setActiveJobId(job.id);
    setUpload({ state: job.status === "running" ? "running" : "queued", name: job.filename });
  }

  async function handleFile(file) {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name)) {
      setUpload({ state: "error", message: "Можно загрузить только PDF-файл." });
      return;
    }

    setUpload({ state: "uploading", name: file.name });
    try {
      startPolling(await createDocumentJob(file));
    } catch (error) {
      setUpload({
        state: "error",
        message: uploadErrorMessage(error),
        details: typeof error.data?.detail === "string" ? error.data.detail : "",
      });
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleRetry(jobId) {
    try {
      startPolling(await retryDocumentJob(jobId));
    } catch (error) {
      setUpload({
        state: "error",
        message: error.status ? "Повторить обработку не удалось." : "Сервер не отвечает.",
        details: typeof error.data?.detail === "string" ? error.data.detail : "",
      });
    }
  }

  const isBusy = BUSY_STATES.includes(upload.state);

  return (
    <details className="kb">
      <summary>
        <Icon name="db" size={16} />
        База знаний
        <span className="kb-count">
          {isBusy ? "обработка PDF…" : listError ? "нет связи" : pluralSources(documents.length)}
        </span>
        <Icon name="chevron" size={16} className="kb-chevron" />
      </summary>

      <div className="kb-body">
        {listError && <p className="kb-note error">{listError}</p>}

        {documents.map((item, index) => {
          const { name, kind } = sourceInfo(item.source);
          return (
            <div className="kb-source" key={`${item.source}-${index}`} title={item.source}>
              <Icon name={kind === "seed" ? "seed" : "file"} size={16} />
              <span className="kb-source-name">{name}</span>
              {kind && <small>{kind}</small>}
            </div>
          );
        })}

        <label
          className={`kb-drop${isDragging ? " dragging" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            handleFile(event.dataTransfer.files?.[0]);
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="visually-hidden"
            disabled={isBusy}
            onChange={(event) => handleFile(event.target.files?.[0])}
          />
          {isBusy ? (
            <span role="status">
              {upload.state === "uploading" && "Загружаю "}
              <b>{upload.name}</b>
              {upload.state === "queued" && ": в очереди на обработку…"}
              {upload.state === "running" && ": обрабатывается…"}
              {upload.state === "uploading" && "…"}
              {upload.offline && (
                <>
                  <br />
                  нет связи с сервером, проверяю снова
                </>
              )}
            </span>
          ) : (
            <span>
              <b>Загрузить PDF</b>
              <br />
              перетащите файл сюда или нажмите
            </span>
          )}
        </label>

        {(upload.state === "done" || upload.state === "error") && (
          <div className={`kb-note ${upload.state === "done" ? "ok" : "error"}`} role="status">
            {upload.message}
            {upload.details && (
              <details className="kb-details">
                <summary>Подробнее</summary>
                <pre>{upload.details}</pre>
              </details>
            )}
            {upload.retryJobId && (
              <button type="button" className="button-secondary kb-retry" onClick={() => handleRetry(upload.retryJobId)}>
                Повторить обработку
              </button>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
