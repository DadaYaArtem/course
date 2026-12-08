from typing import Any

import pytest

from app.schemas.llm import LLMGenerationResult
from app.schemas.query import QueryType
from app.services.query_service import QueryService


class FakeRepository:
    """In-memory repository test double for QueryService tests."""

    def __init__(self) -> None:
        self.calls: list[tuple[str, tuple[Any, ...]]] = []

    async def find_entity(self, term: str) -> list[dict[str, Any]]:
        """Return fake exact entity matches."""
        self.calls.append(("find_entity", (term,)))
        if term == "BERT":
            return [{"labels": ["Model"], "name": "BERT", "props": {"name": "BERT"}}]
        return []

    async def search_entities(self, q: str) -> list[dict[str, Any]]:
        """Return fake search matches."""
        self.calls.append(("search_entities", (q,)))
        if q == "NLP":
            return [{"labels": ["Task"], "name": "Question Answering"}]
        return []

    async def get_definition(self, concept: str) -> dict[str, Any] | None:
        """Return fake concept definition."""
        self.calls.append(("get_definition", (concept,)))
        if concept == "Transformer":
            return {"concept": "Transformer", "description": "Attention architecture"}
        return None

    async def get_neighbors(self, name: str) -> list[dict[str, Any]]:
        """Return fake direct neighbors."""
        self.calls.append(("get_neighbors", (name,)))
        if name in {"BERT", "Transformer"}:
            return [{"center": name, "rel": "IS_A", "neighbor": "Transformer"}]
        return []

    async def get_model_tasks(self, model: str) -> dict[str, Any] | None:
        """Return fake model tasks."""
        self.calls.append(("get_model_tasks", (model,)))
        if model == "BERT":
            return {"model": "BERT", "tasks": ["Question Answering"]}
        return None

    async def get_model_methods(self, model: str) -> dict[str, Any] | None:
        """Return fake model methods."""
        self.calls.append(("get_model_methods", (model,)))
        if model == "BERT":
            return {"model": "BERT", "methods": ["Fine-tuning"]}
        return None

    async def list_entity_terms(self) -> list[dict[str, Any]]:
        """Return fake graph terms for entity linking."""
        self.calls.append(("list_entity_terms", ()))
        return [
            {"name": "BERT", "terms": ["BERT", "bert"]},
            {"name": "GPT", "terms": ["GPT", "gpt"]},
            {"name": "Transformer", "terms": ["Transformer", "transformer", "трансформер"]},
            {"name": "Overfitting", "terms": ["Overfitting", "overfitting", "переобучение"]},
        ]

    async def get_entity_profile(self, name: str) -> dict[str, Any] | None:
        """Return fake entity profile."""
        self.calls.append(("get_entity_profile", (name,)))
        profiles = {
            "BERT": {
                "name": "BERT", "labels": ["Model"], "description": None, "type": "NLP model",
                "outgoing": [
                    {"rel": "USED_FOR", "target": "Question Answering", "target_type": "Task"},
                    {"rel": "IS_A", "target": "Transformer", "target_type": "Concept"},
                ],
                "incoming": [],
            },
            "GPT": {
                "name": "GPT", "labels": ["Model"], "description": None, "type": "LLM",
                "outgoing": [{"rel": "USED_FOR", "target": "Machine Translation", "target_type": "Task"}],
                "incoming": [],
            },
            "Transformer": {
                "name": "Transformer", "labels": ["Concept"],
                "description": "Attention architecture", "type": None,
                "outgoing": [],
                "incoming": [{"rel": "IS_A", "source": "BERT", "source_type": "Model"}],
            },
        }
        return profiles.get(name)

    async def get_relations_between(self, a: str, b: str) -> list[dict[str, Any]]:
        """Return fake paths between two entities."""
        self.calls.append(("get_relations_between", (a, b)))
        if {a, b} == {"BERT", "Transformer"}:
            return [{"hops": 1, "steps": ["BERT -[IS_A]-> Transformer"]}]
        return []

    async def find_models_for(self, term: str) -> list[dict[str, Any]]:
        """Return fake candidate models."""
        self.calls.append(("find_models_for", (term,)))
        if term == "NLP":
            return [{"model": "BERT", "type": "NLP model", "tasks": ["Question Answering"],
                     "methods": [], "frameworks": ["PyTorch"]}]
        return []

    async def get_related_methods(self, name: str) -> list[dict[str, Any]]:
        """Return fake methods reachable from an entity."""
        self.calls.append(("get_related_methods", (name,)))
        if name == "Overfitting":
            return [{"hops": 2, "steps": ["Overfitting -[RELATED_TO]-> Regularization",
                                          "Regularization -[USES]-> Dropout"]}]
        return []

    async def compare_models(self, a: str, b: str) -> dict[str, Any] | None:
        """Return fake model comparison."""
        self.calls.append(("compare_models", (a, b)))
        if (a, b) == ("BERT", "GPT"):
            return {
                "model_a": "BERT",
                "tasks_a": ["Question Answering"],
                "methods_a": ["Masked Language Modeling"],
                "model_b": "GPT",
                "tasks_b": ["Machine Translation"],
                "methods_b": [],
            }
        return None


class FakeLLMClient:
    """LLM test double that records prompts."""

    def __init__(self) -> None:
        self.prompts: list[str] = []

    async def generate(self, prompt: str) -> LLMGenerationResult:
        """Return a fake LLM result."""
        self.prompts.append(prompt)
        return LLMGenerationResult(
            text="Generated answer",
            latency_ms=1.0,
            model="fake-llm",
        )


@pytest.mark.asyncio
async def test_answer_definition_uses_repository_context() -> None:
    """QueryService orchestrates definition retrieval and LLM generation."""
    repository = FakeRepository()
    llm_client = FakeLLMClient()
    service = QueryService(repository=repository, llm_client=llm_client)

    result = await service.answer("What is Transformer?")

    assert result.answer == "Generated answer"
    assert result.query_type == QueryType.DEFINITION
    assert result.source_entities == ["Transformer"]
    assert result.from_kb is True
    assert ("get_definition", ("Transformer",)) in repository.calls
    assert "Attention architecture" in llm_client.prompts[0]


@pytest.mark.asyncio
async def test_answer_comparison_uses_entity_profiles() -> None:
    """QueryService builds comparison context from entity profiles."""
    repository = FakeRepository()
    llm_client = FakeLLMClient()
    service = QueryService(repository=repository, llm_client=llm_client)

    result = await service.answer("Compare BERT vs GPT")

    assert result.query_type == QueryType.COMPARISON
    assert result.source_entities == ["BERT", "GPT"]
    assert result.from_kb is True
    assert ("get_entity_profile", ("BERT",)) in repository.calls
    assert ("get_entity_profile", ("GPT",)) in repository.calls
    assert ("get_relations_between", ("BERT", "GPT")) in repository.calls
    assert "Question Answering" in llm_client.prompts[0]
    assert "Machine Translation" in llm_client.prompts[0]


@pytest.mark.asyncio
async def test_answer_capabilities_uses_model_tasks() -> None:
    """QueryService uses model task retrieval for capability intent."""
    repository = FakeRepository()
    service = QueryService(repository=repository, llm_client=FakeLLMClient())

    result = await service.answer("What is BERT used for?")

    assert result.query_type == QueryType.CAPABILITIES
    assert result.from_kb is True
    assert ("get_model_tasks", ("BERT",)) in repository.calls


@pytest.mark.asyncio
async def test_answer_methods_uses_model_methods() -> None:
    """QueryService uses model method retrieval for methods intent."""
    repository = FakeRepository()
    service = QueryService(repository=repository, llm_client=FakeLLMClient())

    result = await service.answer("Which methods does BERT use?")

    assert result.query_type == QueryType.METHODS
    assert result.from_kb is True
    assert ("get_model_methods", ("BERT",)) in repository.calls


@pytest.mark.asyncio
async def test_answer_recommendation_uses_search() -> None:
    """QueryService uses search for recommendation intent."""
    repository = FakeRepository()
    service = QueryService(repository=repository, llm_client=FakeLLMClient())

    result = await service.answer("Which framework should I choose for NLP?")

    assert result.query_type == QueryType.RECOMMENDATION
    assert result.from_kb is True
    assert ("search_entities", ("NLP",)) in repository.calls


@pytest.mark.asyncio
async def test_answer_empty_context_marks_not_from_kb() -> None:
    """QueryService marks results as not from KB when retrieval is empty."""
    repository = FakeRepository()
    llm_client = FakeLLMClient()
    service = QueryService(repository=repository, llm_client=llm_client)

    result = await service.answer("What is UnknownModel?")

    assert result.query_type == QueryType.DEFINITION
    assert result.source_entities == ["UnknownModel"]
    assert result.from_kb is False
    assert "No Neo4j knowledge-base context was found" in llm_client.prompts[0]


@pytest.mark.asyncio
async def test_answer_comparison_works_for_concept_and_model() -> None:
    """A Concept and a Model can be compared; the link between them reaches the prompt."""
    repository = FakeRepository()
    llm_client = FakeLLMClient()
    service = QueryService(repository=repository, llm_client=llm_client)

    result = await service.answer("Как связаны Transformer и BERT?")

    assert result.query_type == QueryType.COMPARISON
    assert result.source_entities == ["Transformer", "BERT"]
    assert result.from_kb is True
    assert "BERT -[IS_A]-> Transformer" in llm_client.prompts[0]


@pytest.mark.asyncio
async def test_answer_links_lowercase_russian_term() -> None:
    """A lowercase Russian term is linked to its graph entity."""
    repository = FakeRepository()
    llm_client = FakeLLMClient()
    service = QueryService(repository=repository, llm_client=llm_client)

    result = await service.answer("Какие методы помогают против переобучения?")

    assert result.source_entities == ["Overfitting"]
    assert result.from_kb is True
    assert "Regularization -[USES]-> Dropout" in llm_client.prompts[0]


@pytest.mark.asyncio
async def test_answer_recommendation_includes_candidate_models() -> None:
    """Recommendation context lists models whose type matches the domain."""
    repository = FakeRepository()
    llm_client = FakeLLMClient()
    service = QueryService(repository=repository, llm_client=llm_client)

    await service.answer("Which framework should I choose for NLP?")

    assert ("find_models_for", ("NLP",)) in repository.calls
    assert "candidate_models" in llm_client.prompts[0]
    assert "PyTorch" in llm_client.prompts[0]


@pytest.mark.asyncio
async def test_answer_relation_question_with_one_entity_uses_neighbors() -> None:
    """"What is X related to" with one entity still gets graph context."""
    repository = FakeRepository()
    service = QueryService(repository=repository, llm_client=FakeLLMClient())

    result = await service.answer("С чем связан BERT?")

    assert result.query_type == QueryType.COMPARISON
    assert result.from_kb is True
    assert ("get_neighbors", ("BERT",)) in repository.calls
