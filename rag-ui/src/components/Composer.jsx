import { forwardRef, useLayoutEffect, useRef } from "react";

import Icon from "./Icon";

export const MAX_LENGTH = 500;

// Поле ввода: растёт по высоте, лимит 500 символов (как на backend), Enter — отправка.
const Composer = forwardRef(function Composer(
  { value, onChange, onSubmit, language, onLanguageChange, busy },
  forwardedRef
) {
  const localRef = useRef(null);
  const textareaRef = forwardedRef || localRef;
  const canSend = value.trim().length > 0 && !busy;

  useLayoutEffect(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 200)}px`;
  }, [value, textareaRef]);

  function submit(event) {
    event?.preventDefault();
    if (canSend) onSubmit();
  }

  return (
    <div className="composer-wrap">
      <form className="composer" onSubmit={submit}>
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          maxLength={MAX_LENGTH}
          placeholder="Задайте вопрос о технологиях ИИ…"
          aria-label="Вопрос"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              submit(event);
            }
          }}
        />
        <div className="composer-row">
          <label className="language" title="Язык ответа">
            <Icon name="globe" size={16} />
            <select aria-label="Язык ответа" value={language} onChange={(event) => onLanguageChange(event.target.value)}>
              <option value="ru">Русский</option>
              <option value="en">English</option>
            </select>
          </label>
          <span className="composer-hint">Enter — отправить, Shift + Enter — новая строка</span>
          <span className={`composer-count${value.length >= MAX_LENGTH ? " limit" : ""}`}>
            {value.length} / {MAX_LENGTH}
          </span>
          <button type="submit" className="send" disabled={!canSend} aria-label="Отправить">
            <Icon name="up" size={16} />
          </button>
        </div>
      </form>
      <p className="composer-note">Ответ строится по базе знаний и может быть неполным.</p>
    </div>
  );
});

export default Composer;
