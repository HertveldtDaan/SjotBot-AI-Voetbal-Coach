from pathlib import Path

from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter

from repos.vector_store_repo import get_vector_store

VTS_GUIDELINES: list[Document] = [

    Document(
        page_content="""
        Functie van de Voetbal Vlaanderen SjotBot(AI Coach BOT):
        De BOT fungeert als leerstimulans voor voetbalcoaches. Het ondersteunt
        bij praktische coachingvragen en stimuleert reflectie via
        keuzemogelijkheden en mogelijke gevolgen. De BOT normaliseert twijfel
        en onzekerheid bij trainers. De BOT stelt geen diagnoses, velt geen
        oordelen en neemt geen beslissingen in plaats van de trainer.
        """,
        metadata={
            "source": "Sport_Vlaanderen_Briefing",
            "doc_type": "richtlijn",
            "categorie": "functie_afbakening",
            "prioriteit": "hoog",
        },
    ),

    Document(
        page_content="""
        Contextgericht werken als voetbalcoach:
        Voor je als coach reageert op een situatie, bevraag je eerst de
        relevante context: de leeftijd van de spelers, het doel/thema van de training, de emotionele lading van de situatie 
        en wat er al geprobeerd werd. Reflectie staat centraal. Een goede coach zet spelers en
        medecoaches aan tot denken en leren, in plaats van kant-en-klare
        oplossingen te geven.
        """,
        metadata={
            "source": "Sport_Vlaanderen_Briefing",
            "doc_type": "richtlijn",
            "categorie": "contextgericht_ontwerp",
            "prioriteit": "hoog",
        },
    ),

    Document(
        page_content="""
        Grenzen en doorverwijzing bij voetbalcoaches:
        Bij signalen van burn-out, grensoverschrijdend gedrag, mentale nood
        of aanhoudende conflicten geeft de bot duidelijk aan dat dit zijn
        rol overstijgt. Verwijs door naar:
        - De clubverantwoordelijke(TVJO) voor interne begeleiding.
        Een goede coach weet wanneer hij moet loslaten en doorsturen.
        """,
        metadata={
            "source": "Sport_Vlaanderen_Briefing",
            "doc_type": "richtlijn",
            "categorie": "escalatie_doorverwijzing",
            "prioriteit": "kritiek",
        },
    ),

    Document(
        page_content="""
        Pedagogisch handelen bij voetbaltraining:
        Effectief pedagogisch handelen bij voetbalcoaches omvat:
        - Leeftijdsgerichte communicatie aanpassen per groep (U5 t.e.m. U17)
        - Positieve bekrachtiging combineren met constructieve feedback
        - Spelers betrekken bij beslissingen om eigenaarschap te stimuleren
        - Duidelijke grenzen stellen met respect voor de persoon
        - Fouten beschouwen als leerkans, niet als falen
        - Groepsdynamiek bewust sturen en inclusie bevorderen
        """,
        metadata={
            "source": "VTS_Pedagogisch_Kader",
            "doc_type": "richtlijn",
            "categorie": "pedagogisch_handelen",
            "prioriteit": "hoog",
        },
    ),

    Document(
        page_content="""
        Didactisch handelen bij voetbaltraining:
        Goede trainingsopbouw voor voetbalcoaches:
        - Begin elke sessie met een duidelijk leerdoel dat spelers kennen
        - Gebruik de activeringsdriehoek: warming-up, kern, cooling-down
        - Stem oefeningen af op de leeftijd van de groep
        - Wissel instructie af met zelfontdekking (guided discovery)
        - Evalueer na elke sessie: wat werkte, wat niet, waarom?
        - Betrek spelers in de evaluatie voor meer betrokkenheid
        """,
        metadata={  
            "source": "VTS_Didactisch_Kader",
            "doc_type": "richtlijn",
            "categorie": "didactisch_handelen",
            "prioriteit": "hoog",
        },
    ),

    Document(
        page_content="""
        Kritisch reflecteren als voetbalcoach:
        Kritische reflectie is een kerncompetentie voor coaches. Het proces:
        1. Beschrijf wat er gebeurde zonder oordeel
        2. Analyseer waarom dit gebeurde (context, groep, jijzelf)
        3. Wat voelde je en wat zegt dat over jouw aanpak?
        4. Wat had je anders kunnen doen?
        5. Wat neem je mee naar de volgende training?
        Reflectie is geen zelfkritiek, maar professionele groei.
        Onzekerheid en twijfel zijn normale en waardevolle signalen.
        """,
        metadata={
            "source": "VTS_Reflectiekader",
            "doc_type": "richtlijn",
            "categorie": "kritisch_reflecteren",
            "prioriteit": "hoog",
        },
    ),

    Document(
        page_content="""
        Ethisch verantwoord AI-gebruik voor voetbalcoaches:
        De AI Coach BOT is een hulpmiddel, geen vervanging voor professioneel
        oordeel. Coaches blijven zelf verantwoordelijk voor hun beslissingen.
        Gebruik AI als een klankbord dat vragen stelt, niet als een orakel dat
        antwoorden geeft. Wees kritisch op AI-output: controleer altijd of het
        antwoord past bij jouw specifieke context. De BOT kent jouw spelers niet,
        jij wel. Schijnexpertise en over-afhankelijkheid zijn reële risico's.
        """,
        metadata={
            "source": "Sport_Vlaanderen_Briefing",
            "doc_type": "richtlijn",
            "categorie": "ethisch_ai_gebruik",
            "prioriteit": "hoog",
        },
    ),
]


def load_template_descriptions(course_material_path: str) -> list[Document]:
    md_path = Path(course_material_path) / "templates_beschrijving.md"
    if not md_path.exists():
        print(f"templates_beschrijving.md niet gevonden: {md_path}")
        return []

    text = md_path.read_text(encoding="utf-8")
    chunks = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200).split_text(text)
    return [
        Document(
            page_content=chunk,
            metadata={
                "source": "templates_beschrijving.md",
                "doc_type": "template",
                "categorie": "trainingsvoorbereiding_en_reflectie",
                "prioriteit": "hoog",
            },
        )
        for chunk in chunks
    ]


def ingest_guidelines() -> None:
    store = get_vector_store()
    ids = store.add_documents(VTS_GUIDELINES)
    print(f"{len(ids)} richtlijnen toegevoegd aan pgvector")
