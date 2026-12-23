# CADCraft round-trip report

- Corpus: `C:\Users\nikas\.gemini\antigravity\scratch\hybrid-powerplant-datacenter-3d\cad\exports`
- Generated: 2026-12-23 12:49 UTC by CADCraft 0.22.1
- Tolerance for numbers: 1e-6 absolute + 1e-9 relative
- Files: 4 (4 opened, 0 failed to open); round trips: 8 (0 failed to save, 0 failed to reopen, 0 without any difference); crashes: 0
- Lost on save (records a writer can't write): none

Each file is opened, saved in its own format and in the other one, and the saved file is reopened and compared with the drawing first opened. *Read* counts what the file holds that the drawing read from it doesn't (for a DWG: its DXF rendition). Lost/added/changed count items (entities, records, values).

## Summary

| File | Format | Size | Open | Read lost | Round trip | Save | Reopen | Not written | Lost | Added | Changed |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `plant_pid.dwg` | DWG AC1024 | 15 KB | ok (0.0 s) | 0 | dwg → dwg | ok | ok | 0 | 1 | 1 | 9 |
| | | | | | dwg → dxf | ok | ok | 0 | 52 | 5 | 9 |
| `plant_pid.dxf` | DXF AC1024 | 41 KB | ok (0.0 s) | 0 | dxf → dxf | ok | ok | 0 | 191 | 0 | 17 |
| | | | | | dxf → dwg | ok | ok | 0 | 84 | 10 | 77 |
| `site_plot_plan.dwg` | DWG AC1024 | 17 KB | ok (0.0 s) | 0 | dwg → dwg | ok | ok | 0 | 1 | 1 | 9 |
| | | | | | dwg → dxf | ok | ok | 0 | 52 | 5 | 9 |
| `site_plot_plan.dxf` | DXF AC1024 | 51 KB | ok (0.0 s) | 0 | dxf → dxf | ok | ok | 0 | 191 | 0 | 94 |
| | | | | | dxf → dwg | ok | ok | 0 | 84 | 10 | 155 |

## By category (all round trips)

| Category | Lost | Added | Changed |
|---|---|---|---|
| handles | 0 | 0 | 68 |
| geometry | 0 | 0 | 154 |
| properties | 0 | 0 | 35 |
| objects | 4 | 20 | 48 |
| dictionary entries | 0 | 2 | 0 |
| classes | 0 | 0 | 2 |
| header | 652 | 10 | 72 |

## Files

### `plant_pid.dwg`

- DWG AC1024, 15 KB
- Open: ok in 0.0 s: 111 entities in model and paper space, 0 blocks holding 0 entities, 17 layers, 18 unmodelled objects kept
- Objects in the file: ACDBDICTIONARYWDFLT 1, ACDBPLACEHOLDER 1, DICTIONARY 13 (6 kept as unmodelled), DICTIONARYVAR 9 (9 kept as unmodelled), LAYOUT 2, MATERIAL 3 (3 kept as unmodelled), MLEADERSTYLE 1, MLINESTYLE 1, SCALE 17, TABLESTYLE 1, XRECORD 2

#### dwg → dwg

- Saved 15 KB and reopened in 0.1 s: 1 lost, 1 added, 9 changed

By category (lost/added/changed): handles 0/0/2 · objects 1/1/7

| Category | Change | Where | Detail |
|---|---|---|---|
| objects | changed | DICTIONARY 115A | type DICTIONARY → DICTIONARYVAR |
| objects | changed | DICTIONARYVAR 115B | first difference at group #7: 1 `Standard` → 1 `1:1` |
| objects | changed | DICTIONARYVAR 115C | first difference at group #7: 1 `Standard` → 1 `2` |
| objects | changed | DICTIONARYVAR 115D | first difference at group #7: 1 `1:1` → 1 `1` |
| objects | changed | DICTIONARYVAR 115E | first difference at group #7: 1 `2` → 1 `0` |
| objects | changed | DICTIONARYVAR 115F | first difference at group #7: 1 `1` → 1 `0` |
| objects | added | objects DICTIONARY | 1 added: 1158 |
| objects | changed | DICTIONARYVAR 1160→1159 | first difference at group #7: 1 `0` → 1 `Standard` |
| objects | lost | objects DICTIONARYVAR | 1 lost: 1161 |
| handles | changed | DICTIONARYVAR objects | 1 DICTIONARYVAR objects got new handles (e.g. 1160 → 1159) |
| handles | changed | dictionary entries | 1 dictionary entries got new handles (e.g. AcDbVariableDictionary: 115A → 1158) |

#### dwg → dxf

- Saved 40 KB and reopened in 0.0 s: 52 lost, 5 added, 9 changed

By category (lost/added/changed): handles 0/0/2 · objects 1/1/7 · header 51/4/0

| Category | Change | Where | Detail |
|---|---|---|---|
| objects | changed | DICTIONARY 115A | type DICTIONARY → DICTIONARYVAR |
| objects | changed | DICTIONARYVAR 115B | first difference at group #7: 1 `Standard` → 1 `1:1` |
| objects | changed | DICTIONARYVAR 115C | first difference at group #7: 1 `Standard` → 1 `2` |
| objects | changed | DICTIONARYVAR 115D | first difference at group #7: 1 `1:1` → 1 `1` |
| objects | changed | DICTIONARYVAR 115E | first difference at group #7: 1 `2` → 1 `0` |
| objects | changed | DICTIONARYVAR 115F | first difference at group #7: 1 `1` → 1 `0` |
| objects | added | objects DICTIONARY | 1 added: 1158 |
| objects | changed | DICTIONARYVAR 1160→1159 | first difference at group #7: 1 `0` → 1 `Standard` |
| objects | lost | objects DICTIONARYVAR | 1 lost: 1161 |
| header | lost | $3DDWFPREC | 2.0000 |
| header | lost | $ACADMAINTVER | 0 |
| header | lost | $DGNFRAME | 0 |
| header | lost | $DIMALTTD | 4 |
| header | lost | $DIMALTTZ | 0 |
| header | lost | $DIMLTEX1 | "ByBlock" |
| header | lost | $DIMLTEX2 | "ByBlock" |
| header | lost | $DIMLTYPE | "ByBlock" |
| header | lost | $DIMSAH | 0 |
| header | lost | $DIMUPT | 0 |
| header | lost | $DISPSILH | 1 |
| header | lost | $DWFFRAME | 2 |
| header | lost | $INTERFERECOLOR | 1 |
| header | lost | $LIGHTGLYPHDISPLAY | 1 |
| header | lost | $MAXACTVP | 64 |
| header | lost | $OSMODE | 0 |
| header | lost | $PELEVATION | 0.0000 |
| header | lost | $PLIMCHECK | 0 |
| header | lost | $PLINEGEN | 0 |
| header | lost | $PSOLHEIGHT | 4.0000 |
| header | lost | $PSOLWIDTH | 0.2500 |
| header | lost | $QTEXTMODE | 0 |
| header | lost | $REALWORLDSCALE | 1 |
| header | lost | $SHOWHIST | 1 |
| header | lost | $SKETCHINC | 0.1000 |
| header | lost | $SKPOLY | 0 |
| header | lost | $SOLIDHIST | 0 |
| header | lost | $SPLFRAME | 0 |
| header | lost | $SPLINESEGS | 8 |
| header | lost | $SPLINETYPE | 6 |
| header | lost | $SURFTAB1 | 6 |
| header | lost | $SURFTAB2 | 6 |
| header | lost | $SURFTYPE | 6 |
| header | lost | $SURFU | 6 |
| header | lost | $SURFV | 6 |
| header | lost | $TILEMODE | 1 |
| header | lost | $TILEMODELIGHTSYNCH | 1 |
| header | lost | $UNITMODE | 0 |
| header | lost | $USERI1 | 0 |
| header | lost | $USERI2 | 0 |
| header | lost | $USERI3 | 0 |
| header | lost | $USERI4 | 0 |
| header | lost | $USERI5 | 0 |
| header | lost | $USERR1 | 0.0000 |
| header | lost | $USERR2 | 0.0000 |
| header | lost | $USERR3 | 0.0000 |
| header | lost | $USERR4 | 0.0000 |
| header | lost | $USERR5 | 0.0000 |
| header | lost | $VISRETAIN | 1 |
| header | lost | $WORLDVIEW | 1 |
| header | lost | $XCLIPFRAME | 2 |
| header | added | $DIMBLK | "" |
| header | added | $DIMBLK1 | "" |
| header | added | $DIMBLK2 | "" |
| header | added | $DIMLDRBLK | "" |
| handles | changed | DICTIONARYVAR objects | 1 DICTIONARYVAR objects got new handles (e.g. 1160 → 1159) |
| handles | changed | dictionary entries | 1 dictionary entries got new handles (e.g. AcDbVariableDictionary: 115A → 1158) |

### `plant_pid.dxf`

- DXF AC1024, 41 KB
- Open: ok in 0.0 s: 111 entities in model and paper space, 0 blocks holding 0 entities, 17 layers, 10 unmodelled objects kept
- Objects in the file: ACDBDICTIONARYWDFLT 1, ACDBPLACEHOLDER 1, DICTIONARY 12 (5 kept as unmodelled), DICTIONARYVAR 2 (2 kept as unmodelled), LAYOUT 2, MATERIAL 3 (3 kept as unmodelled), MLEADERSTYLE 1, MLINESTYLE 1

#### dxf → dxf

- Saved 39 KB and reopened in 0.0 s: 191 lost, 0 added, 17 changed

By category (lost/added/changed): handles 0/0/15 · header 191/0/2

| Category | Change | Where | Detail |
|---|---|---|---|
| header | lost | $3DDWFPREC | 2.0000 |
| header | lost | $ACADMAINTVER | 6 |
| header | lost | $CAMERADISPLAY | 0 |
| header | lost | $CAMERAHEIGHT | 0.0000 |
| header | lost | $CEPSNTYPE | 0 |
| header | lost | $CHAMFERC | 0.0000 |
| header | lost | $CHAMFERD | 0.0000 |
| header | lost | $CMATERIAL | "20" |
| header | lost | $CSHADOW | 0 |
| header | lost | $DGNFRAME | 2 |
| header | lost | $DIMADEC | 0 |
| header | lost | $DIMALT | 0 |
| header | lost | $DIMALTD | 3 |
| header | lost | $DIMALTF | 0.0394 |
| header | lost | $DIMALTRND | 0.0000 |
| header | lost | $DIMALTTD | 3 |
| header | lost | $DIMALTTZ | 0 |
| header | lost | $DIMALTU | 2 |
| header | lost | $DIMALTZ | 0 |
| header | lost | $DIMAPOST | "" |
| header | lost | $DIMARCSYM | 0 |
| header | lost | $DIMASO | 1 |
| header | lost | $DIMASZ | 2.5000 |
| header | lost | $DIMATFIT | 3 |
| header | lost | $DIMAUNIT | 0 |
| header | lost | $DIMAZIN | 0 |
| header | lost | $DIMBLK | "" |
| header | lost | $DIMBLK1 | "" |
| header | lost | $DIMBLK2 | "" |
| header | lost | $DIMCEN | 2.5000 |
| header | lost | $DIMCLRD | 0 |
| header | lost | $DIMCLRE | 0 |
| header | lost | $DIMCLRT | 0 |
| header | lost | $DIMDEC | 2 |
| header | lost | $DIMDLE | 0.0000 |
| header | lost | $DIMDLI | 3.7500 |
| header | lost | $DIMDSEP | "," |
| header | lost | $DIMEXE | 1.2500 |
| header | lost | $DIMEXO | 0.6250 |
| header | lost | $DIMFRAC | 0 |
| header | lost | $DIMFXL | 1.0000 |
| header | lost | $DIMFXLON | 0 |
| header | lost | $DIMGAP | 0.6250 |
| header | lost | $DIMJOGANG | 45.0000 |
| header | lost | $DIMJUST | 0 |
| header | lost | $DIMLDRBLK | "" |
| header | lost | $DIMLFAC | 1.0000 |
| header | lost | $DIMLIM | 0 |
| header | lost | $DIMLTEX1 | "" |
| header | lost | $DIMLTEX2 | "" |
| header | lost | $DIMLTYPE | "" |
| header | lost | $DIMLUNIT | 2 |
| header | lost | $DIMLWD | -2 |
| header | lost | $DIMLWE | -2 |
| header | lost | $DIMPOST | "" |
| header | lost | $DIMRND | 0.0000 |
| header | lost | $DIMSAH | 0 |
| header | lost | $DIMSD1 | 0 |
| header | lost | $DIMSD2 | 0 |
| header | lost | $DIMSE1 | 0 |
| header | lost | $DIMSE2 | 0 |
| header | lost | $DIMSHO | 1 |
| header | lost | $DIMSOXD | 0 |
| header | lost | $DIMTAD | 1 |
| header | lost | $DIMTDEC | 2 |
| header | lost | $DIMTFAC | 1.0000 |
| header | lost | $DIMTFILL | 0 |
| header | lost | $DIMTFILLCLR | 0 |
| header | lost | $DIMTIH | 0 |
| header | lost | $DIMTIX | 0 |
| header | lost | $DIMTM | 0.0000 |
| header | lost | $DIMTMOVE | 0 |
| header | lost | $DIMTOFL | 1 |
| header | lost | $DIMTOH | 0 |
| header | lost | $DIMTOL | 0 |
| header | lost | $DIMTOLJ | 0 |
| header | lost | $DIMTP | 0.0000 |
| header | lost | $DIMTSZ | 0.0000 |
| header | lost | $DIMTVP | 0.0000 |
| header | lost | $DIMTXSTY | "Standard" |
| header | lost | $DIMTXT | 2.5000 |
| header | lost | $DIMTXTDIRECTION | 0 |
| header | lost | $DIMTZIN | 8 |
| header | lost | $DIMUPT | 0 |
| header | lost | $DIMZIN | 8 |
| header | lost | $DISPSILH | 0 |
| header | lost | $DWFFRAME | 2 |
| header | lost | $ENDCAPS | 0 |
| header | changed | $EXTMAX | -100000000000000000000.0000,-100000000000000000000.0000,-10… → 420.0000,260.0000,0.0000 |
| header | changed | $EXTMIN | 100000000000000000000.0000,100000000000000000000.0000,10000… → 0.0000,0.0000,0.0000 |
| header | lost | $EXTNAMES | 1 |
| header | lost | $HALOGAP | 0 |
| header | lost | $HIDETEXT | 1 |
| header | lost | $HYPERLINKBASE | "" |
| header | lost | $INDEXCTL | 0 |
| header | lost | $INTERFERECOLOR | 256 |
| header | lost | $INTERSECTIONCOLOR | 257 |
| header | lost | $INTERSECTIONDISPLAY | 0 |
| header | lost | $JOINSTYLE | 0 |
| header | lost | $LASTSAVEDBY | "ezdxf" |
| header | lost | $LATITUDE | 37.7950 |
| header | lost | $LENSLENGTH | 50.0000 |
| header | lost | $LIGHTGLYPHDISPLAY | 1 |
| header | lost | $LIMCHECK | 0 |
| header | lost | $LOFTANG1 | 1.5708 |
| header | lost | $LOFTANG2 | 1.5708 |
| header | lost | $LOFTMAG1 | 0.0000 |
| header | lost | $LOFTMAG2 | 0.0000 |
| header | lost | $LOFTNORMALS | 1 |
| header | lost | $LOFTPARAM | 7 |
| header | lost | $LONGITUDE | -122.3940 |
| header | lost | $MAXACTVP | 64 |
| header | lost | $MENU | "." |
| header | lost | $NORTHDIRECTION | 0.0000 |
| header | lost | $OBSCOLOR | 257 |
| header | lost | $OBSLTYPE | 0 |
| header | lost | $OLESTARTUP | 0 |
| header | lost | $PELEVATION | 0.0000 |
| header | lost | $PEXTMAX | -100000000000000000000.0000,-100000000000000000000.0000,-100000000000000000000.0000 |
| header | lost | $PEXTMIN | 100000000000000000000.0000,100000000000000000000.0000,100000000000000000000.0000 |
| header | lost | $PINSBASE | 0.0000,0.0000,0.0000 |
| header | lost | $PLIMCHECK | 0 |
| header | lost | $PLIMMAX | 420.0000,297.0000,0.0000 |
| header | lost | $PLIMMIN | 0.0000,0.0000,0.0000 |
| header | lost | $PLINEGEN | 0 |
| header | lost | $PROJECTNAME | "" |
| header | lost | $PROXYGRAPHICS | 1 |
| header | lost | $PSOLHEIGHT | 0.0800 |
| header | lost | $PSOLWIDTH | 0.0050 |
| header | lost | $PSVPSCALE | 0.0000 |
| header | lost | $PUCSBASE | "" |
| header | lost | $PUCSNAME | "" |
| header | lost | $PUCSORG | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGBACK | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGBOTTOM | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGFRONT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGLEFT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGRIGHT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGTOP | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORTHOREF | "" |
| header | lost | $PUCSORTHOVIEW | 0 |
| header | lost | $PUCSXDIR | 1.0000,0.0000,0.0000 |
| header | lost | $PUCSYDIR | 0.0000,1.0000,0.0000 |
| header | lost | $QTEXTMODE | 0 |
| header | lost | $REALWORLDSCALE | 1 |
| header | lost | $SHADEDGE | 3 |
| header | lost | $SHADEDIF | 70 |
| header | lost | $SHADOWPLANELOCATION | 0.0000 |
| header | lost | $SHOWHIST | 1 |
| header | lost | $SKETCHINC | 1.0000 |
| header | lost | $SKPOLY | 0 |
| header | lost | $SOLIDHIST | 0 |
| header | lost | $SORTENTS | 127 |
| header | lost | $SPLFRAME | 0 |
| header | lost | $SPLINESEGS | 8 |
| header | lost | $SPLINETYPE | 6 |
| header | lost | $STEPSIZE | 100.0000 |
| header | lost | $STEPSPERSEC | 24.0000 |
| header | lost | $STYLESHEET | "" |
| header | lost | $SURFTAB1 | 6 |
| header | lost | $SURFTAB2 | 6 |
| header | lost | $SURFTYPE | 6 |
| header | lost | $SURFU | 6 |
| header | lost | $SURFV | 6 |
| header | lost | $TILEMODE | 1 |
| header | lost | $TILEMODELIGHTSYNCH | 1 |
| header | lost | $TIMEZONE | -8000 |
| header | lost | $TREEDEPTH | 3020 |
| header | lost | $UCSBASE | "" |
| header | lost | $UCSORGBACK | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGBOTTOM | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGFRONT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGLEFT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGRIGHT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGTOP | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORTHOREF | "" |
| header | lost | $UCSORTHOVIEW | 0 |
| header | lost | $UNITMODE | 0 |
| header | lost | $USERI1 | 0 |
| header | lost | $USERI2 | 0 |
| header | lost | $USERI3 | 0 |
| header | lost | $USERI4 | 0 |
| header | lost | $USERI5 | 0 |
| header | lost | $USERR1 | 0.0000 |
| header | lost | $USERR2 | 0.0000 |
| header | lost | $USERR3 | 0.0000 |
| header | lost | $USERR4 | 0.0000 |
| header | lost | $USERR5 | 0.0000 |
| header | lost | $USRTIMER | 1 |
| header | lost | $VISRETAIN | 1 |
| header | lost | $WORLDVIEW | 1 |
| header | lost | $XCLIPFRAME | 1 |
| header | lost | $XEDIT | 1 |
| handles | changed | DICTIONARY objects | 5 DICTIONARY objects got new handles (e.g. B → 114E) |
| handles | changed | DICTIONARYVAR objects | 2 DICTIONARYVAR objects got new handles (e.g. 2E → 1156) |
| handles | changed | MATERIAL objects | 3 MATERIAL objects got new handles (e.g. 1F → 1152) |
| handles | changed | dictionary entries | 5 dictionary entries got new handles (e.g. ACAD_COLOR: B → 114E) |

#### dxf → dwg

- Saved 15 KB and reopened in 0.1 s: 84 lost, 10 added, 77 changed

By category (lost/added/changed): handles 0/0/15 · properties 0/0/17 · objects 0/8/10 · dictionary entries 0/1/0 · classes 0/0/1 · header 84/1/34

| Category | Change | Where | Detail |
|---|---|---|---|
| objects | changed | DICTIONARY 2D→1155 | first difference at group #6: 350 `2E` → 360 `1156` |
| objects | changed | DICTIONARY B→114E | 4 groups → 5; first difference at group #3: 281 `1` → 280 `0` |
| objects | changed | DICTIONARY E→114F | 10 groups → 11; first difference at group #3: 281 `1` → 280 `0` |
| objects | changed | DICTIONARY 11→1150 | 4 groups → 5; first difference at group #3: 281 `1` → 280 `0` |
| objects | changed | DICTIONARY 16→1151 | 4 groups → 5; first difference at group #3: 281 `1` → 280 `0` |
| objects | added | objects DICTIONARY | 1 added: 115A |
| objects | changed | DICTIONARYVAR 2E→1156 | 5 groups → 8; first difference at group #1: 330 `2D` → 102 `{ACAD_REACTORS` |
| objects | changed | DICTIONARYVAR AF→1157 | 5 groups → 8; first difference at group #1: 330 `2D` → 102 `{ACAD_REACTORS` |
| objects | added | objects DICTIONARYVAR | 7 added: 115B, 115C, 115D, 115E, 115F, 1160, 1161 |
| objects | changed | MATERIAL 1F→1152 | 61 groups → 9; first difference at group #7: 2 `` → 72 `1` |
| objects | changed | MATERIAL 20→1153 | 61 groups → 9; first difference at group #7: 2 `` → 72 `1` |
| objects | changed | MATERIAL 21→1154 | 61 groups → 9; first difference at group #7: 2 `` → 72 `1` |
| dictionary entries | added | NOD AcDbVariableDictionary | entry for 115A |
| classes | changed | CLASS MATERIAL | first difference at group #3: 90 `1153` → 90 `1025` |
| properties | changed | LAYER 0 | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER BORDER | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER CFB_BOILER | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER CONDENSATE | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER CONTROLS | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER COOLING_WATER | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER DATA_CENTER | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER DEFPOINTS | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER ELECTRICAL | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER FEEDWATER | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER GAS_OTSG | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER ROADS | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER STEAM_HP | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER TEXT_TAGS | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER TITLE | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER TURBINE | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER ZONES | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| header | changed | $ACADMAINTVER | 6 → 0 |
| header | lost | $CAMERADISPLAY | 0 |
| header | lost | $CAMERAHEIGHT | 0.0000 |
| header | lost | $CEPSNTYPE | 0 |
| header | lost | $CHAMFERC | 0.0000 |
| header | lost | $CHAMFERD | 0.0000 |
| header | lost | $CMATERIAL | "20" |
| header | lost | $CMLJUST | 0 |
| header | lost | $CMLSCALE | 20.0000 |
| header | lost | $CSHADOW | 0 |
| header | changed | $DGNFRAME | 2 → 0 |
| header | changed | $DIMALTD | 3 → 2 |
| header | changed | $DIMALTF | 0.0394 → 25.4000 |
| header | changed | $DIMALTTD | 3 → 4 |
| header | lost | $DIMASO | 1 |
| header | lost | $DIMASSOC | 2 |
| header | changed | $DIMASZ | 2.5000 → 0.1800 |
| header | lost | $DIMBLK | "" |
| header | lost | $DIMBLK1 | "" |
| header | lost | $DIMBLK2 | "" |
| header | changed | $DIMCEN | 2.5000 → 0.0900 |
| header | changed | $DIMDEC | 2 → 4 |
| header | changed | $DIMDLI | 3.7500 → 0.3800 |
| header | changed | $DIMDSEP | "," → "." |
| header | changed | $DIMEXE | 1.2500 → 0.1800 |
| header | changed | $DIMEXO | 0.6250 → 0.0625 |
| header | changed | $DIMGAP | 0.6250 → 0.0900 |
| header | lost | $DIMLDRBLK | "" |
| header | changed | $DIMLTEX1 | "" → "ByBlock" |
| header | changed | $DIMLTEX2 | "" → "ByBlock" |
| header | changed | $DIMLTYPE | "" → "ByBlock" |
| header | lost | $DIMSHO | 1 |
| header | changed | $DIMSTYLE | "ISO-25" → "Standard" |
| header | changed | $DIMTAD | 1 → 0 |
| header | changed | $DIMTDEC | 2 → 4 |
| header | changed | $DIMTIH | 0 → 1 |
| header | changed | $DIMTOFL | 1 → 0 |
| header | changed | $DIMTOH | 0 → 1 |
| header | changed | $DIMTOLJ | 0 → 1 |
| header | changed | $DIMTXT | 2.5000 → 0.1800 |
| header | lost | $DIMTXTDIRECTION | 0 |
| header | changed | $DIMTZIN | 8 → 0 |
| header | changed | $DIMZIN | 8 → 0 |
| header | changed | $DISPSILH | 0 → 1 |
| header | lost | $ENDCAPS | 0 |
| header | changed | $EXTMAX | -100000000000000000000.0000,-100000000000000000000.0000,-10… → 420.0000,260.0000,0.0000 |
| header | changed | $EXTMIN | 100000000000000000000.0000,100000000000000000000.0000,10000… → 0.0000,0.0000,0.0000 |
| header | lost | $EXTNAMES | 1 |
| header | lost | $HALOGAP | 0 |
| header | lost | $HIDETEXT | 1 |
| header | lost | $HYPERLINKBASE | "" |
| header | lost | $INDEXCTL | 0 |
| header | changed | $INTERFERECOLOR | 256 → 1 |
| header | lost | $INTERSECTIONCOLOR | 257 |
| header | lost | $INTERSECTIONDISPLAY | 0 |
| header | lost | $JOINSTYLE | 0 |
| header | lost | $LASTSAVEDBY | "ezdxf" |
| header | lost | $LATITUDE | 37.7950 |
| header | lost | $LENSLENGTH | 50.0000 |
| header | lost | $LIMCHECK | 0 |
| header | lost | $LOFTANG1 | 1.5708 |
| header | lost | $LOFTANG2 | 1.5708 |
| header | lost | $LOFTMAG1 | 0.0000 |
| header | lost | $LOFTMAG2 | 0.0000 |
| header | lost | $LOFTNORMALS | 1 |
| header | lost | $LOFTPARAM | 7 |
| header | lost | $LONGITUDE | -122.3940 |
| header | lost | $MENU | "." |
| header | lost | $NORTHDIRECTION | 0.0000 |
| header | lost | $OBSCOLOR | 257 |
| header | lost | $OBSLTYPE | 0 |
| header | lost | $OLESTARTUP | 0 |
| header | lost | $PEXTMAX | -100000000000000000000.0000,-100000000000000000000.0000,-100000000000000000000.0000 |
| header | lost | $PEXTMIN | 100000000000000000000.0000,100000000000000000000.0000,100000000000000000000.0000 |
| header | lost | $PINSBASE | 0.0000,0.0000,0.0000 |
| header | lost | $PLIMMAX | 420.0000,297.0000,0.0000 |
| header | lost | $PLIMMIN | 0.0000,0.0000,0.0000 |
| header | lost | $PROJECTNAME | "" |
| header | lost | $PROXYGRAPHICS | 1 |
| header | changed | $PSOLHEIGHT | 0.0800 → 4.0000 |
| header | changed | $PSOLWIDTH | 0.0050 → 0.2500 |
| header | lost | $PSVPSCALE | 0.0000 |
| header | lost | $PUCSBASE | "" |
| header | lost | $PUCSNAME | "" |
| header | lost | $PUCSORG | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGBACK | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGBOTTOM | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGFRONT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGLEFT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGRIGHT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGTOP | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORTHOREF | "" |
| header | lost | $PUCSORTHOVIEW | 0 |
| header | lost | $PUCSXDIR | 1.0000,0.0000,0.0000 |
| header | lost | $PUCSYDIR | 0.0000,1.0000,0.0000 |
| header | lost | $SHADEDGE | 3 |
| header | lost | $SHADEDIF | 70 |
| header | lost | $SHADOWPLANELOCATION | 0.0000 |
| header | changed | $SKETCHINC | 1.0000 → 0.1000 |
| header | lost | $SORTENTS | 127 |
| header | lost | $STEPSIZE | 100.0000 |
| header | lost | $STEPSPERSEC | 24.0000 |
| header | lost | $STYLESHEET | "" |
| header | lost | $TIMEZONE | -8000 |
| header | lost | $TREEDEPTH | 3020 |
| header | lost | $UCSBASE | "" |
| header | lost | $UCSNAME | "" |
| header | lost | $UCSORGBACK | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGBOTTOM | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGFRONT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGLEFT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGRIGHT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGTOP | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORTHOREF | "" |
| header | lost | $UCSORTHOVIEW | 0 |
| header | lost | $USRTIMER | 1 |
| header | changed | $XCLIPFRAME | 1 → 2 |
| header | lost | $XEDIT | 1 |
| header | added | $OSMODE | 0 |
| handles | changed | DICTIONARY objects | 5 DICTIONARY objects got new handles (e.g. 2D → 1155) |
| handles | changed | DICTIONARYVAR objects | 2 DICTIONARYVAR objects got new handles (e.g. 2E → 1156) |
| handles | changed | MATERIAL objects | 3 MATERIAL objects got new handles (e.g. 1F → 1152) |
| handles | changed | dictionary entries | 5 dictionary entries got new handles (e.g. ACAD_COLOR: B → 114E) |

### `site_plot_plan.dwg`

- DWG AC1024, 17 KB
- Open: ok in 0.0 s: 142 entities in model and paper space, 2 blocks holding 11 entities, 17 layers, 18 unmodelled objects kept
- Objects in the file: ACDBDICTIONARYWDFLT 1, ACDBPLACEHOLDER 1, DICTIONARY 13 (6 kept as unmodelled), DICTIONARYVAR 9 (9 kept as unmodelled), LAYOUT 2, MATERIAL 3 (3 kept as unmodelled), MLEADERSTYLE 1, MLINESTYLE 1, SCALE 17, TABLESTYLE 1, XRECORD 2

#### dwg → dwg

- Saved 17 KB and reopened in 0.1 s: 1 lost, 1 added, 9 changed

By category (lost/added/changed): handles 0/0/2 · objects 1/1/7

| Category | Change | Where | Detail |
|---|---|---|---|
| objects | changed | DICTIONARY 1160 | type DICTIONARY → DICTIONARYVAR |
| objects | changed | DICTIONARYVAR 1161 | first difference at group #7: 1 `Standard` → 1 `1:1` |
| objects | changed | DICTIONARYVAR 1162 | first difference at group #7: 1 `Standard` → 1 `2` |
| objects | changed | DICTIONARYVAR 1163 | first difference at group #7: 1 `1:1` → 1 `1` |
| objects | changed | DICTIONARYVAR 1164 | first difference at group #7: 1 `2` → 1 `0` |
| objects | changed | DICTIONARYVAR 1165 | first difference at group #7: 1 `1` → 1 `0` |
| objects | added | objects DICTIONARY | 1 added: 115E |
| objects | changed | DICTIONARYVAR 1166→115F | first difference at group #7: 1 `0` → 1 `Standard` |
| objects | lost | objects DICTIONARYVAR | 1 lost: 1167 |
| handles | changed | DICTIONARYVAR objects | 1 DICTIONARYVAR objects got new handles (e.g. 1166 → 115F) |
| handles | changed | dictionary entries | 1 dictionary entries got new handles (e.g. AcDbVariableDictionary: 1160 → 115E) |

#### dwg → dxf

- Saved 54 KB and reopened in 0.0 s: 52 lost, 5 added, 9 changed

By category (lost/added/changed): handles 0/0/2 · objects 1/1/7 · header 51/4/0

| Category | Change | Where | Detail |
|---|---|---|---|
| objects | changed | DICTIONARY 1160 | type DICTIONARY → DICTIONARYVAR |
| objects | changed | DICTIONARYVAR 1161 | first difference at group #7: 1 `Standard` → 1 `1:1` |
| objects | changed | DICTIONARYVAR 1162 | first difference at group #7: 1 `Standard` → 1 `2` |
| objects | changed | DICTIONARYVAR 1163 | first difference at group #7: 1 `1:1` → 1 `1` |
| objects | changed | DICTIONARYVAR 1164 | first difference at group #7: 1 `2` → 1 `0` |
| objects | changed | DICTIONARYVAR 1165 | first difference at group #7: 1 `1` → 1 `0` |
| objects | added | objects DICTIONARY | 1 added: 115E |
| objects | changed | DICTIONARYVAR 1166→115F | first difference at group #7: 1 `0` → 1 `Standard` |
| objects | lost | objects DICTIONARYVAR | 1 lost: 1167 |
| header | lost | $3DDWFPREC | 2.0000 |
| header | lost | $ACADMAINTVER | 0 |
| header | lost | $DGNFRAME | 0 |
| header | lost | $DIMALTTD | 4 |
| header | lost | $DIMALTTZ | 0 |
| header | lost | $DIMLTEX1 | "ByBlock" |
| header | lost | $DIMLTEX2 | "ByBlock" |
| header | lost | $DIMLTYPE | "ByBlock" |
| header | lost | $DIMSAH | 0 |
| header | lost | $DIMUPT | 0 |
| header | lost | $DISPSILH | 1 |
| header | lost | $DWFFRAME | 2 |
| header | lost | $INTERFERECOLOR | 1 |
| header | lost | $LIGHTGLYPHDISPLAY | 1 |
| header | lost | $MAXACTVP | 64 |
| header | lost | $OSMODE | 0 |
| header | lost | $PELEVATION | 0.0000 |
| header | lost | $PLIMCHECK | 0 |
| header | lost | $PLINEGEN | 0 |
| header | lost | $PSOLHEIGHT | 4.0000 |
| header | lost | $PSOLWIDTH | 0.2500 |
| header | lost | $QTEXTMODE | 0 |
| header | lost | $REALWORLDSCALE | 1 |
| header | lost | $SHOWHIST | 1 |
| header | lost | $SKETCHINC | 0.1000 |
| header | lost | $SKPOLY | 0 |
| header | lost | $SOLIDHIST | 0 |
| header | lost | $SPLFRAME | 0 |
| header | lost | $SPLINESEGS | 8 |
| header | lost | $SPLINETYPE | 6 |
| header | lost | $SURFTAB1 | 6 |
| header | lost | $SURFTAB2 | 6 |
| header | lost | $SURFTYPE | 6 |
| header | lost | $SURFU | 6 |
| header | lost | $SURFV | 6 |
| header | lost | $TILEMODE | 1 |
| header | lost | $TILEMODELIGHTSYNCH | 1 |
| header | lost | $UNITMODE | 0 |
| header | lost | $USERI1 | 0 |
| header | lost | $USERI2 | 0 |
| header | lost | $USERI3 | 0 |
| header | lost | $USERI4 | 0 |
| header | lost | $USERI5 | 0 |
| header | lost | $USERR1 | 0.0000 |
| header | lost | $USERR2 | 0.0000 |
| header | lost | $USERR3 | 0.0000 |
| header | lost | $USERR4 | 0.0000 |
| header | lost | $USERR5 | 0.0000 |
| header | lost | $VISRETAIN | 1 |
| header | lost | $WORLDVIEW | 1 |
| header | lost | $XCLIPFRAME | 2 |
| header | added | $DIMBLK | "" |
| header | added | $DIMBLK1 | "" |
| header | added | $DIMBLK2 | "" |
| header | added | $DIMLDRBLK | "" |
| handles | changed | DICTIONARYVAR objects | 1 DICTIONARYVAR objects got new handles (e.g. 1166 → 115F) |
| handles | changed | dictionary entries | 1 dictionary entries got new handles (e.g. AcDbVariableDictionary: 1160 → 115E) |

### `site_plot_plan.dxf`

- DXF AC1024, 51 KB
- Open: ok in 0.0 s: 142 entities in model and paper space, 2 blocks holding 11 entities, 17 layers, 10 unmodelled objects kept
- Objects in the file: ACDBDICTIONARYWDFLT 1, ACDBPLACEHOLDER 1, DICTIONARY 12 (5 kept as unmodelled), DICTIONARYVAR 2 (2 kept as unmodelled), LAYOUT 2, MATERIAL 3 (3 kept as unmodelled), MLEADERSTYLE 1, MLINESTYLE 1

#### dxf → dxf

- Saved 52 KB and reopened in 0.0 s: 191 lost, 0 added, 94 changed

By category (lost/added/changed): handles 0/0/15 · geometry 0/0/77 · header 191/0/2

| Category | Change | Where | Detail |
|---|---|---|---|
| geometry | changed | Model TEXT 4F | insert.x: -125.0 → -130.89333333333335; insert.y: -56.9 → -57.55 |
| geometry | changed | Model TEXT 50 | insert.x: -125.0 → -132.54; insert.y: -58.7 → -59.220000000000006 |
| geometry | changed | Model TEXT 52 | insert.x: -102.0 → -106.07333333333334; insert.y: -52.9 → -53.55 |
| geometry | changed | Model TEXT 53 | insert.x: -102.0 → -107.54666666666667; insert.y: -54.7 → -55.220000000000006 |
| geometry | changed | Model TEXT 55 | insert.x: -102.0 → -106.07333333333334; insert.y: -28.9 → -29.549999999999997 |
| geometry | changed | Model TEXT 56 | insert.x: -102.0 → -107.54666666666667; insert.y: -30.7 → -31.22 |
| geometry | changed | Model TEXT 58 | insert.x: -75.0 → -79.07333333333334; insert.y: -52.9 → -53.55 |
| geometry | changed | Model TEXT 59 | insert.x: -75.0 → -82.36666666666666; insert.y: -54.7 → -55.220000000000006 |
| geometry | changed | Model TEXT 5B | insert.x: -75.0 → -79.07333333333334; insert.y: -28.9 → -29.549999999999997 |
| geometry | changed | Model TEXT 5C | insert.x: -75.0 → -82.36666666666666; insert.y: -30.7 → -31.22 |
| geometry | changed | Model TEXT 5E | insert.x: -128.0 → -132.07333333333332; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT 5F | insert.x: -128.0 → -132.316; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT 61 | insert.x: -128.0 → -132.07333333333332; insert.y: 43.1 → 42.45 |
| geometry | changed | Model TEXT 62 | insert.x: -128.0 → -132.316; insert.y: 41.3 → 40.779999999999994 |
| geometry | changed | Model TEXT 64 | insert.x: -124.0 → -128.07333333333332; insert.y: 65.1 → 64.44999999999999 |
| geometry | changed | Model TEXT 65 | insert.x: -124.0 → -129.28666666666666; insert.y: 63.3 → 62.779999999999994 |
| geometry | changed | Model TEXT 67 | insert.x: -88.0 → -92.07333333333334; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT 68 | insert.x: -88.0 → -92.888; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT 6A | insert.x: -88.0 → -92.07333333333334; insert.y: 55.1 → 54.45 |
| geometry | changed | Model TEXT 6B | insert.x: -88.0 → -92.888; insert.y: 53.3 → 52.779999999999994 |
| geometry | changed | Model TEXT 6D | insert.x: -65.0 → -69.07333333333334; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT 6E | insert.x: -65.0 → -69.576; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT 70 | insert.x: -65.0 → -69.07333333333334; insert.y: 55.1 → 54.45 |
| geometry | changed | Model TEXT 71 | insert.x: -65.0 → -69.576; insert.y: 53.3 → 52.779999999999994 |
| geometry | changed | Model TEXT 73 | insert.x: -56.5 → -60.57333333333333; insert.y: 40.1 → 39.45 |
| geometry | changed | Model TEXT 74 | insert.x: -56.5 → -62.98266666666667; insert.y: 38.3 → 37.779999999999994 |
| geometry | changed | Model TEXT 76 | insert.x: -48.0 → -53.89333333333333; insert.y: 1.1 → 0.45000000000000007 |
| geometry | changed | Model TEXT 77 | insert.x: -48.0 → -55.834666666666664; insert.y: -0.7 → -1.22 |
| geometry | changed | Model TEXT 79 | insert.x: -18.0 → -22.23; insert.y: -14.4 → -15.075000000000001 |
| geometry | changed | Model TEXT 7A | insert.x: -18.0 → -24.264; insert.y: -16.2 → -16.74 |
| geometry | changed | Model TEXT 7C | insert.x: -18.0 → -22.23; insert.y: 15.6 → 14.924999999999999 |
| geometry | changed | Model TEXT 7D | insert.x: -18.0 → -24.264; insert.y: 13.8 → 13.260000000000002 |
| geometry | changed | Model TEXT 7F | insert.x: -18.0 → -21.60333333333333; insert.y: -21.7 → -22.275 |
| geometry | changed | Model TEXT 80 | insert.x: -18.0 → -22.400666666666666; insert.y: -23.5 → -23.96 |
| geometry | changed | Model TEXT 82 | insert.x: -18.0 → -21.60333333333333; insert.y: 8.3 → 7.7250000000000005 |
| geometry | changed | Model TEXT 83 | insert.x: -18.0 → -22.400666666666666; insert.y: 6.5 → 6.04 |
| geometry | changed | Model TEXT 85 | insert.x: -37.8 → -41.87333333333333; insert.y: -8.9 → -9.55 |
| geometry | changed | Model TEXT 86 | insert.x: -37.8 → -42.60133333333333; insert.y: -10.7 → -11.219999999999999 |
| geometry | changed | Model TEXT 88 | insert.x: -37.8 → -41.87333333333333; insert.y: 11.1 → 10.45 |
| geometry | changed | Model TEXT 89 | insert.x: -37.8 → -42.60133333333333; insert.y: 9.3 → 8.780000000000001 |
| geometry | changed | Model TEXT 8B | insert.x: -2.0 → -9.713333333333331; insert.y: 0.09999999999999998 → -0.55 |
| geometry | changed | Model TEXT 8C | insert.x: -2.0 → -6.576; insert.y: -1.7 → -2.2199999999999998 |
| geometry | changed | Model TEXT 8E | insert.x: -34.0 → -41.71333333333333; insert.y: -26.9 → -27.549999999999997 |
| geometry | changed | Model TEXT 8F | insert.x: -34.0 → -38.576; insert.y: -28.7 → -29.22 |
| geometry | changed | Model TEXT 91 | insert.x: -34.0 → -38.986666666666665; insert.y: 30.6 → 30.05 |
| geometry | changed | Model TEXT 92 | insert.x: -34.0 → -38.34133333333333; insert.y: 28.8 → 28.36 |
| geometry | changed | Model TEXT 94 | insert.x: -22.0 → -26.986666666666668; insert.y: 26.400000000000002 → 25.85 |
| geometry | changed | Model TEXT 95 | insert.x: -22.0 → -26.34133333333333; insert.y: 24.6 → 24.16 |
| geometry | changed | Model TEXT 97 | insert.x: 6.0 → 0.10666666666666735; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT 98 | insert.x: 6.0 → 0.002666666666667261; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT 9A | insert.x: -22.0 → -27.849999999999998; insert.y: -62.9 → -63.55 |
| geometry | changed | Model TEXT 9B | insert.x: -22.0 → -31.082666666666665; insert.y: -64.7 → -65.22 |
| geometry | changed | Model TEXT 9D | insert.x: 10.0 → 4.106666666666667; insert.y: -62.9 → -63.55 |
| geometry | changed | Model TEXT 9E | insert.x: 10.0 → 2.2520000000000016; insert.y: -64.7 → -65.22 |
| geometry | changed | Model TEXT A0 | insert.x: -18.0 → -23.849999999999998; insert.y: 65.1 → 64.44999999999999 |
| geometry | changed | Model TEXT A1 | insert.x: -18.0 → -25.886666666666663; insert.y: 63.3 → 62.779999999999994 |
| geometry | changed | Model TEXT A3 | insert.x: 42.0 → 36.10666666666667; insert.y: -54.9 → -55.55 |
| geometry | changed | Model TEXT A4 | insert.x: 42.0 → 32.96933333333334; insert.y: -56.7 → -57.220000000000006 |
| geometry | changed | Model TEXT A6 | insert.x: 28.0 → 23.92666666666667; insert.y: -30.9 → -31.549999999999997 |
| geometry | changed | Model TEXT A7 | insert.x: 28.0 → 21.968; insert.y: -32.7 → -33.220000000000006 |
| geometry | changed | Model TEXT A9 | insert.x: 48.0 → 43.92666666666667; insert.y: -30.9 → -31.549999999999997 |
| geometry | changed | Model TEXT AA | insert.x: 48.0 → 41.968; insert.y: -32.7 → -33.220000000000006 |
| geometry | changed | Model TEXT AC | insert.x: 76.0 → 71.92666666666666; insert.y: -4.9 → -5.550000000000001 |
| geometry | changed | Model TEXT AD | insert.x: 76.0 → 68.99733333333333; insert.y: -6.7 → -7.220000000000001 |
| geometry | changed | Model TEXT AF | insert.x: 76.0 → 71.92666666666666; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT B0 | insert.x: 76.0 → 68.99733333333333; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT B2 | insert.x: 116.0 → 111.92666666666666; insert.y: -4.9 → -5.550000000000001 |
| geometry | changed | Model TEXT B3 | insert.x: 116.0 → 108.65066666666667; insert.y: -6.7 → -7.220000000000001 |
| geometry | changed | Model TEXT B5 | insert.x: 116.0 → 111.92666666666666; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT B6 | insert.x: 116.0 → 108.65066666666667; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT B8 | insert.x: 50.0 → 45.92666666666667; insert.y: -4.9 → -5.550000000000001 |
| geometry | changed | Model TEXT B9 | insert.x: 50.0 → 44.10666666666667; insert.y: -6.7 → -7.220000000000001 |
| geometry | changed | Model TEXT BB | insert.x: 50.0 → 45.92666666666667; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT BC | insert.x: 50.0 → 44.10666666666667; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT BE | insert.x: 96.0 → 90.15; insert.y: 55.1 → 54.45 |
| geometry | changed | Model TEXT BF | insert.x: 96.0 → 85.11466666666666; insert.y: 53.3 → 52.779999999999994 |
| geometry | changed | Model DIMENSION C2 | measurement: 0.0 → 290.0 |
| header | lost | $3DDWFPREC | 2.0000 |
| header | lost | $ACADMAINTVER | 6 |
| header | lost | $CAMERADISPLAY | 0 |
| header | lost | $CAMERAHEIGHT | 0.0000 |
| header | lost | $CEPSNTYPE | 0 |
| header | lost | $CHAMFERC | 0.0000 |
| header | lost | $CHAMFERD | 0.0000 |
| header | lost | $CMATERIAL | "20" |
| header | lost | $CSHADOW | 0 |
| header | lost | $DGNFRAME | 2 |
| header | lost | $DIMADEC | 0 |
| header | lost | $DIMALT | 0 |
| header | lost | $DIMALTD | 3 |
| header | lost | $DIMALTF | 0.0394 |
| header | lost | $DIMALTRND | 0.0000 |
| header | lost | $DIMALTTD | 3 |
| header | lost | $DIMALTTZ | 0 |
| header | lost | $DIMALTU | 2 |
| header | lost | $DIMALTZ | 0 |
| header | lost | $DIMAPOST | "" |
| header | lost | $DIMARCSYM | 0 |
| header | lost | $DIMASO | 1 |
| header | lost | $DIMASZ | 2.5000 |
| header | lost | $DIMATFIT | 3 |
| header | lost | $DIMAUNIT | 0 |
| header | lost | $DIMAZIN | 0 |
| header | lost | $DIMBLK | "" |
| header | lost | $DIMBLK1 | "" |
| header | lost | $DIMBLK2 | "" |
| header | lost | $DIMCEN | 2.5000 |
| header | lost | $DIMCLRD | 0 |
| header | lost | $DIMCLRE | 0 |
| header | lost | $DIMCLRT | 0 |
| header | lost | $DIMDEC | 2 |
| header | lost | $DIMDLE | 0.0000 |
| header | lost | $DIMDLI | 3.7500 |
| header | lost | $DIMDSEP | "," |
| header | lost | $DIMEXE | 1.2500 |
| header | lost | $DIMEXO | 0.6250 |
| header | lost | $DIMFRAC | 0 |
| header | lost | $DIMFXL | 1.0000 |
| header | lost | $DIMFXLON | 0 |
| header | lost | $DIMGAP | 0.6250 |
| header | lost | $DIMJOGANG | 45.0000 |
| header | lost | $DIMJUST | 0 |
| header | lost | $DIMLDRBLK | "" |
| header | lost | $DIMLFAC | 1.0000 |
| header | lost | $DIMLIM | 0 |
| header | lost | $DIMLTEX1 | "" |
| header | lost | $DIMLTEX2 | "" |
| header | lost | $DIMLTYPE | "" |
| header | lost | $DIMLUNIT | 2 |
| header | lost | $DIMLWD | -2 |
| header | lost | $DIMLWE | -2 |
| header | lost | $DIMPOST | "" |
| header | lost | $DIMRND | 0.0000 |
| header | lost | $DIMSAH | 0 |
| header | lost | $DIMSD1 | 0 |
| header | lost | $DIMSD2 | 0 |
| header | lost | $DIMSE1 | 0 |
| header | lost | $DIMSE2 | 0 |
| header | lost | $DIMSHO | 1 |
| header | lost | $DIMSOXD | 0 |
| header | lost | $DIMTAD | 1 |
| header | lost | $DIMTDEC | 2 |
| header | lost | $DIMTFAC | 1.0000 |
| header | lost | $DIMTFILL | 0 |
| header | lost | $DIMTFILLCLR | 0 |
| header | lost | $DIMTIH | 0 |
| header | lost | $DIMTIX | 0 |
| header | lost | $DIMTM | 0.0000 |
| header | lost | $DIMTMOVE | 0 |
| header | lost | $DIMTOFL | 1 |
| header | lost | $DIMTOH | 0 |
| header | lost | $DIMTOL | 0 |
| header | lost | $DIMTOLJ | 0 |
| header | lost | $DIMTP | 0.0000 |
| header | lost | $DIMTSZ | 0.0000 |
| header | lost | $DIMTVP | 0.0000 |
| header | lost | $DIMTXSTY | "Standard" |
| header | lost | $DIMTXT | 2.5000 |
| header | lost | $DIMTXTDIRECTION | 0 |
| header | lost | $DIMTZIN | 8 |
| header | lost | $DIMUPT | 0 |
| header | lost | $DIMZIN | 8 |
| header | lost | $DISPSILH | 0 |
| header | lost | $DWFFRAME | 2 |
| header | lost | $ENDCAPS | 0 |
| header | changed | $EXTMAX | -100000000000000000000.0000,-100000000000000000000.0000,-10… → 157.0000,111.0000,0.0000 |
| header | changed | $EXTMIN | 100000000000000000000.0000,100000000000000000000.0000,10000… → -157.0000,-127.0000,0.0000 |
| header | lost | $EXTNAMES | 1 |
| header | lost | $HALOGAP | 0 |
| header | lost | $HIDETEXT | 1 |
| header | lost | $HYPERLINKBASE | "" |
| header | lost | $INDEXCTL | 0 |
| header | lost | $INTERFERECOLOR | 256 |
| header | lost | $INTERSECTIONCOLOR | 257 |
| header | lost | $INTERSECTIONDISPLAY | 0 |
| header | lost | $JOINSTYLE | 0 |
| header | lost | $LASTSAVEDBY | "ezdxf" |
| header | lost | $LATITUDE | 37.7950 |
| header | lost | $LENSLENGTH | 50.0000 |
| header | lost | $LIGHTGLYPHDISPLAY | 1 |
| header | lost | $LIMCHECK | 0 |
| header | lost | $LOFTANG1 | 1.5708 |
| header | lost | $LOFTANG2 | 1.5708 |
| header | lost | $LOFTMAG1 | 0.0000 |
| header | lost | $LOFTMAG2 | 0.0000 |
| header | lost | $LOFTNORMALS | 1 |
| header | lost | $LOFTPARAM | 7 |
| header | lost | $LONGITUDE | -122.3940 |
| header | lost | $MAXACTVP | 64 |
| header | lost | $MENU | "." |
| header | lost | $NORTHDIRECTION | 0.0000 |
| header | lost | $OBSCOLOR | 257 |
| header | lost | $OBSLTYPE | 0 |
| header | lost | $OLESTARTUP | 0 |
| header | lost | $PELEVATION | 0.0000 |
| header | lost | $PEXTMAX | -100000000000000000000.0000,-100000000000000000000.0000,-100000000000000000000.0000 |
| header | lost | $PEXTMIN | 100000000000000000000.0000,100000000000000000000.0000,100000000000000000000.0000 |
| header | lost | $PINSBASE | 0.0000,0.0000,0.0000 |
| header | lost | $PLIMCHECK | 0 |
| header | lost | $PLIMMAX | 420.0000,297.0000,0.0000 |
| header | lost | $PLIMMIN | 0.0000,0.0000,0.0000 |
| header | lost | $PLINEGEN | 0 |
| header | lost | $PROJECTNAME | "" |
| header | lost | $PROXYGRAPHICS | 1 |
| header | lost | $PSOLHEIGHT | 0.0800 |
| header | lost | $PSOLWIDTH | 0.0050 |
| header | lost | $PSVPSCALE | 0.0000 |
| header | lost | $PUCSBASE | "" |
| header | lost | $PUCSNAME | "" |
| header | lost | $PUCSORG | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGBACK | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGBOTTOM | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGFRONT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGLEFT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGRIGHT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGTOP | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORTHOREF | "" |
| header | lost | $PUCSORTHOVIEW | 0 |
| header | lost | $PUCSXDIR | 1.0000,0.0000,0.0000 |
| header | lost | $PUCSYDIR | 0.0000,1.0000,0.0000 |
| header | lost | $QTEXTMODE | 0 |
| header | lost | $REALWORLDSCALE | 1 |
| header | lost | $SHADEDGE | 3 |
| header | lost | $SHADEDIF | 70 |
| header | lost | $SHADOWPLANELOCATION | 0.0000 |
| header | lost | $SHOWHIST | 1 |
| header | lost | $SKETCHINC | 1.0000 |
| header | lost | $SKPOLY | 0 |
| header | lost | $SOLIDHIST | 0 |
| header | lost | $SORTENTS | 127 |
| header | lost | $SPLFRAME | 0 |
| header | lost | $SPLINESEGS | 8 |
| header | lost | $SPLINETYPE | 6 |
| header | lost | $STEPSIZE | 100.0000 |
| header | lost | $STEPSPERSEC | 24.0000 |
| header | lost | $STYLESHEET | "" |
| header | lost | $SURFTAB1 | 6 |
| header | lost | $SURFTAB2 | 6 |
| header | lost | $SURFTYPE | 6 |
| header | lost | $SURFU | 6 |
| header | lost | $SURFV | 6 |
| header | lost | $TILEMODE | 1 |
| header | lost | $TILEMODELIGHTSYNCH | 1 |
| header | lost | $TIMEZONE | -8000 |
| header | lost | $TREEDEPTH | 3020 |
| header | lost | $UCSBASE | "" |
| header | lost | $UCSORGBACK | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGBOTTOM | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGFRONT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGLEFT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGRIGHT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGTOP | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORTHOREF | "" |
| header | lost | $UCSORTHOVIEW | 0 |
| header | lost | $UNITMODE | 0 |
| header | lost | $USERI1 | 0 |
| header | lost | $USERI2 | 0 |
| header | lost | $USERI3 | 0 |
| header | lost | $USERI4 | 0 |
| header | lost | $USERI5 | 0 |
| header | lost | $USERR1 | 0.0000 |
| header | lost | $USERR2 | 0.0000 |
| header | lost | $USERR3 | 0.0000 |
| header | lost | $USERR4 | 0.0000 |
| header | lost | $USERR5 | 0.0000 |
| header | lost | $USRTIMER | 1 |
| header | lost | $VISRETAIN | 1 |
| header | lost | $WORLDVIEW | 1 |
| header | lost | $XCLIPFRAME | 1 |
| header | lost | $XEDIT | 1 |
| handles | changed | DICTIONARY objects | 5 DICTIONARY objects got new handles (e.g. B → 1154) |
| handles | changed | DICTIONARYVAR objects | 2 DICTIONARYVAR objects got new handles (e.g. 2E → 115C) |
| handles | changed | MATERIAL objects | 3 MATERIAL objects got new handles (e.g. 1F → 1158) |
| handles | changed | dictionary entries | 5 dictionary entries got new handles (e.g. ACAD_COLOR: B → 1154) |

#### dxf → dwg

- Saved 17 KB and reopened in 0.1 s: 84 lost, 10 added, 155 changed

By category (lost/added/changed): handles 0/0/15 · geometry 0/0/77 · properties 0/0/18 · objects 0/8/10 · dictionary entries 0/1/0 · classes 0/0/1 · header 84/1/34

| Category | Change | Where | Detail |
|---|---|---|---|
| geometry | changed | Model TEXT 4F | insert.x: -125.0 → -130.89333333333335; insert.y: -56.9 → -57.55 |
| geometry | changed | Model TEXT 50 | insert.x: -125.0 → -132.54; insert.y: -58.7 → -59.220000000000006 |
| geometry | changed | Model TEXT 52 | insert.x: -102.0 → -106.07333333333334; insert.y: -52.9 → -53.55 |
| geometry | changed | Model TEXT 53 | insert.x: -102.0 → -107.54666666666667; insert.y: -54.7 → -55.220000000000006 |
| geometry | changed | Model TEXT 55 | insert.x: -102.0 → -106.07333333333334; insert.y: -28.9 → -29.549999999999997 |
| geometry | changed | Model TEXT 56 | insert.x: -102.0 → -107.54666666666667; insert.y: -30.7 → -31.22 |
| geometry | changed | Model TEXT 58 | insert.x: -75.0 → -79.07333333333334; insert.y: -52.9 → -53.55 |
| geometry | changed | Model TEXT 59 | insert.x: -75.0 → -82.36666666666666; insert.y: -54.7 → -55.220000000000006 |
| geometry | changed | Model TEXT 5B | insert.x: -75.0 → -79.07333333333334; insert.y: -28.9 → -29.549999999999997 |
| geometry | changed | Model TEXT 5C | insert.x: -75.0 → -82.36666666666666; insert.y: -30.7 → -31.22 |
| geometry | changed | Model TEXT 5E | insert.x: -128.0 → -132.07333333333332; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT 5F | insert.x: -128.0 → -132.316; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT 61 | insert.x: -128.0 → -132.07333333333332; insert.y: 43.1 → 42.45 |
| geometry | changed | Model TEXT 62 | insert.x: -128.0 → -132.316; insert.y: 41.3 → 40.779999999999994 |
| geometry | changed | Model TEXT 64 | insert.x: -124.0 → -128.07333333333332; insert.y: 65.1 → 64.44999999999999 |
| geometry | changed | Model TEXT 65 | insert.x: -124.0 → -129.28666666666666; insert.y: 63.3 → 62.779999999999994 |
| geometry | changed | Model TEXT 67 | insert.x: -88.0 → -92.07333333333334; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT 68 | insert.x: -88.0 → -92.888; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT 6A | insert.x: -88.0 → -92.07333333333334; insert.y: 55.1 → 54.45 |
| geometry | changed | Model TEXT 6B | insert.x: -88.0 → -92.888; insert.y: 53.3 → 52.779999999999994 |
| geometry | changed | Model TEXT 6D | insert.x: -65.0 → -69.07333333333334; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT 6E | insert.x: -65.0 → -69.576; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT 70 | insert.x: -65.0 → -69.07333333333334; insert.y: 55.1 → 54.45 |
| geometry | changed | Model TEXT 71 | insert.x: -65.0 → -69.576; insert.y: 53.3 → 52.779999999999994 |
| geometry | changed | Model TEXT 73 | insert.x: -56.5 → -60.57333333333333; insert.y: 40.1 → 39.45 |
| geometry | changed | Model TEXT 74 | insert.x: -56.5 → -62.98266666666667; insert.y: 38.3 → 37.779999999999994 |
| geometry | changed | Model TEXT 76 | insert.x: -48.0 → -53.89333333333333; insert.y: 1.1 → 0.45000000000000007 |
| geometry | changed | Model TEXT 77 | insert.x: -48.0 → -55.834666666666664; insert.y: -0.7 → -1.22 |
| geometry | changed | Model TEXT 79 | insert.x: -18.0 → -22.23; insert.y: -14.4 → -15.075000000000001 |
| geometry | changed | Model TEXT 7A | insert.x: -18.0 → -24.264; insert.y: -16.2 → -16.74 |
| geometry | changed | Model TEXT 7C | insert.x: -18.0 → -22.23; insert.y: 15.6 → 14.924999999999999 |
| geometry | changed | Model TEXT 7D | insert.x: -18.0 → -24.264; insert.y: 13.8 → 13.260000000000002 |
| geometry | changed | Model TEXT 7F | insert.x: -18.0 → -21.60333333333333; insert.y: -21.7 → -22.275 |
| geometry | changed | Model TEXT 80 | insert.x: -18.0 → -22.400666666666666; insert.y: -23.5 → -23.96 |
| geometry | changed | Model TEXT 82 | insert.x: -18.0 → -21.60333333333333; insert.y: 8.3 → 7.7250000000000005 |
| geometry | changed | Model TEXT 83 | insert.x: -18.0 → -22.400666666666666; insert.y: 6.5 → 6.04 |
| geometry | changed | Model TEXT 85 | insert.x: -37.8 → -41.87333333333333; insert.y: -8.9 → -9.55 |
| geometry | changed | Model TEXT 86 | insert.x: -37.8 → -42.60133333333333; insert.y: -10.7 → -11.219999999999999 |
| geometry | changed | Model TEXT 88 | insert.x: -37.8 → -41.87333333333333; insert.y: 11.1 → 10.45 |
| geometry | changed | Model TEXT 89 | insert.x: -37.8 → -42.60133333333333; insert.y: 9.3 → 8.780000000000001 |
| geometry | changed | Model TEXT 8B | insert.x: -2.0 → -9.713333333333331; insert.y: 0.09999999999999998 → -0.55 |
| geometry | changed | Model TEXT 8C | insert.x: -2.0 → -6.576; insert.y: -1.7 → -2.2199999999999998 |
| geometry | changed | Model TEXT 8E | insert.x: -34.0 → -41.71333333333333; insert.y: -26.9 → -27.549999999999997 |
| geometry | changed | Model TEXT 8F | insert.x: -34.0 → -38.576; insert.y: -28.7 → -29.22 |
| geometry | changed | Model TEXT 91 | insert.x: -34.0 → -38.986666666666665; insert.y: 30.6 → 30.05 |
| geometry | changed | Model TEXT 92 | insert.x: -34.0 → -38.34133333333333; insert.y: 28.8 → 28.36 |
| geometry | changed | Model TEXT 94 | insert.x: -22.0 → -26.986666666666668; insert.y: 26.400000000000002 → 25.85 |
| geometry | changed | Model TEXT 95 | insert.x: -22.0 → -26.34133333333333; insert.y: 24.6 → 24.16 |
| geometry | changed | Model TEXT 97 | insert.x: 6.0 → 0.10666666666666735; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT 98 | insert.x: 6.0 → 0.002666666666667261; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT 9A | insert.x: -22.0 → -27.849999999999998; insert.y: -62.9 → -63.55 |
| geometry | changed | Model TEXT 9B | insert.x: -22.0 → -31.082666666666665; insert.y: -64.7 → -65.22 |
| geometry | changed | Model TEXT 9D | insert.x: 10.0 → 4.106666666666667; insert.y: -62.9 → -63.55 |
| geometry | changed | Model TEXT 9E | insert.x: 10.0 → 2.2520000000000016; insert.y: -64.7 → -65.22 |
| geometry | changed | Model TEXT A0 | insert.x: -18.0 → -23.849999999999998; insert.y: 65.1 → 64.44999999999999 |
| geometry | changed | Model TEXT A1 | insert.x: -18.0 → -25.886666666666663; insert.y: 63.3 → 62.779999999999994 |
| geometry | changed | Model TEXT A3 | insert.x: 42.0 → 36.10666666666667; insert.y: -54.9 → -55.55 |
| geometry | changed | Model TEXT A4 | insert.x: 42.0 → 32.96933333333334; insert.y: -56.7 → -57.220000000000006 |
| geometry | changed | Model TEXT A6 | insert.x: 28.0 → 23.92666666666667; insert.y: -30.9 → -31.549999999999997 |
| geometry | changed | Model TEXT A7 | insert.x: 28.0 → 21.968; insert.y: -32.7 → -33.220000000000006 |
| geometry | changed | Model TEXT A9 | insert.x: 48.0 → 43.92666666666667; insert.y: -30.9 → -31.549999999999997 |
| geometry | changed | Model TEXT AA | insert.x: 48.0 → 41.968; insert.y: -32.7 → -33.220000000000006 |
| geometry | changed | Model TEXT AC | insert.x: 76.0 → 71.92666666666666; insert.y: -4.9 → -5.550000000000001 |
| geometry | changed | Model TEXT AD | insert.x: 76.0 → 68.99733333333333; insert.y: -6.7 → -7.220000000000001 |
| geometry | changed | Model TEXT AF | insert.x: 76.0 → 71.92666666666666; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT B0 | insert.x: 76.0 → 68.99733333333333; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT B2 | insert.x: 116.0 → 111.92666666666666; insert.y: -4.9 → -5.550000000000001 |
| geometry | changed | Model TEXT B3 | insert.x: 116.0 → 108.65066666666667; insert.y: -6.7 → -7.220000000000001 |
| geometry | changed | Model TEXT B5 | insert.x: 116.0 → 111.92666666666666; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT B6 | insert.x: 116.0 → 108.65066666666667; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT B8 | insert.x: 50.0 → 45.92666666666667; insert.y: -4.9 → -5.550000000000001 |
| geometry | changed | Model TEXT B9 | insert.x: 50.0 → 44.10666666666667; insert.y: -6.7 → -7.220000000000001 |
| geometry | changed | Model TEXT BB | insert.x: 50.0 → 45.92666666666667; insert.y: 25.1 → 24.450000000000003 |
| geometry | changed | Model TEXT BC | insert.x: 50.0 → 44.10666666666667; insert.y: 23.3 → 22.78 |
| geometry | changed | Model TEXT BE | insert.x: 96.0 → 90.15; insert.y: 55.1 → 54.45 |
| geometry | changed | Model TEXT BF | insert.x: 96.0 → 85.11466666666666; insert.y: 53.3 → 52.779999999999994 |
| geometry | changed | Model DIMENSION C2 | measurement: 0.0 → 290.0 |
| properties | changed | Block _CLOSEDFILLED SOLID CB | linetype: "BYBLOCK" → "ByBlock" |
| objects | changed | DICTIONARY 2D→115B | first difference at group #6: 350 `2E` → 360 `115C` |
| objects | changed | DICTIONARY B→1154 | 4 groups → 5; first difference at group #3: 281 `1` → 280 `0` |
| objects | changed | DICTIONARY E→1155 | 10 groups → 11; first difference at group #3: 281 `1` → 280 `0` |
| objects | changed | DICTIONARY 11→1156 | 4 groups → 5; first difference at group #3: 281 `1` → 280 `0` |
| objects | changed | DICTIONARY 16→1157 | 4 groups → 5; first difference at group #3: 281 `1` → 280 `0` |
| objects | added | objects DICTIONARY | 1 added: 1160 |
| objects | changed | DICTIONARYVAR 2E→115C | 5 groups → 8; first difference at group #1: 330 `2D` → 102 `{ACAD_REACTORS` |
| objects | changed | DICTIONARYVAR E1→115D | 5 groups → 8; first difference at group #1: 330 `2D` → 102 `{ACAD_REACTORS` |
| objects | added | objects DICTIONARYVAR | 7 added: 1161, 1162, 1163, 1164, 1165, 1166, 1167 |
| objects | changed | MATERIAL 1F→1158 | 61 groups → 9; first difference at group #7: 2 `` → 72 `1` |
| objects | changed | MATERIAL 20→1159 | 61 groups → 9; first difference at group #7: 2 `` → 72 `1` |
| objects | changed | MATERIAL 21→115A | 61 groups → 9; first difference at group #7: 2 `` → 72 `1` |
| dictionary entries | added | NOD AcDbVariableDictionary | entry for 1160 |
| classes | changed | CLASS MATERIAL | first difference at group #3: 90 `1153` → 90 `1025` |
| properties | changed | LAYER 0 | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER BORDER | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER CFB_BOILER | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER CONDENSATE | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER CONTROLS | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER COOLING_WATER | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER DATA_CENTER | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER DEFPOINTS | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER ELECTRICAL | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER FEEDWATER | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER GAS_OTSG | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER ROADS | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER STEAM_HP | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER TEXT_TAGS | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER TITLE | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER TURBINE | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| properties | changed | LAYER ZONES | other property groups (material, shadows…): 1 groups → 0; first difference at group #0: 347 `21` → (end) |
| header | changed | $ACADMAINTVER | 6 → 0 |
| header | lost | $CAMERADISPLAY | 0 |
| header | lost | $CAMERAHEIGHT | 0.0000 |
| header | lost | $CEPSNTYPE | 0 |
| header | lost | $CHAMFERC | 0.0000 |
| header | lost | $CHAMFERD | 0.0000 |
| header | lost | $CMATERIAL | "20" |
| header | lost | $CMLJUST | 0 |
| header | lost | $CMLSCALE | 20.0000 |
| header | lost | $CSHADOW | 0 |
| header | changed | $DGNFRAME | 2 → 0 |
| header | changed | $DIMALTD | 3 → 2 |
| header | changed | $DIMALTF | 0.0394 → 25.4000 |
| header | changed | $DIMALTTD | 3 → 4 |
| header | lost | $DIMASO | 1 |
| header | lost | $DIMASSOC | 2 |
| header | changed | $DIMASZ | 2.5000 → 0.1800 |
| header | lost | $DIMBLK | "" |
| header | lost | $DIMBLK1 | "" |
| header | lost | $DIMBLK2 | "" |
| header | changed | $DIMCEN | 2.5000 → 0.0900 |
| header | changed | $DIMDEC | 2 → 4 |
| header | changed | $DIMDLI | 3.7500 → 0.3800 |
| header | changed | $DIMDSEP | "," → "." |
| header | changed | $DIMEXE | 1.2500 → 0.1800 |
| header | changed | $DIMEXO | 0.6250 → 0.0625 |
| header | changed | $DIMGAP | 0.6250 → 0.0900 |
| header | lost | $DIMLDRBLK | "" |
| header | changed | $DIMLTEX1 | "" → "ByBlock" |
| header | changed | $DIMLTEX2 | "" → "ByBlock" |
| header | changed | $DIMLTYPE | "" → "ByBlock" |
| header | lost | $DIMSHO | 1 |
| header | changed | $DIMSTYLE | "ISO-25" → "Standard" |
| header | changed | $DIMTAD | 1 → 0 |
| header | changed | $DIMTDEC | 2 → 4 |
| header | changed | $DIMTIH | 0 → 1 |
| header | changed | $DIMTOFL | 1 → 0 |
| header | changed | $DIMTOH | 0 → 1 |
| header | changed | $DIMTOLJ | 0 → 1 |
| header | changed | $DIMTXT | 2.5000 → 0.1800 |
| header | lost | $DIMTXTDIRECTION | 0 |
| header | changed | $DIMTZIN | 8 → 0 |
| header | changed | $DIMZIN | 8 → 0 |
| header | changed | $DISPSILH | 0 → 1 |
| header | lost | $ENDCAPS | 0 |
| header | changed | $EXTMAX | -100000000000000000000.0000,-100000000000000000000.0000,-10… → 157.0000,111.0000,0.0000 |
| header | changed | $EXTMIN | 100000000000000000000.0000,100000000000000000000.0000,10000… → -157.0000,-127.0000,0.0000 |
| header | lost | $EXTNAMES | 1 |
| header | lost | $HALOGAP | 0 |
| header | lost | $HIDETEXT | 1 |
| header | lost | $HYPERLINKBASE | "" |
| header | lost | $INDEXCTL | 0 |
| header | changed | $INTERFERECOLOR | 256 → 1 |
| header | lost | $INTERSECTIONCOLOR | 257 |
| header | lost | $INTERSECTIONDISPLAY | 0 |
| header | lost | $JOINSTYLE | 0 |
| header | lost | $LASTSAVEDBY | "ezdxf" |
| header | lost | $LATITUDE | 37.7950 |
| header | lost | $LENSLENGTH | 50.0000 |
| header | lost | $LIMCHECK | 0 |
| header | lost | $LOFTANG1 | 1.5708 |
| header | lost | $LOFTANG2 | 1.5708 |
| header | lost | $LOFTMAG1 | 0.0000 |
| header | lost | $LOFTMAG2 | 0.0000 |
| header | lost | $LOFTNORMALS | 1 |
| header | lost | $LOFTPARAM | 7 |
| header | lost | $LONGITUDE | -122.3940 |
| header | lost | $MENU | "." |
| header | lost | $NORTHDIRECTION | 0.0000 |
| header | lost | $OBSCOLOR | 257 |
| header | lost | $OBSLTYPE | 0 |
| header | lost | $OLESTARTUP | 0 |
| header | lost | $PEXTMAX | -100000000000000000000.0000,-100000000000000000000.0000,-100000000000000000000.0000 |
| header | lost | $PEXTMIN | 100000000000000000000.0000,100000000000000000000.0000,100000000000000000000.0000 |
| header | lost | $PINSBASE | 0.0000,0.0000,0.0000 |
| header | lost | $PLIMMAX | 420.0000,297.0000,0.0000 |
| header | lost | $PLIMMIN | 0.0000,0.0000,0.0000 |
| header | lost | $PROJECTNAME | "" |
| header | lost | $PROXYGRAPHICS | 1 |
| header | changed | $PSOLHEIGHT | 0.0800 → 4.0000 |
| header | changed | $PSOLWIDTH | 0.0050 → 0.2500 |
| header | lost | $PSVPSCALE | 0.0000 |
| header | lost | $PUCSBASE | "" |
| header | lost | $PUCSNAME | "" |
| header | lost | $PUCSORG | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGBACK | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGBOTTOM | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGFRONT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGLEFT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGRIGHT | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORGTOP | 0.0000,0.0000,0.0000 |
| header | lost | $PUCSORTHOREF | "" |
| header | lost | $PUCSORTHOVIEW | 0 |
| header | lost | $PUCSXDIR | 1.0000,0.0000,0.0000 |
| header | lost | $PUCSYDIR | 0.0000,1.0000,0.0000 |
| header | lost | $SHADEDGE | 3 |
| header | lost | $SHADEDIF | 70 |
| header | lost | $SHADOWPLANELOCATION | 0.0000 |
| header | changed | $SKETCHINC | 1.0000 → 0.1000 |
| header | lost | $SORTENTS | 127 |
| header | lost | $STEPSIZE | 100.0000 |
| header | lost | $STEPSPERSEC | 24.0000 |
| header | lost | $STYLESHEET | "" |
| header | lost | $TIMEZONE | -8000 |
| header | lost | $TREEDEPTH | 3020 |
| header | lost | $UCSBASE | "" |
| header | lost | $UCSNAME | "" |
| header | lost | $UCSORGBACK | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGBOTTOM | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGFRONT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGLEFT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGRIGHT | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORGTOP | 0.0000,0.0000,0.0000 |
| header | lost | $UCSORTHOREF | "" |
| header | lost | $UCSORTHOVIEW | 0 |
| header | lost | $USRTIMER | 1 |
| header | changed | $XCLIPFRAME | 1 → 2 |
| header | lost | $XEDIT | 1 |
| header | added | $OSMODE | 0 |
| handles | changed | DICTIONARY objects | 5 DICTIONARY objects got new handles (e.g. 2D → 115B) |
| handles | changed | DICTIONARYVAR objects | 2 DICTIONARYVAR objects got new handles (e.g. 2E → 115C) |
| handles | changed | MATERIAL objects | 3 MATERIAL objects got new handles (e.g. 1F → 1158) |
| handles | changed | dictionary entries | 5 dictionary entries got new handles (e.g. ACAD_COLOR: B → 1154) |
