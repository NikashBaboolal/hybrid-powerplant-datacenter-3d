# Equipment schedule

Generated from `sim/layout.py` by `sim/verify_plant.py`. Do not edit by hand.

| Tag | Equipment | Redundancy | Qty (Inst/Req) | Rated Capacity | Design P/T | Isolation Valves | Online Maint. |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `10EKG10/20` | Natural Gas Metering, Filter & PRDS Skid | 2x100% | 2/1 | 22,000 Nm3/h (~15.8 t/h) per train | 55->32 bar(a), 35 C | DBB inlet/outlet + cross-tie bypass | Yes |
| `10MBA10/20` | Industrial Gas Turbine Generator (GT-1, GT-2) | N+1 | 2/1 | 28.0 MWe each (56.0 MWe total) | 11 kV, exhaust 540 C | Fuel gas DBB + guillotine exhaust damper | Yes |
| `10HAA10/20` | Drumless Once-Through Steam Generator (OTSG-1, OTSG-2) | N+1 | 2/1 | ~72 t/h steam each w/ duct burner | 72 bar(a), 525 C | FW isolation + HP MOV + bypass stack damper | Yes |
| `20HFA10/20` | Coal Storage Silos & Crushers (CS-1, CS-2) | 2x100% | 2/1 | ~1,700 t each (~2,008 m3 @ 0.85 t/m3; 8.0 days combined @ 100% coal) | Ambient, covered concrete | Diverter gates + dual belt feeders | Yes |
| `20HFB10` | Biomass Pellet Storage Dome & Hammermills | 1+1 | 1/1 | ~1,920 t usable (~2,960 m3 @ 0.65 t/m3; 3.0 days @ 100% bio / 7.5 days @ 40%) | Ambient, dry N2-monitored | Dual screw reclaimers + rotary airlocks | Yes |
| `20HAA10/20` | Multifuel CFB Boiler (CFB-1, CFB-2) | N+1 | 2/1 | 65 MWth fuel (~80 t/h steam each) | 72 bar(a), 525 C | HP MOV DBB + FW control station + flue damper | Yes |
| `20HLA10/20` | Limestone Silo, Baghouse & Common Twin-Flue Stack | N+1 | 2/1 | PM < 10 mg/Nm3, SO2 >= 92% capture | Stack 138 C (min 125 C) | Compartment dampers for online bag change | Yes |
| `30LBA10/20` | Sectionalized HP Ring Steam Header | Sectionalized Ring | 2/1 | 330 t/h header capacity | 72 bar(a), 525 C | 4x MOV bus-tie valves + DBB drains | Yes |
| `30MAA10/20` | Multistage Extraction-Condensing STG (STG-1, STG-2) | N+1 | 2/1 | 42.0 MWe each (84.0 MWe total) | HP/IP/LP, 11 kV, 0.075 bar exh. | Stop/control valves + extraction NRVs + MOVs | Yes |
| `40MAG10/20` | Divided-Waterbox Surface Condenser + Dump Bypass (COND-1/2) | 2x100% | 2/1 | 70 MWth cont. / 105 MWth w/ dump sparger | 0.075 bar(a), Tsat ~40.3 C | 4x CW isolation valves per divided box + HP-LP dump PRDS | Yes |
| `40LCB10/20/30` | Condensate Extraction Pumps (CEP-1/2/3) | 3x50% | 3/2 | 160 m3/h each, vertical can | 0.075->10 bar(a) | Suction/discharge MOV + check + drain | Yes |
| `40LCD10/20` | LP Feedwater Heater Train (LP-FWH1 & LP-FWH2) | 2x100% | 2/1 | Tube-and-shell w/ drain cooler | 0.65 & 2.0 bar ext., ->117 C | 3-valve maintenance bypass + ext. MOV | Yes |
| `40LAA10/20` | Spray-Tray Deaerator & Storage Tank (DA-1, DA-2) | 2x100% | 2/1 | 100% flow, 10 min retention each | 4.2 bar(a), ~145 C | Cross-tied steam/FW/outlet MOVs | Yes |
| `40LAC10/20/30` | VFD Multistage Boiler Feed Pumps (BFP-1/2/3) | 3x50% | 3/2 | 180 m3/h each, ~0.52 MW shaft (0.8 MWe motor frame) | 4.2->88 bar(a) | Suction DBB + discharge MOV + ARC valve | Yes |
| `40LAD10/20` | HP Feedwater Heater Train (HP-FWH3 & HP-FWH4) | 2x100% | 2/1 | U-tube header type w/ desuperheat | 9.0 & 19.0 bar ext., ->207 C | 3-valve maintenance bypass + ext. NRV | Yes |
| `40GCA10/20` | Water Treatment Plant (RO + EDI + Polisher) | 2x100% | 2/1 | 2x 30 m3/h demin (peak cycle makeup 4.8 t/h) | < 0.1 uS/cm, SiO2 < 20 ppb | Duty/standby skid headers + bypass | Yes |
| `50PAC10..60` | Hybrid Wet/Dry Cooling Tower Bank (CT-1..6) | N+1 | 6/5 | 28 MWth/cell (5+1 cells, 140 MWth N+1) | CW 35->25 C | Individual cell riser isolation valve | Yes |
| `60ABA10/20` | 132 kV Double-Bus GIS Switchyard & Metering | 2N | 2/1 | ±90 MW bidirectional | 132 kV, 50 Hz | Breaker-and-a-half + bus coupler | Yes |
| `60BAT10/20` | Grid Intertie Transformers (TX-1, TX-2) | N+1 | 2/1 | 100 MVA ONAN/ONAF each | 132/33 kV | HV/LV circuit breakers + earthing switches | Yes |
| `60BKA10..60` | Black-Start & Critical Aux Generators | N+1 | 6/5 | 3.0 MWe each (18 MWe installed) | 11 kV HVO/Diesel | Motorized bus-tie & auto-sync | Yes |
| `70HDA10..40` | Data Center Halls (DC-H1..H4) | 2N | 4/4 | 60 MW IT (4x15 MW) | H1/H2 air; H3/H4 DLC liquid | Dual A/B overhead busways & valve manifolds | Yes |
| `70UPS10/20` | 2N Static UPS & Li-ion BESS Vaults (Bus A & B) | 2N | 2/1 | 2x 60 MW / 15 MWh | 11 kV / 415 V dual-corded | External maintenance bypass switchgear | Yes |
| `70KCH10..60` | DC Chillers, Dry Coolers & Liquid-Cooling CDUs | N+1 | 6/5 | 6x 8 MWth air chillers + 22.5 MWth DLC dry coolers | CHW 12/20 C; DLC 32/42 C | Ring-header isolation & bypass valves | Yes |
| `80DCS10/20` | Integrated DCS / EPMS / DCIM Control Room | 2N | 2/1 | Redundant servers + dual fiber rings | IEC 61850 / Modbus TCP / OPC-UA | Dual A/B UPS power & hot-swap IO | Yes |
