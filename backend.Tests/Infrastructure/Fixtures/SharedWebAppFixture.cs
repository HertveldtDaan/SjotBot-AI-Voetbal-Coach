using DotNet.Testcontainers.Builders;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SportVlaanderen.Backend.Context;
using Testcontainers.PostgreSql;
using WireMock.Server;

namespace backend.Tests.Infrastructure.Fixtures;

public sealed class SharedWebAppFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer _pg = new PostgreSqlBuilder()
        .WithImage("postgres:16-alpine")
        .WithDatabase("testdb")
        .WithUsername("testuser")
        .WithPassword("testpassword")
        .WithWaitStrategy(Wait.ForUnixContainer().UntilPortIsAvailable(5432))
        .Build();

    public WireMockServer WireMock { get; private set; } = null!;
    public BackendWebApplicationFactory Factory { get; private set; } = null!;
    public string ConnectionString => _pg.GetConnectionString() + ";Ssl Mode=Disable";

    public async Task InitializeAsync()
    {
        await _pg.StartAsync();
        WireMock = WireMockServer.Start();
        Factory = new BackendWebApplicationFactory(ConnectionString, WireMock);

        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.MigrateAsync();
    }

    public async Task DisposeAsync()
    {
        Factory.Dispose();
        WireMock.Stop();
        await _pg.StopAsync();
    }
}

[CollectionDefinition("Integration")]
public class IntegrationCollection : ICollectionFixture<SharedWebAppFixture> { }
