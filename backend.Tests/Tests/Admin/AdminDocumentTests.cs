using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.Admin;

[Collection("Integration")]
public class AdminDocumentTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task UploadDocument_WithAdminToken_Returns200AndCallsAiService()
    {
        WireMockSetup.StubIngestFileSuccess(WireMock);
        var adminToken = await AuthHelper.GetAdminTokenAsync(Client);
        AuthHelper.SetBearerToken(Client, adminToken);

        var form = new MultipartFormDataContent();
        var pdfBytes = System.Text.Encoding.ASCII.GetBytes("%PDF-1.4 minimal");
        var fileContent = new ByteArrayContent(pdfBytes);
        fileContent.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("application/pdf");
        form.Add(fileContent, "file", "curriculum.pdf");

        var response = await Client.PostAsync("/api/admin/upload-document", form);

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        WireMock.LogEntries.Any(e => e.RequestMessage.Path == "/ingest/file").Should().BeTrue();
    }

    [Fact]
    public async Task UploadDocument_WithCoachToken_Returns403()
    {
        var coachToken = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "coachupload@test.com");
        AuthHelper.SetBearerToken(Client, coachToken);

        var form = new MultipartFormDataContent();
        var pdfBytes = System.Text.Encoding.ASCII.GetBytes("%PDF-1.4 minimal");
        var fileContent = new ByteArrayContent(pdfBytes);
        fileContent.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("application/pdf");
        form.Add(fileContent, "file", "test.pdf");

        var response = await Client.PostAsync("/api/admin/upload-document", form);

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task UploadDocument_WithUnsupportedExtension_Returns400()
    {
        var adminToken = await AuthHelper.GetAdminTokenAsync(Client);
        AuthHelper.SetBearerToken(Client, adminToken);

        var form = new MultipartFormDataContent();
        var bytes = System.Text.Encoding.UTF8.GetBytes("plain text");
        var fileContent = new ByteArrayContent(bytes);
        fileContent.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("text/plain");
        form.Add(fileContent, "file", "badfile.txt");

        var response = await Client.PostAsync("/api/admin/upload-document", form);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ListDocuments_WithAdminToken_Returns200()
    {
        var adminToken = await AuthHelper.GetAdminTokenAsync(Client);
        AuthHelper.SetBearerToken(Client, adminToken);

        var response = await Client.GetAsync("/api/admin/documents");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task DeleteDocument_NotFound_Returns404()
    {
        WireMockSetup.StubDeleteFileSuccess(WireMock);
        var adminToken = await AuthHelper.GetAdminTokenAsync(Client);
        AuthHelper.SetBearerToken(Client, adminToken);

        var response = await Client.DeleteAsync("/api/admin/documents/nonexistent.pdf");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }
}
