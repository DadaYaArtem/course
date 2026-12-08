"""Find graph entities mentioned in free user text.

The rule-based classifier only extracts capitalized tokens and acronyms, so
lowercase or Russian mentions ("переобучение", "классификация изображений")
are lost. This module matches the question against every term stored in the
graph (name, normalized_name, aliases) and returns canonical node names.

Matching is token-based, so short aliases such as "tf" or "mt" only match
whole words. Cyrillic words are compared by a crude stem to tolerate case
endings ("переобучением" → "переобучение").
"""

import re
from collections.abc import Iterable, Mapping

_TOKEN_RE = re.compile(r"[0-9A-Za-zА-Яа-яЁё]+(?:[-+.][0-9A-Za-zА-Яа-яЁё]+)*")
_CYRILLIC_RE = re.compile(r"[А-Яа-яЁё]")
_RU_SOFT_ENDINGS = set("аеёиоуыэюяйь")
_MAX_SUFFIX = 4


def _tokens(text: str) -> list[tuple[str, int]]:
    """Return lowercase tokens with their start offsets."""
    return [(m.group(0).casefold(), m.start()) for m in _TOKEN_RE.finditer(text)]


def _stem(word: str) -> str:
    """Return the part of a term word that inflected forms must start with."""
    if _CYRILLIC_RE.search(word):
        if len(word) >= 6:
            return word[:-2]
        if len(word) >= 4 and word[-1] in _RU_SOFT_ENDINGS:
            return word[:-1]
        return word
    if len(word) >= 5 and word.endswith("s"):
        return word[:-1]
    return word


def _word_matches(text_word: str, term_word: str) -> bool:
    """Return whether a question word is a form of a term word."""
    if text_word == term_word:
        return True
    stem = _stem(term_word)
    if stem == term_word and not _CYRILLIC_RE.search(term_word):
        # Latin words: allow only a plural/possessive "s"
        return text_word in {term_word + "s", term_word + "es"}
    return text_word.startswith(stem) and len(text_word) - len(stem) <= _MAX_SUFFIX


def link_entities(
    text: str,
    entity_terms: Iterable[Mapping[str, object]],
) -> list[tuple[int, int, str]]:
    """Return graph entities mentioned in the text.

    Args:
        text: Raw user question.
        entity_terms: Items with ``name`` and ``terms`` (as returned by
            ``GraphRepository.list_entity_terms``).

    Returns:
        ``(start, end, canonical_name)`` spans sorted by position, with
        overlapping matches resolved in favour of the longest one.
    """
    tokens = _tokens(text)
    if not tokens:
        return []

    candidates: list[tuple[int, int, str]] = []
    for item in entity_terms:
        name = str(item["name"])
        for term in item.get("terms") or []:  # type: ignore[union-attr]
            term_words = [w for w, _ in _tokens(str(term))]
            if not term_words:
                continue
            size = len(term_words)
            for i in range(len(tokens) - size + 1):
                window = tokens[i : i + size]
                if all(_word_matches(tw, w) for (tw, _), w in zip(window, term_words)):
                    start = window[0][1]
                    last_word, last_start = window[-1]
                    candidates.append((start, last_start + len(last_word), name))

    # longest span first, then earliest; drop spans overlapping a kept one
    candidates.sort(key=lambda c: (-(c[1] - c[0]), c[0]))
    kept: list[tuple[int, int, str]] = []
    seen_names: set[str] = set()
    for start, end, name in candidates:
        if any(start < k_end and k_start < end for k_start, k_end, _ in kept):
            continue
        if name.casefold() in seen_names:
            continue
        kept.append((start, end, name))
        seen_names.add(name.casefold())

    return sorted(kept)


def merge_entities(
    text: str,
    extracted: Iterable[str],
    linked: list[tuple[int, int, str]],
) -> list[str]:
    """Combine rule-extracted entities with graph-linked ones.

    Linked entities use their canonical graph name. Extracted entities that
    overlap a linked span are dropped (the canonical name replaces them);
    the rest are kept so unknown terms still reach the "not in KB" path.
    Order follows the position in the question, which keeps comparison
    pairs in the order the user wrote them.
    """
    items: list[tuple[int, str]] = [(start, name) for start, _, name in linked]
    lowered = text.casefold()
    for entity in extracted:
        pos = lowered.find(entity.casefold())
        if pos >= 0:
            end = pos + len(entity)
            if any(pos < l_end and l_start < end for l_start, l_end, _ in linked):
                continue
        items.append((pos if pos >= 0 else len(text), entity))

    result: list[str] = []
    seen: set[str] = set()
    for _, name in sorted(items, key=lambda x: x[0]):
        key = name.casefold()
        if key not in seen:
            seen.add(key)
            result.append(name)
    return result
