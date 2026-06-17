namespace SportVlaanderen.Backend.Services;

public interface IChatService
{
    Task<ChatResponseDto?> ProcessMessageAsync(ChatRequestDto request, CancellationToken ct = default);
    Task<ChatResponseDto?> ProcessImageMessageAsync(string coachId, string question, IFormFile imageFile, int? sessionId = null, CancellationToken ct = default);
    Task<IReadOnlyList<SessionMessageDto>?> GetSessionMessagesAsync(int sessionId, string coachId);
    Task<ChatSessionDto> CreateSessionAsync(string coachId);
    Task<ChatSessionDto?> RenameSessionAsync(int sessionId, string coachId, string title);
    Task<bool> DeleteSessionAsync(int sessionId, string coachId);
    Task<ChatResponseDto?> ProcessDocumentMessageAsync(string coachId, string question, string fileName, string documentText, int? sessionId, CancellationToken ct);
    Task<ChatSessionDto?> TogglePinAsync(int sessionId, string coachId);
    Task<ChatResponseDto?> ProcessGuestMessageAsync(GuestChatRequestDto dto, CancellationToken ct = default);
    Task<ChatResponseDto?> ProcessGuestImageMessageAsync(string message, string ageGroup, string guestSessionId, string historyJson, IFormFile imageFile, CancellationToken ct = default);
    Task<ChatResponseDto?> ProcessGuestDocumentMessageAsync(string message, string ageGroup, string guestSessionId, string historyJson, string fileName, string documentText, CancellationToken ct = default);
    Task<TranscribeResponseDto?> TranscribeSpeechAsync(IFormFile audioFile, CancellationToken ct = default);
}

public class ChatService(
    IChatRepository repository,
    HttpClient httpClient,
    IModerationService moderationService,
    IHubContext<ModerationHub> hubContext) : IChatService
{
    private const int MaxSessionTitleLength = 42;

    private static readonly HashSet<string> LowValueTitleInputs = new(StringComparer.OrdinalIgnoreCase)
    {
        "ja", "nee", "ok", "oke", "oké", "yes", "no", "ja zeker", "ja hoor", "zeker", "tuurlijk", "inderdaad", "klopt", "prima",
    };

    public async Task<ChatResponseDto?> ProcessMessageAsync(ChatRequestDto request, CancellationToken ct = default)
    {
        var coach = await repository.GetCoachWithHistoryAsync(request.CoachId);
        if (coach == null) throw new Exception("Coach profiel bestaat niet.");

        var moderationResult = moderationService.CheckMessage(request.Question);

        IEnumerable<ChatMessage> historyMessages;
        if (request.SessionId.HasValue)
        {
            var session = await repository.GetSessionWithMessagesAsync(request.SessionId.Value, request.CoachId);
            historyMessages = session?.Messages ?? [];

            if (session != null && ShouldUpdateSessionTitle(session.Title, request.Question) &&
                TryBuildSessionTitle(request.Question, out var title))
            {
                await repository.UpdateSessionTitleAsync(session.Id, title);
            }
        }
        else
        {
            historyMessages = coach.ChatMessages;
        }

        var userMessage = new ChatMessage
        {
            CoachId = request.CoachId,
            Role = "user",
            Content = request.Question,
            SessionId = request.SessionId
        };
        await repository.AddMessageAsync(userMessage);

        var historyPayload = historyMessages.Select(m => new { role = m.Role, content = m.Content }).ToList();

        var response = await httpClient.PostAsJsonAsync("generate", new
        {
            message = request.Question,
            history = historyPayload,
            age_group = string.IsNullOrWhiteSpace(coach.AgeGroupPlayers) ? "onbekend" : coach.AgeGroupPlayers,
            coach_name = string.IsNullOrWhiteSpace(coach.Name) ? "coach" : coach.Name,
            session_id = request.SessionId
        }, ct);

        if (response.StatusCode == System.Net.HttpStatusCode.TooManyRequests)
            throw new HttpRequestException("rate-limit-reached", null, System.Net.HttpStatusCode.TooManyRequests);
        response.EnsureSuccessStatusCode();

        var pythonResponse = await response.Content.ReadFromJsonAsync<PythonApiResponse>(cancellationToken: ct);
        if (pythonResponse == null) return null;

        var reply = pythonResponse.Response ?? string.Empty;
        var botMessage = new ChatMessage
        {
            CoachId = request.CoachId,
            Role = "bot",
            Content = reply,
            SessionId = request.SessionId
        };
        await repository.AddMessageAsync(botMessage);

        try
        {
            await LogInteractionAsync(request.CoachId, request.SessionId, coach.AgeGroupPlayers, request.Question, reply, moderationResult, coach.Email ?? coach.UserName ?? coach.Id, pythonResponse.IsEscalated, pythonResponse.EscalationReason, ct);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error during LogInteractionAsync: {ex.Message}");
        }

        return new ChatResponseDto(reply);
    }

    public async Task<ChatResponseDto?> ProcessImageMessageAsync(string coachId, string question, IFormFile imageFile, int? sessionId = null, CancellationToken ct = default)
    {
        try
        {
            var coach = await repository.GetCoachWithHistoryAsync(coachId);
            if (coach == null) throw new Exception("Coach profiel bestaat niet.");

            var moderationResult = moderationService.CheckMessage(question);

            IEnumerable<ChatMessage> historyMessages;
            if (sessionId.HasValue)
            {
                var session = await repository.GetSessionWithMessagesAsync(sessionId.Value, coachId);
                historyMessages = session?.Messages ?? [];

                var titleSource = string.IsNullOrWhiteSpace(question) ? "Foto-analyse" : question;
                if (session != null && ShouldUpdateSessionTitle(session.Title, titleSource) &&
                    TryBuildSessionTitle(titleSource, out var title))
                {
                    await repository.UpdateSessionTitleAsync(session.Id, title);
                }
            }
            else
            {
                historyMessages = coach.ChatMessages;
            }

            var imageFileName = imageFile.FileName ?? "foto.jpg";
            var userMessageContent = string.IsNullOrWhiteSpace(question) ? $"[Foto geüpload: {imageFileName}]" : $"[Foto geüpload: {imageFileName}] {question}";

            var userMessage = new ChatMessage
            {
                CoachId = coachId,
                Role = "user",
                Content = userMessageContent,
                SessionId = sessionId
            };
            await repository.AddMessageAsync(userMessage);

            var historyPayload = historyMessages.Select(m => new { role = m.Role, content = m.Content }).ToList();
            var historyJson = System.Text.Json.JsonSerializer.Serialize(historyPayload);

            using var formContent = new MultipartFormDataContent();
            byte[] imageBytes = await ReadFormFileAsync(imageFile, ct);

            var imageContent = new ByteArrayContent(imageBytes);
            imageContent.Headers.ContentType = new MediaTypeHeaderValue(imageFile.ContentType ?? "image/jpeg");
            formContent.Add(imageContent, "image", imageFile.FileName ?? "foto.jpg");
            formContent.Add(new StringContent(question ?? string.Empty), "message");
            formContent.Add(new StringContent(historyJson), "history");
            formContent.Add(new StringContent(string.IsNullOrWhiteSpace(coach.AgeGroupPlayers) ? "onbekend" : coach.AgeGroupPlayers), "age_group");
            formContent.Add(new StringContent(string.IsNullOrWhiteSpace(coach.Name) ? "coach" : coach.Name), "coach_name");
            if (sessionId.HasValue)
                formContent.Add(new StringContent(sessionId.Value.ToString()), "session_id");

            var response = await httpClient.PostAsync("generate/vision", formContent, ct);
            if (response.StatusCode == System.Net.HttpStatusCode.TooManyRequests)
                throw new HttpRequestException("rate-limit-reached", null, System.Net.HttpStatusCode.TooManyRequests);
            
            response.EnsureSuccessStatusCode();

            var pythonResponse = await response.Content.ReadFromJsonAsync<PythonApiResponse>(cancellationToken: ct);
            if (pythonResponse == null) throw new Exception("AI-service gaf een leeg antwoord terug.");

            var reply = pythonResponse.Response ?? string.Empty;
            var botMessage = new ChatMessage
            {
                CoachId = coachId,
                Role = "bot",
                Content = reply,
                SessionId = sessionId
            };
            await repository.AddMessageAsync(botMessage);

            try
            {
                await LogInteractionAsync(coachId, sessionId, coach.AgeGroupPlayers, userMessageContent, reply, moderationResult, coach.Email ?? coach.UserName ?? coach.Id, pythonResponse.IsEscalated, pythonResponse.EscalationReason, ct);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Warning] Fout bij LogInteractionAsync (niet-fataal): {ex.Message}");
            }

            return new ChatResponseDto(reply);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[Error] ProcessImageMessageAsync faalde: {ex.Message}");
            throw; // Laat de GlobalExceptionHandler het afhandelen, maar nu hebben we logs
        }
    }

    public async Task<ChatResponseDto?> ProcessGuestMessageAsync(GuestChatRequestDto dto, CancellationToken ct = default)
    {
        var moderationResult = moderationService.CheckMessage(dto.Message);
        var historyPayload = dto.History.Select(h => new { role = h.Role, content = h.Content }).ToList();
        
        var response = await httpClient.PostAsJsonAsync("generate", new
        {
            message = dto.Message,
            history = historyPayload,
            age_group = string.IsNullOrWhiteSpace(dto.AgeGroup) ? "onbekend" : dto.AgeGroup
        }, ct);

        if (response.StatusCode == System.Net.HttpStatusCode.TooManyRequests)
            throw new HttpRequestException("rate-limit-reached", null, System.Net.HttpStatusCode.TooManyRequests);
        response.EnsureSuccessStatusCode();

        var pythonResponse = await response.Content.ReadFromJsonAsync<PythonApiResponse>(cancellationToken: ct);
        if (pythonResponse == null) return null;

        var reply = pythonResponse.Response ?? string.Empty;
        var coachId = $"guest-{dto.GuestSessionId}";
        await LogInteractionAsync(coachId, null, dto.AgeGroup, dto.Message, reply, moderationResult, coachId, pythonResponse.IsEscalated, pythonResponse.EscalationReason, ct);

        return new ChatResponseDto(reply);
    }

    public async Task<ChatResponseDto?> ProcessGuestImageMessageAsync(string message, string ageGroup, string guestSessionId, string historyJson, IFormFile imageFile, CancellationToken ct = default)
    {
        try
        {
            var moderationResult = moderationService.CheckMessage(message);

            using var formContent = new MultipartFormDataContent();
            byte[] imageBytes = await ReadFormFileAsync(imageFile, ct);

            var imageContent = new ByteArrayContent(imageBytes);
            imageContent.Headers.ContentType = new MediaTypeHeaderValue(imageFile.ContentType ?? "image/jpeg");
            formContent.Add(imageContent, "image", imageFile.FileName ?? "foto.jpg");
            formContent.Add(new StringContent(message), "message");
            formContent.Add(new StringContent(historyJson), "history");
            formContent.Add(new StringContent(string.IsNullOrWhiteSpace(ageGroup) ? "onbekend" : ageGroup), "age_group");

            var response = await httpClient.PostAsync("generate/vision", formContent, ct);
            if (response.StatusCode == System.Net.HttpStatusCode.TooManyRequests)
                throw new HttpRequestException("rate-limit-reached", null, System.Net.HttpStatusCode.TooManyRequests);
            
            response.EnsureSuccessStatusCode();

            var pythonResponse = await response.Content.ReadFromJsonAsync<PythonApiResponse>(cancellationToken: ct);
            if (pythonResponse == null) throw new Exception("AI-service gaf een leeg antwoord terug.");

            var reply = pythonResponse.Response ?? string.Empty;
            var guestImageFileName = imageFile.FileName ?? "foto.jpg";
            var userMessageContent = string.IsNullOrWhiteSpace(message) ? $"[Foto geüpload: {guestImageFileName}]" : $"[Foto geüpload: {guestImageFileName}] {message}";
            var coachId = $"guest-{guestSessionId}";
            
            try
            {
                await LogInteractionAsync(coachId, null, ageGroup, userMessageContent, reply, moderationResult, coachId, pythonResponse.IsEscalated, pythonResponse.EscalationReason, ct);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Warning] Fout bij LogInteractionAsync voor Guest (niet-fataal): {ex.Message}");
            }

            return new ChatResponseDto(reply);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[Error] ProcessGuestImageMessageAsync faalde: {ex.Message}");
            throw;
        }
    }

    public async Task<ChatResponseDto?> ProcessGuestDocumentMessageAsync(string message, string ageGroup, string guestSessionId, string historyJson, string fileName, string documentText, CancellationToken ct = default)
    {
        try
        {
            var moderationResult = moderationService.CheckMessage(message);
            var historyPayload = System.Text.Json.JsonSerializer.Deserialize<List<GuestHistoryItem>>(historyJson)
                ?.Select(h => new { role = h.Role, content = h.Content }).ToList() ?? [];

            var userQuestion = string.IsNullOrWhiteSpace(message) ? $"[Document geüpload: {fileName}]" : message;
            var fullMessage = $"[Inhoud van geüpload document '{fileName}':\n{documentText}]\n\n{userQuestion}";

            var response = await httpClient.PostAsJsonAsync("generate", new
            {
                message = fullMessage,
                history = historyPayload,
                age_group = string.IsNullOrWhiteSpace(ageGroup) ? "onbekend" : ageGroup
            }, ct);

            if (response.StatusCode == System.Net.HttpStatusCode.TooManyRequests)
                throw new HttpRequestException("rate-limit-reached", null, System.Net.HttpStatusCode.TooManyRequests);
            
            response.EnsureSuccessStatusCode();

            var pythonResponse = await response.Content.ReadFromJsonAsync<PythonApiResponse>(cancellationToken: ct);
            if (pythonResponse == null) throw new Exception("AI-service gaf een leeg antwoord terug.");

            var userMessageContent = string.IsNullOrWhiteSpace(message) ? $"[Document: {fileName}]" : $"[Document: {fileName}] {message}";
            var coachId = $"guest-{guestSessionId}";
            var reply = pythonResponse.Response ?? string.Empty;
            
            try
            {
                await LogInteractionAsync(coachId, null, ageGroup, userMessageContent, reply, moderationResult, coachId, pythonResponse.IsEscalated, pythonResponse.EscalationReason, ct);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Warning] Fout bij LogInteractionAsync voor Guest Document (niet-fataal): {ex.Message}");
            }

            return new ChatResponseDto(reply);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[Error] ProcessGuestDocumentMessageAsync faalde: {ex.Message}");
            throw;
        }
    }

    public async Task<TranscribeResponseDto?> TranscribeSpeechAsync(IFormFile audioFile, CancellationToken ct = default)
    {
        byte[] audioBytes = await ReadFormFileAsync(audioFile, ct);

        using var formContent = new MultipartFormDataContent();
        var audioContent = new ByteArrayContent(audioBytes);
        audioContent.Headers.ContentType = new MediaTypeHeaderValue(audioFile.ContentType ?? "audio/webm");
        formContent.Add(audioContent, "audio", audioFile.FileName ?? "recording.webm");

        var response = await httpClient.PostAsync("transcribe", formContent, ct);
        if (!response.IsSuccessStatusCode) return null;

        return await response.Content.ReadFromJsonAsync<TranscribeResponseDto>(cancellationToken: ct);
    }

    public async Task<IReadOnlyList<SessionMessageDto>?> GetSessionMessagesAsync(int sessionId, string coachId)
    {
        var session = await repository.GetSessionWithMessagesAsync(sessionId, coachId);
        if (session == null) return null;

        return session.Messages
            .Select(m => new SessionMessageDto(m.Id, m.CoachId, m.Role == "user" ? "user" : "bot", m.Content, m.Timestamp))
            .ToList();
    }

    public async Task<ChatSessionDto> CreateSessionAsync(string coachId)
    {
        var dutch = new System.Globalization.CultureInfo("nl-BE");
        var title = $"Reflectie · {DateTime.UtcNow.ToString("d MMMM", dutch)}";
        var session = new ChatSession { CoachId = coachId, Title = title };
        var created = await repository.CreateSessionAsync(session);
        return new ChatSessionDto(created.Id, created.Title, created.CreatedAt, created.IsPinned);
    }

    public async Task<ChatSessionDto?> RenameSessionAsync(int sessionId, string coachId, string title)
    {
        var trimmed = title.Trim();
        if (string.IsNullOrWhiteSpace(trimmed)) return null;
        if (trimmed.Length > MaxSessionTitleLength)
            trimmed = trimmed[..MaxSessionTitleLength].TrimEnd() + "…";

        var renamed = await repository.RenameSessionAsync(sessionId, coachId, trimmed);
        if (!renamed) return null;

        var session = await repository.GetSessionWithMessagesAsync(sessionId, coachId);
        return session == null ? null : new ChatSessionDto(session.Id, session.Title, session.CreatedAt, session.IsPinned);
    }

    public async Task<bool> DeleteSessionAsync(int sessionId, string coachId)
    {
        return await repository.DeleteSessionAsync(sessionId, coachId);
    }

    public async Task<ChatResponseDto?> ProcessDocumentMessageAsync(string coachId, string question, string fileName, string documentText, int? sessionId, CancellationToken ct = default)
    {
        var coach = await repository.GetCoachWithHistoryAsync(coachId);
        if (coach == null) throw new Exception("Coach profiel bestaat niet.");

        var moderationResult = moderationService.CheckMessage(question);
        IEnumerable<ChatMessage> historyMessages;
        if (sessionId.HasValue)
        {
            var session = await repository.GetSessionWithMessagesAsync(sessionId.Value, coachId);
            historyMessages = session?.Messages ?? [];

            if (session != null && ShouldUpdateSessionTitle(session.Title, question) &&
                TryBuildSessionTitle(question, out var title))
            {
                await repository.UpdateSessionTitleAsync(session.Id, title);
            }
        }
        else
        {
            historyMessages = coach.ChatMessages;
        }

        var userMessageContent = string.IsNullOrWhiteSpace(question) ? $"[Document: {fileName}]" : $"[Document: {fileName}] {question}";
        var userMessage = new ChatMessage { CoachId = coachId, Role = "user", Content = userMessageContent, SessionId = sessionId };
        await repository.AddMessageAsync(userMessage);

        var historyPayload = historyMessages.Select(m => new { role = m.Role, content = m.Content }).ToList();

        if (sessionId.HasValue)
        {
            try
            {
                await httpClient.PostAsJsonAsync($"sessions/{sessionId.Value}/ingest-document", new { document_text = documentText, file_name = fileName }, ct);
            }
            catch { /* non-fatal */ }
        }

        var userQuestion = string.IsNullOrWhiteSpace(question) ? $"[Document geüpload: {fileName}]" : question;
        var response = await httpClient.PostAsJsonAsync("generate", new
        {
            message = userQuestion,
            history = historyPayload,
            age_group = string.IsNullOrWhiteSpace(coach.AgeGroupPlayers) ? "onbekend" : coach.AgeGroupPlayers,
            coach_name = string.IsNullOrWhiteSpace(coach.Name) ? "coach" : coach.Name,
            session_id = sessionId
        }, ct);

        if (response.StatusCode == System.Net.HttpStatusCode.TooManyRequests)
            throw new HttpRequestException("rate-limit-reached", null, System.Net.HttpStatusCode.TooManyRequests);
        response.EnsureSuccessStatusCode();

        var pythonResponse = await response.Content.ReadFromJsonAsync<PythonApiResponse>(cancellationToken: ct);
        if (pythonResponse == null) return null;

        var reply = pythonResponse.Response ?? string.Empty;
        var botMessage = new ChatMessage { CoachId = coachId, Role = "bot", Content = reply, SessionId = sessionId };
        await repository.AddMessageAsync(botMessage);

        try
        {
            await LogInteractionAsync(coachId, sessionId, coach.AgeGroupPlayers, userMessageContent, reply, moderationResult, coach.Email ?? coach.UserName ?? coach.Id, pythonResponse.IsEscalated, pythonResponse.EscalationReason, ct);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Error during LogInteractionAsync: {ex.Message}");
        }

        return new ChatResponseDto(reply);
    }

    public async Task<ChatSessionDto?> TogglePinAsync(int sessionId, string coachId)
    {
        var toggled = await repository.TogglePinAsync(sessionId, coachId);
        if (!toggled) return null;
        var session = await repository.GetSessionWithMessagesAsync(sessionId, coachId);
        return session == null ? null : new ChatSessionDto(session.Id, session.Title, session.CreatedAt, session.IsPinned);
    }

    private async Task LogInteractionAsync(string coachId, int? sessionId, string? ageGroup, string question, string response, (bool IsFlagged, string? Reason) moderationResult, string coachEmail, bool aiEscalated, string? aiEscalationReason, CancellationToken ct)
    {
        var isFlagged = moderationResult.IsFlagged || aiEscalated;
        var flagReason = moderationResult.IsFlagged ? moderationResult.Reason : aiEscalationReason;

        var log = new CoachInteractionLog
        {
            Id = Guid.NewGuid(),
            CoachId = coachId,
            SessionId = sessionId,
            Timestamp = DateTime.UtcNow,
            TargetAgeGroup = ageGroup,
            UserQuestion = question,
            BotReflectionReply = response,
            IsFlagged = isFlagged,
            FlagReason = flagReason
        };
        await repository.LogInteractionAsync(log);

        if (log.IsFlagged)
        {
            await hubContext.Clients.All.SendAsync("ReceiveModerationAlert", new
            {
                log.Id,
                CoachEmail = coachEmail,
                log.Timestamp,
                log.TargetAgeGroup,
                log.UserQuestion,
                log.BotReflectionReply,
                log.FlagReason,
                log.AdminValidated
            }, ct);
        }
    }

    private static async Task<byte[]> ReadFormFileAsync(IFormFile file, CancellationToken ct)
    {
        using var stream = file.OpenReadStream();
        using var memoryStream = new MemoryStream();
        await stream.CopyToAsync(memoryStream, ct);
        return memoryStream.ToArray();
    }

    private static bool ShouldUpdateSessionTitle(string currentTitle, string input)
    {
        if (!IsGenericSessionTitle(currentTitle) && !IsLowValueSessionTitle(currentTitle)) return false;
        return TryBuildSessionTitle(input, out _);
    }

    private static bool IsGenericSessionTitle(string title)
    {
        if (string.IsNullOrWhiteSpace(title)) return true;
        return title.Equals("Nieuwe reflectie", StringComparison.OrdinalIgnoreCase) || title.StartsWith("Reflectie ·", StringComparison.OrdinalIgnoreCase);
    }

    private static bool IsLowValueSessionTitle(string title) => LowValueTitleInputs.Contains(NormalizeTitleInput(title));

    private static bool TryBuildSessionTitle(string input, out string title)
    {
        title = string.Empty;
        var normalized = NormalizeTitleInput(input);
        if (string.IsNullOrWhiteSpace(normalized) || LowValueTitleInputs.Contains(normalized)) return false;

        var words = normalized.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (words.Length < 2 && normalized.Length < 8) return false;

        title = normalized.Length > MaxSessionTitleLength ? normalized[..MaxSessionTitleLength].TrimEnd() + "…" : normalized;
        return true;
    }

    private static string NormalizeTitleInput(string input)
    {
        var text = (input ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(text)) return string.Empty;

        text = text.Replace("[Foto geüpload]", "", StringComparison.OrdinalIgnoreCase)
                  .Replace("[Afbeeldingsbeschrijving]", "", StringComparison.OrdinalIgnoreCase)
                  .Replace("[Afbeelding alt-tekst]", "", StringComparison.OrdinalIgnoreCase).Trim();

        text = Regex.Replace(text.Trim('"', '\'', '.', '!', '?', ',', ':', ';', '-', '–'), "\\s+", " ");
        return text;
    }

    private record PythonApiResponse(
        [property: JsonPropertyName("response")] string? Response,
        [property: JsonPropertyName("is_escalated")] bool IsEscalated,
        [property: JsonPropertyName("escalation_reason")] string? EscalationReason
    );
}
