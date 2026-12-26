# Hybrid power plant and 60 MW IT data center 3D design

This repository holds a verified engineering design, parametric 3D CAD assembly, AutoCAD DXF drawings, and an interactive Three.js 3D digital twin for a 140 MWe hybrid power station feeding a Tier III 60 MW IT data center.

## What is included

- **Thermodynamic and electrical solver (`sim/`).** Uses real `IAPWS-IF97` steam tables (`iapws`) to close mass, energy, entropy, pinch, NPSH, combustion, and grid-tie balances across 9 operating and N-1 maintenance modes.
- **Parametric 3D CAD (`cad/build_plant_cad.py`).** Builds a 170-solid OpenCASCADE B-Rep campus model (`cad/exports/plant_master.step` and `plant_master.stl`) at 1:1000 scale (`1 mm = 1 m`) with zero overlaps and zero floating parts.
- **AutoCAD DXF and ArtCraft CADCraft CLI (`cad/generate_dxf.py` + `cadcraft-cli 0.22.1`).** Generates `site_plot_plan.dxf` and orthogonal `plant_pid.dxf` directly from `docs/generated/design_report.json`, exports `.dwg`, `.pdf`, `.svg`, and `.png` sheets, and runs `roundtrip` checks (4/4 opened, 0 crashes; DXF/DWG header and text-insert normalization diffs are logged in `cad/exports/roundtrip_audit/report.md`).
- **Open EPC piping and P&ID interchange (`cad/generate_pcf.py`, `cad/generate_dexpi.py`).** Exports 8 ISOGEN `.pcf` piping files (`cad/exports/piping/`, validated for exact endpoint connectivity, ASME B16.9 radii, BOM weights, and fluid velocities) and a `DEXPI 2.0.1` intelligent P&ID XML (`cad/exports/plant_pid_dexpi.xml`, validated via `pyDEXPI 2.3.0` with 0 semantic issues and 0 round-trip reload errors). Commercial EPC suites (AVEVA E3D, Hexagon Smart 3D, Bentley OpenPlant, AutoCAD Plant 3D, CADMATIC) are not installed on this host, so these neutral formats bridge into them.
- **Interactive 3D web twin (`web/`).** Vite plus Three.js scene driven by `design_report.json` with modular engineering builders (`web/src/builders/turbines_fw.js`, `boilers_gas.js`, `yard_dc.js`), 7 seamless ArtCraft MaterialCraft PBR texture sets (`scripts/generate_materials.ps1`, `materialcraft-cli 0.5.0`), Daylight/Dusk procedural sky dome and `RoomEnvironment` PMREM lighting, mode switching, isolated maintenance amber wireframe halos, reversible grid import and export flows, cooling tower plumes, data center cutaway, click-to-inspect KKS metadata, and a toggleable **Debug** menu (`F9` or backtick) with live solver residuals, stream table, wireframe, bounding boxes, FPS stats, and event log.
- **Decision trail (`decisions.tsv`).** Append-only log of architecture calls, root-cause fixes, and verification outputs.

## Campus architecture

```mermaid
flowchart LR
  NG["Natural Gas Import (2x100% PRDS)"] --> GT["2x28 MWe Gas Turbines"]
  GT --> OTSG["2x Drumless OTSGs"]
  COAL["Coal Silos + Biomass Dome"] --> CFB["2x65 MWth CFB Boilers"]
  OTSG --> HDR["Sectionalized HP Ring Header (72 bar, 525 C)"]
  CFB --> HDR
  HDR --> STG["2x42 MWe Extraction-Condensing STGs"]
  STG --> COND["2x Divided Condensers + 6-Cell Hybrid CT"]
  COND --> FW["3x50% CEPs -> LP-FWH -> 2x100% DA -> 3x50% BFPs -> HP-FWH"]
  FW --> OTSG
  FW --> CFB
  GT --> SW["132 kV GIS Switchyard (2x100 MVA N+1)"]
  STG --> SW
  SW <--> GRID["Utility Grid (+-90 MW Import/Export)"]
  SW --> UPS["2N UPS + 15 min Li-ion BESS"]
  UPS --> DC["4x15 MW IT Data Center Halls (Air + DLC)"]
  DC -. "0.09 MWth WHR preheat (1.8 MWth cap)" .-> COND
```

## Verified design-case metrics (`normal_export`)

| Metric | Value | Source |
| --- | --- | --- |
| Installed generation | 140.0 MWe (2x28 MWe GT + 2x42 MWe STG) | `sim/model.py` |
| Gross / net generation | 138.0 / 129.7 MW (exact: 137.99 - 8.24 = 129.75 MW) | `docs/generated/design_report.json` |
| Plant auxiliary load | 8.2 MW | `docs/generated/maintenance-matrix.md` |
| Data center IT / total load | 60.0 / 77.0 MW (PUE 1.284) | `docs/generated/maintenance-matrix.md` |
| Bidirectional grid flow | +52.7 MW export (+-90 MW rated) | `docs/generated/maintenance-matrix.md` |
| Net plant LHV efficiency | 39.6% (46.3% gas-only) | `docs/generated/maintenance-matrix.md` |
| HP ring header condition | 72.0 bar(a), 525.0 C, 83.65 kg/s | `docs/generated/stream-table.md` |
| Final feedwater temperature | 206.8 C at 88.0 bar(a) | `docs/generated/stream-table.md` |
| LP turbine exhaust quality | 0.892 (limit >= 0.88) | `docs/generated/maintenance-matrix.md` |
| OTSG minimum pinch point | 10.0 C (limit >= 10.0 C) | `docs/generated/maintenance-matrix.md` |
| First-Law / mass residual | <= 5.7e-14 MW / 0 kg/s | `docs/generated/maintenance-matrix.md` |
| CAD B-Rep audit | 170/170 valid, 0 overlaps, 1 component | `gemcad_check_step` |

## Operating and maintenance summary

All 9 modes pass every physics and continuity gate while serving 100% of the 60 MW IT data center load. See [maintenance-matrix.md](docs/generated/maintenance-matrix.md) for full check tables.

| Mode | Isolated equipment | Grid net (MW) | Eff (%) | Fossil CO2 (t/h) | Status |
| --- | --- | --- | --- | --- | --- |
| Normal Export | None | +52.7 | 39.6 | 64.8 | PASS |
| Maint: GT-1 + OTSG-1 Out | `10MBA10`, `10HAA10` | +6.4 | 36.5 | 45.3 | PASS |
| Maint: CFB-2 Out | `20HAA20`, `20HLA20` | +33.6 | 42.1 | 51.9 | PASS |
| Maint: STG-2 Out | `30MAA20`, `40MAG20` | +13.6 | 35.2 | 50.9 | PASS |
| Maint: Feedwater String B | `40LAA20`, `40LAC30`, `40LCB30`, `40LAD20` | +52.7 | 39.6 | 64.8 | PASS |
| Gas-Only (CFB Turnaround) | `20HAA10`, `20HAA20`, `20HLA10`, `20HLA20` | +14.4 | 46.3 | 39.0 | PASS |
| Solid Fuel + Grid Import | `10EKG10/20`, `10MBA10`, `10MBA20`, `10HAA10`, `10HAA20` | -39.9 | 28.6 | 25.8 | PASS |
| 100% Biomass + Gas | `20HFA10`, `20HFA20` | +52.1 | 39.5 | 39.0 | PASS |
| Islanded (Grid Outage) | `60ABA10/20` | 0.0 | 40.0 | 38.1 | PASS |

## Engineering visuals

![Campus overview in Daylight lighting](docs/images/realism_01_campus_overview.png)
![Turbine and feedwater hall close-up](docs/images/realism_02_turbine_fw.png)
![CFB boilers, cyclones, dome, and baghouses](docs/images/realism_03_cfb_boilers.png)
![Gas turbines, intake louvers, and OTSGs](docs/images/realism_04_gas_otsg.png)
![Cooling tower and 132 kV GIS switchyard](docs/images/realism_05_cooling_switchyard.png)
![Data center cutaway with racks, LEDs, busways, and CDUs](docs/images/realism_06_datacenter_cutaway.png)
![Interactive 3D digital twin with Solid Fuel amber halos and debug menu](docs/images/web_digital_twin.png)
![Master site plot plan rendered with ArtCraft CADCraft CLI](docs/images/site_plot_plan.png)
![Orthogonal P&ID rendered with ArtCraft CADCraft CLI](docs/images/plant_pid.png)
![T-s diagram](docs/images/ts_diagram.png)
![OTSG T-Q pinch profile](docs/images/otsg_tq_pinch.png)
![Mode dispatch balance](docs/images/mode_dispatch.png)
![Energy balance](docs/images/energy_balance.png)
![CAD multiview render](docs/images/cad_multiview.png)
![CAD quarter section render](docs/images/cad_section.png)

## Documentation index

- [Design basis](docs/design-basis.md)
- [Data center design](docs/data-center.md)
- [P&ID and control philosophy](docs/pid-and-controls.md)
- [Equipment schedule](docs/generated/equipment-schedule.md)
- [Stream table](docs/generated/stream-table.md)
- [Operating and maintenance matrix](docs/generated/maintenance-matrix.md)
- [Audit decision log](decisions.tsv)

## Reproduce locally

Run the thermodynamic verification suite and regenerate JSON, Markdown tables, and plots:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe sim\verify_plant.py
.\.venv\Scripts\python.exe -m pytest -v
```

Run the interactive 3D web twin locally (and optionally regenerate PBR textures with ArtCraft `materialcraft-cli 0.5.0`):

```powershell
.\scripts\generate_materials.ps1
cd web
npm install
npm run dev
```

Build the AutoCAD DXF drawings (requires `ezdxf`), convert and round-trip audit them with ArtCraft `cadcraft-cli` (v0.22.1), and build the STEP/STL assembly (requires `build123d`, not pinned in `requirements.txt`):

```powershell
python cad\generate_dxf.py
cadcraft-cli convert cad\exports\site_plot_plan.dxf cad\exports\site_plot_plan.dwg
cadcraft-cli convert cad\exports\site_plot_plan.dxf cad\exports\site_plot_plan.pdf
cadcraft-cli convert cad\exports\plant_pid.dxf cad\exports\plant_pid.dwg
cadcraft-cli convert cad\exports\plant_pid.dxf cad\exports\plant_pid.pdf
cadcraft-cli roundtrip cad\exports --out cad\exports\roundtrip_audit
python cad\build_plant_cad.py
.\.venv\Scripts\python.exe cad\generate_pcf.py
# Run DEXPI 2.0.1 export in a separate venv so sim/.venv keeps pydantic==2.10.6
py -3.12 -m venv .dexpi_venv
.\.dexpi_venv\Scripts\python.exe -m pip install pydexpi
.\.dexpi_venv\Scripts\python.exe cad\generate_dexpi.py
```
