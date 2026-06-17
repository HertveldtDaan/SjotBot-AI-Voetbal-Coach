namespace SportVlaanderen.Backend.Dto;

public record ChatRequestDto(string CoachId, string Question, int? SessionId = null);
public record ChatResponseDto(string Reply);
public record ChatSessionDto(int Id, string Title, DateTime CreatedAt, bool IsPinned = false);
public record PinSessionDto(string CoachId);
public record CreateSessionDto(string CoachId);
public record SessionMessageDto(int Id, string CoachId, string Role, string Content, DateTime Timestamp);
public record RenameSessionDto(string CoachId, string Title);

public record GuestChatRequestDto(string Message, List<GuestHistoryItem> History, string? AgeGroup, string GuestSessionId);
public record GuestHistoryItem(string Role, string Content);
public record GuestAiResponseDto(
    [property: JsonPropertyName("response")] string Response
);

public record ResolveAlertRequest(bool IsValid);
public record TranscribeResponseDto(
    [property: JsonPropertyName("text")] string Text
);
