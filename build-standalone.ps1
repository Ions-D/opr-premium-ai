$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

$TokensCss = Get-Content -LiteralPath (Join-Path $Root "css\tokens.css") -Raw -Encoding UTF8
$MainCss   = Get-Content -LiteralPath (Join-Path $Root "css\main.css") -Raw -Encoding UTF8
$IndexHtml = Get-Content -LiteralPath (Join-Path $Root "index.html") -Raw -Encoding UTF8

$ModuleFiles = @(
    "js/doc-parser.js",
    "js/ai-engine.js",
    "js/storage.js",
    "js/media-logo.js",
    "js/opr-engine.js",
    "js/qa-engine.js",
    "js/exporter.js",
    "js/google-sync.js",
    "js/views/dashboard.js",
    "js/views/upload.js",
    "js/views/review.js",
    "js/views/media.js",
    "js/views/design.js",
    "js/views/export.js",
    "js/views/history.js",
    "js/views/guide.js",
    "js/main.js"
)

function Resolve-ModuleKey([string]$CurrentPath, [string]$ImportPath) {
    $Dir = [System.IO.Path]::GetDirectoryName($CurrentPath) -replace "\\", "/"
    $Combined = if ([string]::IsNullOrEmpty($Dir)) { $ImportPath } else { "$Dir/$ImportPath" }
    $Parts = New-Object System.Collections.Generic.List[string]
    foreach ($seg in ($Combined -split "/")) {
        if ($seg -eq "" -or $seg -eq ".") { continue }
        if ($seg -eq "..") {
            if ($Parts.Count -gt 0) { $Parts.RemoveAt($Parts.Count - 1) }
        } else {
            $Parts.Add($seg)
        }
    }
    return ($Parts -join "/")
}

function Transform-EsmToCjs([string]$Source, [string]$RelPath) {
    $Out = $Source
    $ExportNames = New-Object System.Collections.Generic.List[string]

    # 1. Transform import { a, b as c } from '...' (single or multi-line)
    $ImportPattern = [regex]::new('(?ms)^import\s*\{([^}]+)\}\s*from\s*[''"]([^''"]+)[''"]\s*;?')
    $Out = $ImportPattern.Replace($Out, {
        param($m)
        $SpecList = ($m.Groups[1].Value -replace '\s+', ' ').Trim().TrimEnd(',')
        $Target = Resolve-ModuleKey $RelPath $m.Groups[2].Value
        $CjsProps = ($SpecList -split ',' | ForEach-Object {
            $item = $_.Trim()
            if ($item -match '^(\w+)\s+as\s+(\w+)$') {
                "$($Matches[1]): $($Matches[2])"
            } else {
                $item
            }
        }) -join ', '
        return "const { $CjsProps } = __require('$Target');"
    })

    # 2. Transform export async function / export function / export const / export let
    $Out = [regex]::Replace($Out, '(?m)^export\s+async\s+function\s+(\w+)', {
        param($m)
        $ExportNames.Add($m.Groups[1].Value) | Out-Null
        return "async function $($m.Groups[1].Value)"
    })
    $Out = [regex]::Replace($Out, '(?m)^export\s+function\s+(\w+)', {
        param($m)
        $ExportNames.Add($m.Groups[1].Value) | Out-Null
        return "function $($m.Groups[1].Value)"
    })
    $Out = [regex]::Replace($Out, '(?m)^export\s+(const|let|var)\s+(\w+)', {
        param($m)
        $ExportNames.Add($m.Groups[2].Value) | Out-Null
        return "$($m.Groups[1].Value) $($m.Groups[2].Value)"
    })

    # Escape closing script tags safely
    $Out = $Out -replace '</script>', '<\/script>'

    $ExportsLines = ($ExportNames | Select-Object -Unique | ForEach-Object { "  __exports.$_ = $_;" }) -join "`n"
    return "$Out`n$ExportsLines"
}

$Sb = New-Object System.Text.StringBuilder
[void]$Sb.AppendLine("(function () {")
[void]$Sb.AppendLine("  'use strict';")
[void]$Sb.AppendLine("  const __registry = {};")
[void]$Sb.AppendLine("  const __cache = {};")
[void]$Sb.AppendLine("  function __require(id) {")
[void]$Sb.AppendLine("    if (__cache[id]) return __cache[id];")
[void]$Sb.AppendLine("    const factory = __registry[id];")
[void]$Sb.AppendLine("    if (!factory) throw new Error('Modul tidak ditemui: ' + id);")
[void]$Sb.AppendLine("    const exports = {};")
[void]$Sb.AppendLine("    __cache[id] = exports;")
[void]$Sb.AppendLine("    factory(exports, __require);")
[void]$Sb.AppendLine("    return exports;")
[void]$Sb.AppendLine("  }")

foreach ($Mod in $ModuleFiles) {
    $FullPath = Join-Path $Root ($Mod -replace "/", "\")
    $RawCode = Get-Content -LiteralPath $FullPath -Raw -Encoding UTF8
    $Body = Transform-EsmToCjs $RawCode $Mod
    [void]$Sb.AppendLine("  __registry['$Mod'] = function (__exports, __require) {")
    [void]$Sb.AppendLine($Body)
    [void]$Sb.AppendLine("  };")
}

[void]$Sb.AppendLine("  __require('js/main.js');")
[void]$Sb.AppendLine("})();")

$CombinedCss = "$TokensCss`n$MainCss"
$BundledJs = $Sb.ToString()

# Build final standalone HTML
$FinalHtml = $IndexHtml `
    -replace '<link rel="stylesheet" href="css/tokens\.css" />\s*<link rel="stylesheet" href="css/main\.css" />', "<style>`n$CombinedCss`n</style>" `
    -replace '<script type="module" src="js/main\.js"></script>', "<script>`n$BundledJs`n</script>"

$OutFile = Join-Path $Root "opr-premium-ai-standalone.html"
[System.IO.File]::WriteAllText($OutFile, $FinalHtml, (New-Object System.Text.UTF8Encoding($false)))
$Info = Get-Item -LiteralPath $OutFile
Write-Host "BERJAYA! Fail HTML tunggal dijana: $($Info.FullName) ($($Info.Length) bait)"
