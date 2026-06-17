using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using WireMock.Server;

namespace backend.Tests.Infrastructure.Factories;

public sealed class BackendWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _connectionString;
    private readonly WireMockServer _wireMock;

    public BackendWebApplicationFactory(string connectionString, WireMockServer wireMock)
    {
        _connectionString = connectionString;
        _wireMock = wireMock;

        // Override via environment variables, NOT just ConfigureAppConfiguration:
        // environment variables sit above appsettings.Development.json in the config
        // order, whereas the in-memory source added below is beaten by it. Without
        // this, AiService:BaseUrl stays at the Development value (http://localhost:8000)
        // and tests hit the real AI service instead of WireMock.
        Environment.SetEnvironmentVariable("AiService__BaseUrl", _wireMock.Urls[0]);

        // The whole suite shares one app instance, so the production fixed window
        // (20/min authenticated, 5/min guest) trips and returns 429 for later
        // requests. Raise the limits so the rate limiter is effectively disabled.
        Environment.SetEnvironmentVariable("RateLimit__AuthenticatedPermitLimit", "1000000");
        Environment.SetEnvironmentVariable("RateLimit__GuestPermitLimit", "1000000");
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:PostgresDb"] = _connectionString,
                ["AiService:BaseUrl"]            = _wireMock.Urls[0],
                ["Admin:Email"]                  = "admin@test.com",
                ["Admin:Password"]               = "Admin@123!",
                ["COURSE_MATERIAL_PATH"]         = Path.GetTempPath(),
            });
        });
    }
}
