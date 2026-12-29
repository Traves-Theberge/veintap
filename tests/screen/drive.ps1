# drive.ps1 PROGRAM X Y MODE: opens PROGRAM, starts picking, points at X,Y of its window, clicks, and photographs the screen.
param([string]$Program, [int]$X, [int]$Y, [string]$Mode = "window", [string]$Out = "shots")
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class U {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Rr, B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
}
"@
New-Item -ItemType Directory -Force $Out | Out-Null
function Save-Screen($name) { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($i); $g.CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save("$PWD\$Out\$name.png"); $g.Dispose(); $i.Dispose() }
Set-Clipboard "nothing yet"
$before = (Get-Process | Where-Object MainWindowHandle -ne 0).Id
if ($Mode -eq "terminal") { $p = Start-Process conhost.exe -ArgumentList $Program -PassThru } else { $p = Start-Process $Program -PassThru -RedirectStandardError "$Out\stderr.txt" }
Start-Sleep 6
$p.Refresh(); "exited: $($p.HasExited) $(if ($p.HasExited) { $p.ExitCode })"
$name = [IO.Path]::GetFileNameWithoutExtension($Program)
$h = (Get-Process $name | Where-Object MainWindowHandle -ne 0 | Select-Object -First 1).MainWindowHandle
if (!$h) { "no window"; Get-Content "$Out\stderr.txt" -ErrorAction SilentlyContinue; exit 1 }
Get-Process | Where-Object MainWindowHandle -ne 0 | ForEach-Object { "$($_.ProcessName) '$($_.MainWindowTitle)' $($_.MainWindowHandle)" }
$r = New-Object U+R; [void][U]::GetWindowRect($h, [ref]$r); "window $($r.L),$($r.T) - $($r.Rr),$($r.B)"
"foreground: $([U]::SetForegroundWindow($h)) $([U]::GetForegroundWindow() -eq $h)"
$px = $r.L + $X; $py = $r.T + $Y
[void][U]::SetCursorPos($px, $py); Start-Sleep -Milliseconds 300
Save-Screen "before"
$key = if ($Mode -eq "terminal") { 0x47 } else { 0x43 }
$times = if ($Mode -eq "terminal") { 1 } else { 30 }
[U]::keybd_event(0x11, 0x1D, 0, [UIntPtr]::Zero)
for ($i = 0; $i -lt $times; $i++) { [U]::keybd_event($key, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 50 }
[U]::keybd_event($key, 0, 2, [UIntPtr]::Zero); [U]::keybd_event(0x11, 0x1D, 2, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 800
[void][U]::SetCursorPos($px + 3, $py); Start-Sleep -Milliseconds 100; [U]::mouse_event(1, 1, 0, 0, [UIntPtr]::Zero); Start-Sleep 1
Save-Screen "picking"
[U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60; [U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 700
Save-Screen "copied"
"copied:"; Get-Clipboard -Raw
if (!$p.HasExited) { Stop-Process $p.Id }
if (Test-Path "$Out\stderr.txt") { Get-Content "$Out\stderr.txt" | Select-Object -First 20 }
