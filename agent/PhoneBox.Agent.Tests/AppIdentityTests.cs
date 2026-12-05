using PhoneBox.Agent;
using Xunit;

/// <summary>
/// TabDeck's Android app has its own id (io.github.dodzminic.tabdeck) while its classes keep upstream's Kotlin package
/// (net.oxog.phonebox.deskpanel), so it can sit next to an installed PhoneBox and the agent only ever drives TabDeck.
/// </summary>
public class AppIdentityTests
{
    private const string Id = "io.github.dodzminic.tabdeck";
    private const string Classes = "net.oxog.phonebox.deskpanel";

    [Fact]
    public void PackageIsTabDecksId() => Assert.Equal(Id, UsbLink.Package);

    [Fact]
    public void PanelActivityUsesTheFullClassName() =>
        // "pkg/.MainActivity" would resolve to io.github.dodzminic.tabdeck.MainActivity, which does not exist
        Assert.Equal($"{Id}/{Classes}.MainActivity", AdbReverse.PanelActivity);

    [Fact]
    public void NoAgentConstantPointsAtUpstreamsApp()
    {
        Assert.DoesNotContain($"{Classes}/", AdbReverse.PanelActivity);
        Assert.DoesNotContain(Classes, UsbLink.KeyUri);
        Assert.DoesNotContain(Classes, UsbLink.PinUri);
    }

    [Fact]
    public void KeyProviderHasTabDecksOwnAuthority()
    {
        // an authority can belong to one installed app only: upstream's would make the install fail next to PhoneBox
        Assert.Equal($"content://{Id}.usb/key", UsbLink.KeyUri);
        Assert.Equal($"content://{Id}.usb/pin", UsbLink.PinUri);
    }

    [Fact]
    public void TabDecksProviderListingCountsAsOurs() =>
        Assert.True(UsbLink.OwnsKeyProvider($"  [{Id}.usb]:\n    Provider{{3ec2f24 {Id}/{Classes}.UsbKeyProvider}}\n"));

    [Fact]
    public void UpstreamsProviderListingIsNotOurs() =>
        Assert.False(UsbLink.OwnsKeyProvider($"  [{Classes}.usb]:\n    Provider{{3ec2f24 {Classes}/.UsbKeyProvider}}\n"));
}
