using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using SportVlaanderen.Backend.Dto;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.Sessions;

[Collection("Integration")]
public class CreateSessionTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task CreateSession_Returns201WithDutchTitle()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "createsession@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        var response = await Client.PostAsJsonAsync("/api/chat/sessions", new CreateSessionDto(coachId));

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        var session = await response.Content.ReadFromJsonAsync<ChatSessionDto>();
        session.Should().NotBeNull();
        session!.Title.Should().StartWith("Reflectie ·");
        session.IsPinned.Should().BeFalse();
    }

    [Fact]
    public async Task CreateSession_PersistsSessionInDb()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "createsessiondb@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        var response = await Client.PostAsJsonAsync("/api/chat/sessions", new CreateSessionDto(coachId));
        var session = await response.Content.ReadFromJsonAsync<ChatSessionDto>();

        Db.ChatSessions.Any(s => s.Id == session!.Id && s.CoachId == coachId).Should().BeTrue();
    }

    [Fact]
    public async Task GetSessions_ReturnsPinnedSessionsFirst()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "pinorder@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        var s1Resp = await Client.PostAsJsonAsync("/api/chat/sessions", new CreateSessionDto(coachId));
        var s1 = await s1Resp.Content.ReadFromJsonAsync<ChatSessionDto>();

        var s2Resp = await Client.PostAsJsonAsync("/api/chat/sessions", new CreateSessionDto(coachId));
        var s2 = await s2Resp.Content.ReadFromJsonAsync<ChatSessionDto>();

        WireMockSetup.StubGenerateSuccess(WireMock);
        await Client.PostAsJsonAsync("/api/chat", new ChatRequestDto(coachId, "Test bericht", s1!.Id));

        await Client.PatchAsJsonAsync($"/api/chat/sessions/{s1.Id}/pin", new PinSessionDto(coachId));

        var sessions = await Client.GetFromJsonAsync<ChatSessionDto[]>($"/api/coach/{coachId}/sessions");
        sessions.Should().NotBeNull();
        sessions![0].IsPinned.Should().BeTrue();
    }
}
