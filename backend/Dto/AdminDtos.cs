namespace SportVlaanderen.Backend.Dto;

public record AlertResponseDto(
    Guid Id,
    string CoachEmail,
    DateTime Timestamp,
    string? TargetAgeGroup,
    string UserQuestion,
    string BotReflectionReply,
    string? FlagReason,
    bool? AdminValidated
);
