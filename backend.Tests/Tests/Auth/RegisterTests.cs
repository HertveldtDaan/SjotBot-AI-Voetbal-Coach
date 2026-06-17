using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using SportVlaanderen.Backend.Dto;
using backend.Tests.Infrastructure.Fixtures;

namespace backend.Tests.Tests.Auth;

[Collection("Integration")]
public class RegisterTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task Register_WithValidPayload_Returns201AndCoachInDb()
    {
        var request = new RegisterCoachRequest("Jan De Vos", "U12", "jan@test.com", "Test@1234");

        var response = await Client.PostAsJsonAsync("/api/coach/register", request);

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        var body = await response.Content.ReadFromJsonAsync<CoachRegistrationResult>();
        body!.Succeeded.Should().BeTrue();
        body.Coach.Should().NotBeNull();
        body.Coach!.Email.Should().Be("jan@test.com");
        Db.Coaches.Any(c => c.Email == "jan@test.com").Should().BeTrue();
    }

    [Fact]
    public async Task Register_WithMissingName_Returns400()
    {
        var request = new RegisterCoachRequest("", "U12", "namer@test.com", "Test@1234");

        var response = await Client.PostAsJsonAsync("/api/coach/register", request);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Register_WithInvalidEmail_Returns400()
    {
        var request = new RegisterCoachRequest("Coach", "U12", "not-an-email", "Test@1234");

        var response = await Client.PostAsJsonAsync("/api/coach/register", request);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Register_WithPasswordTooShort_Returns400()
    {
        var request = new RegisterCoachRequest("Coach", "U12", "short@test.com", "Ab1!");

        var response = await Client.PostAsJsonAsync("/api/coach/register", request);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Register_WithDuplicateEmail_Returns400()
    {
        var request = new RegisterCoachRequest("Coach", "U12", "dup@test.com", "Test@1234");
        await Client.PostAsJsonAsync("/api/coach/register", request);

        var response = await Client.PostAsJsonAsync("/api/coach/register", request);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }
}
