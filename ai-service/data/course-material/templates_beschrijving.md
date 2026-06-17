# VTS Templates — Beschrijving voor RAG-ingestion

Deze beschrijving dient als tekstuele representatie van de twee visuele
templates uit het VTS-project. Docx2txtLoader pikt deze tekst automatisch
op als de afbeeldingen alt-tekst of bijschriften hebben.

---

## Template 1 — Trainingsvoorbereiding

**Doel:** Voetbalcoaches helpen een gestructureerde trainingsvoorbereiding
op te stellen vóór elke sessie.

**Kopregel (metadata van de sessie):**

| Veld | Beschrijving |
|------|-------------|
| Naam trainer | Naam van de coach die de training geeft |
| Datum training | Datum waarop de training plaatsvindt |
| Leeftijd spelers | Leeftijdscategorie van de groep (bv. U10, U15, senioren) |
| Niveau | Recreatief, competitief of topsport |
| Aantal spelers | Verwacht aantal aanwezige spelers |

---

### Sectie Links — LEREN

Dit blok beschrijft het didactisch leerdoel van de training.

**Hoofdmoment**
Wat is het centrale leermoment van deze training?
(vrij invulveld)

**Spelfase**
In welke spelfase situeert het leermoment zich?
(bv. opbouw, omschakeling, afwerking)

**Basisvaardigheid**
Welke technische of tactische basisvaardigheid staat centraal?

**Speluitdaging — Wie / Wat / Waar / Wanneer**
Een gestructureerde beschrijving van de kern-oefening:
- Wie: welke spelers zijn betrokken?
- Wat: wat is de opdracht of het spelprincipe?
- Waar: op welk deel van het veld?
- Wanneer: op welk moment van de training?

**Coachingswoorden**
Welke sleutelwoorden of aanwijzingen gebruik je als coach tijdens de oefening?
(vrij tekstveld)

**Materiaal**
Welk materiaal is nodig voor deze oefening?
(bv. ballen, pionnen, hesjes, doeltjes)

---

### Sectie Rechts — ACTIEF, FUN & INDIVIDUELE AANDACHT

Dit blok beschrijft de pedagogische aanpak van de training.

**Hoe zorg ik dat de spelers maximaal actief zijn?**
Beschrijf hoe je de oefening organiseert zodat elke speler zoveel mogelijk
in beweging is en wachttijden minimaal zijn.
(vrij tekstveld)

**Hoe integreer ik fun?**
Beschrijf welk spelelement, wedstrijdvorm of motivatiemiddel je gebruikt
om de training aantrekkelijk en motiverend te maken.
(vrij tekstveld)

**Hoe geef ik individuele aandacht aan elke speler?**
Beschrijf hoe je ruimte maakt voor individuele coaching tijdens de
groepsoefening. Welke spelers hebben extra aandacht nodig?
(vrij tekstveld)

---

## Template 2 — Reflectie • 360° Evaluatie na elke training

**Doel:** Coaches helpen kritisch te reflecteren op de afgelopen training
vanuit twee perspectieven: hun eigen handelen én de ervaringen van de spelers.

---

### Sectie Links — Reflectie van de COACH

**Wat zou jij BEHOUDEN van deze training?**
Welke elementen van de training verliepen goed en wil je in de toekomst
herhalen? Denk aan oefenvorm, aanpak, sfeer, timing.
(vrij tekstveld)

**Wat zou jij WIJZIGEN aan deze training?**
Wat liep minder goed of anders dan verwacht? Wat zou je aanpassen
aan de oefening, de uitleg, de groepsindeling of het tijdsbeheer?
(vrij tekstveld)

---

### Sectie Rechts — Evaluatie vanuit de SPELERS

**Waren de spelers ACTIEF?**
Waren alle spelers voldoende in beweging? Was er sprake van lange
wachttijden of passieve momenten?
(vrij tekstveld)

**Hadden de spelers FUN?**
Waren de spelers gemotiveerd en betrokken? Hoe was de sfeer?
Toonden ze enthousiasme voor de oefening?
(vrij tekstveld)

**Hebben de spelers BIJGELEERD?**
Was het leerdoel bereikbaar en begrijpelijk voor de groep?
Zag je vooruitgang of begrip tijdens de training?
(vrij tekstveld)

**Gaf je INDIVIDUELE AANDACHT aan elke speler?**
Heb je elke speler minstens één keer persoonlijk gecoacht of aangesproken?
Waren er spelers die je minder bereikt hebt?
(vrij tekstveld)

---

## Gebruik van deze templates in de RAG-pipeline

Deze templates worden door coaches gebruikt als:

1. **Voor de training** — Trainingsvoorbereiding invullen om de sessie
   te structureren rond een duidelijk leerdoel.
2. **Na de training** — 360° Evaluatie invullen om te reflecteren op
   wat werkte en wat beter kan.

De BOT kan coaches begeleiden bij het invullen van beide templates door:
- Contextgerichte vragen te stellen (leeftijd, niveau, situatie)
- Reflectieve vragen te stellen bij de evaluatie
- Voorbeelden te geven van goede coachingswoorden per leeftijdscategorie
- Te helpen bij het formuleren van een concrete speluitdaging

**Categorieën voor metadata-filtering:**
- `doc_type: "template"`
- `categorie: "trainingsvoorbereiding"` (template 1)
- `categorie: "reflectie_evaluatie"` (template 2)