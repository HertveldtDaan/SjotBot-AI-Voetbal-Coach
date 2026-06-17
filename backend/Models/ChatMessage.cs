namespace SportVlaanderen.Backend.Models;

public class ChatMessage
{
    [Key]
    public int Id { get; set; }

    [Required]
    public string CoachId { get; set; } = string.Empty;

    [Required]
    [MaxLength(10)]
    public string Role { get; set; } = string.Empty; // "user" of "bot"

    [Required]
    public string Content { get; set; } = string.Empty;

    public DateTime Timestamp { get; set; } = DateTime.UtcNow;

    public int? SessionId { get; set; }

    [JsonIgnore]
    public Coach? Coach { get; set; }

    [JsonIgnore]
    public ChatSession? Session { get; set; }
}