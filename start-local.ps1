[CmdletBinding()]
param(
    [ValidateSet('backend', 'bff', 'rosco-mock', 'frontend')]
    [string]$Service,
    [string]$RepoRoot,
    [string]$PostgresHost = 'localhost',
    [ValidateRange(1, 65535)]
    [int]$PostgresPort = 5432,
    [string]$KeycloakHost = 'localhost',
    [ValidateRange(1, 65535)]
    [int]$KeycloakPort = 8080,
    [string]$NginxHost,
    [ValidateRange(1, 65535)]
    [int]$NginxPort = 443,
    [ValidateRange(1, 600)]
    [int]$ReadinessTimeoutSeconds = 60,
    [switch]$ValidateOnly
)

$ErrorActionPreference = 'Stop'

function Test-TcpPort {
    param(
        [Parameter(Mandatory)]
        [string]$HostName,
        [Parameter(Mandatory)]
        [int]$Port
    )

    $client = [System.Net.Sockets.TcpClient]::new()
    try {
        $result = $client.BeginConnect($HostName, $Port, $null, $null)
        if (-not $result.AsyncWaitHandle.WaitOne(1200)) {
            return $false
        }

        $client.EndConnect($result)
        return $true
    }
    catch {
        return $false
    }
    finally {
        $client.Dispose()
    }
}

function Get-CommandPath {
    param([Parameter(Mandatory)][string]$Name)

    $command = Get-Command $Name -ErrorAction SilentlyContinue
    if ($null -eq $command) {
        return $null
    }

    return $command.Source
}

if ($Service) {
    if (-not $RepoRoot) {
        throw 'El modo de servicio requiere la ruta raíz del repositorio.'
    }

    $logDirectory = Join-Path $RepoRoot 'logs\dev-start'
    New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
    $logPath = Join-Path $logDirectory "$Service.log"
    Add-Content -Path $logPath -Value "`r`n===== Inicio de $Service - $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ====="
    $host.UI.RawUI.WindowTitle = "DACS - $Service"
    Set-Location $RepoRoot

    try {
        switch ($Service) {
            'backend' {
                Set-Location (Join-Path $RepoRoot 'backend')
                $env:ROSCO_WORDS_API_URL = 'http://localhost:9002/api/palabra/lista'
                Write-Host "Iniciando Backend. Salida visible y log: $logPath"
                & mvn spring-boot:run 2>&1 | Tee-Object -FilePath $logPath -Append
            }
            'bff' {
                Set-Location (Join-Path $RepoRoot 'bff')
                Write-Host "Iniciando BFF. Salida visible y log: $logPath"
                & mvn spring-boot:run 2>&1 | Tee-Object -FilePath $logPath -Append
            }
            'rosco-mock' {
                Set-Location (Join-Path $RepoRoot 'mock\rosco-words')
                $python = Get-CommandPath 'py'
                if ($python) {
                    Write-Host "Iniciando mock Rosco con py -3. Log: $logPath"
                    & $python -3 server.py 2>&1 | Tee-Object -FilePath $logPath -Append
                }
                else {
                    $python = Get-CommandPath 'python'
                    if (-not $python) {
                        throw 'No se encontró el lanzador Python (py o python).'
                    }

                    Write-Host "Iniciando mock Rosco con python. Log: $logPath"
                    & $python server.py 2>&1 | Tee-Object -FilePath $logPath -Append
                }
            }
            'frontend' {
                Set-Location (Join-Path $RepoRoot 'frontend')
                Write-Host "Iniciando frontend en 0.0.0.0:4200 para permitir acceso desde Docker. Log: $logPath"
                & pnpm exec ng serve --host 0.0.0.0 --port 4200 2>&1 | Tee-Object -FilePath $logPath -Append
            }
        }

        $serviceExitCode = $LASTEXITCODE
        if ($null -eq $serviceExitCode) {
            $serviceExitCode = 0
        }

        if ($serviceExitCode -ne 0) {
            Write-Host "ERROR: $Service terminó con código $serviceExitCode. Revisa $logPath" -ForegroundColor Red
        }
        else {
            Write-Host "$Service terminó. Revisa el log para confirmar el resultado: $logPath" -ForegroundColor Yellow
        }
    }
    catch {
        $message = "ERROR de arranque ($Service): $($_.Exception.Message)"
        Write-Host $message -ForegroundColor Red
        Add-Content -Path $logPath -Value $message
    }

    exit 1
}

$root = if ($RepoRoot) { (Resolve-Path $RepoRoot).Path } else { $PSScriptRoot }
$logDirectory = Join-Path $root 'logs\dev-start'
New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
$launcherLogPath = Join-Path $logDirectory 'launcher.log'
Add-Content -Path $launcherLogPath -Value "`r`n===== Inicio del lanzador - $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ====="

$missingCommands = @()
foreach ($commandName in @('java', 'mvn', 'pnpm')) {
    if (-not (Get-CommandPath $commandName)) {
        $missingCommands += $commandName
    }
}
if (-not (Get-CommandPath 'py') -and -not (Get-CommandPath 'python')) {
    $missingCommands += 'py o python'
}

if ($missingCommands.Count -gt 0) {
    Write-Host "ERROR: faltan dependencias en PATH: $($missingCommands -join ', ')." -ForegroundColor Red
    exit 1
}

if (-not (Test-Path (Join-Path $root 'frontend\node_modules\@angular\cli\bin\ng.js'))) {
    Write-Host 'ERROR: faltan dependencias del frontend. Ejecuta pnpm install en frontend antes de iniciar.' -ForegroundColor Red
    exit 1
}

$requiredFiles = @(
    'backend\pom.xml',
    'bff\pom.xml',
    'mock\rosco-words\server.py',
    'frontend\package.json'
)
foreach ($relativePath in $requiredFiles) {
    if (-not (Test-Path (Join-Path $root $relativePath))) {
        Write-Host "ERROR: no se encontró el archivo requerido $relativePath en $root." -ForegroundColor Red
        exit 1
    }
}

Write-Host "Precondiciones de servicios externos (solo lectura) en ${root}:"
$missingDependencies = @()
foreach ($dependency in @(
    @{ Name = 'PostgreSQL'; Host = $PostgresHost; Port = $PostgresPort },
    @{ Name = 'Keycloak'; Host = $KeycloakHost; Port = $KeycloakPort }
)) {
    if (Test-TcpPort -HostName $dependency.Host -Port $dependency.Port) {
        $message = "OK: $($dependency.Name) responde en $($dependency.Host):$($dependency.Port)."
        Write-Host "  $message"
        Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
    }
    else {
        $message = "ERROR: no responde la dependencia obligatoria $($dependency.Name) en $($dependency.Host):$($dependency.Port). Iníciala manualmente antes de volver a ejecutar."
        Write-Host "  $message" -ForegroundColor Red
        Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
        $missingDependencies += $dependency.Name
    }
}

if ($missingDependencies.Count -gt 0) {
    $message = "ERROR: preflight bloqueado; falta(n) dependencia(s) obligatoria(s): $($missingDependencies -join ', '). No se abrirán terminales."
    Write-Host $message -ForegroundColor Red
    Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
    exit 1
}

if ($NginxHost) {
    if (Test-TcpPort -HostName $NginxHost -Port $NginxPort) {
        Write-Host "  OK: hay un servicio TCP en $NginxHost`:$NginxPort (sin comprobar ni controlar rutas Nginx)."
    }
    else {
        Write-Host "  AVISO: no se detecta Nginx/servicio TCP en $NginxHost`:$NginxPort. Comprueba tu configuración externa." -ForegroundColor Yellow
    }
}
else {
    Write-Host '  Nginx externo no comprobado: indica -NginxHost y, si aplica, -NginxPort. El lanzador no gestiona Nginx.'
}

if ($env:MS_CONECTOR_URL) {
    Write-Host '  MS_CONECTOR_URL está definida y será heredada por la terminal del BFF.'
}
else {
    Write-Host '  AVISO: BFF usa por defecto localhost:9002/conector, pero el mock Rosco ocupa el puerto 9002; configura MS_CONECTOR_URL para un conector accesible si necesitas esos endpoints.' -ForegroundColor Yellow
}

if ($ValidateOnly) {
    Write-Host 'Validación completada: no se inició ningún servicio.'
    exit 0
}

$powerShellPath = if ($PSVersionTable.PSEdition -eq 'Core') { (Get-Command pwsh).Source } else { (Get-Command powershell.exe).Source }
$services = @(
    @{ Name = 'backend'; Port = 9003 },
    @{ Name = 'bff'; Port = 9001 },
    @{ Name = 'rosco-mock'; Port = 9002 },
    @{ Name = 'frontend'; Port = 4200 }
)

$startedCount = 0
$launchedServices = @()
foreach ($item in $services) {
    if (Test-TcpPort -HostName 'localhost' -Port $item.Port) {
        $message = "ERROR: puerto $($item.Port) ($($item.Name)) ya está ocupado; no se abrirá un duplicado."
        Write-Host $message -ForegroundColor Red
        Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
        continue
    }

    $arguments = @(
        '-NoExit',
        '-ExecutionPolicy', 'Bypass',
        '-File', ('"{0}"' -f $PSCommandPath),
        '-Service', $item.Name,
        '-RepoRoot', ('"{0}"' -f $root)
    )
    try {
        $process = Start-Process -FilePath $powerShellPath -ArgumentList $arguments -WorkingDirectory $root -PassThru
        $startedCount++
        $launchedServices += [pscustomobject]@{
            Name = $item.Name
            Port = $item.Port
            ProcessId = $process.Id
            StartedAt = Get-Date
        }
        $message = "Terminal $($item.Name) abierta (PID $($process.Id)); puerto esperado $($item.Port). La terminal abierta aún no confirma que el servicio esté listo."
        Write-Host $message
        Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
    }
    catch {
        $message = "ERROR: no se pudo abrir la terminal de $($item.Name): $($_.Exception.Message)"
        Write-Host $message -ForegroundColor Red
        Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
    }
}

$pendingServices = @($launchedServices)
$readinessDeadline = (Get-Date).AddSeconds($ReadinessTimeoutSeconds)
while ($pendingServices.Count -gt 0 -and (Get-Date) -lt $readinessDeadline) {
    foreach ($launchedService in @($pendingServices)) {
        if (Test-TcpPort -HostName 'localhost' -Port $launchedService.Port) {
            $elapsedSeconds = [math]::Round(((Get-Date) - $launchedService.StartedAt).TotalSeconds, 1)
            $message = "LISTO (TCP): $($launchedService.Name) acepta conexiones en localhost:$($launchedService.Port) tras $elapsedSeconds s. Esto no sustituye un health check ni garantiza dependencias funcionales."
            Write-Host $message
            Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
            $pendingServices = @($pendingServices | Where-Object { $_.Name -ne $launchedService.Name })
        }
    }

    if ($pendingServices.Count -gt 0) {
        Start-Sleep -Seconds 1
    }
}

foreach ($timedOutService in $pendingServices) {
    $message = "TIMEOUT: no se detectó listener TCP para $($timedOutService.Name) en localhost:$($timedOutService.Port) dentro de $ReadinessTimeoutSeconds s. Revisa la terminal abierta y logs\dev-start\$($timedOutService.Name).log."
    Write-Host $message -ForegroundColor Red
    Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
}

Write-Host "Terminales abiertas: $startedCount de $($services.Count); listeners TCP detectados: $($launchedServices.Count - $pendingServices.Count). Logs individuales: $logDirectory"
Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Terminales abiertas: $startedCount de $($services.Count); listeners TCP detectados: $($launchedServices.Count - $pendingServices.Count)."

if ($startedCount -ne $services.Count -or $pendingServices.Count -gt 0) {
    Write-Host 'ERROR: inicio local incompleto. Revisa los avisos de puertos, las terminales y sus logs; no se declara listo ningún servicio sin listener TCP.' -ForegroundColor Red
    Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] ERROR: inicio local incompleto."
    exit 1
}

Write-Host 'Los cuatro puertos locales aceptan conexiones TCP. Esto confirma listener de red, no salud HTTP ni integración completa.'
Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Los cuatro puertos locales aceptan conexiones TCP."
exit 0
