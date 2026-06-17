# SjotBot — AI Voetbal Coach

De **SjotBot** is een innovatieve AI-assistent ontwikkeld in samenwerking met **Sport Vlaanderen en Voetbal Vlaanderen**. Het project dient als een leerstimulans voor voetbalcoaches op Initiator-niveau (Trainer C / S2C), waarbij de focus ligt op reflectie en persoonlijke groei in plaats van het simpelweg geven van antwoorden.

Dit project is tevens onderdeel van een onderzoek voor een **VUB Masterthesis (2026–2027)** naar de impact van AI-gestuurde reflectie op jeugdcoaches.

---

## 🎯 Doelstelling

Het hoofddoel van de SjotBot is om coaches te helpen reflecteren op hun afgelopen trainingen en hen te ondersteunen bij het voorbereiden van de volgende sessie. De BOT is geprogrammeerd om coaches door drie fasen te leiden:

1.  **Beginsituatie:** In kaart brengen van de context (leeftijdsgroep, aantal spelers, thema).
2.  **Reflectie:** Verdieping op basis van de vier pijlers van Voetbal Vlaanderen (**ACTIEF, FUN, BIJLEREN, INDIVIDUELE AANDACHT**).
3.  **Advies:** Een samenvatting van de reflectie en concrete, vrijblijvende suggesties voor de toekomst.

---

## 🚀 Technologie Stack

Het project is opgebouwd uit drie hoofdcomponenten die samenwerken via een microservice-architectuur:

### 📱 Frontend

- **Framework:** React met TypeScript
- **Styling:** Tailwind CSS
- **Build Tool:** Vite
- **Belangrijke features:** Speech-to-text, Chat-interface, Admin Dashboard.

### ⚙️ Backend (.NET)

- **Framework:** ASP.NET Core 10 (Minimal APIs)
- **Database:** PostgreSQL met Entity Framework Core 10
- **Authenticatie:** ASP.NET Core Identity (Bearer Tokens)
- **Real-time:** SignalR voor moderatie-notificaties
- **Validatie:** FluentValidation

### 🤖 AI Service (Python)

- **Framework:** FastAPI
- **LLM:** Azure OpenAI(gpt-4.1-mini) in Microsoft Foundry
- **Vector Store:** pgvector (PostgreSQL)
- **RAG:** Ingestie van officiële Voetbal-Vlaanderen-opleidingsvisie en doelstellingen per leeftijdsfase voor contextuele antwoorden.

---

## 📜 Gedragsrichtlijnen

De BOT hanteert strikte pedagogische richtlijnen om de kwaliteit van de reflectie te waarborgen.
Belangrijke regels zijn:

- Geen oordelen vellen ("goed" of "fout").
- Maximaal 2 vragen per beurt stellen om de coach niet te overbelasten.
- Altijd de 3-fasen structuur volgen.
- Strikte doorverwijzing bij medische of ethische kwesties.

---

## 🤝 Realisatie & Contact

Dit project is een realisatie van 3 studenten van de bacheloropleiding **Multimedia & Creatieve Technologie (MCT)** aan **Howest Kortrijk**, uitgevoerd in opdracht van **Sport Vlaanderen** en **Voetbal Vlaanderen**.

---
