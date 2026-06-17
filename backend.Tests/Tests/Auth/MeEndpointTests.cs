using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using SportVlaanderen.Backend.Dto;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.Auth;

[Collection("Integration")]
public class MeEndpointTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task GetMe_WithValidToken_ReturnsCoachProfile()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client,
            email: "me@test.com", name: "Test Coach", ageGroup: "U15");
        AuthHelper.SetBearerToken(Client, token);

        var response = await Client.GetAsync("/api/coach/me");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var profile = await response.Content.ReadFromJsonAsync<CoachProfileResponse>();
        profile!.Email.Should().Be("me@test.com");
        profile.Name.Should().Be("Test Coach");
        profile.AgeGroupPlayers.Should().Be("U15");
        profile.IsAdmin.Should().BeFalse();
    }

    [Fact]
    public async Task GetMe_WithAdminToken_ReturnsIsAdminTrue()
    {
        var token = await AuthHelper.GetAdminTokenAsync(Client);
        AuthHelper.SetBearerToken(Client, token);

        var response = await Client.GetAsync("/api/coach/me");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var profile = await response.Content.ReadFromJsonAsync<CoachProfileResponse>();
        profile!.IsAdmin.Should().BeTrue();
    }

    [Fact]
    public async Task GetMe_WithoutToken_Returns401()
    {
        var response = await Client.GetAsync("/api/coach/me");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}
