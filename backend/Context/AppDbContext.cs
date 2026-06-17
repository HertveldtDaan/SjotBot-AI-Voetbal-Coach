namespace SportVlaanderen.Backend.Context;

public class AppDbContext : IdentityDbContext<Coach>
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Coach> Coaches { get; set; }
    public DbSet<ChatMessage> ChatMessages { get; set; }
    public DbSet<ChatSession> ChatSessions { get; set; }
    public DbSet<CoachInteractionLog> CoachInteractionLogs { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<ChatMessage>()
            .HasOne(m => m.Coach)
            .WithMany(c => c.ChatMessages)
            .HasForeignKey(m => m.CoachId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ChatSession>()
            .HasOne(s => s.Coach)
            .WithMany(c => c.ChatSessions)
            .HasForeignKey(s => s.CoachId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ChatMessage>()
            .HasOne(m => m.Session)
            .WithMany(s => s.Messages)
            .HasForeignKey(m => m.SessionId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}