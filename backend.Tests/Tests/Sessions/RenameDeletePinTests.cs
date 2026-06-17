using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using SportVlaanderen.Backend.Dto;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.Sessions;

[Collection("Integration")]
public class RenameDeletePinTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    private async Task<(string coachId, ChatSessionDto session)> SetupSessionAsync(string email)
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: email);
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);
        var resp = await Client.PostAsJsonAsync("/api/chat/sessions", new CreateSessionDto(coachId));
        var session = await resp.Content.ReadFromJsonAsync<ChatSessionDto>();
        await Client.PostAsJsonAsync("/api/chat", new ChatRequestDto(coachId, "Test bericht om sessie te vullen", session!.Id));
        return (coachId, session);
    }

    [Fact]
    public async Task RenameSession_UpdatesTitleInDb()
    {
        var (coachId, session) = await SetupSessionAsync("rename@test.com");

        var response = await Client.PatchAsJsonAsync(
            $"/api/chat/sessions/{session.Id}",
            new RenameSessionDto(coachId, "Mijn nieuwe sessienaam"));

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var updated = Db.ChatSessions.Find(session.Id);
        updated!.Title.Should().Be("Mijn nieuwe sessienaam");
    }

    [Fact]
    public async Task RenameSession_TruncatesAt42Chars()
    {
        var (coachId, session) = await SetupSessionAsync("truncate@test.com");
        var longTitle = new string('A', 60);

        var response = await Client.PatchAsJsonAsync(
            $"/api/chat/sessions/{session.Id}",
            new RenameSessionDto(coachId, longTitle));

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var updated = Db.ChatSessions.Find(session.Id);
        updated!.Title.Length.Should().BeLessOrEqualTo(43);
        updated.Title.Should().EndWith("…");
    }

    [Fact]
    public async Task RenameSession_WithEmptyTitle_Returns400()
    {
        var (coachId, session) = await SetupSessionAsync("emptyname@test.com");

        var response = await Client.PatchAsJsonAsync(
            $"/api/chat/sessions/{session.Id}",
            new RenameSessionDto(coachId, "   "));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task DeleteSession_RemovesSessionFromDb()
    {
        var (coachId, session) = await SetupSessionAsync("delsession@test.com");

        var response = await Client.DeleteAsync(
            $"/api/chat/sessions/{session.Id}?coachId={coachId}");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        Db.ChatSessions.Any(s => s.Id == session.Id).Should().BeFalse();
    }

    [Fact]
    public async Task DeleteSession_WrongCoachId_Returns404()
    {
        var (_, session) = await SetupSessionAsync("delwrong@test.com");

        var response = await Client.DeleteAsync(
            $"/api/chat/sessions/{session.Id}?coachId=nonexistent-id");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task TogglePin_UnpinnedSession_BecomesPinned()
    {
        var (coachId, session) = await SetupSessionAsync("pin@test.com");

        var response = await Client.PatchAsJsonAsync(
            $"/api/chat/sessions/{session.Id}/pin",
            new PinSessionDto(coachId));

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var updated = Db.ChatSessions.Find(session.Id);
        updated!.IsPinned.Should().BeTrue();
    }

    [Fact]
    public async Task TogglePin_PinnedSession_BecomesUnpinned()
    {
        var (coachId, session) = await SetupSessionAsync("unpin@test.com");

        await Client.PatchAsJsonAsync($"/api/chat/sessions/{session.Id}/pin", new PinSessionDto(coachId));
        await Client.PatchAsJsonAsync($"/api/chat/sessions/{session.Id}/pin", new PinSessionDto(coachId));

        var updated = Db.ChatSessions.Find(session.Id);
        updated!.IsPinned.Should().BeFalse();
    }

    [Fact]
    public async Task GetSessionMessages_ReturnsMessagesInChronologicalOrder()
    {
        var (coachId, session) = await SetupSessionAsync("getmsgs@test.com");
        WireMockSetup.StubGenerateSuccess(WireMock);
        await Client.PostAsJsonAsync("/api/chat", new ChatRequestDto(coachId, "Tweede vraag", session.Id));

        var messages = await Client.GetFromJsonAsync<SessionMessageDto[]>(
            $"/api/chat/sessions/{session.Id}/messages?coachId={coachId}");

        messages.Should().NotBeNull();
        messages!.Length.Should().BeGreaterThan(0);
        messages.Select(m => m.Timestamp).Should().BeInAscendingOrder();
    }
}
