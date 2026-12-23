# Design basis

This document records the thermodynamic, environmental, electrical, and layout assumptions encoded in `sim/model.py` and `sim/layout.py`.

## Ambient and heat-rejection conditions

- Dry-bulb temperature is 25.0 C and wet-bulb temperature is 19.0 C at 1.01325 bar(a).
- The 6-cell hybrid wet and dry cooling tower bank (`50PAC10..60`, 5 running plus 1 standby) supplies cooling water at 25.0 C and returns at 35.0 C.
- Surface condensers operate at 0.075 bar(a) with a saturation temperature of 40.3 C and a 5.3 C terminal temperature difference.

## Fuels

| Fuel | LHV (MJ/kg) | Carbon (kg/kg) | Sulfur (% wt) | Ash (% wt) | Moisture (% wt) | Type |
| --- | --- | --- | --- | --- | --- | --- |
| Pipeline natural gas | 50.0 | 0.748 | 0.0005 | 0.0 | 0.0 | Fossil |
| Bituminous coal | 26.5 | 0.665 | 0.90 | 12.0 | 8.0 | Fossil |
| Woody biomass pellets | 17.5 | 0.460 | 0.05 | 1.5 | 9.0 | Biogenic |

## Steam generation and header matching

- All four steam generators export steam to a single sectionalized HP ring header (`30LBA10/20`) at 72.0 bar(a) and 525.0 C.
- Two industrial gas turbines (`10MBA10/20`, 28.0 MWe each, 36.5% LHV efficiency) feed two drumless alloy-825 Once-Through Steam Generators (`10HAA10/20`) equipped with supplementary natural gas duct burners (up to 22 MWth each) and bypass stacks.
- Two Circulating Fluidized Bed boilers (`20HAA10/20`, 65.0 MWth fuel each) co-fire coal and woody biomass from 0% to 100% biomass energy share with in-bed limestone injection (Ca/S molar ratio 2.2) and pulse-jet baghouses.
- CFB stack temperature is fixed at 138.0 C, leaving a 23 C margin above the 115 C acid dew point.
- CFB minimum stable turndown is enforced at 25% of rated fuel input.

## Turbine and feedwater regeneration

- Two extraction-condensing steam turbine generators (`30MAA10/20`, 42.0 MWe rated each) use five regenerative extractions at 19.0, 9.0, 4.2, 2.0, and 0.65 bar(a).
- Feedwater reaches 206.8 C leaving HP-FWH 4 at 88.0 bar(a).
- Condensate extraction pumps (`40LCB10/20/30`) and boiler feed pumps (`40LAC10/20/30`) use 3x50% redundancy.
- Spray-tray deaerators (`40LAA10/20`) sit at EL +14.0 m to give 12.0 m NPSHa against 6.5 m NPSHr (5.5 m margin above cavitation).
- Every closed feedwater heater string has a 3-valve bypass so tube repair does not trip boilers.
- Divided-waterbox condensers include an HP-LP bypass dump sparger rated to 105 MWth so one STG can isolate while the remaining boilers and GTs keep running. Note that `maint_stg2` sends 100.7 MWth through `COND-1` (2,408 kg/s CW, 155% of normal per-condenser share) without a separate spray-desuperheating water balance.
- Demineralized boiler makeup (`40GCA10/20`, 2x30 m3/h RO+EDI, peak 4.8 t/h) is separate from raw/filtered cooling-tower makeup (~202 t/h at COC 5).

## Modeling boundaries

- The solver uses fixed steady-state boundaries across all 9 modes: condenser pressure 0.075 bar(a), extraction pressures, turbine stage efficiencies, and flue-gas `cp_gas = 1.13 kJ/kg-K`. It does not model Stodola sliding pressure, dynamic CEP NPSH, or transient frequency droop during islanding.
- Design-basis parameters `header_heat_loss_frac`, `cfb_excess_air_coal`, `cfb_excess_air_biomass`, and `cfb_so2_capture_eff` are reference targets serialized in `design_report.json` rather than coupled into a flue-gas energy balance.
- Black-start generators (`60BKA10..60`, 6x3.0 MWe = 15 MWe N+1) provide cranking power for GT-1, WTP, and critical auxiliaries only; the 15-minute Li-ion BESS bridges the 60 MW IT data center during restart.

## Bidirectional grid intertie

- The 132 kV double-bus GIS switchyard (`60ABA10/20`) uses two 100 MVA N+1 intertie transformers (`60BAT10/20`).
- Revenue bidirectional metering supports up to 90 MW export or 90 MW import at 0.95 power factor.
- Six 3.0 MWe HVO or diesel generators (`60BKA10..60`, N+1) provide black-start cranking power for dark-site restart.
