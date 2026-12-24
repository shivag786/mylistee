// Listee Print: takes slips from the Listee website open in this computer's
// browser and hands them to a Windows printer as they are (raw ESC/POS), so
// bills and KOTs print with no print window, exactly as long as they need.
//
// It listens on this computer only (127.0.0.1) and answers only pages of
// listee.org. Built with the compiler that comes with Windows: see build.ps1.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Printing;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Listee Print")]
[assembly: AssemblyProduct("Listee Print")]
[assembly: AssemblyCompany("Listee")]
[assembly: AssemblyDescription("Prints Listee bills and KOTs straight to the receipt printer")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class App
{
    public const string Name = "Listee Print";
    public const string Version = "1.0.0";
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    const string UninstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\ListeePrint";
    const string QuitEvent = @"Local\ListeePrintQuit";
    const string OneOnly = @"Local\ListeePrintRunning";

    static readonly string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ListeePrint");
    static readonly string Installed = Path.Combine(Folder, "ListeePrint.exe");
    static readonly string Shortcut = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Listee Print.lnk");

    [STAThread]
    static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        bool dev = false, quiet = false, uninstall = false;
        string outFile = null;
        foreach (string a in args)
        {
            if (a == "--dev") dev = true;
            else if (a == "--quiet") quiet = true;
            else if (a == "--uninstall") uninstall = true;
            else if (a.StartsWith("--out=")) outFile = a.Substring(6);
        }
        try
        {
            if (uninstall) { Uninstall(quiet); return; }
            string me = Application.ExecutablePath;
            if (!dev && !string.Equals(me, Installed, StringComparison.OrdinalIgnoreCase)) { Install(me, quiet); return; }
            Run(dev, dev ? outFile : null);
        }
        catch (Exception e)
        {
            if (!quiet) MessageBox.Show(e.Message, Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Environment.ExitCode = 1;
        }
    }

    static void Run(bool dev, string outFile)
    {
        bool first;
        using (Mutex one = new Mutex(true, OneOnly, out first))
        {
            if (!first) return; // Already running.
            using (EventWaitHandle quit = new EventWaitHandle(false, EventResetMode.AutoReset, QuitEvent))
            using (NotifyIcon tray = new NotifyIcon())
            {
                Server server = new Server(dev, outFile);
                server.Start();
                ContextMenuStrip menu = new ContextMenuStrip();
                menu.Items.Add("Printer settings", null, delegate { OpenSettings(); });
                menu.Items.Add("Remove Listee Print", null, delegate { if (Sure()) { Uninstall(true); Application.Exit(); } });
                menu.Items.Add("Quit", null, delegate { Application.Exit(); });
                tray.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                tray.Text = Name + " is ready";
                tray.ContextMenuStrip = menu;
                tray.DoubleClick += delegate { OpenSettings(); };
                tray.Visible = true;
                // A newer copy being installed, or the uninstaller, asks this one to leave.
                Thread wait = new Thread(delegate() { quit.WaitOne(); Application.Exit(); });
                wait.IsBackground = true;
                wait.Start();
                Application.Run();
                tray.Visible = false;
            }
        }
    }

    static void OpenSettings() { Process.Start("https://listee.org/business/printer"); }

    static bool Sure()
    {
        return MessageBox.Show("Remove Listee Print from this computer? Bills will need the print window again.", Name, MessageBoxButtons.YesNo) == DialogResult.Yes;
    }

    /// Copies itself to the user's own folder (no admin rights) and starts with Windows.
    static void Install(string me, bool quiet)
    {
        StopRunning();
        Directory.CreateDirectory(Folder);
        CopyOver(me);
        using (RegistryKey run = Registry.CurrentUser.CreateSubKey(RunKey)) run.SetValue("ListeePrint", "\"" + Installed + "\"");
        // Listed in Windows Settings -> Apps, to remove it from there.
        using (RegistryKey un = Registry.CurrentUser.CreateSubKey(UninstallKey))
        {
            un.SetValue("DisplayName", Name);
            un.SetValue("DisplayVersion", Version);
            un.SetValue("Publisher", "Listee");
            un.SetValue("DisplayIcon", Installed);
            un.SetValue("UninstallString", "\"" + Installed + "\" --uninstall");
            un.SetValue("NoModify", 1);
            un.SetValue("NoRepair", 1);
        }
        MakeShortcut();
        ProcessStartInfo start = new ProcessStartInfo(Installed);
        start.UseShellExecute = false;
        Process.Start(start);
        if (!quiet) MessageBox.Show("Listee Print is ready. Go back to Listee: your printer shows there now.", Name, MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    /// The old copy may take a moment to let go of its file.
    static void CopyOver(string me)
    {
        for (int i = 0; ; i++)
        {
            try { File.Copy(me, Installed, true); return; }
            catch (IOException) { if (i >= 20) throw; Thread.Sleep(250); }
            catch (UnauthorizedAccessException) { if (i >= 20) throw; Thread.Sleep(250); }
        }
    }

    static void MakeShortcut()
    {
        try
        {
            Type t = Type.GetTypeFromProgID("WScript.Shell");
            object shell = Activator.CreateInstance(t);
            object link = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { Shortcut });
            link.GetType().InvokeMember("TargetPath", BindingFlags.SetProperty, null, link, new object[] { Installed });
            link.GetType().InvokeMember("Save", BindingFlags.InvokeMethod, null, link, null);
        }
        catch (Exception) { /* Only a convenience: it starts with Windows anyway. */ }
    }

    static void StopRunning()
    {
        EventWaitHandle quit;
        if (EventWaitHandle.TryOpenExisting(QuitEvent, out quit)) using (quit) quit.Set();
    }

    static void Uninstall(bool quiet)
    {
        if (!quiet && !Sure()) return;
        StopRunning();
        using (RegistryKey run = Registry.CurrentUser.CreateSubKey(RunKey)) run.DeleteValue("ListeePrint", false);
        Registry.CurrentUser.DeleteSubKeyTree(UninstallKey, false);
        if (File.Exists(Shortcut)) File.Delete(Shortcut);
        // A program cannot delete its own file while it runs: wait a moment, then remove
        // just the file and its folder (only if nothing else is in it).
        if (File.Exists(Installed))
        {
            ProcessStartInfo del = new ProcessStartInfo("cmd.exe", "/c ping -n 4 127.0.0.1 >nul & del /q \"" + Installed + "\" & rmdir \"" + Folder + "\"");
            del.CreateNoWindow = true;
            del.UseShellExecute = false;
            Process.Start(del);
        }
    }
}

/// A very small web server for the browser on this computer.
class Server
{
    public const int Port = 18632; // Same as LISTEE_PRINT_URL in the website's listeePrint.ts.
    const int MaxBody = 8 * 1024 * 1024;
    const int MaxHead = 16 * 1024;

    readonly bool dev;
    readonly string outFile;
    readonly object printing = new object();

    public Server(bool dev, string outFile) { this.dev = dev; this.outFile = outFile; }

    public void Start()
    {
        TcpListener listener = new TcpListener(IPAddress.Loopback, Port);
        listener.Start();
        Thread t = new Thread(delegate()
        {
            while (true)
            {
                TcpClient client = listener.AcceptTcpClient();
                ThreadPool.QueueUserWorkItem(delegate { Serve(client); });
            }
        });
        t.IsBackground = true;
        t.Start();
        // So the first page that asks gets the printers at once.
        ThreadPool.QueueUserWorkItem(delegate { try { Printers.All(); } catch (Exception) { } });
    }

    bool Allowed(string origin)
    {
        if (origin == "https://listee.org" || origin == "https://www.listee.org") return true;
        return dev && origin == "http://localhost:5173";
    }

    void Serve(TcpClient client)
    {
        using (client)
        {
            try
            {
                client.ReceiveTimeout = client.SendTimeout = 15000;
                NetworkStream s = client.GetStream();
                string head = ReadHead(s);
                if (head == null) return;
                string[] lines = head.Split(new[] { "\r\n" }, StringSplitOptions.None);
                string[] request = lines[0].Split(' ');
                if (request.Length < 2) return;
                Dictionary<string, string> h = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                for (int i = 1; i < lines.Length; i++)
                {
                    int c = lines[i].IndexOf(':');
                    if (c > 0) h[lines[i].Substring(0, c).Trim()] = lines[i].Substring(c + 1).Trim();
                }
                string origin, host;
                h.TryGetValue("Origin", out origin);
                h.TryGetValue("Host", out host);
                // Only this address (not a site pointed at this computer), only Listee's pages.
                if (host != "127.0.0.1:" + Port || !Allowed(origin)) { Reply(s, 403, null, Json.Error("Only Listee can use this.")); return; }

                string path = request[1], query = "";
                int q = path.IndexOf('?');
                if (q >= 0) { query = path.Substring(q + 1); path = path.Substring(0, q); }

                if (request[0] == "OPTIONS") { Reply(s, 204, origin, ""); return; }
                if (request[0] == "GET" && path == "/status") { Reply(s, 200, origin, Status()); return; }
                if (request[0] == "POST" && path == "/print")
                {
                    string len;
                    int n;
                    if (!h.TryGetValue("Content-Length", out len) || !int.TryParse(len, NumberStyles.None, CultureInfo.InvariantCulture, out n) || n < 1 || n > MaxBody)
                    {
                        Reply(s, 400, origin, Json.Error("Nothing to print."));
                        return;
                    }
                    byte[] body = new byte[n];
                    for (int got = 0; got < n; )
                    {
                        int r = s.Read(body, got, n - got);
                        if (r <= 0) return;
                        got += r;
                    }
                    string printer = query.StartsWith("printer=") ? Uri.UnescapeDataString(query.Substring(8)) : "";
                    string problem;
                    lock (printing) problem = Printers.Print(printer, body, outFile);
                    if (problem == null) Reply(s, 200, origin, "{\"ok\":true}");
                    else Reply(s, 409, origin, Json.Error(problem));
                    return;
                }
                Reply(s, 404, origin, Json.Error("Not found."));
            }
            catch (IOException) { /* The page went away. */ }
            catch (SocketException) { }
            catch (Exception e)
            {
                try { Reply(client.GetStream(), 500, null, Json.Error(e.Message)); } catch (Exception) { }
            }
        }
    }

    static string ReadHead(NetworkStream s)
    {
        List<byte> b = new List<byte>(512);
        while (b.Count < MaxHead)
        {
            int c = s.ReadByte();
            if (c < 0) return null;
            b.Add((byte)c);
            int n = b.Count;
            if (n >= 4 && b[n - 1] == 10 && b[n - 2] == 13 && b[n - 3] == 10 && b[n - 4] == 13)
                return Encoding.ASCII.GetString(b.ToArray(), 0, n - 4);
        }
        return null;
    }

    static void Reply(NetworkStream s, int code, string origin, string json)
    {
        byte[] body = Encoding.UTF8.GetBytes(json);
        StringBuilder h = new StringBuilder();
        h.Append("HTTP/1.1 ").Append(code).Append(code < 300 ? " OK" : " Error").Append("\r\n");
        if (origin != null)
        {
            h.Append("Access-Control-Allow-Origin: ").Append(origin).Append("\r\n");
            h.Append("Access-Control-Allow-Methods: GET, POST\r\nAccess-Control-Allow-Headers: Content-Type\r\n");
            h.Append("Access-Control-Allow-Private-Network: true\r\nAccess-Control-Max-Age: 600\r\n");
        }
        h.Append("Vary: Origin\r\nCache-Control: no-store\r\nContent-Type: application/json; charset=utf-8\r\n");
        if (code != 204) h.Append("Content-Length: ").Append(body.Length).Append("\r\n");
        h.Append("Connection: close\r\n\r\n");
        byte[] head = Encoding.ASCII.GetBytes(h.ToString());
        s.Write(head, 0, head.Length);
        if (code != 204) s.Write(body, 0, body.Length);
        s.Flush();
    }

    static string Status()
    {
        StringBuilder b = new StringBuilder("{\"app\":\"listee-print\",\"version\":" + Json.Text(App.Version) + ",\"printers\":[");
        bool first = true;
        foreach (PrinterRow p in Printers.All())
        {
            if (!first) b.Append(',');
            first = false;
            b.Append("{\"name\":").Append(Json.Text(p.Name));
            b.Append(",\"isDefault\":").Append(p.IsDefault ? "true" : "false");
            b.Append(",\"problem\":").Append(p.Problem == null ? "null" : Json.Text(p.Problem));
            b.Append(",\"paperMm\":").Append(p.PaperMm == 0 ? "null" : p.PaperMm.ToString(CultureInfo.InvariantCulture));
            b.Append('}');
        }
        return b.Append("]}").ToString();
    }
}

static class Json
{
    public static string Text(string s)
    {
        StringBuilder b = new StringBuilder("\"");
        foreach (char c in s)
        {
            if (c == '"' || c == '\\') b.Append('\\').Append(c);
            else if (c < 32) b.Append("\\u").Append(((int)c).ToString("x4"));
            else b.Append(c);
        }
        return b.Append('"').ToString();
    }

    public static string Error(string message) { return "{\"error\":" + Text(message) + "}"; }
}

class PrinterRow
{
    public string Name;
    public bool IsDefault;
    /// Why it cannot print now, or null.
    public string Problem;
    /// The roll width chosen in Windows, in mm; 0 when unknown.
    public int PaperMm;
}

static class Printers
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct PRINTER_INFO_2
    {
        public string pServerName, pPrinterName, pShareName, pPortName, pDriverName, pComment, pLocation;
        public IntPtr pDevMode;
        public string pSepFile, pPrintProcessor, pDatatype, pParameters;
        public IntPtr pSecurityDescriptor;
        public uint Attributes, Priority, DefaultPriority, StartTime, UntilTime, Status, cJobs, AveragePPM;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    class DOC_INFO_1 { public string pDocName, pOutputFile, pDatatype; }

    [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool EnumPrinters(uint flags, string name, uint level, IntPtr buf, int size, out int needed, out int count);
    [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool OpenPrinter(string name, out IntPtr h, IntPtr defaults);
    [DllImport("winspool.drv", SetLastError = true)]
    static extern bool ClosePrinter(IntPtr h);
    [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool GetPrinterDriver(IntPtr h, string env, uint level, IntPtr buf, int size, out int needed);
    [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern int StartDocPrinter(IntPtr h, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOC_INFO_1 doc);
    [DllImport("winspool.drv", SetLastError = true)]
    static extern bool EndDocPrinter(IntPtr h);
    [DllImport("winspool.drv", SetLastError = true)]
    static extern bool StartPagePrinter(IntPtr h);
    [DllImport("winspool.drv", SetLastError = true)]
    static extern bool EndPagePrinter(IntPtr h);
    [DllImport("winspool.drv", SetLastError = true)]
    static extern bool WritePrinter(IntPtr h, byte[] data, int len, out int written);

    const uint Local = 2, Connections = 4, WorkOffline = 0x400;

    public static List<PrinterRow> All()
    {
        List<PrinterRow> rows = new List<PrinterRow>();
        string main = new PrinterSettings().PrinterName;
        foreach (PRINTER_INFO_2 p in Raw())
        {
            if (Virtual(p)) continue;
            PrinterRow r = new PrinterRow();
            r.Name = p.pPrinterName;
            r.IsDefault = p.pPrinterName == main;
            r.Problem = Problem(p);
            r.PaperMm = PaperMm(p.pPrinterName);
            rows.Add(r);
        }
        return rows;
    }

    static List<PRINTER_INFO_2> Raw()
    {
        List<PRINTER_INFO_2> list = new List<PRINTER_INFO_2>();
        int need, count;
        EnumPrinters(Local | Connections, null, 2, IntPtr.Zero, 0, out need, out count);
        if (need == 0) return list;
        IntPtr buf = Marshal.AllocHGlobal(need);
        try
        {
            if (!EnumPrinters(Local | Connections, null, 2, buf, need, out need, out count)) return list;
            int size = Marshal.SizeOf(typeof(PRINTER_INFO_2));
            for (int i = 0; i < count; i++)
                list.Add((PRINTER_INFO_2)Marshal.PtrToStructure(new IntPtr(buf.ToInt64() + (long)i * size), typeof(PRINTER_INFO_2)));
        }
        finally { Marshal.FreeHGlobal(buf); }
        return list;
    }

    /// PDF, OneNote, fax: not paper.
    static bool Virtual(PRINTER_INFO_2 p)
    {
        string port = (p.pPortName ?? "").ToLowerInvariant();
        return port.StartsWith("portprompt:") || port.StartsWith("nul:") || port.StartsWith("file:") || port.StartsWith("shrfax:") || port.StartsWith("xpsport:");
    }

    static string Problem(PRINTER_INFO_2 p)
    {
        if ((p.Attributes & WorkOffline) != 0 || (p.Status & 0x80) != 0) return "It is off or unplugged.";
        if ((p.Status & 0x10) != 0) return "It is out of paper.";
        if ((p.Status & 0x8) != 0) return "Paper is stuck in it.";
        if ((p.Status & 0x400000) != 0) return "Its cover is open.";
        if ((p.Status & 0x1) != 0) return "It is paused in Windows.";
        return null;
    }

    static readonly Dictionary<string, KeyValuePair<int, DateTime>> papers = new Dictionary<string, KeyValuePair<int, DateTime>>();

    /// Asking a network printer's driver can take seconds: kept for five minutes.
    static int PaperMm(string name)
    {
        lock (papers)
        {
            KeyValuePair<int, DateTime> had;
            if (papers.TryGetValue(name, out had) && DateTime.UtcNow - had.Value < TimeSpan.FromMinutes(5)) return had.Key;
            int mm = AskPaperMm(name);
            papers[name] = new KeyValuePair<int, DateTime>(mm, DateTime.UtcNow);
            return mm;
        }
    }

    static int AskPaperMm(string name)
    {
        try
        {
            PrinterSettings s = new PrinterSettings();
            s.PrinterName = name;
            return (int)Math.Round(s.DefaultPageSettings.PaperSize.Width * 0.254);
        }
        catch (Exception) { return 0; }
    }

    /// Sends the bytes to the printer untouched. Returns the problem, or null when sent.
    public static string Print(string name, byte[] data, string outFile)
    {
        bool found = false;
        foreach (PRINTER_INFO_2 p in Raw())
        {
            if (p.pPrinterName != name || (outFile == null && Virtual(p))) continue;
            found = true;
            // Else Windows would keep the bill and print it hours later.
            string problem = Problem(p);
            if (problem != null) return "Printer \u201c" + name + "\u201d cannot print. " + problem;
        }
        if (!found) return "Printer \u201c" + name + "\u201d is not on this computer any more. Pick it again in Printer settings.";

        IntPtr h;
        if (!OpenPrinter(name, out h, IntPtr.Zero)) return Failed(name);
        try
        {
            DOC_INFO_1 doc = new DOC_INFO_1();
            doc.pDocName = "Listee slip";
            doc.pOutputFile = outFile;
            // Newer (v4) drivers take untouched data under another name.
            doc.pDatatype = DriverVersion(h) >= 4 ? "XPS_PASS" : "RAW";
            if (StartDocPrinter(h, 1, doc) == 0) return Failed(name);
            bool ok = StartPagePrinter(h);
            int written = 0;
            ok = ok && WritePrinter(h, data, data.Length, out written) && written == data.Length;
            string why = ok ? null : Failed(name);
            EndPagePrinter(h);
            EndDocPrinter(h);
            return why;
        }
        finally { ClosePrinter(h); }
    }

    static int DriverVersion(IntPtr h)
    {
        int need;
        GetPrinterDriver(h, null, 2, IntPtr.Zero, 0, out need);
        if (need == 0) return 3;
        IntPtr buf = Marshal.AllocHGlobal(need);
        try { return GetPrinterDriver(h, null, 2, buf, need, out need) ? Marshal.ReadInt32(buf) : 3; }
        finally { Marshal.FreeHGlobal(buf); }
    }

    static string Failed(string name)
    {
        return "Printer \u201c" + name + "\u201d did not take the slip: " + new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error()).Message;
    }
}
