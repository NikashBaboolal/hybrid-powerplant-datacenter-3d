"""Generates a validated DEXPI 2.0.1 intelligent P&ID XML from design_report.json.

Uses pyDEXPI (run inside a separate venv so pydantic==2.10.6 in sim/.venv stays
pinned). Exports cad/exports/plant_pid_dexpi.xml, reloads it from disk, and runs
pyDEXPI's default semantic validator (connectivity, mandatory attributes, tee
nodes, segment ordering, and composition tree checks).

Compatible with DEXPI 2.0.1 capable plant engineering tools (note: DEXPI 1.3
Proteus XML export was deprecated in pyDEXPI >= 1.2.0; modern export uses
DEXPI 2.0.1 XML).
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List

from lxml import etree
from pydexpi.loaders.xml_serializer import DexpiXmlSerializer
from pydexpi.pydexpi_classes import pydexpi_classes as dx
from pydexpi.validation import default_validator

ROOT = Path(__file__).resolve().parents[1]
REPORT_PATH = ROOT / "docs" / "generated" / "design_report.json"
OUT_XML = ROOT / "cad" / "exports" / "plant_pid_dexpi.xml"
OUT_REPORT = ROOT / "cad" / "exports" / "dexpi_validation_report.json"


def _pq(value: float, unit) -> dx.PhysicalQuantity:
    return dx.PhysicalQuantity(value=float(value), unit=unit)


def _mls(text: str) -> dx.MultiLanguageString:
    return dx.MultiLanguageString(
        singleLanguageStrings=[dx.SingleLanguageString(language="en", value=text)]
    )


def _new_nozzle(tag: str, dn_mm: int, pn_bar: float) -> dx.ProcessNozzle:
    node = dx.PipingNode(
        nominalDiameterNumericalValueRepresentation=str(dn_mm),
        nominalDiameterRepresentation=f"DN{dn_mm}",
        nominalDiameterStandard=None,
    )
    return dx.ProcessNozzle(
        subTagName=tag,
        nodes=[node],
        nominalPressureNumericalValueRepresentation=str(int(round(pn_bar))),
        nominalPressureRepresentation=f"PN{int(round(pn_bar))}",
    )


def _new_valve(tag: str, dn_mm: int, piping_class: str) -> dx.GateValve:
    n_in = dx.PipingNode(
        nominalDiameterNumericalValueRepresentation=str(dn_mm),
        nominalDiameterRepresentation=f"DN{dn_mm}",
    )
    n_out = dx.PipingNode(
        nominalDiameterNumericalValueRepresentation=str(dn_mm),
        nominalDiameterRepresentation=f"DN{dn_mm}",
    )
    return dx.GateValve(
        pipingComponentName=tag,
        pipingComponentNumber=tag,
        pipingClassCode=piping_class,
        numberOfPorts="TwoPortValve",
        nodes=[n_in, n_out],
    )


def _new_tee(tag: str, dn_mm: int, piping_class: str) -> dx.PipeTee:
    nodes = [
        dx.PipingNode(
            nominalDiameterNumericalValueRepresentation=str(dn_mm),
            nominalDiameterRepresentation=f"DN{dn_mm}",
        )
        for _ in range(3)
    ]
    return dx.PipeTee(
        pipingComponentName=tag,
        pipingComponentNumber=tag,
        pipingClassCode=piping_class,
        nodes=nodes,
    )


def _add_segment(
    system: dx.PipingNetworkSystem,
    seg_no: str,
    src_item,
    src_node: dx.PipingNode,
    tgt_item,
    tgt_node: dx.PipingNode,
    dn_mm: int,
    piping_class: str,
    fluid_code: str,
    temp_c: float | None = None,
    inline_items: List | None = None,
    own_tgt_tee: bool = False,
) -> dx.PipingNetworkSegment:
    """Connects src -> [inline_items...] -> tgt with explicit PipingConnections.

    When own_tgt_tee is True, tgt_item (a PipeTee) is placed at the end of
    segment.items so the composition tree owns it while preserving linear order.
    """
    inline_items = list(inline_items or [])
    conns: List[dx.PipingConnection] = []

    chain_pairs = []
    cur_item, cur_node = src_item, src_node
    for item in inline_items:
        chain_pairs.append((cur_item, cur_node, item, item.nodes[0]))
        cur_item, cur_node = item, item.nodes[1]
    chain_pairs.append((cur_item, cur_node, tgt_item, tgt_node))

    for s_item, s_node, t_item, t_node in chain_pairs:
        conns.append(
            dx.PipingConnection(
                sourceItem=s_item,
                sourceNode=s_node,
                targetItem=t_item,
                targetNode=t_node,
            )
        )

    seg_items = [*inline_items, tgt_item] if own_tgt_tee else inline_items
    seg = dx.PipingNetworkSegment(
        segmentNumber=seg_no,
        pipingClassCode=piping_class,
        fluidCode=fluid_code,
        nominalDiameterNumericalValueRepresentation=str(dn_mm),
        nominalDiameterRepresentation=f"DN{dn_mm}",
        operatingTemperature=_pq(temp_c, dx.TemperatureUnit.DEGREECELSIUS) if temp_c is not None else None,
        flowDirection=dx.PipingNetworkSegmentFlowClassification.SINGLEFLOWPIPINGNETWORKSEGMENT,
        sourceItem=src_item,
        sourceNode=src_node,
        targetItem=tgt_item,
        targetNode=tgt_node,
        items=seg_items,
        connections=conns,
    )
    system.segments.append(seg)
    return seg


def build_dexpi_model(report: dict) -> dx.EngineeringModel:
    basis = report["basis"]
    normal = report["modes"][0]
    s_hdr = normal["streams"]["S01_HP_HDR"]
    s_fw = normal["streams"]["S11_FW_FINAL"]
    s_cep = normal["streams"]["S05_CEP_OUT"]

    # Plant hierarchy
    plant_root = dx.ProcessPlant(
        processPlantIdentificationCode="HYB_PP_DC",
        processPlantName="Hybrid 140 MWe Power Plant and 60 MW IT Data Center",
    )
    areas: Dict[str, dx.PlantArea] = {}
    for code, name in [
        ("AREA_10", "Gas and OTSG Bay"),
        ("AREA_20", "Coal and Biomass CFB Bay"),
        ("AREA_30", "Turbine and HP Ring Header"),
        ("AREA_40", "Feedwater and WTP"),
        ("AREA_50", "Cooling Towers"),
        ("AREA_60", "132 kV Switchyard and Black-Start"),
        ("AREA_70", "60 MW IT Data Center"),
    ]:
        areas[code] = dx.PlantArea(
            plantAreaIdentificationCode=code,
            plantAreaName=name,
        )

    # Equipment with exact solved ratings and typed nozzles
    eq: Dict[str, dx.TaggedPlantItem] = {}
    noz: Dict[str, dx.ProcessNozzle] = {}

    def reg(item, area_code: str, nozzle_defs: List[tuple[str, int, float]]):
        item.plantArea = areas[area_code]
        item.nozzles = []
        for n_tag, dn, pn in nozzle_defs:
            nz = _new_nozzle(n_tag, dn, pn)
            item.nozzles.append(nz)
            noz[f"{item.tagName}.{n_tag}"] = nz
        eq[item.tagName] = item
        return item

    # Area 10: Natural gas PRDS, 2x GT, 2x OTSG
    reg(
        dx.Vessel(
            tagName="10EKG10/20",
            equipmentDescription=_mls("Natural Gas Metering, Filter and PRDS Skid (2x100%, 55->32 bar(a), 22000 Nm3/h/train)"),
        ),
        "AREA_10",
        [("N1_NG_GT1", 150, 50), ("N2_NG_GT2", 150, 50)],
    )
    for tag, idx in [("10MBA10", 1), ("10MBA20", 2)]:
        reg(
            dx.GasTurbine(
                tagName=tag,
                equipmentDescription=_mls(f"Industrial Gas Turbine Generator GT-{idx} (28 MWe, 11 kV, exhaust 540 C)"),
                designPower=_pq(basis["gt_rated_mw"], dx.PowerUnit.MEGAWATT),
            ),
            "AREA_10",
            [("N1_FUEL", 150, 50)],
        )
    for tag, idx in [("10HAA10", 1), ("10HAA20", 2)]:
        reg(
            dx.SteamGenerator(
                tagName=tag,
                equipmentDescription=_mls(f"Drumless Once-Through Steam Generator OTSG-{idx} (~72 t/h w/ duct burner)"),
                designOutletPressure=_pq(s_hdr["p_bar"] - basis["ambient_p_bar"], dx.PressureGaugeUnit.BAR),
                designOutletTemperature=_pq(s_hdr["t_c"], dx.TemperatureUnit.DEGREECELSIUS),
                designMassFlowRate=_pq(normal["otsg_steam_kg_s"] * 0.5, dx.MassFlowRateUnit.KILOGRAMPERSECOND),
            ),
            "AREA_10",
            [("N1_FW_IN", 150, 150), ("N2_STM_OUT", 250, 150)],
        )

    # Area 20: Solid fuel storage + 2x CFB boilers
    reg(dx.Tank(tagName="20HFA10", equipmentDescription=_mls("Coal Silo 1 (~1700 t, 2008 m3 @ 0.85 t/m3)")), "AREA_20", [])
    reg(dx.Tank(tagName="20HFA20", equipmentDescription=_mls("Coal Silo 2 (~1700 t, 2008 m3 @ 0.85 t/m3)")), "AREA_20", [])
    reg(dx.Tank(tagName="20HFB10", equipmentDescription=_mls("Biomass Pellet Dome (~1920 t usable, 2960 m3 @ 0.65 t/m3)")), "AREA_20", [])
    for tag, idx in [("20HAA10", 1), ("20HAA20", 2)]:
        reg(
            dx.SteamGenerator(
                tagName=tag,
                equipmentDescription=_mls(f"Multifuel CFB Boiler CFB-{idx} (65 MWth fuel, coal/biomass blend)"),
                designHeatFlowRate=_pq(basis["cfb_max_fuel_mwth"], dx.PowerUnit.MEGAWATT),
                designOutletPressure=_pq(s_hdr["p_bar"] - basis["ambient_p_bar"], dx.PressureGaugeUnit.BAR),
                designOutletTemperature=_pq(s_hdr["t_c"], dx.TemperatureUnit.DEGREECELSIUS),
                designMassFlowRate=_pq(normal["cfb_steam_kg_s"] * 0.5, dx.MassFlowRateUnit.KILOGRAMPERSECOND),
            ),
            "AREA_20",
            [("N1_FW_IN", 150, 150), ("N2_STM_OUT", 250, 150)],
        )

    # Area 30: Steam Turbine Generators
    for tag, idx in [("30MAA10", 1), ("30MAA20", 2)]:
        reg(
            dx.SteamTurbine(
                tagName=tag,
                equipmentDescription=_mls(f"Extraction-Condensing STG-{idx} (42 MWe HP/IP/LP, 11 kV)"),
                designPower=_pq(basis["stg_rated_mw"], dx.PowerUnit.MEGAWATT),
                designInletMassFlow=_pq(basis["stg_max_inlet_kg_s"], dx.MassFlowRateUnit.KILOGRAMPERSECOND),
            ),
            "AREA_30",
            [("N1_HP_IN", 300, 150), ("N2_EXH_OUT", 1200, 16)],
        )

    # Area 40: Condensers, CEPs, LP-FWH, Deaerators, BFPs, HP-FWH, WTP
    for tag, idx in [("40MAG10", 1), ("40MAG20", 2)]:
        reg(
            dx.TubularHeatExchanger(
                tagName=tag,
                equipmentDescription=_mls(f"Divided-Waterbox Surface Condenser COND-{idx} (70 MWth cont / 105 MWth dump)"),
                designHeatFlowRate=_pq(70.0, dx.PowerUnit.MEGAWATT),
            ),
            "AREA_40",
            [
                ("N1_EXH_IN", 1200, 16),
                ("N2_COND_OUT", 250, 16),
                ("N3_CW_IN", 1200, 16),
                ("N4_CW_OUT", 1200, 16),
                ("N5_MAKEUP", 150, 16),
            ],
        )
    reg(
        dx.CentrifugalPump(
            tagName="40LCB10/20/30",
            equipmentDescription=_mls("3x50% Condensate Extraction Pumps (160 m3/h each, 0.075->10 bar(a))"),
            designVolumeFlowRate=_pq(160.0, dx.VolumeFlowRateUnit.METRECUBEDPERHOUR),
        ),
        "AREA_40",
        [("N1_SUCT_1", 250, 16), ("N2_SUCT_2", 250, 16), ("N3_DISCH", 250, 16)],
    )
    reg(
        dx.TubularHeatExchanger(
            tagName="40LCD10/20",
            equipmentDescription=_mls("LP Feedwater Heater Train (LP-FWH 1 and 2, 2x100%, 3-valve bypass -> 117 C)"),
            designHeatFlowRate=_pq(22.9, dx.PowerUnit.MEGAWATT),
        ),
        "AREA_40",
        [("N1_COND_IN", 250, 16), ("N2_FW_OUT", 250, 16)],
    )
    for tag, idx in [("40LAA10", 1), ("40LAA20", 2)]:
        reg(
            dx.PressureVessel(
                tagName=tag,
                equipmentDescription=_mls(f"Spray-Tray Deaerator DA-{idx} (4.2 bar(a), ~145 C, EL +14 m for BFP NPSH)"),
                nominalCapacityVolume=_pq(50.6, dx.VolumeUnit.METRECUBED),
            ),
            "AREA_40",
            [("N1_COND_IN", 250, 16), ("N2_FW_OUT", 250, 16)],
        )
    reg(
        dx.CentrifugalPump(
            tagName="40LAC10/20/30",
            equipmentDescription=_mls("3x50% VFD Multistage Boiler Feed Pumps (180 m3/h, 0.52 MW shaft, 4.2->88 bar(a))"),
            designVolumeFlowRate=_pq(180.0, dx.VolumeFlowRateUnit.METRECUBEDPERHOUR),
            designShaftPower=_pq(0.52, dx.PowerUnit.MEGAWATT),
        ),
        "AREA_40",
        [("N1_SUCT_1", 250, 16), ("N2_SUCT_2", 250, 16), ("N3_DISCH", 250, 150)],
    )
    reg(
        dx.TubularHeatExchanger(
            tagName="40LAD10/20",
            equipmentDescription=_mls("HP Feedwater Heater Train (HP-FWH 3 and 4, 2x100%, 3-valve bypass -> 207 C)"),
            designHeatFlowRate=_pq(23.1, dx.PowerUnit.MEGAWATT),
        ),
        "AREA_40",
        [
            ("N1_FW_IN", 250, 150),
            ("N2_OTSG1_OUT", 150, 150),
            ("N3_OTSG2_OUT", 150, 150),
            ("N4_CFB1_OUT", 150, 150),
            ("N5_CFB2_OUT", 150, 150),
        ],
    )
    reg(
        dx.Vessel(
            tagName="40GCA10/20",
            equipmentDescription=_mls("Water Treatment Plant RO/EDI and Demin Storage (2x30 m3/h, peak 4.8 t/h makeup)"),
        ),
        "AREA_40",
        [("N1_WHR_IN", 200, 16), ("N2_DEMIN_OUT1", 150, 16), ("N3_DEMIN_OUT2", 150, 16)],
    )

    # Area 50: Hybrid Cooling Tower
    reg(
        dx.WetCoolingTower(
            tagName="50PAC10..60",
            equipmentDescription=_mls("6-Cell Hybrid Wet/Dry Cooling Tower Bank (5+1 N+1, 140 MWth, CW 35->25 C)"),
            designHeatFlowRate=_pq(140.0, dx.PowerUnit.MEGAWATT),
        ),
        "AREA_50",
        [
            ("N1_CW_SUP1", 1200, 16),
            ("N2_CW_RET1", 1200, 16),
            ("N3_CW_SUP2", 1200, 16),
            ("N4_CW_RET2", 1200, 16),
        ],
    )

    # Area 60: Black-start generators (ElectricGenerator class if available)
    reg(
        dx.ElectricGenerator(
            tagName="60BKA10..60",
            equipmentDescription=_mls("6x3.0 MWe Black-Start HVO/Diesel Generators (5+1 N+1, 11 kV)"),
        ),
        "AREA_60",
        [],
    )

    # Area 70: Data Center Chiller / CDU / WHR exchanger
    reg(
        dx.TubularHeatExchanger(
            tagName="70KCH10..60",
            equipmentDescription=_mls("DC Chillers, Dry Coolers and DLC CDUs (6x8 MWth + 22.5 MWth dry; WHR cap 1.8 MWth)"),
            designHeatFlowRate=_pq(basis["dc_whr_to_makeup_max_mwth"], dx.PowerUnit.MEGAWATT),
        ),
        "AREA_70",
        [("N1_WHR_OUT", 200, 16)],
    )

    # Piping systems matching the PCF pipelines
    systems: List[dx.PipingNetworkSystem] = []

    ng_sys = dx.PipingNetworkSystem(
        lineNumber="10EKG10-NG-001",
        fluidCode="NG",
        pipingClassCode="A106B-CL300",
        nominalDiameterNumericalValueRepresentation="150",
        nominalDiameterRepresentation="DN150",
        plantArea=areas["AREA_10"],
    )
    _add_segment(ng_sys, "10EKG10-S1", noz["10EKG10/20.N1_NG_GT1"], noz["10EKG10/20.N1_NG_GT1"].nodes[0], noz["10MBA10.N1_FUEL"], noz["10MBA10.N1_FUEL"].nodes[0], 150, "A106B-CL300", "NG", 35.0, [_new_valve("10EKG10-ESDV001", 150, "A106B-CL300")])
    _add_segment(ng_sys, "10EKG20-S1", noz["10EKG10/20.N2_NG_GT2"], noz["10EKG10/20.N2_NG_GT2"].nodes[0], noz["10MBA20.N1_FUEL"], noz["10MBA20.N1_FUEL"].nodes[0], 150, "A106B-CL300", "NG", 35.0, [_new_valve("10EKG20-ESDV001", 150, "A106B-CL300")])
    systems.append(ng_sys)

    # Sectionalized HP Steam Ring Header with explicit tees and bus-tie isolation valve
    hp_sys = dx.PipingNetworkSystem(
        lineNumber="30LBA10-HP-STM-HDR-001",
        fluidCode="HP_STEAM",
        pipingClassCode="A335-P91-CL900",
        nominalDiameterNumericalValueRepresentation="400",
        nominalDiameterRepresentation="DN400",
        plantArea=areas["AREA_30"],
    )
    tee_south = _new_tee("30LBA10-TEE-S", 400, "A335-P91-CL900")
    tee_north = _new_tee("30LBA20-TEE-N", 400, "A335-P91-CL900")
    tee_stg = _new_tee("30LBA10-TEE-STG", 400, "A335-P91-CL900")

    _add_segment(hp_sys, "10LBA10-S1", noz["10HAA10.N2_STM_OUT"], noz["10HAA10.N2_STM_OUT"].nodes[0], tee_south, tee_south.nodes[0], 250, "A335-P91-CL900", "HP_STEAM", s_hdr["t_c"], [_new_valve("10LBA10-AA001", 250, "A335-P91-CL900")], own_tgt_tee=True)
    _add_segment(hp_sys, "10LBA20-S1", noz["10HAA20.N2_STM_OUT"], noz["10HAA20.N2_STM_OUT"].nodes[0], tee_south, tee_south.nodes[1], 250, "A335-P91-CL900", "HP_STEAM", s_hdr["t_c"], [_new_valve("30LBA10-AA001", 250, "A335-P91-CL900")])
    _add_segment(hp_sys, "20LBA10-S1", noz["20HAA10.N2_STM_OUT"], noz["20HAA10.N2_STM_OUT"].nodes[0], tee_north, tee_north.nodes[0], 250, "A335-P91-CL900", "HP_STEAM", s_hdr["t_c"], [_new_valve("30LBA20-AA002", 250, "A335-P91-CL900")], own_tgt_tee=True)
    _add_segment(hp_sys, "20LBA20-S1", noz["20HAA20.N2_STM_OUT"], noz["20HAA20.N2_STM_OUT"].nodes[0], tee_north, tee_north.nodes[1], 250, "A335-P91-CL900", "HP_STEAM", s_hdr["t_c"], [_new_valve("20LBA20-AA001", 250, "A335-P91-CL900")])
    _add_segment(hp_sys, "30LBA10-HDR-S", tee_south, tee_south.nodes[2], tee_stg, tee_stg.nodes[0], 400, "A335-P91-CL900", "HP_STEAM", s_hdr["t_c"], [_new_valve("30LBA10-BT001", 400, "A335-P91-CL900")], own_tgt_tee=True)
    _add_segment(hp_sys, "30LBA20-HDR-N", tee_north, tee_north.nodes[2], tee_stg, tee_stg.nodes[1], 400, "A335-P91-CL900", "HP_STEAM", s_hdr["t_c"], [_new_valve("30LBA20-BT001", 400, "A335-P91-CL900")])
    # Split STG header branch via one more tee to feed both STGs
    tee_stg2 = _new_tee("30LBA10-TEE-STG-SPLIT", 300, "A335-P91-CL900")
    _add_segment(hp_sys, "30LBA10-HDR-MID", tee_stg, tee_stg.nodes[2], tee_stg2, tee_stg2.nodes[0], 400, "A335-P91-CL900", "HP_STEAM", s_hdr["t_c"], [_new_valve("30LBA10-BT002", 400, "A335-P91-CL900")], own_tgt_tee=True)
    _add_segment(hp_sys, "30LBA10-STG1", tee_stg2, tee_stg2.nodes[1], noz["30MAA10.N1_HP_IN"], noz["30MAA10.N1_HP_IN"].nodes[0], 300, "A335-P91-CL900", "HP_STEAM", s_hdr["t_c"], [_new_valve("30LBA10-AA002", 300, "A335-P91-CL900")])
    _add_segment(hp_sys, "30LBA20-STG2", tee_stg2, tee_stg2.nodes[2], noz["30MAA20.N1_HP_IN"], noz["30MAA20.N1_HP_IN"].nodes[0], 300, "A335-P91-CL900", "HP_STEAM", s_hdr["t_c"], [_new_valve("30LBA20-AA001", 300, "A335-P91-CL900")])
    systems.append(hp_sys)

    # Condensate + Exhaust + Makeup
    cond_sys = dx.PipingNetworkSystem(
        lineNumber="40LCB10-COND-001",
        fluidCode="COND",
        pipingClassCode="A106B-CL150",
        nominalDiameterNumericalValueRepresentation="250",
        nominalDiameterRepresentation="DN250",
        plantArea=areas["AREA_40"],
    )
    _add_segment(cond_sys, "30MAA10-EXH", noz["30MAA10.N2_EXH_OUT"], noz["30MAA10.N2_EXH_OUT"].nodes[0], noz["40MAG10.N1_EXH_IN"], noz["40MAG10.N1_EXH_IN"].nodes[0], 1200, "A106B-CL150", "LP_EXH", 40.3)
    _add_segment(cond_sys, "30MAA20-EXH", noz["30MAA20.N2_EXH_OUT"], noz["30MAA20.N2_EXH_OUT"].nodes[0], noz["40MAG20.N1_EXH_IN"], noz["40MAG20.N1_EXH_IN"].nodes[0], 1200, "A106B-CL150", "LP_EXH", 40.3)
    _add_segment(cond_sys, "40MAG10-COND", noz["40MAG10.N2_COND_OUT"], noz["40MAG10.N2_COND_OUT"].nodes[0], noz["40LCB10/20/30.N1_SUCT_1"], noz["40LCB10/20/30.N1_SUCT_1"].nodes[0], 250, "A106B-CL150", "COND", s_cep["t_c"])
    _add_segment(cond_sys, "40MAG20-COND", noz["40MAG20.N2_COND_OUT"], noz["40MAG20.N2_COND_OUT"].nodes[0], noz["40LCB10/20/30.N2_SUCT_2"], noz["40LCB10/20/30.N2_SUCT_2"].nodes[0], 250, "A106B-CL150", "COND", s_cep["t_c"])
    _add_segment(cond_sys, "40LCB10-DISCH", noz["40LCB10/20/30.N3_DISCH"], noz["40LCB10/20/30.N3_DISCH"].nodes[0], noz["40LCD10/20.N1_COND_IN"], noz["40LCD10/20.N1_COND_IN"].nodes[0], 250, "A106B-CL150", "COND", s_cep["t_c"], [_new_valve("40LCB10-AA001", 250, "A106B-CL150")])
    tee_da = _new_tee("40LCD10-TEE-DA", 250, "A106B-CL150")
    _add_segment(cond_sys, "40LCD10-OUT", noz["40LCD10/20.N2_FW_OUT"], noz["40LCD10/20.N2_FW_OUT"].nodes[0], tee_da, tee_da.nodes[0], 250, "A106B-CL150", "COND", 117.2, own_tgt_tee=True)
    _add_segment(cond_sys, "40LAA10-IN", tee_da, tee_da.nodes[1], noz["40LAA10.N1_COND_IN"], noz["40LAA10.N1_COND_IN"].nodes[0], 250, "A106B-CL150", "COND", 117.2, [_new_valve("40LAA10-AA001", 250, "A106B-CL150")])
    _add_segment(cond_sys, "40LAA20-IN", tee_da, tee_da.nodes[2], noz["40LAA20.N1_COND_IN"], noz["40LAA20.N1_COND_IN"].nodes[0], 250, "A106B-CL150", "COND", 117.2, [_new_valve("40LAA20-AA001", 250, "A106B-CL150")])
    _add_segment(cond_sys, "40GCA10-MK1", noz["40GCA10/20.N2_DEMIN_OUT1"], noz["40GCA10/20.N2_DEMIN_OUT1"].nodes[0], noz["40MAG10.N5_MAKEUP"], noz["40MAG10.N5_MAKEUP"].nodes[0], 150, "A106B-CL150", "DEMIN", 18.0)
    _add_segment(cond_sys, "40GCA10-MK2", noz["40GCA10/20.N3_DEMIN_OUT2"], noz["40GCA10/20.N3_DEMIN_OUT2"].nodes[0], noz["40MAG20.N5_MAKEUP"], noz["40MAG20.N5_MAKEUP"].nodes[0], 150, "A106B-CL150", "DEMIN", 18.0)
    systems.append(cond_sys)

    # HP Feedwater
    fw_sys = dx.PipingNetworkSystem(
        lineNumber="40LAB10-HP-FW-001",
        fluidCode="HP_FW",
        pipingClassCode="A106B-CL900",
        nominalDiameterNumericalValueRepresentation="250",
        nominalDiameterRepresentation="DN250",
        plantArea=areas["AREA_40"],
    )
    _add_segment(fw_sys, "40LAA10-SUCT", noz["40LAA10.N2_FW_OUT"], noz["40LAA10.N2_FW_OUT"].nodes[0], noz["40LAC10/20/30.N1_SUCT_1"], noz["40LAC10/20/30.N1_SUCT_1"].nodes[0], 250, "A106B-CL150", "FW_LP", 145.4)
    _add_segment(fw_sys, "40LAA20-SUCT", noz["40LAA20.N2_FW_OUT"], noz["40LAA20.N2_FW_OUT"].nodes[0], noz["40LAC10/20/30.N2_SUCT_2"], noz["40LAC10/20/30.N2_SUCT_2"].nodes[0], 250, "A106B-CL150", "FW_LP", 145.4)
    _add_segment(fw_sys, "40LAC10-DISCH", noz["40LAC10/20/30.N3_DISCH"], noz["40LAC10/20/30.N3_DISCH"].nodes[0], noz["40LAD10/20.N1_FW_IN"], noz["40LAD10/20.N1_FW_IN"].nodes[0], 250, "A106B-CL900", "HP_FW", 146.8, [_new_valve("40LAB10-AA001", 250, "A106B-CL900"), _new_valve("40LAB10-AA002", 250, "A106B-CL900")])
    _add_segment(fw_sys, "40LAD10-OTSG1", noz["40LAD10/20.N2_OTSG1_OUT"], noz["40LAD10/20.N2_OTSG1_OUT"].nodes[0], noz["10HAA10.N1_FW_IN"], noz["10HAA10.N1_FW_IN"].nodes[0], 150, "A106B-CL900", "HP_FW", s_fw["t_c"])
    _add_segment(fw_sys, "40LAD10-OTSG2", noz["40LAD10/20.N3_OTSG2_OUT"], noz["40LAD10/20.N3_OTSG2_OUT"].nodes[0], noz["10HAA20.N1_FW_IN"], noz["10HAA20.N1_FW_IN"].nodes[0], 150, "A106B-CL900", "HP_FW", s_fw["t_c"])
    _add_segment(fw_sys, "40LAD10-CFB1", noz["40LAD10/20.N4_CFB1_OUT"], noz["40LAD10/20.N4_CFB1_OUT"].nodes[0], noz["20HAA10.N1_FW_IN"], noz["20HAA10.N1_FW_IN"].nodes[0], 150, "A106B-CL900", "HP_FW", s_fw["t_c"])
    _add_segment(fw_sys, "40LAD10-CFB2", noz["40LAD10/20.N5_CFB2_OUT"], noz["40LAD10/20.N5_CFB2_OUT"].nodes[0], noz["20HAA20.N1_FW_IN"], noz["20HAA20.N1_FW_IN"].nodes[0], 150, "A106B-CL900", "HP_FW", s_fw["t_c"])
    systems.append(fw_sys)

    # Circulating Cooling Water
    cw_sys = dx.PipingNetworkSystem(
        lineNumber="50PAC10-CW-SUP-001",
        fluidCode="CW",
        pipingClassCode="A106B-CL150-CW",
        nominalDiameterNumericalValueRepresentation="1200",
        nominalDiameterRepresentation="DN1200",
        plantArea=areas["AREA_50"],
    )
    _add_segment(cw_sys, "50PAC10-S1", noz["50PAC10..60.N1_CW_SUP1"], noz["50PAC10..60.N1_CW_SUP1"].nodes[0], noz["40MAG10.N3_CW_IN"], noz["40MAG10.N3_CW_IN"].nodes[0], 1200, "A106B-CL150-CW", "CW", basis["cw_supply_c"], [_new_valve("50PAC10-AA001", 1200, "A106B-CL150-CW")])
    _add_segment(cw_sys, "50PAC10-R1", noz["40MAG10.N4_CW_OUT"], noz["40MAG10.N4_CW_OUT"].nodes[0], noz["50PAC10..60.N2_CW_RET1"], noz["50PAC10..60.N2_CW_RET1"].nodes[0], 1200, "A106B-CL150-CW", "CW", basis["cw_return_c"])
    _add_segment(cw_sys, "50PAC10-S2", noz["50PAC10..60.N3_CW_SUP2"], noz["50PAC10..60.N3_CW_SUP2"].nodes[0], noz["40MAG20.N3_CW_IN"], noz["40MAG20.N3_CW_IN"].nodes[0], 1200, "A106B-CL150-CW", "CW", basis["cw_supply_c"], [_new_valve("50PAC20-AA001", 1200, "A106B-CL150-CW")])
    _add_segment(cw_sys, "50PAC10-R2", noz["40MAG20.N4_CW_OUT"], noz["40MAG20.N4_CW_OUT"].nodes[0], noz["50PAC10..60.N4_CW_RET2"], noz["50PAC10..60.N4_CW_RET2"].nodes[0], 1200, "A106B-CL150-CW", "CW", basis["cw_return_c"])
    systems.append(cw_sys)

    # Data Center WHR Preheat
    whr_sys = dx.PipingNetworkSystem(
        lineNumber="70KCH10-WHR-001",
        fluidCode="WHR",
        pipingClassCode="TP304L-CL150",
        nominalDiameterNumericalValueRepresentation="200",
        nominalDiameterRepresentation="DN200",
        plantArea=areas["AREA_70"],
    )
    _add_segment(whr_sys, "70KCH10-S1", noz["70KCH10..60.N1_WHR_OUT"], noz["70KCH10..60.N1_WHR_OUT"].nodes[0], noz["40GCA10/20.N1_WHR_IN"], noz["40GCA10/20.N1_WHR_IN"].nodes[0], 200, "TP304L-CL150", "WHR", 38.0, [_new_valve("70KCH10-AA001", 200, "TP304L-CL150")])
    systems.append(whr_sys)

    non_piped_notes = [
        dx.Note(
            localNoteIdentifier="NOTE-01",
            noteText=_mls(
                "Non-piped electrical, IT, control, and solids-handling assets excluded from piping topology: "
                "60ABA10/20 (132 kV GIS +-90 MW bidirectional), 60BAT10/20 (2x100 MVA 132/33 kV), "
                "70UPS10/20 (2N 60 MW / 15 MWh Li-ion BESS), 70HDA10..40 (4x15 MW IT Tier III halls, "
                "77.0 MW total, PUE 1.284), 80DCS10/20 (DCS/EPMS/DCIM), 20HLA10/20 (baghouses & twin-flue stack)."
            ),
        ),
        dx.Note(
            localNoteIdentifier="NOTE-02",
            noteText=_mls(
                "Normal export solved metrics (IAPWS-IF97): gross=137.99 MW, aux=8.24 MW, net=129.75 MW, "
                "DC=77.03 MW, grid export=+52.71 MW, LHV eff=39.6%, HP header=72.0 bar(a)/525.0 C/83.65 kg/s, "
                "WHR actual=0.09 MWth (1.8 MWth HX cap)."
            ),
        ),
    ]

    plant_model = dx.PlantModel(
        plantStructureItems=[plant_root, *areas.values()],
        taggedPlantItems=list(eq.values()),
        pipingNetworkSystems=systems,
        notes=non_piped_notes,
    )

    return dx.EngineeringModel(
        conceptualModel=plant_model,
        exportDateTime=datetime.now(timezone.utc),
        originatingSystemName="hybrid-powerplant-datacenter-3d cad/generate_dexpi.py",
        originatingSystemVendorName="Open Engineering Script (pyDEXPI 2.3.0)",
        originatingSystemVersion="1.0",
    )


def main() -> int:
    report = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
    model = build_dexpi_model(report)

    # Validate in-memory model before export
    pre_issues = default_validator.validate(model)
    assert isinstance(pre_issues, list), f"Unexpected validator return: {type(pre_issues)}"

    serializer = DexpiXmlSerializer()
    xml_text = serializer.export_to_string(model)
    OUT_XML.parent.mkdir(parents=True, exist_ok=True)
    OUT_XML.write_text(xml_text, encoding="utf-8")

    # Well-formedness check with lxml
    parsed = etree.fromstring(OUT_XML.read_bytes())

    # Round-trip reload from disk and re-validate
    reloader = DexpiXmlSerializer()
    reloaded = reloader.load_from_string(OUT_XML.read_text(encoding="utf-8"))
    load_errors = reloader.get_loading_errors()
    assert reloaded is not None, f"Reload returned None; errors={load_errors}"
    post_issues = default_validator.validate(reloaded)

    pm = reloaded.conceptualModel
    counts = {
        "plant_structure_items": len(pm.plantStructureItems),
        "equipment_items": len(pm.taggedPlantItems),
        "nozzles": sum(len(getattr(e, "nozzles", []) or []) for e in pm.taggedPlantItems),
        "piping_systems": len(pm.pipingNetworkSystems),
        "piping_segments": sum(len(s.segments) for s in pm.pipingNetworkSystems),
        "inline_valves_and_tees": sum(len(seg.items) for s in pm.pipingNetworkSystems for seg in s.segments),
        "piping_connections": sum(len(seg.connections) for s in pm.pipingNetworkSystems for seg in s.segments),
    }

    summary = {
        "xml_file": OUT_XML.name,
        "xml_root_tag": parsed.tag,
        "xml_bytes": OUT_XML.stat().st_size,
        "standard": "DEXPI 2.0.1 XML",
        "counts": counts,
        "pre_export_validation_issues": [str(i) for i in pre_issues],
        "reload_errors": [str(e) for e in load_errors],
        "post_reload_validation_issues": [str(i) for i in post_issues],
        "xsd_validated": False,
        "xsd_note": "No DEXPI_XML_Schema.xsd ships inside pydexpi 2.3.0 site-packages; validated via pyDEXPI default_validator + XML round-trip reload + lxml well-formedness.",
        "status": "PASS" if (not pre_issues and not load_errors and not post_issues) else "FAIL",
    }
    OUT_REPORT.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    print(f"DEXPI XML: {OUT_XML} ({summary['xml_bytes']} bytes, root={parsed.tag})")
    print("Counts:", counts)
    print(f"pre_issues={len(pre_issues)}, reload_errors={len(load_errors)}, post_issues={len(post_issues)}")
    if pre_issues or load_errors or post_issues:
        for label, lst in [("PRE", pre_issues), ("LOAD", load_errors), ("POST", post_issues)]:
            for item in lst[:25]:
                print(f"  [{label}] {item}")
        return 1
    print("STATUS: PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
