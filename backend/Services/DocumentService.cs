namespace SportVlaanderen.Backend.Services;

public interface IDocumentService
{
    Task<string[]> GetDocumentsAsync();
    Task<bool> DeleteDocumentAsync(string filename);
    Task<string> UploadDocumentAsync(IFormFile file);
}

public class DocumentService(
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration,
    ILogger<DocumentService> logger) : IDocumentService
{
    private string CourseMaterialPath => configuration["COURSE_MATERIAL_PATH"] ?? "/app/data/course-material";

    public Task<string[]> GetDocumentsAsync()
    {
        try
        {
            if (!Directory.Exists(CourseMaterialPath))
            {
                logger.LogWarning("Course material directory does not exist at {Path}", CourseMaterialPath);
                return Task.FromResult(Array.Empty<string>());
            }

            var files = Directory.GetFiles(CourseMaterialPath)
                .Select(Path.GetFileName)
                .Where(f => f != null)
                .Cast<string>()
                .ToArray();

            return Task.FromResult(files);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error listing documents in {Path}", CourseMaterialPath);
            throw;
        }
    }

    public async Task<bool> DeleteDocumentAsync(string filename)
    {
        var safeFileName = Path.GetFileName(filename);
        var filePath = Path.Combine(CourseMaterialPath, safeFileName);

        logger.LogInformation("Attempting to delete document: {FileName}", safeFileName);

        if (!File.Exists(filePath))
        {
            logger.LogWarning("File not found on disk: {Path}", filePath);
            return false;
        }

        var client = httpClientFactory.CreateClient("AiService");
        var deleteRequest = new HttpRequestMessage(HttpMethod.Delete, "/ingest/file")
        {
            Content = new StringContent(
                System.Text.Json.JsonSerializer.Serialize(new { filename = safeFileName }),
                Encoding.UTF8,
                "application/json")
        };

        var response = await client.SendAsync(deleteRequest);
        if (!response.IsSuccessStatusCode)
        {
            var errorText = await response.Content.ReadAsStringAsync();
            logger.LogError("AI Service failed to delete document {FileName}. Status: {Status}, Error: {Error}", safeFileName, response.StatusCode, errorText);
            // We continue to delete from disk even if AI service fails, to keep it clean
        }

        try
        {
            File.Delete(filePath);
            logger.LogInformation("Successfully deleted file from disk: {Path}", filePath);
            return true;
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to delete file from disk: {Path}", filePath);
            throw;
        }
    }

    public async Task<string> UploadDocumentAsync(IFormFile file)
    {
        var safeFileName = Path.GetFileName(file.FileName);
        var filePath = Path.Combine(CourseMaterialPath, safeFileName);

        logger.LogInformation("Attempting to upload document: {FileName} to {Path}", safeFileName, CourseMaterialPath);

        try
        {
            if (!Directory.Exists(CourseMaterialPath))
            {
                logger.LogInformation("Creating directory: {Path}", CourseMaterialPath);
                Directory.CreateDirectory(CourseMaterialPath);
            }

            using (var stream = File.Create(filePath))
            {
                await file.CopyToAsync(stream);
            }
            logger.LogInformation("File successfully written to disk: {Path}", filePath);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to write file to disk: {Path}", filePath);
            throw new Exception($"Kan bestand niet opslaan op de server: {ex.Message}");
        }

        var client = httpClientFactory.CreateClient("AiService");
        var body = new StringContent(
            System.Text.Json.JsonSerializer.Serialize(new { filename = safeFileName }),
            Encoding.UTF8,
            "application/json"
        );

        logger.LogInformation("Requesting AI Service ingestion for {FileName}", safeFileName);
        var response = await client.PostAsync("/ingest/file", body);
        
        if (!response.IsSuccessStatusCode)
        {
            var errorText = await response.Content.ReadAsStringAsync();
            logger.LogError("AI Service ingestion failed for {FileName}. Status: {Status}, Error: {Error}", safeFileName, response.StatusCode, errorText);
            
            // Clean up the file if ingestion failed to prevent orphaned files
            if (File.Exists(filePath)) File.Delete(filePath);
            
            throw new Exception($"AI-verwerking mislukt: {errorText}");
        }

        logger.LogInformation("Successfully uploaded and ingested document: {FileName}", safeFileName);
        return safeFileName;
    }
}

