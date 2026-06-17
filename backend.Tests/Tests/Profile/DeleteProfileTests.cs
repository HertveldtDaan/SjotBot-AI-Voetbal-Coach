using System.Net;
using FluentAssertions;
using SportVlaanderen.Backend.Dto;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;
using System.Net.Http.Json;

namespace backend.Tests.Tests.Profile;

[Collection("Integration")]
public class DeleteProfileTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task DeleteProfile_RemovesCoachFromDb()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "todelete@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);
        AuthHelper.SetBearerToken(Client, token);

        var response = await Client.DeleteAsync("/api/coach/profile");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        Db.Coaches.Any(c => c.Id == coachId).Should().BeFalse();
    }

    [Fact]
    public async Task DeleteProfile_CascadesDeleteToChatMessages()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "cascade@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        Db.ChatMessages.Add(new SportVlaanderen.Backend.Models.ChatMessage
        {
            CoachId = coachId, Role = "user", Content = "Test", Timestamp = DateTime.UtcNow
        });
        await Db.SaveChangesAsync();
        AuthHelper.SetBearerToken(Client, token);

        await Client.DeleteAsync("/api/coach/profile");

        Db.ChatMessages.Any(m => m.CoachId == coachId).Should().BeFalse();
    }

    [Fact]
    public async Task DeleteProfile_OldTokenReturns401()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "oldtoken@test.com");
        AuthHelper.SetBearerToken(Client, token);
        await Client.DeleteAsync("/api/coach/profile");

        var response = await Client.GetAsync("/api/coach/me");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task DeleteProfile_WithoutToken_Returns401()
    {
        var response = await Client.DeleteAsync("/api/coach/profile");
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}
