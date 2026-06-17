namespace SportVlaanderen.Backend.Endpoints;

public static class AdminEndpoints
{
    public static void MapAdminEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/admin").RequireAuthorization("Admin");

        group.MapPost("/upload-document", async (HttpRequest request, IDocumentService documentService) =>
        {
            var form = await request.ReadFormAsync();
            var file = form.Files.GetFile("file");
            if (file == null || file.Length == 0) return Results.BadRequest("Geen bestand opgegeven.");

            var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
            var allowedExtensions = new[] { ".pdf", ".docx", ".ppt", ".pptx" };
            if (!allowedExtensions.Contains(ext)) 
                return Results.BadRequest("Alleen PDF, DOCX en PowerPoint bestanden zijn toegestaan.");

            var fileName = await documentService.UploadDocumentAsync(file);
            return Results.Ok(new { message = $"Document '{fileName}' succesvol geüpload en verwerkt.", filename = fileName });
        }).DisableAntiforgery();

        group.MapGet("/documents", async (IDocumentService documentService) =>
        {
            return Results.Ok(await documentService.GetDocumentsAsync());
        });

        group.MapDelete("/documents/{filename}", async (string filename, IDocumentService documentService) =>
        {
            var success = await documentService.DeleteDocumentAsync(filename);
            return success ? Results.Ok(new { message = $"Document '{filename}' succesvol verwijderd." }) : Results.NotFound("Bestand niet gevonden.");
        }).DisableAntiforgery();

        group.MapGet("/export-logs", async (IAdminService adminService, CancellationToken ct) =>
        {
            var bytes = await adminService.ExportLogsCsvAsync(ct);
            return Results.File(bytes, "text/csv", "chat_logs.csv");
        });

        group.MapGet("/alerts", async (bool? resolved, IAdminService adminService, CancellationToken ct) =>
        {
            return Results.Ok(await adminService.GetAlertsAsync(resolved, ct));
        });

        group.MapPost("/alerts/{id}/resolve", async (Guid id, ResolveAlertRequest request, IAdminService adminService, CancellationToken ct) =>
        {
            var success = await adminService.ResolveAlertAsync(id, request.IsValid, ct);
            return success ? Results.Ok(new { message = "Melding bijgewerkt." }) : Results.NotFound("Log niet gevonden.");
        });
    }
}
