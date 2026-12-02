# Read-only checks for this repository's Markdown and imported source files.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Add-Type -AssemblyName System.IO.Compression.FileSystem

$projectRoot = [System.IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$rootPrefix = $projectRoot + [System.IO.Path]::DirectorySeparatorChar
$failures = [System.Collections.Generic.List[string]]::new()
$localLinkCount = 0
$documentAnchors = @{}

function Resolve-ProjectPath([string]$BaseDirectory, [string]$RelativePath) {
    if ([System.IO.Path]::IsPathRooted($RelativePath)) {
        throw "Expected a repository-relative path: $RelativePath"
    }
    $resolvedPath = [System.IO.Path]::GetFullPath((Join-Path $BaseDirectory $RelativePath))
    if ($resolvedPath -ne $projectRoot -and
        -not $resolvedPath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "Path leaves the repository: $RelativePath"
    }
    return $resolvedPath
}

function Remove-MarkdownCodeBlocks([string]$Markdown) {
    return [regex]::Replace($Markdown, '(?ms)^```[^\r\n]*\r?\n.*?^```\s*$', '')
}

function Get-DocumentAnchors([string]$Path) {
    if (-not $documentAnchors.ContainsKey($Path)) {
        $markdown = Remove-MarkdownCodeBlocks (Get-Content -LiteralPath $Path -Raw -Encoding UTF8)
        $anchors = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
        foreach ($anchor in [regex]::Matches($markdown, '\bid\s*=\s*["''](?<id>[^"'']+)["'']')) {
            [void]$anchors.Add($anchor.Groups['id'].Value)
        }
        $headings = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
        foreach ($heading in [regex]::Matches($markdown, '(?m)^ {0,3}#{1,6}[ \t]+(?<title>[^\r\n]+)')) {
            $title = $heading.Groups['title'].Value.Trim().ToLowerInvariant()
            $slug = ($title -replace '[^\p{L}\p{M}\p{N}_\s-]', '') -replace '\s', '-'
            $id = $slug
            $suffix = 0
            while (-not $headings.Add($id)) {
                $suffix++
                $id = "$slug-$suffix"
            }
        }
        $anchors.UnionWith($headings)
        $documentAnchors[$Path] = $anchors
    }
    return ,$documentAnchors[$Path]
}

function Get-StreamSha256([System.IO.Stream]$Stream) {
    $hasher = [System.Security.Cryptography.SHA256]::Create()
    try {
        return ([System.BitConverter]::ToString($hasher.ComputeHash($Stream))).Replace('-', '').ToLowerInvariant()
    }
    finally {
        $hasher.Dispose()
    }
}

# All current project Markdown uses inline links. External URLs are not fetched.
$markdownFiles = @(Get-ChildItem -LiteralPath $projectRoot -File -Filter '*.md')
foreach ($subdirectory in @('docs', 'sources', 'prototype', 'app', '.agents/skills')) {
    $markdownFiles += @(Get-ChildItem -LiteralPath (Join-Path $projectRoot $subdirectory) -Recurse -File -Filter '*.md')
}
$linkPattern = '!?\[[^\]\r\n]*\]\((?<target><[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\)'
foreach ($markdownFile in $markdownFiles) {
    $markdownText = Get-Content -LiteralPath $markdownFile.FullName -Raw -Encoding UTF8
    $markdownText = Remove-MarkdownCodeBlocks $markdownText
    foreach ($link in [regex]::Matches($markdownText, $linkPattern)) {
        $target = $link.Groups['target'].Value.Trim([char[]]'<>')
        if ($target -match '^[a-zA-Z][a-zA-Z0-9+.-]*:|^//') { continue }
        $localLinkCount++
        try {
            $parts = $target -split '#', 2
            $relativePath = [System.Uri]::UnescapeDataString(($parts[0] -split '\?', 2)[0])
            $destination = if ($relativePath) {
                Resolve-ProjectPath $markdownFile.DirectoryName $relativePath
            } else {
                $markdownFile.FullName
            }
            if (-not (Test-Path -LiteralPath $destination)) {
                throw "Missing link target: $target"
            }
            if ($parts.Count -gt 1 -and $parts[1]) {
                $fragment = [System.Uri]::UnescapeDataString($parts[1])
                if ([System.IO.Path]::GetExtension($destination) -ne '.md') {
                    throw "Cannot validate fragment on a non-Markdown target: $target"
                }
                if (-not (Get-DocumentAnchors $destination).Contains($fragment)) {
                    throw "Missing anchor: $target"
                }
            }
        }
        catch {
            $failures.Add("$($markdownFile.FullName): $($_.Exception.Message)")
        }
    }
}

$manifestPath = Join-Path $projectRoot 'sources/manifest.json'
$manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
$archivePath = Resolve-ProjectPath $projectRoot $manifest.archive.path
$archiveFile = Get-Item -LiteralPath $archivePath
if ($archiveFile.Length -ne $manifest.archive.sizeBytes -or
    (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $manifest.archive.sha256) {
    $failures.Add('Archive size or SHA-256 differs from the imported manifest.')
}

$zip = [System.IO.Compression.ZipFile]::OpenRead($archivePath)
try {
    $zipFiles = @($zip.Entries | Where-Object { -not $_.FullName.EndsWith('/') })
    $recordedEntries = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
    $recordedPaths = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
    if ($zipFiles.Count -ne $manifest.files.Count) {
        $failures.Add('Archive file count differs from the manifest.')
    }
    foreach ($fileRecord in $manifest.files) {
        try {
            if (-not $recordedEntries.Add($fileRecord.archiveEntry) -or -not $recordedPaths.Add($fileRecord.path)) {
                throw "Duplicate manifest entry: $($fileRecord.archiveEntry)"
            }
            $originalPath = Resolve-ProjectPath $projectRoot $fileRecord.path
            $originalFile = Get-Item -LiteralPath $originalPath
            if ($originalFile.Length -ne $fileRecord.sizeBytes -or
                (Get-FileHash -LiteralPath $originalPath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $fileRecord.sha256) {
                throw "Extracted file differs from manifest: $($fileRecord.path)"
            }
            $entry = $zip.GetEntry($fileRecord.archiveEntry)
            if ($null -eq $entry -or $entry.Length -ne $fileRecord.sizeBytes) {
                throw "Archive entry missing or size differs: $($fileRecord.archiveEntry)"
            }
            $entryStream = $entry.Open()
            try {
                if ((Get-StreamSha256 $entryStream) -ne $fileRecord.sha256) {
                    throw "Archive entry SHA-256 differs: $($fileRecord.archiveEntry)"
                }
            }
            finally {
                $entryStream.Dispose()
            }
        }
        catch {
            $failures.Add($_.Exception.Message)
        }
    }
    foreach ($entry in $zipFiles) {
        if (-not $recordedEntries.Contains($entry.FullName)) {
            $failures.Add("Unrecorded archive entry: $($entry.FullName)")
        }
    }
    foreach ($originalFile in Get-ChildItem -LiteralPath (Join-Path $projectRoot 'sources/original') -Recurse -File) {
        $relativeOriginal = $originalFile.FullName.Substring($rootPrefix.Length).Replace('\', '/')
        if (-not $recordedPaths.Contains($relativeOriginal)) {
            $failures.Add("Unrecorded extracted file: $relativeOriginal")
        }
    }
}
finally {
    $zip.Dispose()
}

if ($failures.Count) {
    foreach ($failure in $failures) { Write-Output "FAIL: $failure" }
    throw "$($failures.Count) documentation check(s) failed."
}
Write-Output "PASS: $($markdownFiles.Count) Markdown files, $localLinkCount local links and anchors."
Write-Output "PASS: archive and $($manifest.files.Count) extracted files match SHA-256 and sizes."
Write-Output 'Scope: no network, financial-source verification, or application behavior checks.'
