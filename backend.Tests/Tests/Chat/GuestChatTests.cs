using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.Chat;

[Collection("Integration")]
public class GuestChatTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task GuestChat_WithValidRequest_Returns200WithReply()
    {
        WireMockSetup.StubGenerateSuccess(WireMock, "Gast antwoord!");
        var guestSessionId = Guid.NewGuid().ToString();

        var response = await Client.PostAsJsonAsync("/api/chat/guest", new
        {
            message = "Hoe begin ik een training?",
            history = Array.Empty<object>(),
            ageGroup = "U10",
            guestSessionId
        });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var json = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(json);
        doc.RootElement.GetProperty("reply").GetString().Should().Be("Gast antwoord!");
    }

    [Fact]
    public async Task GuestChat_LogsInteractionWithGuestPrefix()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var guestSessionId = Guid.NewGuid().ToString();

        await Client.PostAsJsonAsync("/api/chat/guest", new
        {
            message = "Gast vraag",
            history = Array.Empty<object>(),
            ageGroup = "U12",
            guestSessionId
        });

        var log = Db.CoachInteractionLogs
            .FirstOrDefault(l => l.CoachId == $"guest-{guestSessionId}");
        log.Should().NotBeNull();
        log!.UserQuestion.Should().Be("Gast vraag");
    }

    [Fact]
    public async Task GuestChat_WithFlaggedWord_SetsIsFlaggedInLog()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var guestSessionId = Guid.NewGuid().ToString();

        await Client.PostAsJsonAsync("/api/chat/guest", new
        {
            message = "casino tips voor trainers",
            history = Array.Empty<object>(),
            ageGroup = "U8",
            guestSessionId
        });

        var log = Db.CoachInteractionLogs
            .FirstOrDefault(l => l.CoachId == $"guest-{guestSessionId}");
        log.Should().NotBeNull();
        log!.IsFlagged.Should().BeTrue();
    }

    [Fact]
    public async Task GuestChat_DoesNotRequireAuthentication()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);

        var response = await Client.PostAsJsonAsync("/api/chat/guest", new
        {
            message = "Vraag",
            history = Array.Empty<object>(),
            ageGroup = (string?)null,
            guestSessionId = Guid.NewGuid().ToString()
        });

        response.StatusCode.Should().NotBe(HttpStatusCode.Unauthorized);
    }
}
