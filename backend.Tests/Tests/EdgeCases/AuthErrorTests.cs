using System.Net;
using FluentAssertions;
using SportVlaanderen.Backend.Dto;
using System.Net.Http.Json;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.EdgeCases;

[Collection("Integration")]
public class AuthErrorTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Theory]
    [InlineData("/api/coach/me")]
    [InlineData("/api/admin/documents")]
    [InlineData("/api/admin/export-logs")]
    [InlineData("/api/admin/alerts")]
    public async Task Get_ProtectedEndpoint_WithoutToken_Returns401(string path)
    {
        var response = await Client.GetAsync(path);

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Theory]
    [InlineData("/api/admin/documents")]
    [InlineData("/api/admin/export-logs")]
    [InlineData("/api/admin/alerts")]
    public async Task Get_AdminEndpoint_WithCoachToken_Returns403(string path)
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: $"coachforbidden@test.com");
        AuthHelper.SetBearerToken(Client, token);

        var response = await Client.GetAsync(path);

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Put_ProfileEndpoint_WithoutToken_Returns401()
    {
        var response = await Client.PutAsJsonAsync("/api/coach/profile",
            new UpdateProfileDto("Name", "U12"));

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task AdminUpload_WithoutToken_Returns401()
    {
        var form = new MultipartFormDataContent();
        var response = await Client.PostAsync("/api/admin/upload-document", form);
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}
