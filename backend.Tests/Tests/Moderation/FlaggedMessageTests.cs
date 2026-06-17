using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using SportVlaanderen.Backend.Dto;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.Moderation;

[Collection("Integration")]
public class FlaggedMessageTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task FlaggedMessage_SetsIsFlaggedAndFlagReasonInLog()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "modflag@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        await Client.PostAsJsonAsync("/api/chat", new ChatRequestDto(coachId, "kanker training"));

        var log = Db.CoachInteractionLogs.First(l => l.CoachId == coachId);
        log.IsFlagged.Should().BeTrue();
        log.FlagReason.Should().NotBeNullOrEmpty();
        log.FlagReason.Should().Contain("Grof taalgebruik");
    }

    [Fact]
    public async Task FlaggedMessage_MultipleMatchingRules_CombinesFlagReasons()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "multiflag@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        await Client.PostAsJsonAsync("/api/chat",
            new ChatRequestDto(coachId, "kanker casino tips"));

        var log = Db.CoachInteractionLogs.First(l => l.CoachId == coachId);
        log.IsFlagged.Should().BeTrue();
        log.FlagReason.Should().Contain("Grof taalgebruik");
        log.FlagReason.Should().Contain("Niet-sport gerelateerd");
    }

    [Fact]
    public async Task CleanMessage_IsNotFlagged()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "cleanmsg@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        await Client.PostAsJsonAsync("/api/chat",
            new ChatRequestDto(coachId, "Hoe geef ik goede feedback na een training?"));

        var log = Db.CoachInteractionLogs.First(l => l.CoachId == coachId);
        log.IsFlagged.Should().BeFalse();
        log.FlagReason.Should().BeNullOrEmpty();
    }

    [Fact]
    public async Task AdminAlerts_ReturnsUnresolvedFlaggedLogs()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var coachToken = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "alertcoach@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, coachToken);
        await Client.PostAsJsonAsync("/api/chat", new ChatRequestDto(coachId, "kanker bericht"));

        var adminToken = await AuthHelper.GetAdminTokenAsync(Client);
        AuthHelper.SetBearerToken(Client, adminToken);

        var response = await Client.GetAsync("/api/admin/alerts");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var json = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(json);
        var alerts = doc.RootElement.EnumerateArray().ToList();
        alerts.Should().NotBeEmpty();
    }

    [Fact]
    public async Task AdminAlerts_WithResolvedFilter_ReturnsOnlyResolved()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var coachToken = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "resolvefilter@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, coachToken);
        await Client.PostAsJsonAsync("/api/chat", new ChatRequestDto(coachId, "kanker"));

        var log = Db.CoachInteractionLogs.First(l => l.CoachId == coachId && l.IsFlagged);

        var adminToken = await AuthHelper.GetAdminTokenAsync(Client);
        AuthHelper.SetBearerToken(Client, adminToken);
        await Client.PostAsJsonAsync($"/api/admin/alerts/{log.Id}/resolve", new ResolveAlertRequest(true));

        var response = await Client.GetAsync("/api/admin/alerts?resolved=true");
        var json = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(json);
        var resolved = doc.RootElement.EnumerateArray().ToList();
        resolved.Should().NotBeEmpty();
        resolved.Should().AllSatisfy(a =>
            a.GetProperty("adminValidated").ValueKind.Should().NotBe(JsonValueKind.Null));
    }

    [Fact]
    public async Task ResolveAlert_SetsAdminValidatedInDb()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        var coachToken = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "resolvedb@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, coachToken);
        await Client.PostAsJsonAsync("/api/chat", new ChatRequestDto(coachId, "kanker"));

        var log = Db.CoachInteractionLogs.First(l => l.CoachId == coachId && l.IsFlagged);

        var adminToken = await AuthHelper.GetAdminTokenAsync(Client);
        AuthHelper.SetBearerToken(Client, adminToken);

        var response = await Client.PostAsJsonAsync(
            $"/api/admin/alerts/{log.Id}/resolve",
            new ResolveAlertRequest(true));

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        Db.ChangeTracker.Clear();
        var updatedLog = Db.CoachInteractionLogs.Find(log.Id);
        updatedLog!.AdminValidated.Should().BeTrue();
    }
}
