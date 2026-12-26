// Sayyarti.cs: «سيارتي بتحكي» for a Windows laptop. One small program, nothing to install.
// It shows the same screens as the phone app, in a window of the browser that Windows already has, and does the four things a web page may not do:
// talk to the reader (Wi-Fi, Bluetooth or USB), keep the AI keys locked, send a question to ChatGPT, Claude or Gemini, and open a settings page.
// The window and the program talk over 127.0.0.1 only, with a password that is new at every start, so nothing outside this laptop can reach it.
// Built with the compiler that is part of Windows: py build.py
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Ports;
using System.Linq;
using System.Management;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("سيارتي بتحكي")]
[assembly: AssemblyProduct("سيارتي بتحكي")]
[assembly: AssemblyCompany("Code.Alnaja7")]
[assembly: AssemblyDescription("بيقرأ أعطال السيارة من قطعة OBD2. قراءة بس.")]
[assembly: AssemblyVersion("1.0.0.0")]

/// The only things this program can say to a car. Every one of them reads; none of them erases, changes or moves anything. obd.js and Guard.java hold the same list.
static class Guard {
    static readonly Regex Read = new Regex(@"^(AT(Z|E0|L0|S0|H1|SP0|DPN|RV|AT1)|01[0-9A-F]{2}|02[0-9A-F]{2}00|03|07|0A)\z");
    /// A reader lives on its own small network, so only private addresses are accepted. 127.0.0.1 is the pretend reader of the test folder.
    static readonly Regex Local = new Regex(@"^((10|192\.168|172\.(1[6-9]|2[0-9]|3[01]))(\.[0-9]{1,3}){2,3}|127\.0\.0\.1)\z");

    public static bool Allowed(string command) { return command != null && Read.IsMatch(command); }

    public static IPAddress Address(string host) {
        if (host == null || !Local.IsMatch(host)) return null;
        string[] p = host.Split('.'); if (p.Length != 4) return null;
        byte[] b = new byte[4];
        for (int i = 0; i < 4; i++) { int n = int.Parse(p[i]); if (n > 255) return null; b[i] = (byte)n; }
        return new IPAddress(b);
    }
}

/// The line to the reader: sends one command and gives back what the reader says up to its ">" sign. The same rules as Link.java.
sealed class Link : IDisposable {
    readonly Func<int> waiting, next; readonly Action<byte[]> send; readonly Action close;
    Link(Func<int> waiting, Func<int> next, Action<byte[]> send, Action close) { this.waiting = waiting; this.next = next; this.send = send; this.close = close; }

    public string Ask(string command, int ms) {
        if (!Guard.Allowed(command)) throw new IOException("blocked");
        while (waiting() > 0 && next() >= 0) { }                // what is left of an older answer
        send(Encoding.ASCII.GetBytes(command + "\r"));
        var text = new StringBuilder();
        if (Listen(text, Math.Max(200, Math.Min(ms, 40000)))) return text.ToString();
        send(new byte[] { 32 });                                // too late: one key press stops the reader, so its late answer is not taken for the next one
        Listen(new StringBuilder(), 400);
        if (text.Length == 0) throw new IOException("silent");
        return text.ToString();
    }

    bool Listen(StringBuilder text, int ms) {
        var t = Stopwatch.StartNew();
        while (t.ElapsedMilliseconds < ms) {
            if (waiting() <= 0) { Thread.Sleep(2); continue; }
            int c = next();
            if (c < 0) throw new IOException("closed");
            if (c == '>') return true;
            if (c > 0 && c < 128 && text.Length < 20000) text.Append((char)c);
        }
        return false;
    }

    public void Dispose() { try { close(); } catch (Exception) { } }

    /* ---------- a Wi-Fi reader */
    public static Link Wifi(string host, int port) {
        IPAddress to = Guard.Address(host);
        if (to == null || port < 1 || port > 65535) throw new IOException("address");
        var s = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
        try {
            IPAddress mine = OnSameWifi(to);
            if (mine != null) s.Bind(new IPEndPoint(mine, 0)); // through the Wi-Fi, even when a network cable is plugged in as well
            IAsyncResult r = s.BeginConnect(to, port, null, null);
            if (!r.AsyncWaitHandle.WaitOne(6000)) throw new IOException("connect");
            s.EndConnect(r);
            var line = new NetworkStream(s, false) { ReadTimeout = 5000, WriteTimeout = 5000 };
            return new Link(() => { int n = s.Available; if (n == 0 && s.Poll(0, SelectMode.SelectRead) && s.Available == 0) throw new IOException("closed"); return n; }, line.ReadByte, b => line.Write(b, 0, b.Length), s.Close);
        } catch (Exception) { s.Close(); throw; }
    }

    static IPAddress OnSameWifi(IPAddress to) {
        byte[] t = to.GetAddressBytes();
        foreach (NetworkInterface n in NetworkInterface.GetAllNetworkInterfaces()) {
            if (n.NetworkInterfaceType != NetworkInterfaceType.Wireless80211 || n.OperationalStatus != OperationalStatus.Up) continue;
            foreach (UnicastIPAddressInformation a in n.GetIPProperties().UnicastAddresses) {
                if (a.Address.AddressFamily != AddressFamily.InterNetwork || a.IPv4Mask == null) continue;
                byte[] me = a.Address.GetAddressBytes(), mask = a.IPv4Mask.GetAddressBytes();
                if (mask.Any(b => b != 0) && Enumerable.Range(0, 4).All(i => (me[i] & mask[i]) == (t[i] & mask[i]))) return a.Address;
            }
        }
        return null;
    }

    /* ---------- a Bluetooth reader or a USB cable: Windows shows both as a COM port */
    public static Link Serial(string port) {
        if (!Regex.IsMatch(port ?? "", @"^COM[0-9]{1,3}\z")) throw new IOException("address");
        Exception last = new IOException("connect");
        foreach (int speed in new[] { 38400, 115200, 9600, 57600 }) { // a USB cable speaks at one of these; Bluetooth does not care
            SerialPort s = null;
            try {
                s = new SerialPort(port, speed, Parity.None, 8, StopBits.One) { DtrEnable = true, RtsEnable = true, ReadTimeout = 5000, WriteTimeout = 5000 };
                s.Open();
                SerialPort line = s;
                var l = new Link(() => line.BytesToRead, line.ReadByte, b => line.Write(b, 0, b.Length), line.Close);
                if (Regex.IsMatch(l.Ask("ATZ", 2500), @"ELM|OBD|\d\.\d", RegexOptions.IgnoreCase)) return l;
                l.Dispose();
            } catch (Exception e) { last = e; if (s != null) try { s.Close(); } catch (Exception) { } if (!(e is TimeoutException) && e.Message != "silent") break; }
        }
        throw last;
    }

    /// The COM ports with names a person knows. For Bluetooth, Windows calls every port the same, so the name of the paired device is looked up by its address.
    public static object[] Ports() {
        var names = new Dictionary<string, string>(); var ports = new List<object>();
        var all = new List<KeyValuePair<string, string>>();
        using (var q = new ManagementObjectSearcher("SELECT Name, PNPDeviceID FROM Win32_PnPEntity WHERE Name LIKE '%(COM%' OR PNPDeviceID LIKE 'BTHENUM\\\\DEV_%'"))
        foreach (ManagementBaseObject o in q.Get()) using (o) {
            string name = o["Name"] as string ?? "", id = o["PNPDeviceID"] as string ?? "";
            Match dev = Regex.Match(id, @"^BTHENUM\\DEV_([0-9A-F]{12})", RegexOptions.IgnoreCase);
            if (dev.Success) names[dev.Groups[1].Value.ToUpperInvariant()] = name; else all.Add(new KeyValuePair<string, string>(name, id));
        }
        foreach (KeyValuePair<string, string> p in all) {
            Match com = Regex.Match(p.Key, @"\((COM[0-9]{1,3})\)"); if (!com.Success) continue;
            string port = com.Groups[1].Value, name = p.Key.Replace(com.Value, "").Trim(); bool cable = p.Value.StartsWith("USB", StringComparison.OrdinalIgnoreCase) || p.Value.StartsWith("FTDIBUS", StringComparison.OrdinalIgnoreCase);
            if (p.Value.StartsWith("BTHENUM", StringComparison.OrdinalIgnoreCase)) {
                Match who = Regex.Match(p.Value, @"&([0-9A-F]{12})_", RegexOptions.IgnoreCase);
                if (!who.Success || who.Groups[1].Value == "000000000000") continue; // a port that waits for others to call: not a reader
                string known; name = names.TryGetValue(who.Groups[1].Value.ToUpperInvariant(), out known) ? known : name;
            }
            ports.Add(new { name = name + " (" + port + ")", address = port, cable = cable });
        }
        return ports.ToArray();
    }
}

/// Keeps the AI keys, locked by Windows for this user on this laptop (DPAPI). The screens only ever see the last four letters.
static class Safe {
    static readonly byte[] Mix = Encoding.UTF8.GetBytes("Sayyarti ai-keys 1");
    static readonly object Turn = new object();
    static string Paper { get { return Path.Combine(Program.Folder, "keys.txt"); } }

    static Dictionary<string, string> All() {
        var d = new Dictionary<string, string>();
        if (File.Exists(Paper)) foreach (string l in File.ReadAllLines(Paper)) { int i = l.IndexOf('='); if (i > 0) d[l.Substring(0, i)] = l.Substring(i + 1); }
        return d;
    }

    public static void Put(string who, string key) {
        Ask.KeyPage(who);                                       // refuses an unknown name
        if (key != "" && !Ask.GoodKey(key)) throw new ArgumentException("key");
        lock (Turn) {
            Dictionary<string, string> d = All();
            if (key == "") d.Remove(who); else d[who] = Convert.ToBase64String(ProtectedData.Protect(Encoding.UTF8.GetBytes(key), Mix, DataProtectionScope.CurrentUser));
            File.WriteAllLines(Paper, d.Select(p => p.Key + "=" + p.Value).ToArray());
        }
    }

    public static string Get(string who) {
        try { string v; lock (Turn) return All().TryGetValue(who, out v) ? Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(v), Mix, DataProtectionScope.CurrentUser)) : ""; }
        catch (Exception) { return ""; }                        // a key that cannot be opened any more counts as no key
    }

    public static string State() {
        var d = new Dictionary<string, string>();
        foreach (string w in Ask.Who) { string k = Get(w); if (k.Length > 4) d[w] = "••••" + k.Substring(k.Length - 4); }
        return Program.Json.Serialize(d);
    }
}

/// Sends one question to OpenAI, Anthropic or Google with the user's own key. Only these three addresses exist here, and the key travels in a header, never in an address.
static class Ask {
    public static readonly string[] Who = { "chatgpt", "claude", "gemini" };
    const int Most = 3000000;

    static string Address(string who, string what, string model) {
        bool list = what == "models";
        if (!list && what != "chat") throw new ArgumentException("what");
        switch (who) {
            case "claude": return "https://api.anthropic.com/v1/" + (list ? "models?limit=100" : "messages");
            case "chatgpt": return "https://api.openai.com/v1/" + (list ? "models" : "responses");
            case "gemini":
                if (list) return "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200";
                if (!Regex.IsMatch(model, @"^[A-Za-z0-9._-]{1,80}\z")) throw new ArgumentException("model");
                return "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
            default: throw new ArgumentException("who");
        }
    }

    /// The page where each company hands out keys.
    public static string KeyPage(string who) {
        switch (who) {
            case "claude": return "https://platform.claude.com/keys/api-keys";
            case "chatgpt": return "https://platform.openai.com/api-keys";
            case "gemini": return "https://aistudio.google.com/api-keys";
            default: throw new ArgumentException("who");
        }
    }

    /// The company's own chat page, for the way without a key: the report is copied, and the driver pastes it there.
    public static string Site(string who) {
        switch (who) {
            case "claude": return "https://claude.ai/new";
            case "chatgpt": return "https://chatgpt.com/";
            case "gemini": return "https://gemini.google.com/app";
            default: throw new ArgumentException("who");
        }
    }

    public static bool GoodKey(string key) { return Regex.IsMatch(key ?? "", @"^[\x21-\x7E]{20,400}\z"); }

    public static string Send(string who, string what, string model, string body, string key) {
        var to = new Uri(Address(who, what, model));
        if (!GoodKey(key)) return Program.Json.Serialize(new { status = 401, body = "" });
        IWebProxy way = WebRequest.DefaultWebProxy;
        if (way == null || way.IsBypassed(to)) {                // the reader's Wi-Fi has no internet: find that out in seconds, not minutes
            IAsyncResult name = Dns.BeginGetHostAddresses(to.Host, null, null);
            if (!name.AsyncWaitHandle.WaitOne(7000)) throw new IOException("net");
            Dns.EndGetHostAddresses(name);
        }
        var q = (HttpWebRequest)WebRequest.Create(to);
        q.AllowAutoRedirect = false;                            // a key never follows a redirect to somewhere else
        q.Timeout = q.ReadWriteTimeout = 180000;                // the models think before they answer
        q.Accept = "application/json"; q.KeepAlive = false;
        if (who == "claude") { q.Headers["x-api-key"] = key; q.Headers["anthropic-version"] = "2026-10-21"; }
        else if (who == "chatgpt") q.Headers["Authorization"] = "Bearer " + key;
        else q.Headers["x-goog-api-key"] = key;
        try {
            if (what == "chat") {
                byte[] b = Encoding.UTF8.GetBytes(body);
                q.Method = "POST"; q.ContentType = "application/json; charset=utf-8"; q.ContentLength = b.Length;
                using (Stream o = q.GetRequestStream()) o.Write(b, 0, b.Length);
            }
            using (var r = (HttpWebResponse)q.GetResponse()) return Answer(r);
        } catch (WebException e) {
            var r = e.Response as HttpWebResponse; if (r == null) throw new IOException("net");
            using (r) return Answer(r);
        }
    }

    static string Answer(HttpWebResponse r) {
        using (Stream i = r.GetResponseStream()) {
            var o = new MemoryStream(); var b = new byte[16384];
            for (int n; (n = i.Read(b, 0, b.Length)) > 0; ) { o.Write(b, 0, n); if (o.Length > Most) throw new IOException("too long"); }
            return Program.Json.Serialize(new { status = (int)r.StatusCode, body = Encoding.UTF8.GetString(o.ToArray()) });
        }
    }
}

/// The small server behind the window. It listens on 127.0.0.1 only and answers nobody without today's password.
sealed class Server {
    static readonly Dictionary<string, string> Kinds = new Dictionary<string, string> { { ".html", "text/html; charset=utf-8" }, { ".css", "text/css; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".ttf", "font/ttf" }, { ".png", "image/png" }, { ".txt", "text/plain; charset=utf-8" } };
    readonly TcpListener door; readonly string pass, host; readonly object car = new object(); Link link;
    int windows; long left = Stopwatch.GetTimestamp(); bool seen;
    public string Url { get { return "http://" + host + "/?k=" + pass; } }

    public Server() {
        var b = new byte[24]; using (var r = RandomNumberGenerator.Create()) r.GetBytes(b);
        pass = BitConverter.ToString(b).Replace("-", "").ToLowerInvariant();
        for (int port = 47621; ; port++) {                      // always the same address if it is free, because the browser keeps the notebook of old checks under it
            try { door = new TcpListener(IPAddress.Loopback, port) { ExclusiveAddressUse = true }; door.Start(); host = "127.0.0.1:" + port; break; } catch (SocketException) { if (port > 47640) throw; }
        }
        new Thread(Loop) { IsBackground = true }.Start();
    }

    /// True once every window is gone for a few seconds, or if none ever came.
    public bool Done { get { return Volatile.Read(ref windows) == 0 && (Stopwatch.GetTimestamp() - Volatile.Read(ref left))/(double)Stopwatch.Frequency > (seen ? 5 : 150); } }

    void Loop() { while (true) { TcpClient c; try { c = door.AcceptTcpClient(); } catch (SocketException) { return; } new Thread(() => { try { using (c) { Serve(c); Finish(c); } } catch (Exception) { } }) { IsBackground = true }.Start(); } }

    /// Says goodbye properly: reads what the other side still sends for a moment, so that it receives the answer and not a broken line.
    static void Finish(TcpClient c) { c.Client.Shutdown(SocketShutdown.Send); c.ReceiveTimeout = 400; var b = new byte[8192]; for (int i = 0; i < 40 && c.GetStream().Read(b, 0, b.Length) > 0; i++) { } }

    void Serve(TcpClient c) {
        c.NoDelay = true; NetworkStream s = c.GetStream(); s.ReadTimeout = 10000; s.WriteTimeout = 30000;
        var head = new StringBuilder(); for (int q; !(head.Length > 3 && head[head.Length - 1] == '\n' && head[head.Length - 3] == '\n'); head.Append((char)q)) { q = s.ReadByte(); if (q < 0 || head.Length > 16000) return; }
        string[] lines = head.ToString().Split(new[] { "\r\n" }, StringSplitOptions.RemoveEmptyEntries), first = lines[0].Split(' '); if (first.Length < 2) return;
        var h = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase); foreach (string l in lines.Skip(1)) { int i = l.IndexOf(':'); if (i > 0) h[l.Substring(0, i)] = l.Substring(i + 1).Trim(); }
        Func<string, string> get = k => { string v; return h.TryGetValue(k, out v) ? v : ""; };
        if (get("Host") != host) { Say(s, 403, ".txt", "no"); return; } // a web page that points its own name at this laptop stops here
        string path = first[1], origin = get("Origin");
        if (first[0] == "GET" && path != "/alive") {
            int cut = path.IndexOf('?'); string name = (cut < 0 ? path : path.Substring(0, cut)).TrimStart('/');
            if (name == "") {
                if (!Same(cut < 0 ? "" : path.Substring(cut + 1), "k=" + pass)) { Say(s, 403, ".html", "<meta charset=utf-8><body dir=rtl style='font:20px sans-serif;padding:40px'>افتح البرنامج من ملفه."); return; }
                Say(s, 200, ".html", Encoding.UTF8.GetString(Program.Asset("index.html")).Replace("{{pass}}", pass).Replace("{{keys}}", WebUtility.HtmlEncode(Safe.State()))); return;
            }
            byte[] file = Program.Asset(name); if (file == null) Say(s, 404, ".txt", "no"); else Say(s, 200, Path.GetExtension(name), file); return;
        }
        if (!Same(get("X-Sayyarti"), pass) || (origin != "" && origin != "http://" + host)) { Say(s, 403, ".txt", "no"); return; }
        if (path == "/alive") {                                 // stays open as long as the window does
            Interlocked.Increment(ref windows); seen = true;
            try { s.ReadTimeout = Timeout.Infinite; while (s.ReadByte() >= 0) { } } finally { Volatile.Write(ref left, Stopwatch.GetTimestamp()); Interlocked.Decrement(ref windows); }
            return;
        }
        int size; if (first[0] != "POST" || path != "/do" || !int.TryParse(get("Content-Length"), out size) || size < 0 || size > 4000000) { Say(s, 404, ".txt", "no"); return; }
        var body = new byte[size]; for (int got = 0, n; got < size; got += n) if ((n = s.Read(body, got, size - got)) <= 0) return;
        bool ok = true; string text;
        try { text = Do(Program.Json.Deserialize<string[]>(Encoding.UTF8.GetString(body))); } catch (Exception e) { ok = false; text = e.Message; }
        Say(s, 200, ".js", Program.Json.Serialize(new { ok = ok, text = text }));
    }

    static bool Same(string a, string b) { int d = a.Length ^ b.Length; for (int i = 0; i < a.Length && i < b.Length; i++) d |= a[i] ^ b[i]; return d == 0; }

    static void Say(Stream s, int status, string kind, string text) { Say(s, status, kind, Encoding.UTF8.GetBytes(text)); }
    static void Say(Stream s, int status, string kind, byte[] b) {
        byte[] h = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + " x\r\nContent-Type: " + Kinds[kind] + "\r\nContent-Length: " + b.Length + "\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n" +
            "Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\r\n\r\n");
        s.Write(h, 0, h.Length); s.Write(b, 0, b.Length); s.Flush();
    }

    /* ---------- what the screens may ask for */
    string Do(string[] a) {
        switch (a[0]) {
            case "connectWifi": lock (car) { Drop(); link = Link.Wifi(a[1], int.Parse(a[2])); return ""; }
            case "connectSerial": lock (car) { Drop(); link = Link.Serial(a[1]); return ""; }
            case "paired": return Program.Json.Serialize(Link.Ports());
            case "ask": lock (car) { if (link == null) throw new IOException("closed"); return link.Ask(a[1], int.Parse(a[2])); }
            case "close": lock (car) Drop(); return "";
            case "aiState": return Safe.State();
            case "aiKey": Safe.Put(a[1], a[2]); return "";
            case "ai": return Ask.Send(a[1], a[2], a[3], a[4], Safe.Get(a[1]));
            case "aiPage": Program.Open(Ask.KeyPage(a[1])); return "";
            case "aiSite": Program.Open(Ask.Site(a[1])); return "";
            case "settings": Program.Open(a[1] == "wifi" ? "ms-settings:network-wifi" : "ms-settings:bluetooth"); return "";
            default: throw new ArgumentException("what");
        }
    }
    void Drop() { if (link != null) { link.Dispose(); link = null; } }
    public void End() { door.Stop(); if (Monitor.TryEnter(car, 1000)) Drop(); }
}

static class Program {
    public static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 20000000 };
    public static string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Sayyarti");

    public static byte[] Asset(string name) {
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("web/" + name)) { if (s == null) return null; var m = new MemoryStream(); s.CopyTo(m); return m.ToArray(); }
    }

    public static void Open(string what) { Process.Start(new ProcessStartInfo(what) { UseShellExecute = true }); }

    static string Browser() {
        foreach (string exe in new[] { "msedge.exe", "chrome.exe" })
            foreach (RegistryKey root in new[] { Registry.LocalMachine, Registry.CurrentUser })
                using (RegistryKey k = root.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exe)) { string p = k == null ? null : k.GetValue(null) as string; if (p != null && File.Exists(p.Trim('"'))) return p.Trim('"'); }
        return null;
    }

    static void Show(string url) {
        string b = Browser();
        if (b == null) { Open(url); return; }                   // no Edge and no Chrome: a normal tab of whatever browser there is
        Process.Start(new ProcessStartInfo(b, "--app=" + url + " --user-data-dir=\"" + Path.Combine(Folder, "window") + "\" --window-size=1200,860 --no-first-run --no-default-browser-check --disable-sync") { UseShellExecute = false }).Dispose();
    }

    [STAThread] static void Main(string[] args) {
        bool alone; string test = args.Length == 2 && args[0] == "--test" ? args[1] : null; // --test <file>: no window; writes the address into the file (test/pc.test.mjs)
        using (var one = new Mutex(true, @"Local\Sayyarti" + (test == null ? "" : ".test"), out alone))
        using (var bell = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\Sayyarti.show" + (test == null ? "" : ".test"))) {
            if (!alone) { bell.Set(); return; }                 // already open: that one shows its window again
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12; ServicePointManager.Expect100Continue = false; ServicePointManager.DefaultConnectionLimit = 6;
            try {
                if (test != null) Folder = Path.GetDirectoryName(Path.GetFullPath(test)); // a test never touches the real keys
                Directory.CreateDirectory(Folder); var server = new Server();
                if (test != null) File.WriteAllText(test, server.Url); else Show(server.Url);
                while (!server.Done) if (bell.WaitOne(500)) Show(server.Url);
                server.End();
            } catch (Exception e) { if (test == null) MessageBox.Show("ما قدر البرنامج يفتح.\n\n" + e.Message, "سيارتي بتحكي", MessageBoxButtons.OK, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button1, MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign); else File.WriteAllText(test, "ERROR " + e); }
        }
    }
}
