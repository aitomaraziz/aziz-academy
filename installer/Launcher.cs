using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows.Forms;

namespace AzizAcademyLauncher
{
    static class Program
    {
        private static Process backendProcess;
        private static NotifyIcon trayIcon;

        [STAThread]
        static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            string appDir = AppDomain.CurrentDomain.BaseDirectory;
            string dataDir = Path.Combine(appDir, "data");
            Directory.CreateDirectory(dataDir);

            // Look for the server EXE (pkg-compiled or node-based)
            string serverExe = Path.Combine(appDir, "AzizAcademyServer.exe");
            string serverJs = Path.Combine(appDir, "backend", "src", "server.js");
            string nodeExe = FindNode();

            trayIcon = new NotifyIcon();
            trayIcon.Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            trayIcon.Text = "أكاديمية عزيز الذكية";
            trayIcon.Visible = true;

            ContextMenuStrip contextMenu = new ContextMenuStrip();
            contextMenu.Items.Add("فتح التطبيق", null, (s, e) => OpenBrowser());
            contextMenu.Items.Add("-");
            contextMenu.Items.Add("إيقاف الخادم", null, (s, e) => StopBackend());
            contextMenu.Items.Add("خروج", null, (s, e) => ExitApplication());
            trayIcon.ContextMenuStrip = contextMenu;
            trayIcon.DoubleClick += (s, e) => OpenBrowser();

            bool started = false;

            // Try 1: pkg-compiled standalone EXE
            if (File.Exists(serverExe))
            {
                started = StartProcess(serverExe, appDir, dataDir);
            }
            // Try 2: Node.js + server.js
            else if (File.Exists(serverJs) && nodeExe != null)
            {
                started = StartNodeJs(nodeExe, serverJs, Path.GetDirectoryName(serverJs), dataDir);
            }

            if (started)
            {
                trayIcon.ShowBalloonTip(3000, "أكاديمية عزيز الذكية", "تم تشغيل الخادم بنجاح", ToolTipIcon.Info);
                Thread.Sleep(2000);
                OpenBrowser();
            }
            else
            {
                string msg = "لم يتم العثور على ملفات البرنامج.";
                if (nodeExe == null && !File.Exists(serverExe))
                    msg = "لم يتم العثور على Node.js ولا ملفات الخادم.";
                MessageBox.Show(msg, "خطأ", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }

            Application.Run();
        }

        static string FindNode()
        {
            string[] paths = {
                @"C:\Program Files\nodejs\node.exe",
                @"C:\Program Files (x86)\nodejs\node.exe",
                Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "node", "node.exe"),
            };
            foreach (string p in paths)
                if (File.Exists(p)) return p;

            try
            {
                var psi = new ProcessStartInfo("where", "node")
                {
                    UseShellExecute = false,
                    RedirectStandardOutput = true,
                    CreateNoWindow = true
                };
                var proc = Process.Start(psi);
                string output = proc.StandardOutput.ReadLine();
                proc.WaitForExit();
                if (proc.ExitCode == 0 && File.Exists(output))
                    return output;
            }
            catch { }

            return null;
        }

        static bool StartProcess(string exePath, string appDir, string dataDir)
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = exePath;
                psi.WorkingDirectory = appDir;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                psi.EnvironmentVariables["PORT"] = "5000";
                psi.EnvironmentVariables["DB_PATH"] = Path.Combine(dataDir, "aziz_academy.db");

                backendProcess = new Process();
                backendProcess.StartInfo = psi;
                backendProcess.OutputDataReceived += (s, e) => Console.WriteLine(e.Data);
                backendProcess.ErrorDataReceived += (s, e) => Console.WriteLine(e.Data);
                backendProcess.Start();
                backendProcess.BeginOutputReadLine();
                backendProcess.BeginErrorReadLine();
                return true;
            }
            catch { return false; }
        }

        static bool StartNodeJs(string nodeExe, string serverJs, string backendDir, string dataDir)
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = nodeExe;
                psi.Arguments = "\"" + serverJs + "\"";
                psi.WorkingDirectory = backendDir;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                psi.EnvironmentVariables["PORT"] = "5000";
                psi.EnvironmentVariables["DB_PATH"] = Path.Combine(dataDir, "aziz_academy.db");

                backendProcess = new Process();
                backendProcess.StartInfo = psi;
                backendProcess.OutputDataReceived += (s, e) => Console.WriteLine(e.Data);
                backendProcess.ErrorDataReceived += (s, e) => Console.WriteLine(e.Data);
                backendProcess.Start();
                backendProcess.BeginOutputReadLine();
                backendProcess.BeginErrorReadLine();
                return true;
            }
            catch { return false; }
        }

        static void OpenBrowser()
        {
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = "http://localhost:5000",
                    UseShellExecute = true
                });
            }
            catch { }
        }

        static void StopBackend()
        {
            if (backendProcess != null && !backendProcess.HasExited)
            {
                backendProcess.Kill();
                backendProcess.WaitForExit(5000);
                backendProcess = null;
            }
        }

        static void ExitApplication()
        {
            StopBackend();
            trayIcon.Visible = false;
            Application.Exit();
        }
    }
}
