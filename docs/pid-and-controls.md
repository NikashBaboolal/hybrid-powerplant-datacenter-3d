# P&ID and control philosophy

Refer to `cad/exports/plant_pid.dxf` for the AutoCAD R2010 schematic and `cad/exports/site_plot_plan.dxf` for equipment locations.

## Primary control loops

1. **OTSG sliding-pressure and temperature control.** Feedwater flow modulates proportionally to gas-turbine exhaust energy and duct-burner firing. Because OTSGs contain no steam drum, superheated outlet temperature is trimmed directly by feedwater-to-fuel ratio and spray attemperation.
2. **CFB three-element drum-level control.** Each CFB boiler uses steam flow, feedwater flow, and drum level in a cascade loop so sudden turbine load swings do not cause swell or shrink trips.
3. **Sectionalized HP ring header pressure master.** Header pressure stays anchored at 72.0 bar(a) by biasing boiler firing demand and STG governor admission valves together. Motor-operated bus-tie valves isolate any damaged header leg automatically on differential pressure trip.
4. **Duct-burner pinch safeguard.** OTSG flue gas must remain at least 10 C above water and steam temperatures across all 24 T-Q steps and exit at or above 110 C. When enabled, duct firing scales linearly with GT load up to 22 MWth per train (44 MWth total in `normal_export`, stack at 217.6 C).
5. **Feedwater and deaerator level control.** Deaerators (`40LAA10/20`) regulate 4.2 bar(a) stripping steam and accept cross-tied condensate so either vessel can be drained and inspected while the other serves 100% of boiler demand.
6. **Automatic grid import, export, and islanding.** The station controller inside `80DCS10/20` synchronizes across the 132 kV GIS breaker-and-a-half bus. In `islanded_offgrid` mode, the tie breaker opens, gas turbines hold at 60% load, and the solver bisects CFB load to 53% to match data center plus auxiliary demand (82.7 MW gross, zero tie-line exchange).
7. **STG outage bypass dump.** In `maint_stg2`, `11.73 kg/s` of HP steam routes through the HP-LP bypass into `COND-1` (`100.7 MWth` total duty against a `105 MWth` dump-sparger rating). Check waterbox tube velocity before prolonged full-bypass operation.

## Maintenance isolation standard

- High-pressure steam and feedwater tie-ins use double-block-and-bleed (DBB) motor-operated valves with atmospheric telltale drains between seats.
- Gas turbine exhaust ducts include guillotine isolation dampers with seal air fans so inspectors can enter an isolated OTSG while the adjacent GT train runs at full output.
- Coal and biomass silos use knife gates plus rotary airlocks so a plugged feeder never trips both CFB boilers.
- Data center 2N UPS vaults and N+1 chillers expose external wrap-around maintenance bypass switchgear and isolation headers.
