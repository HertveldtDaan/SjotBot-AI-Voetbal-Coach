using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using SportVlaanderen.Backend.Dto;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.Chat;

[Collection("Integration")]
public class SendMessageTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task SendMessage_Returns200AndPersistsTwoMessagesInDb()
    {
        WireMockSetup.StubGenerateSuccess(WireMock, "Goed gedaan coach!");
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "send@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        var response = await Client.PostAsJsonAsync("/api/chat",
            new ChatRequestDto(coachId, "Hoe was de training?"));

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<ChatResponseDto>();
        body!.Reply.Should().Be("Goed gedaan coach!");

        var messages = Db.ChatMessages.Where(m => m.CoachId == coachId).ToList();
        messages.Should().HaveCount(2);
        messages.Should().ContainSingle(m => m.Role == "user");
        messages.Should().ContainSingle(m => m.Role == "bot");
    }

    [Fact]
    public async Task SendMessage_LogsInteractionToDb()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "log@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        await Client.PostAsJsonAsync("/api/chat", new ChatRequestDto(coachId, "Training vraag"));

        var log = Db.CoachInteractionLogs.FirstOrDefault(l => l.CoachId == coachId);
        log.Should().NotBeNull();
        log!.UserQuestion.Should().Be("Training vraag");
        log.IsFlagged.Should().BeFalse();
    }

    [Fact]
    public async Task SendMessage_VerifiesAiServiceWasCalledOnce()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "verify@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        await Client.PostAsJsonAsync("/api/chat", new ChatRequestDto(coachId, "Vraag"));

        WireMockSetup.CountGenerateCalls(WireMock).Should().Be(1);
    }

    [Fact]
    public async Task SendMessage_WithFlaggedWord_SetsIsFlaggedTrueInLog()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "flag@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        await Client.PostAsJsonAsync("/api/chat",
            new ChatRequestDto(coachId, "kanker training"));

        var log = Db.CoachInteractionLogs.FirstOrDefault(l => l.CoachId == coachId);
        log.Should().NotBeNull();
        log!.IsFlagged.Should().BeTrue();
        log.FlagReason.Should().Contain("Grof taalgebruik");
    }

    [Fact]
    public async Task SendMessage_WhenAiServiceReturns429_Returns429()
    {
        WireMockSetup.StubGenerateRateLimit(WireMock);
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "ratelimit@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        var response = await Client.PostAsJsonAsync("/api/chat",
            new ChatRequestDto(coachId, "Vraag"));

        response.StatusCode.Should().Be((HttpStatusCode)429);
    }

    [Fact]
    public async Task SendMessage_WithSessionId_PersistsMessagesInSession()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "session@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        var sessionResponse = await Client.PostAsJsonAsync("/api/chat/sessions",
            new CreateSessionDto(coachId));
        var session = await sessionResponse.Content.ReadFromJsonAsync<ChatSessionDto>();

        await Client.PostAsJsonAsync("/api/chat",
            new ChatRequestDto(coachId, "Training met sessie", session!.Id));

        var messages = Db.ChatMessages
            .Where(m => m.CoachId == coachId && m.SessionId == session.Id)
            .ToList();
        messages.Should().HaveCountGreaterThan(0);
    }

    [Fact]
    public async Task SendMessage_FirstRealQuestion_AutoUpdatesSessionTitle()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "title@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        var sessionResponse = await Client.PostAsJsonAsync("/api/chat/sessions",
            new CreateSessionDto(coachId));
        var session = await sessionResponse.Content.ReadFromJsonAsync<ChatSessionDto>();
        var originalTitle = session!.Title;

        await Client.PostAsJsonAsync("/api/chat",
            new ChatRequestDto(coachId, "Hoe verbeter ik de activiteit bij mijn spelers", session.Id));

        var updatedSession = Db.ChatSessions.Find(session.Id);
        updatedSession!.Title.Should().NotBe(originalTitle);
        updatedSession.Title.Should().NotStartWith("Reflectie ·");
    }
}
