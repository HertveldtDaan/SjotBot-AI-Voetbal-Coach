namespace SportVlaanderen.Backend.Services;

public interface IDocumentExtractorService
{
    Task<string> ExtractTextAsync(IFormFile file);
}

public class DocumentExtractorService : IDocumentExtractorService
{
    private const int MaxChars = 12000;

    public async Task<string> ExtractTextAsync(IFormFile file)
    {
        using var stream = new MemoryStream();
        await file.CopyToAsync(stream);
        stream.Position = 0;

        var text = file.ContentType switch
        {
            "application/pdf" => ExtractPdf(stream.ToArray()),
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document" => ExtractDocx(stream),
            "application/vnd.openxmlformats-officedocument.presentationml.presentation" => ExtractPptx(stream),
            _ => await ExtractTxtAsync(stream),
        };

        if (text.Length > MaxChars)
            return text[..MaxChars] + $"\n...[document ingekort op {MaxChars} tekens]";

        return text.Trim();
    }

    private static string ExtractPdf(byte[] bytes)
    {
        var sb = new StringBuilder();
        using var document = PdfDocument.Open(bytes);
        foreach (var page in document.GetPages())
        {
            foreach (var word in page.GetWords())
                sb.Append(word.Text).Append(' ');
            sb.Append('\n');
        }
        return sb.ToString();
    }

    private static string ExtractDocx(Stream stream)
    {
        using var doc = WordprocessingDocument.Open(stream, false);
        return doc.MainDocumentPart?.Document?.Body?.InnerText ?? string.Empty;
    }

    private static string ExtractPptx(Stream stream)
    {
        var sb = new StringBuilder();
        using var pres = PresentationDocument.Open(stream, false);
        foreach (var slidePart in pres.PresentationPart?.SlideParts ?? [])
        {
            if (slidePart.Slide == null) continue;
            foreach (var text in slidePart.Slide.Descendants<DocumentFormat.OpenXml.Drawing.Text>())
                sb.Append(text.Text).Append(' ');
            sb.Append('\n');
        }
        return sb.ToString();
    }

    private static async Task<string> ExtractTxtAsync(Stream stream)
    {
        using var reader = new StreamReader(stream, leaveOpen: true);
        return await reader.ReadToEndAsync();
    }
}
