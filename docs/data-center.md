# Data center design

The data center campus sits east of the 132 kV switchyard and receives dual independent power feeds designed for Tier III concurrent maintainability.

## Critical IT capacity

- Four modular halls (`70HDA10..40`) deliver 15.0 MW IT each for a total critical load of 60.0 MW IT.
- Halls 1 and 2 (`70HDA10`, `70HDA20`) serve enterprise cloud workloads with air cooling and rear-door heat exchangers (COP 4.9).
- Halls 3 and 4 (`70HDA30`, `70HDA40`) serve AI and HPC workloads using direct-to-chip warm-water liquid cooling (75% heat captured at COP 11.5) paired with supplementary air cooling (25% at COP 4.9).
- Hall 4 is modeled with an open-top cutaway in both CAD and the interactive web viewer to expose the five rack rows and overhead A/B busways.

## Electrical distribution (2N)

- Station 33 kV Bus A and Bus B feed independent `70UPS10` and `70UPS20` vaults containing static double-conversion UPS modules (96.5% efficiency) and Li-ion BESS banks.
- BESS sizing delivers 15 minutes of ride-through at full 60 MW IT critical load (15 MWh per bus, 30 MWh campus installed).
- Downstream `11 kV / 415 V` PDUs and dual-corded overhead busways (98.5% combined efficiency) allow live maintenance on either A or B path without interrupting IT racks.

## Cooling and waste-heat recovery

- Six magnetic-bearing centrifugal chillers (`70KCH10..60`, 8 MWth each, 5+1 N+1 = 40 MWth firm) serve 37.5 MWth of air-side load (30 MW from H1/H2 plus 7.5 MW residual from H3/H4). Dedicated adiabatic dry coolers reject the 22.5 MWth warm-water liquid-cooling loop.
- Redundant coolant distribution units (CDUs) supply 32 C / 42 C warm water to direct-to-chip cold plates with adiabatic dry coolers for free-cooling hours.
- A waste-heat recovery exchanger caps raw makeup preheat at 1.8 MWth (18 C to 34 C). In `normal_export`, actual recovered heat is 0.089 MWth (0.021 MWth in `gas_only`) because cycle makeup flow is 1.33 kg/s (4.8 t/h), entering the condenser hotwell directly.
- At 25 C ambient and 60 MW IT load, total facility load is 77.0 MW and design PUE is 1.284.

## Life safety and telemetry

- Clean-agent fire suppression (IG-541) protects halls, UPS vaults, and control rooms with VESDA early aspirating smoke detection.
- EPMS and DCIM telemetry terminate in the redundant DCS control room (`80DCS10/20`) over dual IEC 61850 and fiber rings.
