import { EXAMPLES, queryTypeLabel } from "../lib/labels";
import Icon from "./Icon";

export default function Welcome({ onAsk, disabled }) {
  return (
    <section className="welcome column">
      <div className="welcome-mark">
        <Icon name="logo" size={24} />
      </div>
      <h2>
        Что вы хотите узнать
        <br />о технологиях ИИ?
      </h2>
      <p className="welcome-lead">
        Система определит тип вопроса, найдёт нужные понятия в графе знаний и сформирует ответ на их основе.
      </p>
      <div className="examples">
        {EXAMPLES.map((example) => (
          <button
            key={example.type}
            type="button"
            className="example"
            disabled={disabled}
            onClick={() => onAsk(example.text)}
          >
            <span className="example-type">{queryTypeLabel(example.type)}</span>
            <span className="example-text">{example.text}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
