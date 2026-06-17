namespace SportVlaanderen.Backend.Services;

public interface IModerationService
{
    (bool IsFlagged, string? Reason) CheckMessage(string text);
}

public class ModerationService(IConfiguration configuration) : IModerationService
{
    private readonly List<ModerationRule> _rules = configuration.GetSection("Moderation:Rules").Get<List<ModerationRule>>() ?? [];

    public (bool IsFlagged, string? Reason) CheckMessage(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return (false, null);

        var loweredText = text.ToLowerInvariant();
        var foundReasons = new HashSet<string>();

        foreach (var rule in _rules)
        {
            foreach (var keyword in rule.Keywords)
            {
                if (loweredText.Contains(keyword.ToLowerInvariant()))
                {
                    foundReasons.Add(rule.Reason);
                    break; // Move to next rule once this rule matches
                }
            }
        }

        if (foundReasons.Count > 0)
        {
            return (true, string.Join(", ", foundReasons));
        }

        return (false, null);
    }

    private class ModerationRule
    {
        public string Reason { get; set; } = string.Empty;
        public List<string> Keywords { get; set; } = [];
    }
}
