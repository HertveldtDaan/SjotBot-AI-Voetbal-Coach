namespace SportVlaanderen.Backend.Repositories;

public interface IAdminRepository
{
    Task<List<CoachInteractionLog>> GetInteractionLogsAsync(CancellationToken ct = default);
    Task<List<CoachInteractionLog>> GetFlaggedLogsAsync(bool? resolved, CancellationToken ct = default);
    Task<CoachInteractionLog?> GetLogByIdAsync(Guid id, CancellationToken ct = default);
    Task UpdateLogAsync(CoachInteractionLog log, CancellationToken ct = default);
}

public class AdminRepository(AppDbContext context) : IAdminRepository
{
    public async Task<List<CoachInteractionLog>> GetInteractionLogsAsync(CancellationToken ct = default)
    {
        return await context.CoachInteractionLogs
            .AsNoTracking()
            .OrderByDescending(l => l.Timestamp)
            .ToListAsync(ct);
    }

    public async Task<List<CoachInteractionLog>> GetFlaggedLogsAsync(bool? resolved, CancellationToken ct = default)
    {
        var query = context.CoachInteractionLogs.Where(l => l.IsFlagged);

        if (resolved == true)
            query = query.Where(l => l.AdminValidated != null);
        else if (resolved == false)
            query = query.Where(l => l.AdminValidated == null);

        return await query
            .OrderByDescending(l => l.Timestamp)
            .ToListAsync(ct);
    }

    public async Task<CoachInteractionLog?> GetLogByIdAsync(Guid id, CancellationToken ct = default)
    {
        return await context.CoachInteractionLogs.FindAsync([id], ct);
    }

    public async Task UpdateLogAsync(CoachInteractionLog log, CancellationToken ct = default)
    {
        context.CoachInteractionLogs.Update(log);
        await context.SaveChangesAsync(ct);
    }
}
