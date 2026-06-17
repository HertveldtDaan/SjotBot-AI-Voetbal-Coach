namespace SportVlaanderen.Backend.Repositories;

public interface ICoachRepository
{
    Task<Coach?> GetCoachWithHistoryAsync(string coachId);
    Task CreateCoachAsync(Coach coach);
    Task<IReadOnlyList<ChatSession>> GetSessionsByCoachAsync(string coachId);
}

public class CoachRepository(AppDbContext context) : ICoachRepository
{
    public async Task<Coach?> GetCoachWithHistoryAsync(string coachId)
    {
        return await context.Coaches
            .Include(c => c.ChatMessages)
            .FirstOrDefaultAsync(c => c.Id == coachId);
    }

    public async Task CreateCoachAsync(Coach coach)
    {
        await context.Coaches.AddAsync(coach);
        await context.SaveChangesAsync();
    }

    public async Task<IReadOnlyList<ChatSession>> GetSessionsByCoachAsync(string coachId)
    {
        return await context.ChatSessions
            .Where(s => s.CoachId == coachId && s.Messages.Any(m => m.Role == "user"))
            .OrderBy(s => !s.IsPinned).ThenByDescending(s => s.CreatedAt)
            .ToListAsync();
    }
}
