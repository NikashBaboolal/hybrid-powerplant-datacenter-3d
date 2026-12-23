# Operating modes and maintenance matrix

Generated from real IAPWS-IF97 solutions by `sim/verify_plant.py`. Do not edit by hand.

| Mode | Isolated Tags | GT (MW) | STG (MW) | Aux (MW) | DC Total (MW) | PUE | Grid Net (MW) | Eff (%) | Fossil CO2 (t/h) | HP Steam (kg/s) | OTSG Pinch (C) | LP x | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Normal Export** | None | 56.0 | 82.0 | 8.2 | 77.0 | 1.284 | +52.7 | 39.6 | 64.8 | 83.7 | 10.0 | 0.892 | PASS |
| **Maint: GT-1 + OTSG-1 Out** | `10MBA10`, `10HAA10` | 28.0 | 62.6 | 7.2 | 77.0 | 1.284 | +6.4 | 36.5 | 45.3 | 63.9 | 10.0 | 0.892 | PASS |
| **Maint: CFB-2 Out** | `20HAA20`, `20HLA20` | 56.0 | 60.4 | 5.8 | 77.0 | 1.284 | +33.6 | 42.1 | 51.9 | 61.6 | 10.0 | 0.892 | PASS |
| **Maint: STG-2 Out** | `30MAA20`, `40MAG20` | 56.0 | 41.6 | 7.0 | 77.0 | 1.284 | +13.6 | 35.2 | 50.9 | 56.0 | 10.0 | 0.892 | PASS |
| **Maint: Feedwater String B** | `40LAA20`, `40LAC30`, `40LCB30`, `40LAD20` | 56.0 | 82.0 | 8.2 | 77.0 | 1.284 | +52.7 | 39.6 | 64.8 | 83.7 | 10.0 | 0.892 | PASS |
| **Gas-Only (CFB Turnaround)** | `20HAA10`, `20HAA20`, `20HLA10`, `20HLA20` | 56.0 | 38.7 | 3.3 | 77.0 | 1.284 | +14.4 | 46.3 | 39.0 | 39.5 | 10.0 | 0.892 | PASS |
| **Solid Fuel + Grid Import** | `10EKG10/20`, `10MBA10`, `10MBA20`, `10HAA10`, `10HAA20` | 0.0 | 43.3 | 6.1 | 77.0 | 1.284 | -39.9 | 28.6 | 25.8 | 44.2 | N/A | 0.892 | PASS |
| **100% Biomass + Gas** | `20HFA10`, `20HFA20` | 56.0 | 81.4 | 8.2 | 77.0 | 1.284 | +52.1 | 39.5 | 39.0 | 83.0 | 10.0 | 0.892 | PASS |
| **Islanded (Grid Outage)** | `60ABA10/20` | 33.6 | 49.1 | 5.7 | 77.0 | 1.284 | +0.0 | 40.0 | 38.1 | 50.1 | 10.0 | 0.892 | PASS |

## Detailed verification checks

### Normal Export (`normal_export`)

| Check | Actual | Limit | Unit | Result |
| --- | --- | --- | --- | --- |
| Mass balance residual | 0 | < 1e-4 | kg/s | PASS |
| Steam First-Law residual | 2.8422e-14 | < 0.05 | MW | PASS |
| CFB turndown load | 100 | >= 25% | % | PASS |
| Electrical bus residual | 0 | < 1e-4 | MW | PASS |
| LP exhaust steam quality | 0.89179 | >= 0.88 | - | PASS |
| Condenser TTD | 5.2916 | >= 2.5 | C | PASS |
| BFP NPSHa | 12 | >= 8.5 | m | PASS |
| OTSG min pinch point | 10 | >= 10.0 | C | PASS |
| OTSG stack temp floor | 217.57 | >= 110 | C | PASS |
| CFB stack vs acid dew point | 138 | >= 125 | C | PASS |
| Second-Law turbine entropy | 0.54594 | >= 0.0 | kJ/kg-K | PASS |
| Grid intertie N+1 transformer | 55.489 | <= 100 | MVA | PASS |
| Grid import/export MW limit | 52.714 | <= 90 | MW | PASS |
| Data Center power continuity | 77.033 | 100% served | MW | PASS |
| Self-sufficient (no grid import) | 0 | <= 0.01 | MW | PASS |
| Zero wasted steam dump | 0 | <= 0.05 | kg/s | PASS |

### Maint: GT-1 + OTSG-1 Out (`maint_gt1_otsg1`)
Maintenance task: GT-1 hot-gas-path inspection and OTSG-1 Alloy-825 coil borescope.

| Check | Actual | Limit | Unit | Result |
| --- | --- | --- | --- | --- |
| Mass balance residual | 0 | < 1e-4 | kg/s | PASS |
| Steam First-Law residual | 5.6843e-14 | < 0.05 | MW | PASS |
| CFB turndown load | 100 | >= 25% | % | PASS |
| Electrical bus residual | 0 | < 1e-4 | MW | PASS |
| LP exhaust steam quality | 0.89179 | >= 0.88 | - | PASS |
| Condenser TTD | 5.2916 | >= 2.5 | C | PASS |
| BFP NPSHa | 12 | >= 8.5 | m | PASS |
| OTSG min pinch point | 10 | >= 10.0 | C | PASS |
| OTSG stack temp floor | 217.57 | >= 110 | C | PASS |
| CFB stack vs acid dew point | 138 | >= 125 | C | PASS |
| Second-Law turbine entropy | 0.54594 | >= 0.0 | kJ/kg-K | PASS |
| Grid intertie N+1 transformer | 6.7689 | <= 100 | MVA | PASS |
| Grid import/export MW limit | 6.4304 | <= 90 | MW | PASS |
| Data Center power continuity | 77.033 | 100% served | MW | PASS |
| Self-sufficient (no grid import) | 0 | <= 0.01 | MW | PASS |
| Zero wasted steam dump | 0 | <= 0.05 | kg/s | PASS |

### Maint: CFB-2 Out (`maint_cfb2`)
Maintenance task: CFB-2 cyclone refractory repair and pulse-jet bag replacement.

| Check | Actual | Limit | Unit | Result |
| --- | --- | --- | --- | --- |
| Mass balance residual | 0 | < 1e-4 | kg/s | PASS |
| Steam First-Law residual | 1.4211e-14 | < 0.05 | MW | PASS |
| CFB turndown load | 100 | >= 25% | % | PASS |
| Electrical bus residual | 0 | < 1e-4 | MW | PASS |
| LP exhaust steam quality | 0.89179 | >= 0.88 | - | PASS |
| Condenser TTD | 5.2916 | >= 2.5 | C | PASS |
| BFP NPSHa | 12 | >= 8.5 | m | PASS |
| OTSG min pinch point | 10 | >= 10.0 | C | PASS |
| OTSG stack temp floor | 217.57 | >= 110 | C | PASS |
| CFB stack vs acid dew point | 138 | >= 125 | C | PASS |
| Second-Law turbine entropy | 0.54594 | >= 0.0 | kJ/kg-K | PASS |
| Grid intertie N+1 transformer | 35.342 | <= 100 | MVA | PASS |
| Grid import/export MW limit | 33.574 | <= 90 | MW | PASS |
| Data Center power continuity | 77.033 | 100% served | MW | PASS |
| Self-sufficient (no grid import) | 0 | <= 0.01 | MW | PASS |
| Zero wasted steam dump | 0 | <= 0.05 | kg/s | PASS |

### Maint: STG-2 Out (`maint_stg2`)
Maintenance task: STG-2 LP rotor overhaul and Condenser-2 titanium tube eddy-current test.

| Check | Actual | Limit | Unit | Result |
| --- | --- | --- | --- | --- |
| Mass balance residual | 0 | < 1e-4 | kg/s | PASS |
| Steam First-Law residual | 4.9738e-14 | < 0.05 | MW | PASS |
| CFB turndown load | 80 | >= 25% | % | PASS |
| Electrical bus residual | 0 | < 1e-4 | MW | PASS |
| LP exhaust steam quality | 0.89179 | >= 0.88 | - | PASS |
| Condenser TTD | 5.2916 | >= 2.5 | C | PASS |
| BFP NPSHa | 12 | >= 8.5 | m | PASS |
| OTSG min pinch point | 10 | >= 10.0 | C | PASS |
| OTSG stack temp floor | 252.32 | >= 110 | C | PASS |
| CFB stack vs acid dew point | 138 | >= 125 | C | PASS |
| Second-Law turbine entropy | 0.54594 | >= 0.0 | kJ/kg-K | PASS |
| Grid intertie N+1 transformer | 14.332 | <= 100 | MVA | PASS |
| Grid import/export MW limit | 13.615 | <= 90 | MW | PASS |
| Data Center power continuity | 77.033 | 100% served | MW | PASS |
| Self-sufficient (no grid import) | 0 | <= 0.01 | MW | PASS |
| Bypass dump steam flow | 11.733 | dump condenser | kg/s | PASS |

### Maint: Feedwater String B (`maint_fw_string_b`)
Maintenance task: DA-2 internal tray inspection, BFP-3 mechanical seal swap, HP-FWH-B tube plugging.

| Check | Actual | Limit | Unit | Result |
| --- | --- | --- | --- | --- |
| Mass balance residual | 0 | < 1e-4 | kg/s | PASS |
| Steam First-Law residual | 2.8422e-14 | < 0.05 | MW | PASS |
| CFB turndown load | 100 | >= 25% | % | PASS |
| Electrical bus residual | 0 | < 1e-4 | MW | PASS |
| LP exhaust steam quality | 0.89179 | >= 0.88 | - | PASS |
| Condenser TTD | 5.2916 | >= 2.5 | C | PASS |
| BFP NPSHa | 12 | >= 8.5 | m | PASS |
| OTSG min pinch point | 10 | >= 10.0 | C | PASS |
| OTSG stack temp floor | 217.57 | >= 110 | C | PASS |
| CFB stack vs acid dew point | 138 | >= 125 | C | PASS |
| Second-Law turbine entropy | 0.54594 | >= 0.0 | kJ/kg-K | PASS |
| Grid intertie N+1 transformer | 55.489 | <= 100 | MVA | PASS |
| Grid import/export MW limit | 52.714 | <= 90 | MW | PASS |
| Data Center power continuity | 77.033 | 100% served | MW | PASS |
| Self-sufficient (no grid import) | 0 | <= 0.01 | MW | PASS |
| Zero wasted steam dump | 0 | <= 0.05 | kg/s | PASS |

### Gas-Only (CFB Turnaround) (`gas_only`)
Maintenance task: Statutory annual inspection on CFB-1 and CFB-2.

| Check | Actual | Limit | Unit | Result |
| --- | --- | --- | --- | --- |
| Mass balance residual | 0 | < 1e-4 | kg/s | PASS |
| Steam First-Law residual | 2.8422e-14 | < 0.05 | MW | PASS |
| CFB turndown load | N/A (offline) | >= 25% | % | PASS |
| Electrical bus residual | 0 | < 1e-4 | MW | PASS |
| LP exhaust steam quality | 0.89179 | >= 0.88 | - | PASS |
| Condenser TTD | 5.2916 | >= 2.5 | C | PASS |
| BFP NPSHa | 12 | >= 8.5 | m | PASS |
| OTSG min pinch point | 10 | >= 10.0 | C | PASS |
| OTSG stack temp floor | 217.57 | >= 110 | C | PASS |
| CFB stack vs acid dew point | N/A (offline) | >= 125 | C | PASS |
| Second-Law turbine entropy | 0.54594 | >= 0.0 | kJ/kg-K | PASS |
| Grid intertie N+1 transformer | 15.195 | <= 100 | MVA | PASS |
| Grid import/export MW limit | 14.435 | <= 90 | MW | PASS |
| Data Center power continuity | 77.033 | 100% served | MW | PASS |
| Self-sufficient (no grid import) | 0 | <= 0.01 | MW | PASS |
| Zero wasted steam dump | 0 | <= 0.05 | kg/s | PASS |

### Solid Fuel + Grid Import (`coal_biomass_grid_import`)
Maintenance task: Utility gas pipeline outage response (bidirectional grid import).

| Check | Actual | Limit | Unit | Result |
| --- | --- | --- | --- | --- |
| Mass balance residual | 0 | < 1e-4 | kg/s | PASS |
| Steam First-Law residual | 1.4211e-14 | < 0.05 | MW | PASS |
| CFB turndown load | 100 | >= 25% | % | PASS |
| Electrical bus residual | 1.4211e-14 | < 1e-4 | MW | PASS |
| LP exhaust steam quality | 0.89179 | >= 0.88 | - | PASS |
| Condenser TTD | 5.2916 | >= 2.5 | C | PASS |
| BFP NPSHa | 12 | >= 8.5 | m | PASS |
| OTSG min pinch point | N/A (offline) | >= 10.0 | C | PASS |
| OTSG stack temp floor | N/A (offline) | >= 110 | C | PASS |
| CFB stack vs acid dew point | 138 | >= 125 | C | PASS |
| Second-Law turbine entropy | 0.54594 | >= 0.0 | kJ/kg-K | PASS |
| Grid intertie N+1 transformer | 41.951 | <= 100 | MVA | PASS |
| Grid import/export MW limit | 39.853 | <= 90 | MW | PASS |
| Data Center power continuity | 77.033 | 100% served | MW | PASS |
| Zero wasted steam dump | 0 | <= 0.05 | kg/s | PASS |

### 100% Biomass + Gas (`biomass_100`)
Maintenance task: Coal silo cleaning and crusher liner replacement.

| Check | Actual | Limit | Unit | Result |
| --- | --- | --- | --- | --- |
| Mass balance residual | 0 | < 1e-4 | kg/s | PASS |
| Steam First-Law residual | 2.8422e-14 | < 0.05 | MW | PASS |
| CFB turndown load | 100 | >= 25% | % | PASS |
| Electrical bus residual | 0 | < 1e-4 | MW | PASS |
| LP exhaust steam quality | 0.89179 | >= 0.88 | - | PASS |
| Condenser TTD | 5.2916 | >= 2.5 | C | PASS |
| BFP NPSHa | 12 | >= 8.5 | m | PASS |
| OTSG min pinch point | 10 | >= 10.0 | C | PASS |
| OTSG stack temp floor | 217.57 | >= 110 | C | PASS |
| CFB stack vs acid dew point | 138 | >= 125 | C | PASS |
| Second-Law turbine entropy | 0.54594 | >= 0.0 | kJ/kg-K | PASS |
| Grid intertie N+1 transformer | 54.892 | <= 100 | MVA | PASS |
| Grid import/export MW limit | 52.147 | <= 90 | MW | PASS |
| Data Center power continuity | 77.033 | 100% served | MW | PASS |
| Self-sufficient (no grid import) | 0 | <= 0.01 | MW | PASS |
| Zero wasted steam dump | 0 | <= 0.05 | kg/s | PASS |

### Islanded (Grid Outage) (`islanded_offgrid`)
Maintenance task: Grid blackout survival / 132 kV substation bus protection maintenance.

| Check | Actual | Limit | Unit | Result |
| --- | --- | --- | --- | --- |
| Mass balance residual | 0 | < 1e-4 | kg/s | PASS |
| Steam First-Law residual | 0 | < 0.05 | MW | PASS |
| CFB turndown load | 53 | >= 25% | % | PASS |
| Electrical bus residual | 0 | < 1e-4 | MW | PASS |
| LP exhaust steam quality | 0.89179 | >= 0.88 | - | PASS |
| Condenser TTD | 5.2916 | >= 2.5 | C | PASS |
| BFP NPSHa | 12 | >= 8.5 | m | PASS |
| OTSG min pinch point | 10 | >= 10.0 | C | PASS |
| OTSG stack temp floor | 225.23 | >= 110 | C | PASS |
| CFB stack vs acid dew point | 138 | >= 125 | C | PASS |
| Second-Law turbine entropy | 0.54594 | >= 0.0 | kJ/kg-K | PASS |
| Grid intertie N+1 transformer | 3.9071e-08 | <= 100 | MVA | PASS |
| Grid import/export MW limit | 3.7117e-08 | <= 90 | MW | PASS |
| Data Center power continuity | 77.033 | 100% served | MW | PASS |
| Islanded zero-grid tolerance | 3.7117e-08 | <= 0.15 | MW | PASS |
| Zero wasted steam dump | 0 | <= 0.05 | kg/s | PASS |

