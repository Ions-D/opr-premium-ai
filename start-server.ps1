param(
    [int]$Port = 8790
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

$MimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".mjs"  = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".gif"  = "image/gif"
    ".ico"  = "image/x-icon"
    ".pdf"  = "application/pdf"
    ".woff2"= "font/woff2"
    ".txt"  = "text/plain; charset=utf-8"
}

$Endpoint = New-Object System.Net.IPEndPoint([System.Net.IPAddress]::Loopback, $Port)
$Server = New-Object System.Net.Sockets.TcpListener($Endpoint)
$Server.Start()

Write-Host "OPR PREMIUM AI sedang berjalan di http://127.0.0.1:$Port/"
Write-Host "Tekan Ctrl+C untuk hentikan pelayan."

try {
    while ($true) {
        $Client = $Server.AcceptTcpClient()
        try {
            $Client.ReceiveTimeout = 5000
            $Client.SendTimeout = 10000
            $Stream = $Client.GetStream()
            $Reader = New-Object System.IO.StreamReader($Stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
            $RequestLine = $Reader.ReadLine()
            if ([string]::IsNullOrWhiteSpace($RequestLine)) {
                $Client.Close()
                continue
            }

            while ($true) {
                $Hdr = $Reader.ReadLine()
                if ([string]::IsNullOrEmpty($Hdr)) { break }
            }

            $Parts = $RequestLine.Split(" ")
            $Method = if ($Parts.Length -ge 1) { $Parts[0].ToUpperInvariant() } else { "GET" }
            $RawTarget = if ($Parts.Length -ge 2) { $Parts[1] } else { "/" }
            $PathOnly = ($RawTarget -split "\?")[0]
            $Decoded = [System.Uri]::UnescapeDataString($PathOnly).TrimStart("/")
            if ([string]::IsNullOrWhiteSpace($Decoded)) { $Decoded = "index.html" }

            $SafeRel = $Decoded -replace "/", "\"
            $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $SafeRel))

            if (-not $FullPath.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase)) {
                $Body = [System.Text.Encoding]::UTF8.GetBytes("403 Forbidden")
                $Header = "HTTP/1.1 403 Forbidden`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: $($Body.Length)`r`nConnection: close`r`n`r`n"
                $HBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
                $Stream.Write($HBytes, 0, $HBytes.Length)
                if ($Method -ne "HEAD") { $Stream.Write($Body, 0, $Body.Length) }
            } elseif ((Test-Path -LiteralPath $FullPath) -and -not (Get-Item -LiteralPath $FullPath).PSIsContainer) {
                $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
                $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
                $Body = [System.IO.File]::ReadAllBytes($FullPath)
                $Header = "HTTP/1.1 200 OK`r`nContent-Type: $ContentType`r`nContent-Length: $($Body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
                $HBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
                $Stream.Write($HBytes, 0, $HBytes.Length)
                if ($Method -ne "HEAD") { $Stream.Write($Body, 0, $Body.Length) }
            } else {
                $Body = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $Decoded")
                $Header = "HTTP/1.1 404 Not Found`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: $($Body.Length)`r`nConnection: close`r`n`r`n"
                $HBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
                $Stream.Write($HBytes, 0, $HBytes.Length)
                if ($Method -ne "HEAD") { $Stream.Write($Body, 0, $Body.Length) }
            }
            $Stream.Flush()
        } catch {
            # Abaikan putus sambungan pelanggan
        } finally {
            $Client.Close()
        }
    }
} finally {
    $Server.Stop()
}
