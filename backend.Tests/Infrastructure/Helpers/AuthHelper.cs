using System.Net.Http.Json;
using System.Text.Json;
using SportVlaanderen.Backend.Dto;

namespace backend.Tests.Infrastructure.Helpers;

public static class AuthHelper
{
    public static async Task<string> RegisterAndGetTokenAsync(
        HttpClient client,
        string email = "coach@test.com",
        string password = "Test@1234",
        string name = "Test Coach",
        string ageGroup = "U12")
    {
        var request = new RegisterCoachRequest(name, ageGroup, email, password);
        var regResponse = await client.PostAsJsonAsync("/api/coach/register", request);
        regResponse.EnsureSuccessStatusCode();

        return await LoginAsync(client, email, password);
    }

    public static async Task<string> LoginAsync(HttpClient client, string email, string password)
    {
        var loginRequest = new LoginRequest(email, password);
        var response = await client.PostAsJsonAsync("/api/coach/login", loginRequest);
        response.EnsureSuccessStatusCode();

        var json = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(json);
        var token = doc.RootElement.GetProperty("accessToken").GetString()
            ?? throw new InvalidOperationException("accessToken missing from login response");
        return token;
    }

    public static async Task<string> GetAdminTokenAsync(HttpClient client)
        => await LoginAsync(client, "admin@test.com", "Admin@123!");

    public static void SetBearerToken(HttpClient client, string token)
        => client.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);

    public static async Task<string> GetCoachIdAsync(HttpClient client, string token)
    {
        SetBearerToken(client, token);
        var response = await client.GetAsync("/api/coach/me");
        response.EnsureSuccessStatusCode();
        var profile = await response.Content.ReadFromJsonAsync<CoachProfileResponse>()
            ?? throw new InvalidOperationException("Coach profile is null");
        client.DefaultRequestHeaders.Authorization = null;
        return profile.Id;
    }
}
