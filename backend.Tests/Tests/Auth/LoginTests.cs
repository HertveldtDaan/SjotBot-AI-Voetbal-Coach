using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using SportVlaanderen.Backend.Dto;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.Auth;

[Collection("Integration")]
public class LoginTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task Login_WithValidCredentials_ReturnsBearerToken()
    {
        await Client.PostAsJsonAsync("/api/coach/register",
            new RegisterCoachRequest("Login Coach", "U10", "login@test.com", "Test@1234"));

        var response = await Client.PostAsJsonAsync("/api/coach/login",
            new LoginRequest("login@test.com", "Test@1234"));

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var json = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(json);
        doc.RootElement.TryGetProperty("accessToken", out _).Should().BeTrue();
    }

    [Fact]
    public async Task Login_WithWrongPassword_Returns400()
    {
        await Client.PostAsJsonAsync("/api/coach/register",
            new RegisterCoachRequest("Coach", "U12", "wrongpw@test.com", "Test@1234"));

        var response = await Client.PostAsJsonAsync("/api/coach/login",
            new LoginRequest("wrongpw@test.com", "WrongPassword!"));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Login_WithUnknownEmail_Returns400()
    {
        var response = await Client.PostAsJsonAsync("/api/coach/login",
            new LoginRequest("nobody@test.com", "Test@1234"));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Token_FromLogin_IsAcceptedByProtectedEndpoint()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "tokentest@test.com");
        AuthHelper.SetBearerToken(Client, token);

        var response = await Client.GetAsync("/api/coach/me");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }
}
