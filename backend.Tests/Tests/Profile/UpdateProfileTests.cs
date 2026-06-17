using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using SportVlaanderen.Backend.Dto;
using backend.Tests.Infrastructure.Fixtures;
using backend.Tests.Infrastructure.Helpers;

namespace backend.Tests.Tests.Profile;

[Collection("Integration")]
public class UpdateProfileTests(SharedWebAppFixture shared) : IntegrationTestBase(shared)
{
    [Fact]
    public async Task UpdateProfile_WithValidData_Returns200AndPersistsChanges()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client,
            email: "update@test.com", name: "Old Name", ageGroup: "U10");
        AuthHelper.SetBearerToken(Client, token);

        var response = await Client.PutAsJsonAsync("/api/coach/profile",
            new UpdateProfileDto("New Name", "U15"));

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var coach = Db.Coaches.First(c => c.Email == "update@test.com");
        coach.Name.Should().Be("New Name");
        coach.AgeGroupPlayers.Should().Be("U15");
    }

    [Fact]
    public async Task UpdateAgeGroup_WithValidData_Returns200()
    {
        var token = await AuthHelper.RegisterAndGetTokenAsync(Client, email: "agegroup@test.com");
        AuthHelper.SetBearerToken(Client, token);

        var response = await Client.PutAsJsonAsync("/api/coach/agegroup", new UpdateAgeGroupDto("U8"));

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var coach = Db.Coaches.First(c => c.Email == "agegroup@test.com");
        coach.AgeGroupPlayers.Should().Be("U8");
    }

    [Fact]
    public async Task UpdateProfile_WithoutToken_Returns401()
    {
        var response = await Client.PutAsJsonAsync("/api/coach/profile",
            new UpdateProfileDto("Name", "U12"));

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}
