<#
.SYNOPSIS
  Generate seamless industrial PBR texture sets (albedo, normal, roughness)
  using ArtCraft MaterialCraft CLI (materialcraft-cli v0.5.0).

.DESCRIPTION
  Builds 7 procedural MaterialCraft (.sbs) node graphs using built-in
  MaterialCraft generators (grunge_concrete, fractal_sum_1, clouds_1,
  cells_1, gaussian_noise, perlin_noise, anisotropic_noise_v2,
  directional_scratches, stripes) plus atomic nodes (blur, directional_blur,
  transformation, blend, levels, gradient_map, normal).

  Exact CLI commands executed per material:
    materialcraft-cli.exe new pbr <material>.sbs --size <Size> --name <material>
    materialcraft-cli.exe batch <material>_batch.json
    materialcraft-cli.exe export <material>_out.sbs <export_dir> --format png --depth 8 --size <Size> --pattern "$(graph)_$(identifier)"

  Notes / honest limitations:
  - Normal maps are generated with MaterialCraft's atomic `normal` node using
    OpenGL tangent-space convention (`opengl: true`, +Y green channel up),
    matching Three.js.
  - MaterialCraft's `pbr` template also creates `height`, `metallic`, and
    `ambientocclusion` output sockets. Those maps are left at template defaults
    or auxiliary height pass-through and are NOT copied to web/public/textures/
    because web/src/materials.js hydrates only `albedo`, `normal`, and
    `roughness` (keeping the GitHub Pages texture payload well under 8 MB).
  - Roughness PNGs are linear grayscale values multiplied by Three.js
    `material.roughness = 1.0`.
#>

param(
  [string]$MaterialCraftCli = "C:\Users\nikas\.local\artcraft\materialcraft\materialcraft-0.5.0-windows-x64-portable\materialcraft-cli.exe",
  [int]$Size = 512,
  [string]$OutDir = "",
  [string]$WorkDir = "",
  [string[]]$Only = @()
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $MaterialCraftCli)) {
  throw "materialcraft-cli.exe not found at: $MaterialCraftCli"
}

$RepoRoot = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($OutDir)) {
  $OutDir = Join-Path $RepoRoot "web\public\textures"
}
if ([string]::IsNullOrWhiteSpace($WorkDir)) {
  $WorkDir = Join-Path $env:TEMP "hybrid_pp_dc_materialcraft"
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
New-Item -ItemType Directory -Force -Path $WorkDir | Out-Null

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Invoke-McMaterial {
  param(
    [string]$Name,
    [int]$TexSize,
    [array]$Steps
  )

  if ($Only.Count -gt 0 -and ($Only -notcontains $Name)) {
    return
  }

  $sbsIn  = Join-Path $WorkDir "${Name}_in.sbs"
  $sbsOut = Join-Path $WorkDir "${Name}_out.sbs"
  $batch  = Join-Path $WorkDir "${Name}_batch.json"
  $expDir = Join-Path $WorkDir "export_${Name}"

  if (Test-Path $expDir) { Remove-Item -Recurse -Force $expDir }
  New-Item -ItemType Directory -Force -Path $expDir | Out-Null

  Write-Host "[materialcraft] Building '$Name' (${TexSize}x${TexSize})..."

  # 1) Create PBR template package (IDs 1..12:
  #    1->2 basecolor, 3->4 normal, 5->6 roughness,
  #    7->8 metallic,  9->10 height, 11->12 ambientocclusion)
  & $MaterialCraftCli new pbr $sbsIn --size $TexSize --name $Name | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "materialcraft-cli new failed for $Name" }

  # 2) Run procedural node-graph batch script (UTF-8 without BOM)
  $scriptObj = [ordered]@{
    open  = $sbsIn
    steps = $Steps
    save  = $sbsOut
  }
  $json = $scriptObj | ConvertTo-Json -Depth 12
  [System.IO.File]::WriteAllText($batch, $json, $Utf8NoBom)

  & $MaterialCraftCli batch $batch | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "materialcraft-cli batch failed for $Name" }

  # 3) Export 8-bit PNG maps
  & $MaterialCraftCli export $sbsOut $expDir --format png --depth 8 --size $TexSize --pattern '$(graph)_$(identifier)' | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "materialcraft-cli export failed for $Name" }

  # 4) Copy the 3 required PBR maps into web/public/textures/
  $mapPairs = @(
    @{ src = "${Name}_basecolor.png"; dst = "${Name}_albedo.png" },
    @{ src = "${Name}_normal.png";    dst = "${Name}_normal.png" },
    @{ src = "${Name}_roughness.png"; dst = "${Name}_roughness.png" }
  )
  foreach ($pair in $mapPairs) {
    $srcPath = Join-Path $expDir $pair.src
    $dstPath = Join-Path $OutDir $pair.dst
    if (-not (Test-Path $srcPath)) { throw "Expected exported map missing: $srcPath" }
    Copy-Item -Force $srcPath $dstPath
  }
}

function Step-Lib($entry, $x, $y) {
  return @{ id = "library.add"; params = @{ entry = $entry; at = @($x, $y) } }
}
function Step-Node($def, $x, $y, $params) {
  return @{ id = "graph.node.add"; params = @{ def = $def; at = @($x, $y); params = $params } }
}
function Step-Param($id, $param, $value) {
  return @{ id = "graph.node.param"; params = @{ id = $id; param = $param; value = $value } }
}
function Step-Connect($from, $fromPort, $to, $toPort) {
  return @{ id = "graph.connect"; params = @{ from = $from; fromPort = $fromPort; to = $to; toPort = $toPort } }
}
function Step-Rot90($x, $y) {
  # MaterialCraft's pattern_stripes.sbs renders horizontal bands; Align is
  # alignment/phase rather than orientation. Rotate 90 deg for vertical ribs/bars.
  return @{ id = "graph.node.add"; params = @{ def = "transformation"; at = @($x, $y); params = @{ matrix = @(0.0, -1.0, 1.0, 0.0) } } }
}
function Grad-Stops($stops) {
  $keys = @()
  foreach ($s in $stops) {
    $keys += @{
      pos      = [double]$s[0]
      midpoint = 0.5
      color    = @([double]$s[1], [double]$s[2], [double]$s[3], 1.0)
    }
  }
  return @{ t = "gradient"; v = @{ keys = $keys } }
}

# ---------------------------------------------------------------------------
# 1. concrete — cast industrial concrete with formwork panel seams & grit
#    (uses neutral-light albedo so materials.js tints #cbd3dc / #7b8591 cleanly)
# ---------------------------------------------------------------------------
Invoke-McMaterial -Name "concrete" -TexSize $Size -Steps @(
  (Step-Lib "sbs://grunge_concrete.sbs#grunge_concrete" -1100 -100),   # 13
  (Step-Param 13 "balance" 0.54),
  (Step-Param 13 "base_noisiness" 0.85),
  (Step-Param 13 "dirt_specks_opacity" 0.38),
  (Step-Param 13 "large_variation_intensity" 0.42),
  (Step-Param 13 "scratches_opacity" 0.08),
  (Step-Lib "sbs://noise_fractal_sum_1_v2.sbs#fractal_sum_1" -1100 180), # 14
  (Step-Node "blend" -820 0 @{ mode = 11; opacity = 0.34 }),            # 15 Soft light
  (Step-Connect 14 "output" 15 "foreground"),
  (Step-Connect 13 "output" 15 "background"),
  (Step-Lib "sbs://pattern_stripes.sbs#stripes" -1100 420),             # 16 H seam
  (Step-Param 16 "Stripes" 2), (Step-Param 16 "Width" 0.016), (Step-Param 16 "Shift" 0),
  (Step-Lib "sbs://pattern_stripes.sbs#stripes" -1100 580),             # 17 V seam source
  (Step-Param 17 "Stripes" 2), (Step-Param 17 "Width" 0.016), (Step-Param 17 "Shift" 0),
  (Step-Rot90 -960 580),                                                # 18 V seam rotated 90 deg
  (Step-Connect 17 "Stripes" 18 "input"),
  (Step-Node "blend" -820 480 @{ mode = 5; opacity = 1.0 }),            # 19 Max(H,V)
  (Step-Connect 16 "Stripes" 19 "foreground"),
  (Step-Connect 18 "output" 19 "background"),
  (Step-Node "blur" -640 480 @{ intensity = 2.2 }),                     # 20 soft joint
  (Step-Connect 19 "output" 20 "input"),
  (Step-Node "blend" -520 60 @{ mode = 2; opacity = 0.22 }),            # 21 Subtract joints
  (Step-Connect 20 "output" 21 "foreground"),
  (Step-Connect 15 "output" 21 "background"),
  (Step-Node "normal" -240 40 @{ intensity = 2.6; opengl = $true; height_alpha = $false }), # 22
  (Step-Connect 21 "output" 22 "input"),
  (Step-Connect 22 "output" 4 "input"),
  (Step-Node "gradient_map" -240 -220 @{
    color_mode = $true
    gradient = (Grad-Stops @(
      @(0.0, 0.56, 0.58, 0.60),
      @(0.45, 0.75, 0.76, 0.77),
      @(1.0, 0.88, 0.88, 0.87)
    ))
  }),                                                                   # 23
  (Step-Connect 21 "output" 23 "input"),
  (Step-Connect 23 "output" 2 "input"),
  (Step-Node "levels" -240 280 @{
    out_low  = @(0.95, 0.95, 0.95, 0.95)
    out_high = @(0.74, 0.74, 0.74, 0.74)
  }),                                                                   # 24
  (Step-Connect 21 "output" 24 "input"),
  (Step-Connect 24 "output" 6 "input"),
  (Step-Connect 21 "output" 10 "input")
)

# ---------------------------------------------------------------------------
# 2. asphalt — compacted yard asphalt with crisp fine aggregate & wear patches
#    (mid-gray albedo so materials.js tint #707780 gives realistic dark asphalt)
# ---------------------------------------------------------------------------
Invoke-McMaterial -Name "asphalt" -TexSize $Size -Steps @(
  (Step-Lib "sbs://noise_fractal_sum_1_v2.sbs#fractal_sum_1" -1100 -180), # 13 mineral base
  (Step-Lib "sbs://noise_gaussian_noise_v2.sbs#gaussian_noise" -1100 40), # 14 crisp fine grit
  (Step-Param 14 "scale" 32),
  (Step-Lib "sbs://noise_cells_1_v2.sbs#cells_1" -1100 260),              # 15 tiny 4px pebbles
  (Step-Param 15 "scale" 128),
  (Step-Lib "sbs://noise_clouds_1_v2.sbs#clouds_1" -1100 480),            # 16 wear patches
  (Step-Param 16 "scale" 2),
  (Step-Node "blend" -820 -80 @{ mode = 0; opacity = 0.58 }),             # 17 base + fine grit
  (Step-Connect 14 "output" 17 "foreground"),
  (Step-Connect 13 "output" 17 "background"),
  (Step-Node "blend" -620 40 @{ mode = 11; opacity = 0.24 }),             # 18 subtle pebble texture
  (Step-Connect 15 "output" 18 "foreground"),
  (Step-Connect 17 "output" 18 "background"),
  (Step-Node "blend" -440 80 @{ mode = 11; opacity = 0.36 }),             # 19 +macro wear
  (Step-Connect 16 "output" 19 "foreground"),
  (Step-Connect 18 "output" 19 "background"),
  (Step-Node "normal" -200 40 @{ intensity = 2.2; opengl = $true; height_alpha = $false }), # 20
  (Step-Connect 19 "output" 20 "input"),
  (Step-Connect 20 "output" 4 "input"),
  (Step-Node "gradient_map" -200 -220 @{
    color_mode = $true
    gradient = (Grad-Stops @(
      @(0.0, 0.22, 0.24, 0.26),
      @(0.46, 0.43, 0.45, 0.47),
      @(0.78, 0.60, 0.61, 0.63),
      @(1.0, 0.80, 0.80, 0.78)
    ))
  }),                                                                     # 21
  (Step-Connect 19 "output" 21 "input"),
  (Step-Connect 21 "output" 2 "input"),
  (Step-Node "levels" -420 320 @{
    out_low  = @(0.96, 0.96, 0.96, 0.96)
    out_high = @(0.74, 0.74, 0.74, 0.74)
  }),                                                                     # 22
  (Step-Connect 19 "output" 22 "input"),
  (Step-Node "blend" -200 320 @{ mode = 11; opacity = 0.26 }),            # 23 sheen variation
  (Step-Connect 16 "output" 23 "foreground"),
  (Step-Connect 22 "output" 23 "background"),
  (Step-Connect 23 "output" 6 "input"),
  (Step-Connect 19 "output" 10 "input")
)

# ---------------------------------------------------------------------------
# 3. corrugated — architectural trapezoidal vertical metal cladding
# ---------------------------------------------------------------------------
Invoke-McMaterial -Name "corrugated" -TexSize $Size -Steps @(
  (Step-Lib "sbs://pattern_stripes.sbs#stripes" -1100 -100),            # 13 vertical ribs source
  (Step-Param 13 "Stripes" 12), (Step-Param 13 "Width" 0.5), (Step-Param 13 "Shift" 0),
  (Step-Rot90 -960 -100),                                               # 14 rotate vertical
  (Step-Connect 13 "Stripes" 14 "input"),
  (Step-Node "blur" -820 -100 @{ intensity = 3.8 }),                    # 15 angled box-rib webs
  (Step-Connect 14 "output" 15 "input"),
  (Step-Lib "sbs://noise_anisotropic_noise_v2.sbs#anisotropic_noise_v2" -1100 180), # 16 roll-form grain
  (Step-Param 16 "X_Amount" 10), (Step-Param 16 "Y_Amount" 256), (Step-Param 16 "rotate" $false),
  (Step-Lib "sbs://pattern_stripes.sbs#stripes" -1100 420),             # 17 horizontal panel lap
  (Step-Param 17 "Stripes" 1), (Step-Param 17 "Width" 0.015), (Step-Param 17 "Shift" 0),
  (Step-Node "blur" -820 420 @{ intensity = 1.6 }),                     # 18
  (Step-Connect 17 "Stripes" 18 "input"),
  (Step-Lib "sbs://noise_clouds_1_v2.sbs#clouds_1" -1100 620),          # 19 subtle weathering
  (Step-Param 19 "scale" 2),
  (Step-Node "blend" -640 -40 @{ mode = 11; opacity = 0.14 }),          # 20 +grain
  (Step-Connect 16 "output" 20 "foreground"),
  (Step-Connect 15 "output" 20 "background"),
  (Step-Node "blend" -460 40 @{ mode = 2; opacity = 0.30 }),            # 21 -lap seam
  (Step-Connect 18 "output" 21 "foreground"),
  (Step-Connect 20 "output" 21 "background"),
  (Step-Node "normal" -200 40 @{ intensity = 5.5; opengl = $true; height_alpha = $false }), # 22
  (Step-Connect 21 "output" 22 "input"),
  (Step-Connect 22 "output" 4 "input"),
  (Step-Node "gradient_map" -420 -260 @{
    color_mode = $true
    gradient = (Grad-Stops @(
      @(0.0, 0.54, 0.58, 0.62),
      @(0.5, 0.72, 0.75, 0.79),
      @(1.0, 0.87, 0.89, 0.91)
    ))
  }),                                                                   # 23
  (Step-Connect 21 "output" 23 "input"),
  (Step-Node "blend" -200 -260 @{ mode = 11; opacity = 0.18 }),         # 24 albedo weathering
  (Step-Connect 19 "output" 24 "foreground"),
  (Step-Connect 23 "output" 24 "background"),
  (Step-Connect 24 "output" 2 "input"),
  (Step-Node "levels" -420 280 @{
    out_low  = @(0.50, 0.50, 0.50, 0.50)
    out_high = @(0.28, 0.28, 0.28, 0.28)
  }),                                                                   # 25
  (Step-Connect 21 "output" 25 "input"),
  (Step-Node "blend" -200 280 @{ mode = 11; opacity = 0.20 }),          # 26 rough variation
  (Step-Connect 19 "output" 26 "foreground"),
  (Step-Connect 25 "output" 26 "background"),
  (Step-Connect 26 "output" 6 "input"),
  (Step-Connect 21 "output" 10 "input")
)

# ---------------------------------------------------------------------------
# 4. brushed_metal — directional satin-brushed stainless / structural steel
# ---------------------------------------------------------------------------
Invoke-McMaterial -Name "brushed_metal" -TexSize $Size -Steps @(
  (Step-Lib "sbs://noise_anisotropic_noise_v2.sbs#anisotropic_noise_v2" -1100 -100), # 13
  (Step-Param 13 "X_Amount" 4), (Step-Param 13 "Y_Amount" 256), (Step-Param 13 "rotate" $false),
  (Step-Node "directional_blur" -860 -100 @{ intensity = 16.0; angle = 0.0 }),       # 14 silky brush
  (Step-Connect 13 "output" 14 "input"),
  (Step-Lib "sbs://noise_directional_scratches_v2.sbs#directional_scratches" -1100 180), # 15
  (Step-Param 15 "scale" 6), (Step-Param 15 "pattern_amount" 0.75), (Step-Param 15 "angle" 0.0), (Step-Param 15 "angle_random" 0.03),
  (Step-Lib "sbs://noise_clouds_1_v2.sbs#clouds_1" -1100 420),          # 16 tarnish
  (Step-Param 16 "scale" 3),
  (Step-Node "blend" -560 0 @{ mode = 11; opacity = 0.22 }),            # 17 height
  (Step-Connect 15 "output" 17 "foreground"),
  (Step-Connect 14 "output" 17 "background"),
  (Step-Node "normal" -200 40 @{ intensity = 0.85; opengl = $true; height_alpha = $false }), # 18
  (Step-Connect 17 "output" 18 "input"),
  (Step-Connect 18 "output" 4 "input"),
  (Step-Node "gradient_map" -420 -240 @{
    color_mode = $true
    gradient = (Grad-Stops @(
      @(0.0, 0.66, 0.69, 0.72),
      @(0.5, 0.79, 0.81, 0.84),
      @(1.0, 0.91, 0.92, 0.94)
    ))
  }),                                                                   # 19
  (Step-Connect 17 "output" 19 "input"),
  (Step-Node "blend" -200 -240 @{ mode = 11; opacity = 0.14 }),         # 20
  (Step-Connect 16 "output" 20 "foreground"),
  (Step-Connect 19 "output" 20 "background"),
  (Step-Connect 20 "output" 2 "input"),
  (Step-Node "levels" -420 280 @{
    out_low  = @(0.40, 0.40, 0.40, 0.40)
    out_high = @(0.20, 0.20, 0.20, 0.20)
  }),                                                                   # 21
  (Step-Connect 17 "output" 21 "input"),
  (Step-Node "blend" -200 280 @{ mode = 11; opacity = 0.26 }),          # 22
  (Step-Connect 16 "output" 22 "foreground"),
  (Step-Connect 21 "output" 22 "background"),
  (Step-Connect 22 "output" 6 "input"),
  (Step-Connect 17 "output" 10 "input")
)

# ---------------------------------------------------------------------------
# 5. louver — horizontal angled air-intake slats with vertical mullion frames
# ---------------------------------------------------------------------------
Invoke-McMaterial -Name "louver" -TexSize $Size -Steps @(
  (Step-Lib "sbs://pattern_stripes.sbs#stripes" -1100 -140),            # 13 horizontal slats
  (Step-Param 13 "Stripes" 12), (Step-Param 13 "Width" 0.48), (Step-Param 13 "Shift" 0),
  (Step-Node "blur" -860 -140 @{ intensity = 2.4 }),                    # 14 angled slat edges
  (Step-Connect 13 "Stripes" 14 "input"),
  (Step-Lib "sbs://pattern_stripes.sbs#stripes" -1100 180),             # 15 vertical mullions src
  (Step-Param 15 "Stripes" 2), (Step-Param 15 "Width" 0.04), (Step-Param 15 "Shift" 0),
  (Step-Rot90 -960 180),                                                # 16 rotate vertical
  (Step-Connect 15 "Stripes" 16 "input"),
  (Step-Node "blur" -820 180 @{ intensity = 1.4 }),                     # 17
  (Step-Connect 16 "output" 17 "input"),
  (Step-Node "blend" -620 0 @{ mode = 5; opacity = 0.90 }),             # 18 Max(slats, mullions)
  (Step-Connect 17 "output" 18 "foreground"),
  (Step-Connect 14 "output" 18 "background"),
  (Step-Lib "sbs://noise_perlin_noise_v2.sbs#perlin_noise" -1100 420),  # 19 dust/grime
  (Step-Param 19 "scale" 14),
  (Step-Node "blend" -440 20 @{ mode = 11; opacity = 0.14 }),           # 20 height
  (Step-Connect 19 "output" 20 "foreground"),
  (Step-Connect 18 "output" 20 "background"),
  (Step-Node "normal" -200 40 @{ intensity = 8.5; opengl = $true; height_alpha = $false }), # 21
  (Step-Connect 20 "output" 21 "input"),
  (Step-Connect 21 "output" 4 "input"),
  (Step-Node "gradient_map" -200 -240 @{
    color_mode = $true
    gradient = (Grad-Stops @(
      @(0.0, 0.05, 0.06, 0.08),
      @(0.34, 0.10, 0.12, 0.15),
      @(0.60, 0.48, 0.52, 0.57),
      @(1.0, 0.80, 0.83, 0.86)
    ))
  }),                                                                   # 22
  (Step-Connect 20 "output" 22 "input"),
  (Step-Connect 22 "output" 2 "input"),
  (Step-Node "levels" -200 280 @{
    out_low  = @(0.84, 0.84, 0.84, 0.84)
    out_high = @(0.40, 0.40, 0.40, 0.40)
  }),                                                                   # 23
  (Step-Connect 20 "output" 23 "input"),
  (Step-Connect 23 "output" 6 "input"),
  (Step-Connect 20 "output" 10 "input")
)

# ---------------------------------------------------------------------------
# 6. boiler_lagging — ribbed aluminum insulated boiler/OTSG cladding
# ---------------------------------------------------------------------------
Invoke-McMaterial -Name "boiler_lagging" -TexSize $Size -Steps @(
  (Step-Lib "sbs://pattern_stripes.sbs#stripes" -1100 -140),            # 13 narrow vertical ribs src
  (Step-Param 13 "Stripes" 16), (Step-Param 13 "Width" 0.42), (Step-Param 13 "Shift" 0),
  (Step-Rot90 -960 -140),                                               # 14 rotate vertical
  (Step-Connect 13 "Stripes" 14 "input"),
  (Step-Node "blur" -820 -140 @{ intensity = 2.4 }),                    # 15 crisp sheet bends
  (Step-Connect 14 "output" 15 "input"),
  (Step-Lib "sbs://pattern_stripes.sbs#stripes" -1100 140),             # 16 horizontal strap bands
  (Step-Param 16 "Stripes" 2), (Step-Param 16 "Width" 0.042), (Step-Param 16 "Shift" 0),
  (Step-Node "blur" -820 140 @{ intensity = 1.6 }),                     # 17
  (Step-Connect 16 "Stripes" 17 "input"),
  (Step-Node "blend" -640 -40 @{ mode = 5; opacity = 0.48 }),           # 18 raised straps
  (Step-Connect 17 "output" 18 "foreground"),
  (Step-Connect 15 "output" 18 "background"),
  (Step-Lib "sbs://noise_anisotropic_noise_v2.sbs#anisotropic_noise_v2" -1100 380), # 19 rolled aluminum
  (Step-Param 19 "X_Amount" 8), (Step-Param 19 "Y_Amount" 256), (Step-Param 19 "rotate" $false),
  (Step-Lib "sbs://noise_perlin_noise_v2.sbs#perlin_noise" -1100 620),  # 20 outdoor patina
  (Step-Param 20 "scale" 12),
  (Step-Node "blend" -480 20 @{ mode = 11; opacity = 0.16 }),           # 21 +grain
  (Step-Connect 19 "output" 21 "foreground"),
  (Step-Connect 18 "output" 21 "background"),
  (Step-Node "blend" -340 40 @{ mode = 11; opacity = 0.12 }),           # 22 +patina
  (Step-Connect 20 "output" 22 "foreground"),
  (Step-Connect 21 "output" 22 "background"),
  (Step-Node "normal" -160 40 @{ intensity = 5.2; opengl = $true; height_alpha = $false }), # 23
  (Step-Connect 22 "output" 23 "input"),
  (Step-Connect 23 "output" 4 "input"),
  (Step-Node "gradient_map" -160 -240 @{
    color_mode = $true
    gradient = (Grad-Stops @(
      @(0.0, 0.56, 0.59, 0.63),
      @(0.48, 0.76, 0.79, 0.82),
      @(1.0, 0.91, 0.93, 0.95)
    ))
  }),                                                                   # 24
  (Step-Connect 22 "output" 24 "input"),
  (Step-Connect 24 "output" 2 "input"),
  (Step-Node "levels" -340 300 @{
    out_low  = @(0.48, 0.48, 0.48, 0.48)
    out_high = @(0.25, 0.25, 0.25, 0.25)
  }),                                                                   # 25
  (Step-Connect 22 "output" 25 "input"),
  (Step-Node "blend" -160 300 @{ mode = 11; opacity = 0.22 }),          # 26
  (Step-Connect 20 "output" 26 "foreground"),
  (Step-Connect 25 "output" 26 "background"),
  (Step-Connect 26 "output" 6 "input"),
  (Step-Connect 22 "output" 10 "input")
)

# ---------------------------------------------------------------------------
# 7. grating — industrial steel bar grating walkway (bearing + cross bars)
# ---------------------------------------------------------------------------
Invoke-McMaterial -Name "grating" -TexSize $Size -Steps @(
  (Step-Lib "sbs://pattern_stripes.sbs#stripes" -1100 -140),            # 13 bearing bars src
  (Step-Param 13 "Stripes" 16), (Step-Param 13 "Width" 0.30), (Step-Param 13 "Shift" 0),
  (Step-Rot90 -960 -140),                                               # 14 rotate vertical
  (Step-Connect 13 "Stripes" 14 "input"),
  (Step-Lib "sbs://pattern_stripes.sbs#stripes" -1100 140),             # 15 cross bars H
  (Step-Param 15 "Stripes" 6), (Step-Param 15 "Width" 0.16), (Step-Param 15 "Shift" 0),
  (Step-Node "levels" -880 140 @{
    out_low  = @(0.0, 0.0, 0.0, 0.0)
    out_high = @(0.82, 0.82, 0.82, 0.82)
  }),                                                                   # 16 slightly lower cross-bars
  (Step-Connect 15 "Stripes" 16 "input"),
  (Step-Node "blend" -660 0 @{ mode = 5; opacity = 1.0 }),              # 17 Max(bearing, cross)
  (Step-Connect 16 "output" 17 "foreground"),
  (Step-Connect 14 "output" 17 "background"),
  (Step-Node "blur" -480 0 @{ intensity = 1.4 }),                       # 18 chamfered steel bars
  (Step-Connect 17 "output" 18 "input"),
  (Step-Lib "sbs://noise_gaussian_noise_v2.sbs#gaussian_noise" -880 380), # 19 anti-slip grit
  (Step-Param 19 "scale" 48),
  (Step-Node "blend" -320 20 @{ mode = 11; opacity = 0.14 }),           # 20 height
  (Step-Connect 19 "output" 20 "foreground"),
  (Step-Connect 18 "output" 20 "background"),
  (Step-Node "normal" -140 40 @{ intensity = 6.5; opengl = $true; height_alpha = $false }), # 21
  (Step-Connect 20 "output" 21 "input"),
  (Step-Connect 21 "output" 4 "input"),
  (Step-Node "gradient_map" -140 -240 @{
    color_mode = $true
    gradient = (Grad-Stops @(
      @(0.0, 0.05, 0.06, 0.08),
      @(0.24, 0.10, 0.12, 0.15),
      @(0.42, 0.62, 0.66, 0.70),
      @(1.0, 0.88, 0.90, 0.92)
    ))
  }),                                                                   # 22
  (Step-Connect 20 "output" 22 "input"),
  (Step-Connect 22 "output" 2 "input"),
  (Step-Node "levels" -140 280 @{
    out_low  = @(0.86, 0.86, 0.86, 0.86)
    out_high = @(0.34, 0.34, 0.34, 0.34)
  }),                                                                   # 23
  (Step-Connect 20 "output" 23 "input"),
  (Step-Connect 23 "output" 6 "input"),
  (Step-Connect 20 "output" 10 "input")
)

# ---------------------------------------------------------------------------
# Write manifest.json matching web/src/materials.js expectations
# ---------------------------------------------------------------------------
$mcVersion = (& $MaterialCraftCli --version 2>&1 | Out-String).Trim()
$manifest = [ordered]@{
  generator    = "ArtCraft MaterialCraft CLI ($mcVersion)"
  script       = "scripts/generate_materials.ps1"
  normalSpace  = "opengl"
  resolution   = $Size
  maps         = @("albedo", "normal", "roughness")
  omittedMaps  = @("height", "metallic", "ambientocclusion")
  materials    = [ordered]@{
    concrete = [ordered]@{
      albedo    = "concrete_albedo.png"
      normal    = "concrete_normal.png"
      roughness = "concrete_roughness.png"
      repeat    = @(4, 4)
    }
    asphalt = [ordered]@{
      albedo    = "asphalt_albedo.png"
      normal    = "asphalt_normal.png"
      roughness = "asphalt_roughness.png"
      repeat    = @(8, 8)
    }
    corrugated = [ordered]@{
      albedo    = "corrugated_albedo.png"
      normal    = "corrugated_normal.png"
      roughness = "corrugated_roughness.png"
      repeat    = @(3, 2)
    }
    brushed_metal = [ordered]@{
      albedo    = "brushed_metal_albedo.png"
      normal    = "brushed_metal_normal.png"
      roughness = "brushed_metal_roughness.png"
      repeat    = @(2, 2)
    }
    louver = [ordered]@{
      albedo    = "louver_albedo.png"
      normal    = "louver_normal.png"
      roughness = "louver_roughness.png"
      repeat    = @(2, 2)
    }
    boiler_lagging = [ordered]@{
      albedo    = "boiler_lagging_albedo.png"
      normal    = "boiler_lagging_normal.png"
      roughness = "boiler_lagging_roughness.png"
      repeat    = @(3, 3)
    }
    grating = [ordered]@{
      albedo    = "grating_albedo.png"
      normal    = "grating_normal.png"
      roughness = "grating_roughness.png"
      repeat    = @(4, 4)
    }
  }
}

$manifestPath = Join-Path $OutDir "manifest.json"
[System.IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 6), $Utf8NoBom)

Write-Host "`n=== Generated textures in $OutDir ==="
$files = Get-ChildItem $OutDir -File | Sort-Object Name
$totalBytes = ($files | Measure-Object -Property Length -Sum).Sum
$files | Format-Table Name, Length -AutoSize
Write-Host ("Total size: {0:N2} MB ({1} bytes across {2} files)" -f ($totalBytes / 1MB), $totalBytes, $files.Count)
