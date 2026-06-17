using WireMock.Matchers;
using WireMock.RequestBuilders;
using WireMock.ResponseBuilders;
using WireMock.Server;

namespace backend.Tests.Infrastructure.Helpers;

public static class WireMockSetup
{
    public static void StubGenerateSuccess(WireMockServer server, string reply = "Goed gedaan coach!")
    {
        server.Given(Request.Create().WithPath("/generate").UsingPost())
            .RespondWith(Response.Create()
                .WithStatusCode(200)
                .WithBodyAsJson(new { response = reply }));
    }

    public static void StubGenerateRateLimit(WireMockServer server)
    {
        server.Given(Request.Create().WithPath("/generate").UsingPost())
            .RespondWith(Response.Create().WithStatusCode(429));
    }

    public static void StubVisionSuccess(WireMockServer server, string reply = "Spelers staan in een driehoek")
    {
        server.Given(Request.Create().WithPath("/generate/vision").UsingPost())
            .RespondWith(Response.Create()
                .WithStatusCode(200)
                .WithBodyAsJson(new { response = reply }));
    }

    public static void StubIngestDocumentSuccess(WireMockServer server)
    {
        server.Given(Request.Create().WithPath(new RegexMatcher("/sessions/.*/ingest-document")).UsingPost())
            .RespondWith(Response.Create()
                .WithStatusCode(200)
                .WithBodyAsJson(new { session_id = 1, chunks = 3, file_name = "test.pdf" }));
    }

    public static void StubIngestFileSuccess(WireMockServer server)
    {
        server.Given(Request.Create().WithPath("/ingest/file").UsingPost())
            .RespondWith(Response.Create()
                .WithStatusCode(200)
                .WithBodyAsJson(new { message = "Bestand verwerkt." }));
    }

    public static void StubDeleteFileSuccess(WireMockServer server)
    {
        server.Given(Request.Create().WithPath("/ingest/file").UsingDelete())
            .RespondWith(Response.Create()
                .WithStatusCode(200)
                .WithBodyAsJson(new { message = "Bestand verwijderd." }));
    }

    public static void StubTranscribeSuccess(WireMockServer server, string text = "druk op de man")
    {
        server.Given(Request.Create().WithPath("/transcribe").UsingPost())
            .RespondWith(Response.Create()
                .WithStatusCode(200)
                .WithBodyAsJson(new { text }));
    }

    public static int CountGenerateCalls(WireMockServer server)
        => server.LogEntries.Count(e => e.RequestMessage.Path == "/generate");
}
