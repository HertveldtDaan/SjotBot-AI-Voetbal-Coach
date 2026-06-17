namespace SportVlaanderen.Backend.Services;

public interface IAdminService
{
    Task<byte[]> ExportLogsCsvAsync(CancellationToken ct = default);
    Task<List<AlertResponseDto>> GetAlertsAsync(bool? resolved, CancellationToken ct = default);
    Task<bool> ResolveAlertAsync(Guid id, bool isValid, CancellationToken ct = default);
}

public class AdminService(
    IAdminRepository repository,
    UserManager<Coach> userManager) : IAdminService
{
    public async Task<byte[]> ExportLogsCsvAsync(CancellationToken ct = default)
    {
        var logs = await repository.GetInteractionLogsAsync(ct);
        var csvBuilder = new StringBuilder();
        csvBuilder.AppendLine("UserId,ChatId,Timestamp,AgeGroup,UserQuestion,BotReflectionReply");

        foreach (var log in logs)
        {
            csvBuilder.AppendLine($"{EscapeCsv(log.CoachId)},{EscapeCsv(log.SessionId?.ToString())},{EscapeCsv(log.Timestamp.ToString("yyyy-MM-dd HH:mm:ss"))},{EscapeCsv(log.TargetAgeGroup)},{EscapeCsv(log.UserQuestion)},{EscapeCsv(log.BotReflectionReply)}");
        }

        return Encoding.UTF8.GetBytes(csvBuilder.ToString());
    }

    public async Task<List<AlertResponseDto>> GetAlertsAsync(bool? resolved, CancellationToken ct = default)
    {
        var logs = await repository.GetFlaggedLogsAsync(resolved, ct);
        var alerts = new List<AlertResponseDto>();

        foreach (var log in logs)
        {
            string displayEmail = log.CoachId;
            if (!log.CoachId.StartsWith("guest-"))
            {
                var coach = await userManager.FindByIdAsync(log.CoachId);
                if (coach != null) displayEmail = coach.Email ?? coach.UserName ?? log.CoachId;
            }

            alerts.Add(new AlertResponseDto(
                log.Id,
                displayEmail,
                log.Timestamp,
                log.TargetAgeGroup,
                log.UserQuestion,
                log.BotReflectionReply,
                log.FlagReason,
                log.AdminValidated
            ));
        }

        return alerts;
    }

    public async Task<bool> ResolveAlertAsync(Guid id, bool isValid, CancellationToken ct = default)
    {
        var log = await repository.GetLogByIdAsync(id, ct);
        if (log == null) return false;

        log.AdminValidated = isValid;
        await repository.UpdateLogAsync(log, ct);
        return true;
    }

    private static string EscapeCsv(string? input)
    {
        var value = input ?? string.Empty;
        var needsQuotes = value.Contains(',') || value.Contains('"') || value.Contains('\n') || value.Contains('\r');
        if (value.Contains('"'))
        {
            value = value.Replace("\"", "\"\"");
        }
        return needsQuotes ? $"\"{value}\"" : value;
    }
}
