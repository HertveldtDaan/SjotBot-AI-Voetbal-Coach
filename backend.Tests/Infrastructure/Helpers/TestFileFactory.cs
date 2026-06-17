using System.Text;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using Microsoft.AspNetCore.Http;

namespace backend.Tests.Infrastructure.Helpers;

public static class TestFileFactory
{
    public static IFormFile CreateTxt(string content, string fileName = "test.txt")
    {
        var bytes = Encoding.UTF8.GetBytes(content);
        return CreateFormFile(bytes, fileName, "text/plain");
    }

    public static IFormFile CreateDocx(string content, string fileName = "test.docx")
    {
        using var ms = new MemoryStream();
        using (var doc = WordprocessingDocument.Create(ms, WordprocessingDocumentType.Document, true))
        {
            var mainPart = doc.AddMainDocumentPart();
            mainPart.Document = new Document(new Body(new Paragraph(new Run(new Text(content)))));
            mainPart.Document.Save();
        }
        return CreateFormFile(ms.ToArray(), fileName, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }

    public static IFormFile CreateMinimalPdf(string fileName = "test.pdf")
    {
        var pdfContent = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 595 842]/Parent 2 0 R/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 44>>\nstream\nBT /F1 12 Tf 100 700 Td (Hello World) Tj ET\nendstream\nendobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000274 00000 n \n0000000371 00000 n \ntrailer<</Size 6/Root 1 0 R>>\nstartxref\n441\n%%EOF";
        return CreateFormFile(Encoding.ASCII.GetBytes(pdfContent), fileName, "application/pdf");
    }

    public static IFormFile CreateFormFile(byte[] bytes, string fileName, string contentType)
    {
        var stream = new MemoryStream(bytes);
        return new FormFile(stream, 0, bytes.Length, Path.GetFileNameWithoutExtension(fileName), fileName)
        {
            Headers = new HeaderDictionary(),
            ContentType = contentType,
        };
    }

    public static MultipartFormDataContent CreateMultipartWithTxt(
        string content,
        string coachId,
        string question = "Wat vond je van de training?",
        int? sessionId = null)
    {
        var form = new MultipartFormDataContent();
        var fileBytes = Encoding.UTF8.GetBytes(content);
        var fileContent = new ByteArrayContent(fileBytes);
        fileContent.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("text/plain");
        form.Add(fileContent, "document", "test.txt");
        form.Add(new StringContent(coachId), "coachId");
        form.Add(new StringContent(question), "question");
        if (sessionId.HasValue)
            form.Add(new StringContent(sessionId.Value.ToString()), "sessionId");
        return form;
    }
}
