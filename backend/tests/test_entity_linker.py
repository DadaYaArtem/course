from app.services.entity_linker import link_entities, merge_entities

TERMS = [
    {"name": "Overfitting", "terms": ["Overfitting", "overfitting", "overfit", "переобучение"]},
    {"name": "Image Classification", "terms": ["Image Classification", "классификация изображений"]},
    {"name": "Masked Language Modeling", "terms": ["Masked Language Modeling", "mlm"]},
    {"name": "Attention", "terms": ["Attention", "attention", "механизм внимания"]},
    {"name": "Self-Attention", "terms": ["Self-Attention", "self-attention", "self attention"]},
    {"name": "BERT", "terms": ["BERT", "bert"]},
    {"name": "RoBERTa", "terms": ["RoBERTa", "roberta"]},
    {"name": "TensorFlow", "terms": ["TensorFlow", "tensorflow", "tf"]},
    {"name": "Neural Network", "terms": ["Neural Network", "нейронная сеть"]},
]


def names(text: str) -> list[str]:
    return [name for _, _, name in link_entities(text, TERMS)]


def test_russian_inflected_forms_are_linked() -> None:
    assert names("Как бороться с переобучением?") == ["Overfitting"]
    assert names("Какую модель выбрать для классификации изображений?") == [
        "Image Classification"
    ]
    assert names("Что такое нейронные сети?") == ["Neural Network"]


def test_alias_match_ignores_case() -> None:
    assert names("Что такое MLM?") == ["Masked Language Modeling"]


def test_longest_match_wins_and_whole_words_only() -> None:
    assert names("Что такое Self-Attention?") == ["Self-Attention"]
    assert names("Чем RoBERTa лучше BERT?") == ["RoBERTa", "BERT"]
    # "tf" must not match inside other words
    assert names("Что такое stuff?") == []


def test_merge_keeps_unknown_entities_and_question_order() -> None:
    text = "Чем LSTM отличается от BERT?"
    linked = link_entities(text, TERMS)
    assert merge_entities(text, ["LSTM", "BERT"], linked) == ["LSTM", "BERT"]


def test_merge_replaces_alias_with_canonical_name() -> None:
    text = "Что такое MLM?"
    linked = link_entities(text, TERMS)
    assert merge_entities(text, ["MLM"], linked) == ["Masked Language Modeling"]
