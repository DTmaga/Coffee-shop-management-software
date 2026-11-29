import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.resolve(root, '..', '.env');
if (process.loadEnvFile && (await import('node:fs')).existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const port = Number(process.env.PORT || 8080);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`Invalid PORT value: ${process.env.PORT}`);
  process.exitCode = 1;
} else if (process.platform !== 'win32') {
  console.error('The stop script currently supports Windows only.');
  process.exitCode = 1;
} else {
  const powershell = String.raw`
$port = ${port}
$listeners = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if (-not $listeners) { Write-Output "No server is listening on port $port."; exit 0 }
$stopped = $false
foreach ($listener in ($listeners | Sort-Object -Property OwningProcess -Unique)) {
  $processInfo = Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)" -ErrorAction SilentlyContinue
  if ($processInfo -and $processInfo.Name -eq 'node.exe' -and $processInfo.CommandLine -match 'src[\\/]server\.js') {
    Stop-Process -Id $processInfo.ProcessId -ErrorAction Stop
    Write-Output "Stopped Coffee Shop backend (PID $($processInfo.ProcessId), port $port)."
    $stopped = $true
  } else {
    Write-Output "Not stopping PID $($listener.OwningProcess): it was not identified as the Coffee Shop backend."
    exit 2
  }
}
if (-not $stopped) { Write-Output "No backend process found on port $port." }
`;
  try {
    const output = execFileSync('powershell.exe', ['-NoProfile', '-Command', powershell], { encoding: 'utf8' });
    process.stdout.write(output);
  } catch (error) {
    if (error.stdout) process.stdout.write(error.stdout);
    if (error.stderr) process.stderr.write(error.stderr);
    process.exitCode = error.status ?? 1;
  }
}
