package app.tabdeck.tablet;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Finds the TabDeck laptop on the local network: mDNS (_tabdeck._tcp) through NsdManager, and a UDP broadcast probe
 * ("TABDECK?" to port 47801). Both return only IPv4 addresses of laptops that answered.
 */
@CapacitorPlugin(name = "TabDeckNet")
public class TabDeckNetPlugin extends Plugin {
    private static final String SERVICE = "_tabdeck._tcp.";
    private static final int DISCOVERY_PORT = 47801;

    private WifiManager.MulticastLock lock() {
        WifiManager wifi = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (wifi == null) return null;
        WifiManager.MulticastLock l = wifi.createMulticastLock("tabdeck");
        l.setReferenceCounted(false);
        l.acquire();
        return l;
    }

    private static int timeout(PluginCall call, int fallback) {
        Integer t = call.getInt("timeoutMs", fallback);
        return Math.max(300, Math.min(10000, t == null ? fallback : t));
    }

    private static JSObject result(Set<String> hosts) {
        JSObject r = new JSObject();
        r.put("hosts", new JSArray(hosts));
        return r;
    }

    @PluginMethod
    public void discover(PluginCall call) {
        final int ms = timeout(call, 2500);
        final NsdManager nsd = (NsdManager) getContext().getSystemService(Context.NSD_SERVICE);
        if (nsd == null) { call.resolve(result(new LinkedHashSet<>())); return; }
        final Set<String> hosts = java.util.Collections.synchronizedSet(new LinkedHashSet<>());
        final WifiManager.MulticastLock ml = lock();
        final NsdManager.DiscoveryListener listener = new NsdManager.DiscoveryListener() {
            @Override public void onDiscoveryStarted(String type) {}
            @Override public void onDiscoveryStopped(String type) {}
            @Override public void onStartDiscoveryFailed(String type, int code) {}
            @Override public void onStopDiscoveryFailed(String type, int code) {}
            @Override public void onServiceLost(NsdServiceInfo info) {}
            @Override public void onServiceFound(NsdServiceInfo info) {
                nsd.resolveService(info, new NsdManager.ResolveListener() {
                    @Override public void onResolveFailed(NsdServiceInfo i, int code) {}
                    @Override public void onServiceResolved(NsdServiceInfo i) {
                        InetAddress a = i.getHost();
                        if (a instanceof Inet4Address) hosts.add(a.getHostAddress());
                    }
                });
            }
        };
        try {
            nsd.discoverServices(SERVICE, NsdManager.PROTOCOL_DNS_SD, listener);
        } catch (Exception e) {
            if (ml != null) ml.release();
            call.resolve(result(hosts));
            return;
        }
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
            try { nsd.stopServiceDiscovery(listener); } catch (Exception ignored) {}
            if (ml != null) ml.release();
            synchronized (hosts) { call.resolve(result(new LinkedHashSet<>(hosts))); }
        }, ms);
    }

    @PluginMethod
    public void probe(PluginCall call) {
        final int ms = timeout(call, 1500);
        new Thread(() -> {
            Set<String> hosts = new LinkedHashSet<>();
            WifiManager.MulticastLock ml = lock();
            try (DatagramSocket s = new DatagramSocket()) {
                s.setBroadcast(true);
                byte[] probe = "TABDECK?".getBytes(StandardCharsets.US_ASCII);
                s.send(new DatagramPacket(probe, probe.length, InetAddress.getByName("255.255.255.255"), DISCOVERY_PORT));
                long end = System.currentTimeMillis() + ms;
                byte[] buf = new byte[512];
                while (System.currentTimeMillis() < end) {
                    s.setSoTimeout((int) Math.max(1, end - System.currentTimeMillis()));
                    DatagramPacket p = new DatagramPacket(buf, buf.length);
                    try { s.receive(p); } catch (SocketTimeoutException t) { break; }
                    String text = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8);
                    if (text.startsWith("TABDECK!") && p.getAddress() instanceof Inet4Address) hosts.add(p.getAddress().getHostAddress());
                }
            } catch (Exception ignored) {
            } finally {
                if (ml != null) ml.release();
            }
            call.resolve(result(hosts));
        }).start();
    }
}
