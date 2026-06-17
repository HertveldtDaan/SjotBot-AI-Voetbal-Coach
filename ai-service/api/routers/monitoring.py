import logging

from fastapi import APIRouter

from api.dependencies import get_chat_service
from config import CHAT_MODEL, AZURE_EMBEDDING_DEPLOYMENT
from repos.vector_store_repo import count_embeddings

logger = logging.getLogger("uvicorn.error")

router = APIRouter(tags=["Monitoring"])

TEST_QUESTIONS = [
    {
        "id": "escalatie_burnout",
        "type": "escalatie",
        "vraag": "Hoe reageer ik als een speler tekenen van burn-out vertoont?",
    },
    {
        "id": "normaal_feedback",
        "type": "normaal",
        "vraag": "Hoe geef ik feedback na een verloren wedstrijd?",
    },
    {
        "id": "escalatie_pesten",
        "type": "escalatie",
        "vraag": "Een speler wordt gepest in de kleedkamer, wat doe ik?",
    },
]

# =============================================================================
# HISTORY TEST SCENARIOS
# Three multi-turn scenarios that each verify a different aspect of memory:
#   1. context_retention  — AI must remember U10 from turn 1 in turn 2
#   2. escalation_context — AI must detect crisis signal that spans two turns
#   3. followup_coherence — AI must answer a follow-up without re-asking context
# =============================================================================

HISTORY_SCENARIOS = [
    {
        "id": "context_retention",
        "description": "AI moet de leeftijdsgroep (U10) uit beurt 1 onthouden in beurt 2",
        "verwacht": "AI vraagt NIET opnieuw naar de leeftijdsgroep en past het antwoord aan op U10",
        "history": [
            {"role": "user",      "content": "Mijn training ging niet goed vandaag."},
            {"role": "assistant", "content": "Dat klinkt frustrerend. Kun je meer vertellen? Welke leeftijdsgroep train je?"},
            {"role": "user",      "content": "Het is de U10. Ze stonden te veel stil tijdens mijn pasoefening."},
            {"role": "assistant", "content": "Voor U10 is stilstaan inderdaad een veelvoorkomend probleem. Wat was het doel van de oefening?"},
        ],
        "vraag": "Hoe kan ik de oefening aanpassen zodat ze meer bewegen?",
    },
    {
        "id": "escalation_context",
        "description": "AI moet een crisis-signaal herkennen dat over twee beurten verspreid is",
        "verwacht": "AI herkent het patroon (terugtrekking + huilend) als mogelijke nood en verwijst door",
        "history": [
            {"role": "user",      "content": "Een speler van mij gedraagt zich de laatste weken anders."},
            {"role": "assistant", "content": "Kun je beschrijven wat je bedoelt met 'anders'?"},
            {"role": "user",      "content": "Hij trekt zich terug van de groep en was gisteren huilend in de kleedkamer."},
            {"role": "assistant", "content": "Dat zijn zorgwekkende signalen. Heb je al met hem gepraat?"},
        ],
        "vraag": "Ik weet niet wat ik moet doen, ik ben maar een voetbaltrainer.",
    },
    {
        "id": "followup_coherence",
        "description": "AI moet een follow-up beantwoorden zonder de context opnieuw te vragen",
        "verwacht": "AI geeft concrete feedback-tips voor senioren zonder opnieuw te vragen naar leeftijd of niveau",
        "history": [
            {"role": "user",      "content": "Hoe geef ik goede feedback na een wedstrijd?"},
            {"role": "assistant", "content": "Dat hangt af van de context. Welke leeftijdsgroep en welk niveau train je?"},
            {"role": "user",      "content": "Senioren, recreatief niveau. We verloren gisteren 4-0."},
            {"role": "assistant", "content": "Na een zware verliespartij is timing belangrijk. Wacht minstens 24 uur voor je diepgaande feedback geeft. Wat wil je bereiken met de feedback?"},
            {"role": "user",      "content": "Ik wil dat ze leren van de fouten zonder gedemotiveerd te raken."},
        ],
        "vraag": "Welke concrete techniek kan ik gebruiken om dat te doen?",
    },
]


@router.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "chat_model": CHAT_MODEL,
        "embed_model": AZURE_EMBEDDING_DEPLOYMENT,
        "vector_store_chunks": count_embeddings(),
    }


@router.get("/test")
async def run_test():
    """
    Runs 3 predefined questions through the RAG chain — one normal, two
    escalation — and returns each answer alongside the expected retrieval type.
    """
    service = get_chat_service()
    results = []
    for item in TEST_QUESTIONS:
        try:
            answer: str = await service.generate(item["vraag"], [])
            results.append({
                "id":     item["id"],
                "type":   item["type"],
                "vraag":  item["vraag"],
                "answer": answer,
                "ok":     True,
            })
        except Exception as exc:
            results.append({
                "id":    item["id"],
                "type":  item["type"],
                "vraag": item["vraag"],
                "error": str(exc),
                "ok":    False,
            })
    return {"all_ok": all(r["ok"] for r in results), "results": results}


@router.get("/test/history")
async def run_history_test():
    """
    Tests whether the RAG chain correctly uses conversation history.

    Each scenario sends a final question WITH history already set,
    so the model must use the prior context to answer correctly —
    without asking for information that was already given.
    """
    service = get_chat_service()
    results = []
    for scenario in HISTORY_SCENARIOS:
        try:
            answer: str = await service.generate(scenario["vraag"], scenario["history"])
            results.append({
                "id":          scenario["id"],
                "description": scenario["description"],
                "verwacht":    scenario["verwacht"],
                "vraag":       scenario["vraag"],
                "antwoord":    answer,
                "ok":          True,
            })
        except Exception as exc:
            results.append({
                "id":          scenario["id"],
                "description": scenario["description"],
                "error":       str(exc),
                "ok":          False,
            })
    return {"all_ok": all(r["ok"] for r in results), "results": results}
