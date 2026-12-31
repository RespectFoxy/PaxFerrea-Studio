using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Disinstalla Pax Ferrea Studio")]
[assembly: AssemblyCompany("RespectFoxy & AntiGravity")]
[assembly: AssemblyProduct("Pax Ferrea Studio")]
[assembly: AssemblyVersion("1.0.0.0")]

namespace PaxFerreaUninstaller
{
    internal static class Program
    {
        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            DialogResult dr = MessageBox.Show(
                "Vuoi disinstallare Pax Ferrea Studio da questo computer?\n\n" +
                "I file delle tue mod e le preferenze personali verranno conservati.",
                "Disinstalla Pax Ferrea Studio",
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Question);

            if (dr != DialogResult.Yes) return;

            string appDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            try
            {
                string desk = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Pax Ferrea Studio.lnk");
                if (File.Exists(desk)) File.Delete(desk);
                string sm = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Pax Ferrea Studio");
                if (Directory.Exists(sm)) Directory.Delete(sm, true);
                Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\PaxFerreaStudio", false);
            }
            catch { }

            string cmd = string.Format("/C timeout /t 2 /nobreak >nul & rmdir /s /q \"{0}\"", appDir);
            Process.Start(new ProcessStartInfo("cmd.exe", cmd) { CreateNoWindow = true, UseShellExecute = false });
            MessageBox.Show("Pax Ferrea Studio è stato disinstallato.", "Disinstallazione completata", MessageBoxButtons.OK, MessageBoxIcon.Information);
        }
    }
}
