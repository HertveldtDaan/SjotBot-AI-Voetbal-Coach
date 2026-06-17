namespace SportVlaanderen.Backend.Models;

// Dit model blijft exclusief voor het verplichte VUB-onderzoek
public class CoachInteractionLog
{
    public Guid Id { get; set; }
    public string CoachId { get; set; } = string.Empty;
    public int? SessionId { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    public string? TargetAgeGroup { get; set; }
    public string UserQuestion { get; set; } = string.Empty;
    public string BotReflectionReply { get; set; } = string.Empty;

    // Moderatie velden
    public bool IsFlagged { get; set; }
    public string? FlagReason { get; set; }
    public bool? AdminValidated { get; set; }
}