# Builds public/downloads/ListeePrint.exe with the C# compiler that comes with Windows.
$here = $PSScriptRoot
$public = Join-Path $here '..\..\public'
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /target:winexe /optimize+ /warn:4 `
  "/win32icon:$public\favicon.ico" "/out:$public\downloads\ListeePrint.exe" `
  /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll "$here\ListeePrint.cs"
exit $LASTEXITCODE
