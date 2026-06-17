using FluentAssertions;
using SportVlaanderen.Backend.Services;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.DocumentExtraction;

public class DocumentExtractorTests
{
    private readonly IDocumentExtractorService _extractor = new DocumentExtractorService();

    [Fact]
    public async Task ExtractTextAsync_ForDocx_ReturnsTextContent()
    {
        var file = TestFileFactory.CreateDocx("VTS cursusmateriaal over coachen");

        var result = await _extractor.ExtractTextAsync(file);

        result.Should().Contain("VTS cursusmateriaal over coachen");
    }

    [Fact]
    public async Task ExtractTextAsync_ForTxt_ReturnsFileContent()
    {
        var file = TestFileFactory.CreateTxt("Inhoud van het tekstbestand");

        var result = await _extractor.ExtractTextAsync(file);

        result.Should().Contain("Inhoud van het tekstbestand");
    }

    [Fact]
    public async Task ExtractTextAsync_WhenContentExceedsMaxChars_TruncatesAt12000()
    {
        var longContent = new string('A', 13_000);
        var file = TestFileFactory.CreateTxt(longContent);

        var result = await _extractor.ExtractTextAsync(file);

        result.Length.Should().BeLessOrEqualTo(13_000);
        result.Should().Contain("document ingekort");
        result.Should().NotContain(longContent);
    }

    [Fact]
    public async Task ExtractTextAsync_ForDocx_HandlesEmptyDocument()
    {
        var file = TestFileFactory.CreateDocx("");

        var result = await _extractor.ExtractTextAsync(file);

        result.Should().BeEmpty();
    }
}
