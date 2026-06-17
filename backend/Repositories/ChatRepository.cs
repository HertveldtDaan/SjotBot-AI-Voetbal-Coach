namespace SportVlaanderen.Backend.Repositories;

public interface IChatRepository
{
    Task<Coach?> GetCoachWithHistoryAsync(string coachId);
    Task<ChatSession?> GetSessionWithMessagesAsync(int sessionId, string coachId);
    Task<ChatSession> CreateSessionAsync(ChatSession session);
    Task UpdateSessionTitleAsync(int sessionId, string title);
    Task<bool> RenameSessionAsync(int sessionId, string coachId, string title);
    Task<bool> DeleteSessionAsync(int sessionId, string coachId);
    Task<bool> TogglePinAsync(int sessionId, string coachId);
    Task AddMessageAsync(ChatMessage message);
    Task LogInteractionAsync(CoachInteractionLog log);
    Task DeleteLogsByCoachIdAsync(string coachId);
}

public class ChatRepository(AppDbContext context) : IChatRepository
{
    public async Task<Coach?> GetCoachWithHistoryAsync(string coachId)
    {
        return await context.Coaches
            .Include(c => c.ChatMessages)
            .FirstOrDefaultAsync(c => c.Id == coachId);
    }

    public async Task<ChatSession?> GetSessionWithMessagesAsync(int sessionId, string coachId)
    {
        return await context.ChatSessions
            .Include(s => s.Messages.OrderBy(m => m.Timestamp))
            .FirstOrDefaultAsync(s => s.Id == sessionId && s.CoachId == coachId);
    }

    public async Task<ChatSession> CreateSessionAsync(ChatSession session)
    {
        await context.ChatSessions.AddAsync(session);
        await context.SaveChangesAsync();
        return session;
    }

    public async Task UpdateSessionTitleAsync(int sessionId, string title)
    {
        var session = await context.ChatSessions.FindAsync(sessionId);
        if (session != null)
        {
            session.Title = title;
            await context.SaveChangesAsync();
        }
    }

    public async Task<bool> RenameSessionAsync(int sessionId, string coachId, string title)
    {
        var session = await context.ChatSessions
            .FirstOrDefaultAsync(s => s.Id == sessionId && s.CoachId == coachId);
        if (session == null) return false;
        session.Title = title;
        await context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> DeleteSessionAsync(int sessionId, string coachId)
    {
        var session = await context.ChatSessions
            .Include(s => s.Messages)
            .FirstOrDefaultAsync(s => s.Id == sessionId && s.CoachId == coachId);
        if (session == null) return false;

        var logs = context.CoachInteractionLogs.Where(l => l.SessionId == sessionId);
        context.CoachInteractionLogs.RemoveRange(logs);

        context.ChatSessions.Remove(session);
        await context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> TogglePinAsync(int sessionId, string coachId)
    {
        var session = await context.ChatSessions
            .FirstOrDefaultAsync(s => s.Id == sessionId && s.CoachId == coachId);
        if (session == null) return false;
        session.IsPinned = !session.IsPinned;
        await context.SaveChangesAsync();
        return true;
    }

    public async Task AddMessageAsync(ChatMessage message)
    {
        await context.ChatMessages.AddAsync(message);
        await context.SaveChangesAsync();
    }

    public async Task LogInteractionAsync(CoachInteractionLog log)
    {
        await context.CoachInteractionLogs.AddAsync(log);
        await context.SaveChangesAsync();
    }

    public async Task DeleteLogsByCoachIdAsync(string coachId)
    {
        var logs = context.CoachInteractionLogs.Where(l => l.CoachId == coachId);
        context.CoachInteractionLogs.RemoveRange(logs);
        await context.SaveChangesAsync();
    }
}
