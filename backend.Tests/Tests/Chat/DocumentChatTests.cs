using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;
using SportVlaanderen.Backend.Dto;

namespace backend.Tests.Tests.Chat;

[Collection("Integration")]
public class DocumentChatTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task DocumentChat_WithTxtFile_Returns200AndLogsInteraction()
    {
        WireMockSetup.StubGenerateSuccess(WireMock);
        WireMockSetup.StubIngestDocumentSuccess(WireMock);
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "doc@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        var sessionResp = await Client.PostAsJsonAsync("/api/chat/sessions", new CreateSessionDto(coachId));
        var session = await sessionResp.Content.ReadFromJsonAsync<ChatSessionDto>();

        using var form = TestFileFactory.CreateMultipartWithTxt(
            "VTS cursusmateriaal inhoud", coachId, "Wat leerde ik hier?", session!.Id);

        var response = await Client.PostAsync("/api/chat/document", form);

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var log = Db.CoachInteractionLogs.FirstOrDefault(l => l.CoachId == coachId);
        log.Should().NotBeNull();
    }

    [Fact]
    public async Task DocumentChat_WithoutDocument_Returns400()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "nodoc@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        var form = new MultipartFormDataContent();
        form.Add(new StringContent(coachId), "coachId");
        form.Add(new StringContent("Vraag"), "question");

        var response = await Client.PostAsync("/api/chat/document", form);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task DocumentChat_WithFileTooLarge_Returns400()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "bigdoc@test.com");
        var coachId = await AuthHelper.GetCoachIdAsync(Client, token);

        var bigContent = new byte[11 * 1024 * 1024];
        var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(bigContent);
        fileContent.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("text/plain");
        form.Add(fileContent, "document", "big.txt");
        form.Add(new StringContent(coachId), "coachId");
        form.Add(new StringContent("Vraag"), "question");

        var response = await Client.PostAsync("/api/chat/document", form);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }
}
