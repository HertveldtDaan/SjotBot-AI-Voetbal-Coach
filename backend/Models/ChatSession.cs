using System.Text.Json.Serialization;

namespace SportVlaanderen.Backend.Models;

public class ChatSession
{
    [Key]
    public int Id { get; set; }

    [Required]
    public string CoachId { get; set; } = string.Empty;

    [Required]
    public string Title { get; set; } = "Nieuwe reflectie";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public bool IsPinned { get; set; } = false;

    [JsonIgnore]
    public Coach? Coach { get; set; }

    public ICollection<ChatMessage> Messages { get; set; } = new List<ChatMessage>();
}
