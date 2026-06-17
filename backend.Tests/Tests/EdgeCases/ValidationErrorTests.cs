using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using SportVlaanderen.Backend.Dto;
using backend.Tests.Infrastructure.Fixtures;

namespace backend.Tests.Tests.EdgeCases;

[Collection("Integration")]
public class ValidationErrorTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task Register_WithMissingAgeGroup_Returns400()
    {
        var response = await Client.PostAsJsonAsync("/api/coach/register",
            new RegisterCoachRequest("Coach", "", "noagegroup@test.com", "Test@1234"));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task SendMessage_WithEmptyQuestion_Returns400OrProblem()
    {
        var response = await Client.PostAsJsonAsync("/api/chat",
            new ChatRequestDto("some-coach-id", ""));

        ((int)response.StatusCode).Should().BeOneOf(400, 500);
    }

    [Fact]
    public async Task RenameSession_TitleWithOnlyWhitespace_Returns400()
    {
        var response = await Client.PatchAsJsonAsync(
            "/api/chat/sessions/99999",
            new RenameSessionDto("coach-id", "   "));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ChatDocument_WithMissingCoachId_Returns400()
    {
        var form = new MultipartFormDataContent();
        var bytes = System.Text.Encoding.UTF8.GetBytes("content");
        var fileContent = new ByteArrayContent(bytes);
        fileContent.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("text/plain");
        form.Add(fileContent, "document", "test.txt");
        form.Add(new StringContent(""), "coachId");
        form.Add(new StringContent("Vraag"), "question");

        var response = await Client.PostAsync("/api/chat/document", form);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }
}
