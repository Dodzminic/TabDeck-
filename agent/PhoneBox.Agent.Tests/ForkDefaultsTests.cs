using PhoneBox.Agent;
using Xunit;

/// <summary>TabDeck updates only from its own repository, and Wi-Fi stays off until the user turns it on.</summary>
public class ForkDefaultsTests
{
    private const string Repo = "Dodzminic/TabDeck-";

    private static AgentConfig Load(string json)
    {
        var path = Path.Combine(Path.GetTempPath(), $"tabdeck-cfg-{Guid.NewGuid():N}.json");
        File.WriteAllText(path, json);
        try { return new ConfigStore(path).Get(); }
        finally { File.Delete(path); }
    }

    [Fact]
    public void UpdatesComeFromTabDecksRepo() => Assert.Equal(Repo, new AgentConfig().Updates.Repo);

    [Fact]
    public void AnEmptyConfigUpdatesFromTabDecksRepo() => Assert.Equal(Repo, Load("{}").Updates.Repo);

    [Theory]
    [InlineData("""{"updates":{"repo":""}}""")]
    [InlineData("""{"updates":{"repo":"   "}}""")]
    public void ABlankRepoFallsBackToTabDeckNotUpstream(string json) => Assert.Equal(Repo, Load(json).Updates.Repo);

    [Fact]
    public void WifiIsOffByDefault()
    {
        Assert.False(new AgentConfig().Lan.Enabled);
        Assert.False(Load("{}").Lan.Enabled);
    }

    [Fact]
    public void ThePairingPagesApkComesFromTheUpdateRepo() =>
        Assert.Equal($"https://github.com/{Repo}/releases/download/v1.2.3/PhoneBox-1.2.3.apk", PairingCodes.ApkUrl(Repo, "1.2.3"));
}
