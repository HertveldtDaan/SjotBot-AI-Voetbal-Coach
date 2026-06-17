using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using SportVlaanderen.Backend.Dto;
using SportVlaanderen.Backend.Models;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.Admin;

[Collection("Integration")]
public class ExportLogsTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task ExportLogs_ReturnsTextCsvContentType()
    {
        var adminToken = await AuthHelper.GetAdminTokenAsync(Client);
        AuthHelper.SetBearerToken(Client, adminToken);

        var response = await Client.GetAsync("/api/admin/export-logs");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        response.Content.Headers.ContentType!.MediaType.Should().Be("text/csv");
    }

    [Fact]
    public async Task ExportLogs_ContainsCsvHeaderRow()
    {
        var adminToken = await AuthHelper.GetAdminTokenAsync(Client);
        AuthHelper.SetBearerToken(Client, adminToken);

        var response = await Client.GetAsync("/api/admin/export-logs");
        var csv = await response.Content.ReadAsStringAsync();

        csv.Should().StartWith("UserId,ChatId,Timestamp,AgeGroup,UserQuestion,BotReflectionReply");
    }

    [Fact]
    public async Task ExportLogs_ContainsSeededLogEntry()
    {
        Db.CoachInteractionLogs.Add(new CoachInteractionLog
        {
            Id = Guid.NewGuid(),
            CoachId = "test-coach-for-export",
            Timestamp = DateTime.UtcNow,
            TargetAgeGroup = "U12",
            UserQuestion = "Export test vraag",
            BotReflectionReply = "Bot antwoord",
            IsFlagged = false
        });
        await Db.SaveChangesAsync();

        var adminToken = await AuthHelper.GetAdminTokenAsync(Client);
        AuthHelper.SetBearerToken(Client, adminToken);

        var response = await Client.GetAsync("/api/admin/export-logs");
        var csv = await response.Content.ReadAsStringAsync();

        csv.Should().Contain("test-coach-for-export");
        csv.Should().Contain("Export test vraag");
    }

    [Fact]
    public async Task ExportLogs_WithCoachToken_Returns403()
    {
        var coachToken = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "exportcoach@test.com");
        AuthHelper.SetBearerToken(Client, coachToken);

        var response = await Client.GetAsync("/api/admin/export-logs");

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }
}
