namespace SportVlaanderen.Backend.Models;

public class Coach : IdentityUser
{
    public string Name { get; set; } = string.Empty;

    public string AgeGroupPlayers { get; set; } = string.Empty;

    public List<ChatMessage> ChatMessages { get; set; } = new();

    public List<ChatSession> ChatSessions { get; set; } = new();
}