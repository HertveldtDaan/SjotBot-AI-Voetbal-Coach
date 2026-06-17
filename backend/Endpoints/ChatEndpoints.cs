namespace SportVlaanderen.Backend.Endpoints;

public static class ChatEndpoints
{
    public static void MapChatEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/chat");

        group.MapGet("/sessions/{sessionId}/messages", async (int sessionId, string coachId, IChatService chatService) =>
        {
            var messages = await chatService.GetSessionMessagesAsync(sessionId, coachId);
            return messages is null ? Results.NotFound("Sessie niet gevonden.") : Results.Ok(messages);
        });

        group.MapPost("/sessions", async (CreateSessionDto dto, IChatService chatService) =>
        {
            var created = await chatService.CreateSessionAsync(dto.CoachId);
            return Results.Created($"/api/chat/sessions/{created.Id}/messages", created);
        });

        group.MapPatch("/sessions/{sessionId}", async (int sessionId, RenameSessionDto dto, IChatService chatService) =>
        {
            if (string.IsNullOrWhiteSpace(dto.Title)) return Results.BadRequest("Titel mag niet leeg zijn.");
            var result = await chatService.RenameSessionAsync(sessionId, dto.CoachId, dto.Title);
            return result is null ? Results.NotFound("Sessie niet gevonden.") : Results.Ok(result);
        });

        group.MapDelete("/sessions/{sessionId}", async (int sessionId, string coachId, IChatService chatService) =>
        {
            var deleted = await chatService.DeleteSessionAsync(sessionId, coachId);
            return deleted ? Results.NoContent() : Results.NotFound("Sessie niet gevonden.");
        });

        group.MapPatch("/sessions/{sessionId}/pin", async (int sessionId, PinSessionDto dto, IChatService chatService) =>
        {
            var result = await chatService.TogglePinAsync(sessionId, dto.CoachId);
            return result is null ? Results.NotFound("Sessie niet gevonden.") : Results.Ok(result);
        });

        group.MapPost("/document", async (HttpRequest httpRequest, IChatService chatService, IDocumentExtractorService extractor, CancellationToken ct) =>
        {
            var form = await httpRequest.ReadFormAsync(ct);
            var coachId = form["coachId"].ToString();
            var question = form["question"].ToString();
            var file = form.Files.GetFile("document");

            if (string.IsNullOrWhiteSpace(coachId)) return Results.BadRequest("Ongeldig coachId.");
            if (file == null) return Results.BadRequest("Geen bestand meegestuurd.");
            if (file.Length > 10 * 1024 * 1024) return Results.BadRequest("Bestand mag max 10 MB zijn.");

            int? sessionId = int.TryParse(form["sessionId"].ToString(), out var sid) ? sid : null;
            var documentText = await extractor.ExtractTextAsync(file);
            var response = await chatService.ProcessDocumentMessageAsync(coachId, question, file.FileName, documentText, sessionId, ct);

            return response is null ? Results.Problem("Geen antwoord ontvangen van de AI-motor.") : Results.Ok(response);
        }).DisableAntiforgery().RequireRateLimiting("AuthenticatedUser");

        app.MapPost("/api/chat", async (ChatRequestDto request, IChatService chatService, CancellationToken ct) =>
        {
            var response = await chatService.ProcessMessageAsync(request, ct);
            return response is null ? Results.Problem("Geen antwoord ontvangen van de AI-motor.") : Results.Ok(response);
        }).RequireRateLimiting("AuthenticatedUser");

        group.MapPost("/image", async (HttpRequest httpRequest, IChatService chatService, CancellationToken ct) =>
        {
            var form = await httpRequest.ReadFormAsync(ct);
            var coachId = form["coachId"].ToString();
            if (string.IsNullOrWhiteSpace(coachId)) return Results.BadRequest("Ongeldig coachId.");

            var question = form["question"].ToString();
            var imageFile = form.Files.GetFile("image");
            if (imageFile == null) return Results.BadRequest("Geen afbeelding meegestuurd.");

            int? sessionId = int.TryParse(form["sessionId"].ToString(), out var sid) ? sid : null;
            var response = await chatService.ProcessImageMessageAsync(coachId, question, imageFile, sessionId, ct);

            return response is null ? Results.Problem("Geen antwoord ontvangen van de AI-motor.") : Results.Ok(response);
        }).DisableAntiforgery().RequireRateLimiting("AuthenticatedUser");

        group.MapPost("/guest", async (GuestChatRequestDto dto, IChatService chatService, CancellationToken ct) =>
        {
            var response = await chatService.ProcessGuestMessageAsync(dto, ct);
            return response is null ? Results.Problem("Geen antwoord ontvangen van de AI-motor.") : Results.Ok(new { reply = response.Reply });
        }).RequireRateLimiting("GuestUser");

        group.MapPost("/guest/image", async (HttpRequest httpRequest, IChatService chatService, CancellationToken ct) =>
        {
            var form = await httpRequest.ReadFormAsync(ct);
            var message = form["message"].ToString();
            var ageGroup = form["ageGroup"].ToString();
            var guestSessionId = form["guestSessionId"].ToString();
            var historyJson = form["history"].ToString();
            var imageFile = form.Files.GetFile("image");
            if (imageFile == null) return Results.BadRequest("Geen afbeelding meegestuurd.");

            var response = await chatService.ProcessGuestImageMessageAsync(message, ageGroup, guestSessionId, historyJson, imageFile, ct);
            return response is null ? Results.Problem("Geen antwoord ontvangen van de AI-motor.") : Results.Ok(new { reply = response.Reply });
        }).DisableAntiforgery().RequireRateLimiting("GuestUser");

        group.MapPost("/guest/document", async (HttpRequest httpRequest, IChatService chatService, IDocumentExtractorService extractor, CancellationToken ct) =>
        {
            var form = await httpRequest.ReadFormAsync(ct);
            var message = form["message"].ToString();
            var ageGroup = form["ageGroup"].ToString();
            var guestSessionId = form["guestSessionId"].ToString();
            var historyJson = form["history"].ToString();
            var file = form.Files.GetFile("document");

            if (file == null) return Results.BadRequest("Geen bestand meegestuurd.");
            if (file.Length > 10 * 1024 * 1024) return Results.BadRequest("Bestand mag max 10 MB zijn.");

            var documentText = await extractor.ExtractTextAsync(file);
            var response = await chatService.ProcessGuestDocumentMessageAsync(message, ageGroup, guestSessionId, historyJson, file.FileName, documentText, ct);
            
            return response is null ? Results.Problem("Geen antwoord ontvangen van de AI-motor.") : Results.Ok(new { reply = response.Reply });
        }).DisableAntiforgery();

        app.MapPost("/api/speech-to-text", async (HttpRequest httpRequest, IChatService chatService, CancellationToken ct) =>
        {
            var form = await httpRequest.ReadFormAsync(ct);
            var audioFile = form.Files.GetFile("audio");
            if (audioFile == null) return Results.BadRequest("Geen audiobestand meegestuurd.");

            var result = await chatService.TranscribeSpeechAsync(audioFile, ct);
            return result is null ? Results.Problem("Transcriptie mislukt.") : Results.Ok(result);
        }).DisableAntiforgery().RequireRateLimiting("AuthenticatedUser");
    }
}
