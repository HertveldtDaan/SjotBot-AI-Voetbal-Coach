using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SportVlaanderen.Backend.Context;
using WireMock.Server;

namespace backend.Tests.Infrastructure.Fixtures;

[Collection("Integration")]
public abstract class IntegrationTestBase : IAsyncLifetime
{
    protected readonly HttpClient Client;
    protected readonly AppDbContext Db;
    protected readonly WireMockServer WireMock;
    private readonly IServiceScope _scope;

    protected IntegrationTestBase(SharedWebAppFixture shared)
    {
        WireMock = shared.WireMock;
        Client = shared.Factory.CreateClient();
        _scope = shared.Factory.Services.CreateScope();
        Db = _scope.ServiceProvider.GetRequiredService<AppDbContext>();
    }

    public async Task InitializeAsync()
    {
        await CleanDatabaseAsync();
        WireMock.Reset();
    }

    public Task DisposeAsync()
    {
        _scope.Dispose();
        Client.Dispose();
        return Task.CompletedTask;
    }

    private async Task CleanDatabaseAsync()
    {
        await Db.Database.ExecuteSqlRawAsync("""
            TRUNCATE TABLE "CoachInteractionLogs", "ChatMessages", "ChatSessions"
            RESTART IDENTITY CASCADE;
            """);

        await Db.Database.ExecuteSqlRawAsync("""
            DELETE FROM "AspNetUserRoles" ur
            USING "AspNetUsers" u
            WHERE ur."UserId" = u."Id" AND u."Email" != 'admin@test.com';
            """);

        await Db.Database.ExecuteSqlRawAsync("""
            DELETE FROM "AspNetUserClaims" uc
            USING "AspNetUsers" u
            WHERE uc."UserId" = u."Id" AND u."Email" != 'admin@test.com';
            """);

        await Db.Database.ExecuteSqlRawAsync("""
            DELETE FROM "AspNetUsers" WHERE "Email" != 'admin@test.com';
            """);
    }
}
