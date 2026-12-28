"""The regional lines: 8 cars from small to big and 2 one-offs each for Europe, Asia and America. Fields: see orvan_kit.py.

What makes a car look like its region here is function, law and climate, never the face of a real maker:
  Europe   short overhangs, long low number plate, red fog lamp, lamps in the mirrors, hatchbacks and estates, bright window line
  Asia     upright kei boxes, rain visors over the windows, split lamps, dark rear pillar ("floating" roof), light band across the tail
  America  long bonnet and tail, amber and red side lamps, short plate, chrome bumpers, stacked square lamps, tow hitch, whitewall tyres
"""
from specs import CARS as B, BOX, SOFT, HAUNCH, VAN, srgb, mid, pair, rect, bezel, housing
from parts import *
from parts import _side
from orvan_kit import box

C = {}


def cues(region, q):
    """Small things every car of a region has. q: heights of the plates and lamps (fractions of the car's height), None = leave out."""
    P = []; wide = region == 'europe'
    if q.get('pf'): P.append(holder('f', q['pf'], wide))
    if q.get('pr'): P.append(holder('r', q['pr'], wide))
    if region == 'europe':
        P.append(mirror_lamps)
        if q.get('fog'): P.append(fog_reverse(q['fog'], q.get('fogx', .42)))
    if region == 'asia' and q.get('visor', 1): P.append(visors)
    if region == 'america' and q.get('mark'): P.append(marker(q.get('uf', .05), q.get('ur', .95), q['mark']))
    return P


def add(cid, name, kind, region, base=None, parts=(), fitted='', unique=False, over={}, lift=0, track=0, note='', cue={}, **kw):
    s = dict(B[base]) if base else {}
    s.update(kw); s.setdefault('extras', {}); s['name'] = name
    if kw.get('colour') and isinstance(kw['colour'], str): s['colour'] = srgb(kw['colour'])
    C[cid] = dict(spec=s, name=name, kind=kind, region=region, parts=list(parts) + cues(region, cue), fitted=fitted, unique=unique, note=note, cue=cue, lift=lift, track=track,
                  over={k: srgb(v) if isinstance(v, str) else v for k, v in over.items()})


def fr(x, z, w, h):   # rounded lamp from two strips
    return [(x - w, x + w, z - h, z + h, .004)]


def dark(end, x0, x1, z0, z1, slant=0): return lambda c: [c.strip(end, s * x0, s * x1, z0, z1, 'trim', out=.001, slant=slant) for s in (-1, 1)]
def bezel_mat(end, x, z, r, mat='chrome'): return lambda c: [c.disc(end, s * x, z, r, mat, out=.004) for s in (-1, 1)]
def bar(end, x0, x1, z0, z1, mat, out=.006, depth=.03): return lambda c: [c.strip(end, x0, x1, z0, z1, mat, out=out, depth=depth)]


# =============================================== EUROPE: short overhangs, clean surfaces, hatchbacks, estate, GT
add('alley35', 'Alley 35', 'City car', 'europe', colour='a996d8', over={'accent': 'f3efe2', 'rim': 'f3efe2'}, cue=dict(pf=.245, pr=.40, fog=.205), size=(3.50, 1.64, 1.49, 2.36), wheel_d=.59, wheel_w=.17, axle_u=.165, wheel='steel',
    plan=SOFT, crown=.84, crown_drop=.045, shoulder=.11, bowF=.24, bowR=.14, profF=[(.2, .03), (.33, 0), (.45, .04), (.55, .14)], profR=[(.2, .04), (.33, 0), (.48, .06), (.64, .13)],
    top=[(0, .49), (.05, .555), (.13, .61), (.25, .655), (.6, .655), (.92, .645), (1, .60)],
    roof=[(.21, .655), (.29, .80), (.37, .925), (.45, .98), (.56, 1.0), (.72, .985), (.84, .92), (.91, .82), (.965, .64)],
    roof_x=.62, belt_x=.84, belt_r=.76, ws=(.225, .37, .70, .57), rw_axis='y', rw=(.90, .70, .48, .60), ws_bow=.10, rw_bow=.09, roof_mat='accent', roof_line=.905,
    glass=[(.29, .675), (.375, .895), (.70, .915), (.80, .83), (.80, .70)], pillars=[(.575, .585, .08)], mirror='accent', sill=.17,
    front=[mid(.245, .175, .46, .52, .025), mid(.345, .325, .40, .44, .012)], head=capsule(.70, .37, .475, .052, .82),
    rear=[mid(.24, .16, .5, .56, .02)], tail=capsule(.78, .50, .59, .034, .82), brake=[('disc', .78, .425, .034)], doors=[(.315, 0), (.62, 0)], handles=[(.565, .53)],
    extras=dict(custom=[rub_strip(.335, .055)]), parts=[roof_spoiler(.86, .08, 'accent'), shark_fin(.80)], fitted='Small roof spoiler, two-tone roof')

add('quay40', 'Quayside 40', 'Hot hatch', 'europe', colour='e2401f', over={'rim': '1a1b1e'}, cue=dict(pf=.255, pr=.46, fog=.225, fogx=.60), size=(4.02, 1.79, 1.42, 2.52), wheel_d=.65, wheel_w=.23, axle_u=.185, wheel='seven', rim_ratio=.77,
    plan=HAUNCH, crown=.86, crown_drop=[(0, .02), (.2, .035), (1, .03)], shoulder=[(0, .06), (.3, .11), (1, .10)], bowF=.20, profF=[(.2, .04), (.33, 0), (.46, .02), (.55, .09)], profR=[(.2, .05), (.35, 0), (.5, .05), (.72, .10)],
    top=[(0, .50), (.05, .565), (.13, .615), (.27, .66), (.6, .67), (.9, .69), (1, .68)],
    roof=[(.265, .665), (.35, .80), (.435, .93), (.50, .98), (.60, 1.0), (.76, .985), (.875, .955), (.91, .90), (.965, .70)],
    roof_x=.66, belt_x=.86, belt_r=.82, ws=(.28, .435, .72, .59), rw_axis='y', rw=(.90, .74, .56, .64), rw_bow=.06, roof_mat='trim', roof_line=.945,
    glass=[(.355, .685), (.475, .915), (.74, .93), (.735, .72)], pillars=[(.63, .645, .06)], sill=.15,
    front=[mid(.475, .435, .52, .50, .02), mid(.33, .17, .62, .74, .035)], head=[(.60, .90, .468, .50, .004, .02), (.60, .66, .425, .468, .004)],
    rear=[mid(.33, .16, .66, .78, .02)], tail=[(.56, .92, .615, .64, .004), (.56, .62, .535, .64, .004)], brake=[(.66, .92, .535, .575, .004)],
    doors=[(.31, 0), (.655, 0)], handles=[(.60, .56)], extras=dict(bar_mat='metal', bars=[('f', 0, .60, .19, .32, 3)], custom=[dark('f', .585, .915, .455, .515, .02)], pipes=[(.36, .23, .045)]), track=.02,
    parts=[shark_fin(.86), roof_spoiler(.895, .20, 'trim'), front_lip(.05), skirts(), diffuser(.5, .09, 4), wide_arches(.045, .07, 'trim', False)], lift=-.02, fitted='Roof spoiler, front lip, skirts, diffuser, wide arches, lowered')

add('tram43', 'Tramway 43', 'Family hatch', 'europe', colour='3f6f8f', cue=dict(pf=.24, pr=.44, fog=.20), size=(4.32, 1.80, 1.46, 2.68), wheel_d=.66, wheel_w=.21, axle_u=.185, wheel='twin',
    plan=SOFT, crown=.86, crown_drop=[(0, .02), (.2, .035), (1, .03)], shoulder=[(0, .06), (.3, .12), (1, .10)], profF=[(.2, .05), (.33, 0), (.47, .03), (.55, .11)], profR=[(.2, .06), (.35, 0), (.52, .04), (.72, .12)],
    top=[(0, .515), (.05, .575), (.13, .62), (.25, .66), (.6, .67), (.9, .69), (1, .68)],
    roof=[(.25, .665), (.335, .81), (.42, .935), (.49, .985), (.60, 1.0), (.76, .985), (.87, .94), (.905, .88), (.965, .70)],
    roof_x=.65, belt_x=.85, belt_r=.80, ws=(.265, .425, .71, .58), rw_axis='y', rw=(.89, .72, .58, .66), rw_bow=.09,
    glass=[(.33, .68), (.465, .925), (.76, .925), (.845, .80), (.83, .72)], pillars=[(.555, .57, .085), (.765, .755, .05)], sill=.16,
    front=[mid(.505, .455, .92, .92, .016), mid(.30, .18, .60, .72, .03)], head=[(.56, .92, .478, .497, .002), (.84, .92, .43, .478, .002)],
    rear=[mid(.25, .16, .7, .8, .02)], tail=[(.52, .90, .615, .632, .002), (.52, .58, .56, .615, .002)], brake=[(.62, .90, .575, .592, .002)],
    doors=[(.285, 0), (.555, 0), (.79, 0)], handles=[(.51, .56), (.75, .59)], extras=dict(bar_mat='metal', bars=[('f', 0, .62, .20, .285, 3)], custom=[bar('r', -.5, .5, .618, .628, 'chrome', .004)]),
    parts=[roof_spoiler(.875, .14, 'paint'), front_lip(.03), belt(), shark_fin(.82)], fitted='Roof spoiler, slim front lip')

add('vine44t', 'Vineyard 44T', 'Compact crossover', 'europe', colour='7a1f35', over={'accent': 'd9d2c4', 'rim': 'c9c9c4'}, cue=dict(pf=.245, pr=.44, fog=.31, fogx=.68), size=(4.40, 1.86, 1.61, 2.68), wheel_d=.72, wheel_w=.22, axle_u=.185, wheel='five', clear=.20,
    plan=SOFT, crown=.89, crown_drop=.03, shoulder=.10, bowF=.17, bowR=.09, profF=[(.2, .04), (.3, 0), (.46, .03), (.58, .09)], profR=[(.2, .03), (.33, 0), (.45, .05), (.68, .11)],
    top=[(0, .565), (.05, .605), (.13, .635), (.26, .66), (.6, .67), (.95, .69), (1, .68)],
    roof=[(.265, .665), (.34, .79), (.415, .91), (.48, .955), (.6, .97), (.76, .955), (.87, .915), (.905, .86), (.97, .695)],
    roof_x=.68, belt_x=.87, belt_r=.83, ws=(.28, .42, .75, .62), rw_axis='y', rw=(.87, .725, .56, .66), ws_bow=.09, rw_bow=.07, mirror_u=.38, roof_mat='accent', roof_line=.885,
    glass=[(.36, .68), (.465, .89), (.755, .90), (.845, .80), (.835, .72)], pillars=[(.585, .59, .09), (.79, .775, .05)],
    clad=dict(arch=.06, front=.28, rear=.31), sill=.24, arch_gap=.06,
    front=[mid(.40, .345, .62, .56, .025)], head=[(.58, .90, .555, .568, .002, .012), ('disc', .76, .43, .055)], rear=[mid(.34, .28, .5, .5, .02)],
    tail=[(.60, .92, .625, .642, .002), (.60, .92, .575, .592, .002)], brake=[(.68, .92, .535, .55, .002)], doors=[(.32, 0), (.585, 0), (.81, 0)], handles=[(.54, .59), (.765, .61)],
    extras=dict(skid='fr', custom=[bezel(.76, .43, .068), bar('f', -.60, .60, .366, .378, 'chrome', -.004)]), parts=[rack(.46, .80, .56), roof_spoiler(.875, .12, 'accent')], fitted='Roof rack, two-tone roof, skid plates')

add('hair45s', 'Hairpin 45S', 'Mid-engine sports car', 'europe', colour='d8c21a', over={'rim': '26282c'}, cue=dict(pf=.24, pr=.44, fog=.25, fogx=.72), size=(4.48, 1.95, 1.19, 2.62), wheel_d=.70, wheel_w=.27, axle_u=.205, wheel='ten', rim_ratio=.78, clear=.12,
    plan=HAUNCH, crown=.82, crown_drop=[(0, .01), (.15, -.03), (.3, .03), (.7, .02), (.85, -.01), (1, .01)], shoulder=[(0, .03), (.2, .06), (.45, .14), (.8, .11), (1, .10)], bowF=.30, profF=[(.15, .04), (.30, 0), (.42, .07)], profR=[(.2, .12), (.45, .03), (.6, .02), (.78, 0)],
    cast=True, top=[(0, .42), (.05, .50), (.12, .605), (.25, .69), (.5, .71), (.7, .76), (.88, .785), (1, .755)],
    roof=[(.245, .69), (.32, .81), (.40, .94), (.455, .99), (.51, 1.0), (.60, .975), (.74, .90), (.93, .775)],
    roof_x=.52, belt_x=.77, belt_r=.56, ws=(.26, .41, .67, .49), rw=(.63, .80, .40, .44), rw_mat='trim',
    glass=[(.335, .715), (.45, .945), (.58, .935), (.655, .85), (.63, .745)], pillars=[],
    side=[('trim', .05, [(.60, .46), (.70, .60), (.70, .50), (.62, .36)])], sill=.13,
    front=[pair([(.44, .17), (.88, .17), (.86, .30), (.50, .26)], .05)], head=[(.52, .86, .470, .486, .004, .02), (.52, .66, .438, .454, .004, .01)],
    rear=[mid(.66, .52, .86, .90, .018), mid(.36, .15, .60, .80, .03)], tail=[('disc', .74, .59, .044)], brake=[('disc', .56, .59, .030)],
    doors=[(.32, 0), (.60, 0)], handles=[(.56, .60)], extras=dict(louvres=(.63, .84, .38, 6), pipes=[(.10, .42, .045)], custom=[lambda c: [c.strip('f', s * .56, s * .91, .427, .500, 'trim', out=.001, slant=.02) for s in (-1, 1)]]),
    parts=[splitter(.08), skirts(), diffuser(.58, .16, 5), wing(.93, .74, .13, .24, 'paint', 'paint', .40, .05)], fitted='Splitter, skirts, diffuser, low wing')

add('cause47s', 'Causeway 47S', 'Grand tourer', 'europe', colour='17573a', over={'rim': 'c4c8cc'}, cue=dict(pf=.255, pr=.40, fog=.25, fogx=.68), size=(4.72, 1.96, 1.33, 2.82), wheel_d=.73, wheel_w=.25, axle_u=.175, wheel='twin', rim_ratio=.77, clear=.14,
    plan=HAUNCH, crown=.83, crown_drop=[(0, .01), (.18, .0), (.35, .04), (.8, .02), (1, .03)], shoulder=[(0, .04), (.2, .09), (.45, .13), (.8, .12), (1, .09)], bowF=.24, bowR=.20, profF=[(.15, .05), (.34, 0), (.50, .10)], profR=[(.2, .10), (.42, .02), (.55, .04), (.70, .03)],
    top=[(0, .54), (.05, .605), (.13, .665), (.25, .71), (.38, .725), (.6, .725), (.8, .74), (.94, .70), (1, .67)],
    roof=[(.375, .73), (.44, .83), (.51, .945), (.56, .985), (.62, 1.0), (.70, .98), (.82, .885), (.955, .715)],
    roof_x=.55, belt_x=.77, belt_r=.55, ws=(.39, .52, .66, .51), rw=(.75, .90, .44, .44), glass=[(.455, .735), (.555, .945), (.68, .945), (.80, .83), (.77, .765)], pillars=[(.705, .70, .03)], mirror_u=.49,
    sill=.13, front=[mid(.335, .185, .56, .46, .035), mid(.415, .385, .40, .40, .015)], head=[(.60, .88, .50, .52, .004, .015), (.60, .66, .455, .50, .004)],
    rear=[mid(.28, .15, .6, .8, .02)], tail=[(.50, .90, .60, .615, .002, .02), (.82, .90, .53, .60, .002, .003)], brake=[(.50, .78, .565, .58, .002, .015)],
    doors=[(.41, 0), (.70, 0)], handles=[(.655, .60)], extras=dict(custom=[lambda c: [c.strip('f', -.46, .46, z, z + .008, 'metal', out=-.02, depth=.012) for z in (.215, .245, .275, .305)], dark('f', .585, .895, .445, .535, .015)], exhaust=[(.62, .21, .17, .06)]),
    parts=[belt(), flank_line([(.335, .545), (.385, .56)], .012, .008, 'chrome', 5), flank_line([(.335, .505), (.385, .52)], .012, .008, 'chrome', 5), ducktail(.62, .035), front_lip(.04), skirts('trim', .02, .05, False), diffuser(.5, .10, 4), vents(.24, .36, .20, 3)], fitted='Ducktail, front lip, slim skirts, diffuser, bonnet vents')

add('via48', 'Viaduct 48', 'Sport estate', 'europe', colour='5b6b7c', over={'rim': '9a9ea3'}, cue=dict(pf=.33, pr=.44, fog=.24, fogx=.80), size=(4.80, 1.85, 1.46, 2.85), wheel_d=.69, wheel_w=.23, axle_u=.170, wheel='blade', rim_ratio=.76,
    plan=SOFT, crown=.86, crown_drop=[(0, .02), (.2, .035), (1, .03)], shoulder=[(0, .06), (.3, .12), (1, .10)], profF=[(.2, .05), (.35, 0), (.47, .02), (.56, .10)], profR=[(.2, .07), (.35, 0), (.5, .04), (.7, .09)],
    top=[(0, .525), (.05, .59), (.12, .64), (.25, .685), (.6, .695), (.92, .715), (1, .70)],
    roof=[(.25, .69), (.325, .82), (.40, .935), (.46, .98), (.55, 1.0), (.74, .985), (.88, .945), (.915, .90), (.97, .72)],
    roof_x=.65, belt_x=.84, belt_r=.80, ws=(.265, .405, .71, .58), rw_axis='y', rw=(.89, .745, .56, .64), rw_bow=.08,
    glass=[(.335, .70), (.44, .93), (.80, .925), (.895, .85), (.885, .74)], pillars=[(.505, .515, .085), (.70, .695, .07)], sill=.14,
    front=[mid(.485, .39, .46, .42, .025), mid(.28, .17, .66, .76, .03)], head=[(.54, .92, .49, .51, .004, .015), (.54, .70, .452, .468, .004)],
    rear=[mid(.26, .16, .7, .82, .02)], tail=[(.56, .92, .635, .655, .002), (.78, .92, .585, .605, .002)], brake=[(.56, .74, .59, .605, .002)],
    doors=[(.28, 0), (.505, 0), (.715, 0)], handles=[(.465, .575), (.67, .595)], extras=dict(bar_mat='metal', bars=[('f', 0, .44, .40, .475, 3), ('f', 0, .64, .19, .27, 2)], exhaust=[(.62, .20, .17, .06)]),
    parts=[rails(.43, .87, .60, 'metal'), belt(), shark_fin(.80), roof_spoiler(.885, .15, 'paint'), front_lip(.05), skirts('trim', .025, .06), diffuser(.5, .09, 5)], lift=-.02, fitted='Roof rails, roof spoiler, front lip, skirts, diffuser, lowered')

add('prom50', 'Promenade 50', 'Executive saloon', 'europe', colour='26406e', over={'rim': 'b9bdc2'}, cue=dict(pf=.275, pr=.42, fog=.21, fogx=.66), size=(5.00, 1.90, 1.47, 3.00), wheel_d=.71, wheel_w=.23, axle_u=.160, wheel='seven', rim_ratio=.77,
    plan=SOFT, crown=.86, crown_drop=[(0, .02), (.2, .03), (1, .02)], shoulder=[(0, .06), (.3, .11), (1, .08)], bowF=.18, profF=[(.2, .03), (.36, 0), (.5, .01), (.60, .07)], profR=[(.2, .07), (.40, 0), (.55, .04), (.73, .05)],
    top=[(0, .56), (.05, .61), (.13, .655), (.27, .695), (.6, .705), (.85, .725), (.96, .705), (1, .68)],
    roof=[(.265, .70), (.335, .82), (.41, .94), (.47, .985), (.56, 1.0), (.67, .985), (.76, .93), (.895, .735)],
    roof_x=.65, belt_x=.83, belt_r=.70, ws=(.28, .41, .71, .59), rw=(.765, .885, .56, .61), glass=[(.35, .71), (.445, .94), (.68, .94), (.775, .85), (.785, .735)], pillars=[(.505, .52, .085), (.705, .69, .05)], sill=.13,
    front=[mid(.535, .490, .50, .48, .025), mid(.455, .410, .45, .43, .025), mid(.375, .330, .40, .38, .025), mid(.23, .165, .7, .74, .025)], head=[(.56, .92, .512, .54, .003), (.62, .74, .455, .475, .002)],
    rear=[mid(.62, .56, .92, .92, .012)], tail=[(.36, .90, .597, .612, .0), (.84, .90, .50, .597, .002)], brake=[(.50, .82, .568, .582, .0)], doors=[(.285, 0), (.505, 0), (.725, 0)], handles=[(.465, .565), (.685, .58)],
    extras=dict(handle='chrome', custom=[bar('f', -.47, .47, .508, .516, 'chrome', -.012, .02), bar('f', -.42, .42, .428, .436, 'chrome', -.012, .02), bar('f', -.37, .37, .348, .356, 'chrome', -.012, .02), bar('r', -.80, .80, .25, .262, 'chrome', .008)]),
    parts=[belt(), rub_strip(.27, .02, 'chrome', .008), shark_fin(.68), ducktail(.60, .025), front_lip(.03, 'chrome')], fitted='Boot lip, chrome front lip')

# ---- unique
add('cobble29x', 'Cobblestone 29X', 'Bubble microcar', 'europe', unique=True, colour='f29ab0', over={'accent': 'fbf3e4', 'rim': 'fbf3e4'}, cue=dict(pr=.36), size=(2.90, 1.50, 1.48, 1.90), wheel_d=.52, wheel_w=.15, axle_u=.175, wheel='steel', rim_ratio=.62,
    plan=[(0, .72), (.1, .88), (.25, .98), (.5, 1), (.75, .97), (.9, .86), (1, .70)], crown=.80, crown_drop=.06, shoulder=.12, bowF=.24, bowR=.20, profF=[(.2, .05), (.3, 0), (.42, .03), (.55, .12)], profR=[(.2, .05), (.33, 0), (.45, .05), (.6, .14)], spanF=.16, round=1.5,
    top=[(0, .46), (.06, .54), (.15, .60), (.3, .62), (.6, .62), (.85, .60), (.94, .54), (1, .47)],
    roof=[(.10, .575), (.17, .72), (.26, .88), (.36, .97), (.48, 1.0), (.62, .985), (.75, .91), (.85, .78), (.93, .575)],
    roof_x=.60, belt_x=.80, belt_r=.72, ws=(.115, .275, .68, .56), rw_axis='y', rw=(.90, .66, .42, .54), ws_bow=.13, rw_bow=.12, mirror='accent', mirror_u=.20, roof_mat='accent', roof_line=.90,
    glass=[(.20, .655), (.315, .885), (.62, .90), (.76, .80), (.78, .67)], pillars=[(.52, .53, .07)], sill=.18, two_tone=.40,
    front=[], head=[('disc', .62, .44, .078)], rear=[], tail=[('disc', .62, .44, .045)], brake=[('disc', .62, .345, .030)], doors=[(.25, 0), (.60, 0)], handles=[(.55, .50)],
    extras=dict(handle='chrome', custom=[bezel_mat('f', .62, .44, .094), bezel_mat('r', .62, .44, .058), lambda c: [tube([(x * c.hw, c.fy(x * c.hw, .30 * c.H) + .06, .27 * c.H) for x in (-.80, -.6, -.3, 0, .3, .6, .80)], .022, 'chrome'),
        tube([(x * c.hw, c.ry(x * c.hw, .30 * c.H) - .06, .27 * c.H) for x in (-.80, -.6, -.3, 0, .3, .6, .80)], .022, 'chrome')]]),
    parts=[rack(.34, .66, .46, True, .06)], fitted='Roof rack with luggage, chrome bumper tubes, two-tone paint', note='Two seats, one room, one suitcase')

add('pace41x', 'Pacenote 41X', 'Rally special', 'europe', unique=True, colour='f1f1ee', over={'accent': 'f26a1b', 'rim': 'f4f4f2'}, cue=dict(pf=.24, pr=.44), size=(4.10, 1.92, 1.38, 2.45), wheel_d=.68, wheel_w=.27, axle_u=.20, wheel='six', rim_ratio=.70, clear=.17,
    plan=BOX, crown=.90, crown_drop=.02, shoulder=.08, bowF=.13, bowR=.06, profF=[(.2, .05), (.3, 0), (.42, .03), (.52, .12)], profR=[(.2, .05), (.33, 0), (.6, .03), (.72, .05)],
    top=[(0, .50), (.05, .56), (.13, .61), (.27, .66), (.6, .675), (.92, .70), (1, .695)],
    roof=[(.27, .665), (.345, .80), (.425, .935), (.47, .975), (.58, 1.0), (.70, .985), (.80, .92), (.93, .70)],
    roof_x=.68, belt_x=.84, belt_r=.76, ws=(.285, .425, .73, .62), rw=(.79, .90, .56, .60), rw_mat='trim', glass=[(.355, .685), (.46, .925), (.60, .935), (.615, .70)], pillars=[],
    side=[('trim', .06, [(.645, .52), (.70, .655), (.735, .655), (.735, .45)])], sill=.16,
    front=[mid(.48, .40, .50, .50, .02), mid(.31, .17, .70, .78, .04)], head=[(.58, .74, .42, .50, .004), (.78, .92, .42, .50, .004)],
    rear=[mid(.62, .52, .60, .60, .02), mid(.36, .16, .72, .84, .03)], tail=[(.66, .78, .50, .60, .004)], brake=[(.80, .92, .50, .60, .004)], doors=[(.31, 0), (.61, 0)], handles=[(.565, .56)], stripe=[(-.50, -.12)], stripe_mat='accent',
    extras=dict(custom=[dark('f', .56, .94, .40, .52), lambda c: [c.disc('f', x, .47, .075, m, out=o, depth=.07) for x in (-.36, -.12, .12, .36) for m, o in (('trim', .075), )] + [c.disc('f', x, .47, .064, 'warm', out=.080, depth=.03) for x in (-.36, -.12, .12, .36)]], pipes=[(.12, .26, .05)], louvres=(.72, .84, .42, 4)),
    parts=[wing(.93, .84, .42, .32, 'accent', 'paint', .50, .20), roof_scoop(.48, .22, .10, .5), splitter(.08, 'trim', False), skirts('trim', .04, .09), wide_arches(.075, .11, 'paint', True), diffuser(.6, .1, 6)], track=.05, lift=.03,
    fitted='Tall wing, roof scoop, splitter, wide arches, skirts, spotlights, raised', note='Short, wide and loud: made for gravel')

# =============================================== ASIA: boxy kei cars, sharp folds, aero kits, tall people carriers
add('errand34', 'Errand 34', 'Tall kei van', 'asia', colour='f0dcc0', over={'accent': '4f8f8b', 'rim': 'efeee8'}, cue=dict(pf=.27, pr=.36), size=(3.39, 1.475, 1.78, 2.46), wheel_d=.55, wheel_w=.15, axle_u=.125, wheel='steel', clear=.16,
    plan=BOX, crown=.93, crown_drop=.02, shoulder=.05, bowF=.09, bowR=.04, profF=[(.15, .02), (.25, 0), (.40, .02), (.50, .06)], profR=[(.2, .02), (.3, 0), (.5, .02)],
    top=[(0, .47), (.04, .50), (.10, .525), (.18, .54), (.6, .54), (1, .54)], roof=[(.105, .54), (.16, .70), (.225, .89), (.27, .955), (.36, .985), (.6, 1.0), (.93, .985), (.965, .955), (.985, .90), (.995, .55)],
    roof_x=.86, belt_x=.92, belt_r=.92, ws=(.115, .235, .85, .80), rw_axis='y', rw=(.91, .60, .74, .76), ws_bow=.05, rw_bow=.02, mirror='accent', mirror_u=.21, roof_mat='accent', roof_line=.93,
    glass=[(.205, .565), (.265, .90), (.92, .90), (.92, .565)], pillars=[(.265, .275, .05), (.50, .50, .09), (.80, .80, .10)], sill=.14, two_tone=.33, wheel_drop=0,
    front=[mid(.35, .325, .46, .46, .012), mid(.20, .13, .6, .66, .02)], head=[(.60, .90, .345, .43, .005)], rear=[], tail=[(.82, .94, .30, .40, .005)], brake=[(.82, .94, .245, .29, .005)],
    doors=[(.215, 0), (.50, 0), (.83, 0)], handles=[(.46, .44), (.555, .44)], extras=dict(custom=[dark('f', .58, .92, .335, .44), bar('f', -.5, .5, .40, .407, 'chrome', .006), lambda c: [box((.012, 1.0, .012), (s * c.hw * .995, -.55, .60 * c.H * .8), 'trim') for s in (-1, 1)]]),
    parts=[kei_mirror, roof_spoiler(.955, .10, 'accent', 1.0), rails(.32, .88, .70)], fitted='Roof rails, roof spoiler, two-tone paint')

add('short40', 'Shortcut 40', 'Sporty small hatch', 'asia', colour='c9e02a', over={'rim': '17181b'}, cue=dict(pf=.27, pr=.42), size=(4.00, 1.74, 1.47, 2.54), wheel_d=.64, wheel_w=.21, axle_u=.180, wheel='ten', rim_ratio=.76,
    plan=SOFT, crown=.86, crown_drop=[(0, .02), (.2, .03), (1, .03)], shoulder=[(0, .05), (.3, .09), (1, .10)], bowF=.26, round=.75, profF=[(.18, .02), (.30, 0), (.40, .03), (.55, .17)], profR=[(.2, .05), (.33, 0), (.42, .06), (.55, .02), (.72, .10)],
    top=[(0, .47), (.05, .55), (.13, .61), (.24, .655), (.45, .665), (.75, .71), (.93, .74), (1, .72)],
    roof=[(.225, .655), (.31, .80), (.40, .94), (.47, .985), (.56, 1.0), (.72, .97), (.86, .92), (.90, .87), (.965, .745)],
    roof_x=.63, belt_x=.85, belt_r=.80, ws=(.24, .40, .71, .57), rw_axis='y', rw=(.875, .765, .54, .60), rw_bow=.08,
    glass=[(.32, .675), (.445, .925), (.72, .915), (.83, .845), (.80, .755)], pillars=[(.545, .56, .085)], sill=.15, float=[(.835, .83), (.80, .74), (.90, .74), (.93, .83)],
    front=[mid(.235, .165, .52, .60, .04), mid(.395, .365, .34, .30, .015), pair([(.66, .18), (.90, .18), (.86, .345)], .03)], head=[(.46, .90, .468, .484, .004, .055), (.70, .88, .375, .42, .004, .02)],
    rear=[mid(.32, .16, .56, .80, .025)], tail=[(.0, .92, .62, .636, .002, .03), (.80, .92, .54, .60, .002, .02)], brake=[(.44, .74, .575, .592, .002, .02)],
    doors=[(.275, 0), (.545, 0), (.78, 0)], handles=[(.50, .57), (.77, .74)], extras=dict(custom=[dark('f', .66, .92, .36, .435, .02)], bar_mat='metal', bars=[('f', 0, .52, .175, .23, 2)]),
    parts=[roof_spoiler(.875, .20, 'trim'), front_lip(.055, 'trim'), skirts('trim', .03, .07), diffuser(.42, .12, 4), vents(.15, .30, .14, 2)], lift=-.02, fitted='Roof spoiler, front lip, skirts, diffuser, bonnet vents, lowered')

add('mon44t', 'Monsoon 44T', 'City crossover', 'asia', colour='1b8a8f', over={'accent': '15171a'}, roof_mat='accent', roof_line=.885, cue=dict(pf=.335, pr=.46), size=(4.42, 1.85, 1.60, 2.66), wheel_d=.71, wheel_w=.22, axle_u=.190, wheel='blade', clear=.20,
    plan=SOFT, crown=.88, crown_drop=.03, shoulder=.10, bowF=.22, bowR=.12, round=.8, profF=[(.2, .03), (.3, 0), (.42, .02), (.60, .10)], profR=[(.2, .03), (.33, 0), (.42, .07), (.58, .02), (.72, .10)],
    top=[(0, .57), (.05, .615), (.13, .645), (.25, .67), (.5, .68), (.8, .72), (.95, .735), (1, .72)],
    roof=[(.245, .67), (.32, .795), (.40, .915), (.47, .955), (.57, .97), (.70, .945), (.83, .89), (.885, .835), (.965, .74)],
    roof_x=.66, belt_x=.86, belt_r=.80, ws=(.26, .405, .74, .60), rw_axis='z', rw=(.835, .945, .54, .58), ws_bow=.10, rw_bow=.08, mirror_u=.36,
    glass=[(.34, .69), (.45, .895), (.70, .895), (.82, .825), (.79, .755)], pillars=[(.56, .575, .085), (.735, .72, .04)], clad=dict(arch=.055, front=.25, rear=.32, square=True), sill=.24, float=[(.835, .81), (.79, .735), (.90, .735), (.94, .81)], arch_gap=.06,
    front=[mid(.40, .27, .56, .44, .03)], head=[(.40, .92, .565, .577, .002, .015), (.70, .90, .42, .47, .003, .02), (.70, .90, .36, .385, .003, .02)],
    rear=[mid(.34, .27, .5, .5, .02)], tail=[(.0, .92, .655, .668, .002), (.80, .92, .56, .655, .002)], brake=[(.50, .76, .62, .635, .002)],
    doors=[(.305, 0), (.56, 0), (.79, 0)], handles=[(.515, .60), (.745, .64)], extras=dict(skid='f', custom=[dark('f', .67, .93, .345, .495, .02)], bar_mat='metal', bars=[('f', 0, .46, .285, .39, 3)]),
    parts=[shark_fin(.76), roof_spoiler(.84, .10, 'accent'), belt(), side_steps()], fitted='Roof spoiler, side steps, skid plate')

add('cross46', 'Crossing 46', 'Hybrid liftback', 'asia', colour='a8c8dc', over={'rim': '5a6067'}, cue=dict(pf=.235, pr=.44), size=(4.62, 1.79, 1.42, 2.75), wheel_d=.67, wheel_w=.20, axle_u=.185, wheel='seven', rim_ratio=.76,
    plan=SOFT, crown=.85, crown_drop=[(0, .02), (.2, .035), (1, .03)], shoulder=[(0, .05), (.3, .11), (1, .10)], bowF=.30, spanF=.13, profF=[(.18, .04), (.32, 0), (.42, .05), (.52, .17)], profR=[(.2, .08), (.38, .02), (.55, .03), (.74, 0)],
    top=[(0, .47), (.05, .55), (.13, .62), (.22, .665), (.5, .69), (.8, .755), (.97, .785), (1, .77)],
    roof=[(.185, .655), (.28, .80), (.38, .935), (.45, .985), (.52, 1.0), (.63, .985), (.78, .915), (.95, .79)],
    roof_x=.60, belt_x=.82, belt_r=.66, ws=(.205, .38, .70, .55), rw=(.68, .93, .48, .52), ws_bow=.13, glass=[(.295, .685), (.43, .93), (.64, .935), (.79, .86), (.77, .775)], pillars=[(.525, .54, .085), (.71, .69, .045)], mirror_u=.30, sill=.14,
    front=[mid(.30, .17, .66, .56, .03)], head=[(.0, .92, .462, .474, .002, .012), (.66, .90, .425, .447, .002, .02)],
    rear=[mid(.745, .675, .88, .92, .010), mid(.26, .16, .6, .76, .02)], tail=[(.0, .90, .69, .702, .0)], brake=[(.60, .90, .62, .64, .002, .01)],
    doors=[(.265, 0), (.525, 0), (.755, 0)], handles=[(.48, .575), (.71, .625)], extras=dict(handle='paint', custom=[bar('f', -.93, .93, .452, .484, 'trim', .0)], bar_mat='metal', bars=[('f', 0, .58, .19, .285, 3)]), parts=[shark_fin(.62), ducktail(.70, .035, 'trim'), front_lip(.03), skirts('trim', .02, .05, False)], fitted='Black ducktail, front lip, slim skirts')

add('nmarket46', 'Nightmarket 46', 'Sports saloon', 'asia', colour='7a1fa0', roof_mat='accent', roof_line=.955, over={'rim': 'e9e9e4', 'accent': '15171a'}, cue=dict(pf=.255, pr=.46), size=(4.62, 1.82, 1.46, 2.68), wheel_d=.67, wheel_w=.24, axle_u=.190, wheel='six', rim_ratio=.77,
    plan=BOX, crown=.87, crown_drop=[(0, .02), (.2, .03), (1, .02)], shoulder=[(0, .06), (.3, .10), (1, .09)], bowF=.18, round=.8, profF=[(.2, .03), (.33, 0), (.46, .02), (.55, .10)], profR=[(.2, .08), (.38, 0), (.55, .03), (.72, .04)],
    top=[(0, .515), (.05, .58), (.13, .635), (.27, .685), (.6, .695), (.84, .725), (.96, .735), (1, .715)],
    roof=[(.265, .69), (.345, .82), (.425, .945), (.485, .985), (.57, 1.0), (.68, .985), (.755, .94), (.87, .74)],
    roof_x=.65, belt_x=.84, belt_r=.74, ws=(.28, .425, .72, .60), rw=(.76, .86, .58, .64), glass=[(.355, .70), (.465, .94), (.68, .94), (.765, .82), (.775, .735)], pillars=[(.535, .545, .085), (.725, .71, .045)], sill=.14,
    front=[mid(.40, .17, .50, .74, .04)], head=[(.40, .92, .492, .506, .004, .03), (.78, .90, .335, .43, .004, .01)],
    rear=[mid(.32, .16, .66, .82, .025)], tail=[(.0, .92, .642, .656, .004), (.84, .92, .53, .642, .004)], brake=[(.50, .80, .60, .62, .004)],
    doors=[(.30, 0), (.535, 0), (.755, 0)], handles=[(.495, .57), (.71, .585)], extras=dict(pipes=[(.58, .215, .045), (.72, .215, .045)], bar_mat='metal', bars=[('f', 0, .56, .19, .37, 5)], custom=[dark('f', .74, .935, .30, .455, .01)]), track=.02,
    parts=[vents(.17, .34, .16, 3), wing(.945, .86, .15, .24, 'trim', 'trim', .60, .07), splitter(.07), skirts(), diffuser(.52, .12, 5), wide_arches(.045, .075, 'paint', False)], lift=-.02, fitted='Low wing, bonnet vents, splitter, wide arches, skirts, diffuser, lowered')

add('nline47s', 'Nightline 47S', 'All-wheel-drive coupe', 'asia', colour='c3cad2', over={'rim': '2a2c31'}, cue=dict(pr=.46), size=(4.70, 1.93, 1.34, 2.78), wheel_d=.71, wheel_w=.27, axle_u=.185, wheel='twin', rim_ratio=.78, clear=.13,
    plan=HAUNCH, crown=.86, crown_drop=[(0, .01), (.2, .02), (.35, .03), (.8, .02), (1, .02)], shoulder=[(0, .04), (.2, .08), (.45, .12), (.8, .10), (1, .09)], bowF=.24, round=.8, profF=[(.18, .03), (.33, 0), (.42, .03), (.53, .13)], profR=[(.2, .10), (.42, 0), (.58, .03), (.74, 0)],
    top=[(0, .505), (.05, .58), (.13, .645), (.28, .70), (.6, .715), (.82, .755), (.95, .77), (1, .75)], bulge=(.40, .022, .08, .9),
    roof=[(.305, .71), (.38, .83), (.455, .945), (.51, .985), (.58, 1.0), (.68, .975), (.79, .895), (.92, .77)],
    roof_x=.60, belt_x=.80, belt_r=.64, ws=(.32, .455, .69, .55), rw=(.745, .885, .50, .52), glass=[(.395, .72), (.495, .945), (.655, .945), (.755, .85), (.735, .77)], pillars=[(.64, .65, .035)], sill=.13,
    front=[mid(.315, .165, .82, .74, .04), mid(.405, .38, .42, .42, .015)], head=[(.54, .90, .468, .482, .004, .04), (.72, .90, .43, .445, .004, .03)],
    rear=[mid(.33, .15, .62, .84, .03), rect(.40, .90, .565, .69, .014)], tail=[(.46, .84, .655, .672, -.002), (.46, .84, .585, .602, -.002)], brake=[(.46, .56, .613, .642, -.002)],
    doors=[(.345, 0), (.645, 0)], handles=[(.60, .61)], extras=dict(custom=[dark('f', .52, .92, .415, .50, .035)], bar_mat='metal', bars=[('f', 0, .74, .185, .30, 3)], pipes=[(.56, .24, .055), (.74, .24, .055)]),
    parts=[wing(.94, .82, .17, .26, 'trim', 'trim', .52, .09), splitter(.08), skirts(), diffuser(.5, .14, 6), vents(.20, .46, .18, 4)], lift=-.01, fitted='Low wing, splitter with canards, skirts, diffuser, bonnet vents')

add('terr48t', 'Terrace 48T', 'Off-roader', 'asia', colour='5d7a8c', over={'rim': '2b2d30', 'accent': '17181a'}, cue=dict(pf=.37), size=(4.78, 1.95, 1.84, 2.80), wheel_d=.82, wheel_w=.27, axle_u=.180, wheel='six', rim_ratio=.60, clear=.27,
    plan=BOX, crown=.92, crown_drop=.02, shoulder=.07, bowF=.08, bowR=.04, profF=[(.2, .03), (.3, 0), (.45, .01), (.6, .04)], profR=[(.2, .02), (.33, 0), (.5, .02), (.68, .03)],
    top=[(0, .605), (.04, .635), (.12, .65), (.29, .66), (.6, .66), (1, .665)], roof=[(.30, .665), (.345, .79), (.39, .90), (.43, .935), (.55, .95), (.90, .945), (.945, .925), (.965, .87), (.985, .675)],
    roof_x=.78, belt_x=.90, belt_r=.90, ws=(.31, .395, .81, .73), rw_axis='y', rw=(.885, .70, .62, .66), ws_bow=.04, rw_bow=.01, mirror='trim', mirror_u=.39, roof_mat='accent', roof_line=.895,
    glass=[(.38, .68), (.435, .885), (.925, .885), (.935, .68)], pillars=[(.555, .555, .11), (.755, .755, .13)], pillar_mat='paint', clad=dict(arch=.07, front=.30, rear=.31), sill=.26, arch_gap=.08,
    front=[mid(.565, .525, .56, .56, .025), mid(.490, .450, .56, .56, .025)], head=[(.70, .86, .515, .565, .004), (.70, .86, .445, .495, .004)], rear=[], tail=[(.82, .92, .47, .60, .005)], brake=[(.82, .92, .40, .455, .005)],
    doors=[(.335, 0), (.555, 0), (.765, 0)], handles=[(.515, .575), (.725, .575)], extras=dict(custom=[dark('f', .67, .89, .43, .58), snorkel(.29)]),
    parts=[spare(.50), offroad_front(True, .20, .30), offroad_rear(.21, .31), side_steps(), rack(.44, .92, .68, False, .06), light_bar(.415, .55, 6, .07)], lift=.05,
    fitted='Spare wheel on the tail door, bull bar and off-road bumpers, side steps, roof rack, light bar, snorkel, raised')

add('lay50', 'Layover 50', 'Luxury people carrier', 'asia', colour='2a2c33', over={'rim': 'c3c7cc'}, cue=dict(pf=.235, pr=.40), size=(4.99, 1.85, 1.93, 3.00), wheel_d=.70, wheel_w=.22, axle_u=.165, wheel='ten', rim_ratio=.77, clear=.17,
    plan=BOX, crown=.92, crown_drop=.02, shoulder=.07, bowF=.12, bowR=.04, profF=[(.2, .03), (.3, 0), (.47, .01), (.58, .06)], profR=[(.2, .03), (.33, 0), (.5, .02), (.62, .04)],
    top=[(0, .535), (.04, .575), (.10, .60), (.17, .62), (.4, .585), (.7, .585), (1, .60)], roof=[(.15, .62), (.21, .76), (.275, .905), (.32, .955), (.42, .985), (.6, 1.0), (.90, .985), (.945, .955), (.965, .90), (.99, .61)],
    roof_x=.80, belt_x=.90, belt_r=.90, ws=(.165, .285, .83, .75), rw_axis='y', rw=(.90, .67, .66, .70), ws_bow=.08, rw_bow=.02, mirror='paint', mirror_u=.275,
    glass=[(.25, .635), (.325, .90), (.93, .90), (.94, .64)], pillars=[(.335, .35, .05), (.485, .485, .09), (.735, .72, .12)], sill=.12,
    front=[mid(.485, .20, .60, .74, .035)], head=[(.0, .93, .520, .534, .004), (.80, .93, .27, .47, .004)],
    rear=[mid(.60, .53, .95, .95, .012)], tail=[(.0, .90, .57, .582, .0), (.84, .93, .40, .53, .004)], brake=[(.60, .80, .545, .556, .0)],
    doors=[(.26, 0), (.485, 0), (.75, 0)], handles=[(.445, .49), (.525, .49)], extras=dict(handle='chrome', custom=[lambda c: [c.strip('f', -w, w, z, z + .008, 'chrome', out=-.012, depth=.016) for z, w in ((.235, .66), (.27, .64), (.305, .62), (.34, .60), (.375, .585), (.41, .57), (.445, .56))], dark('f', .77, .95, .245, .495),
        lambda c: [box((.014, 1.55, .012), (s * c.hw * .99, -.55, .455 * c.H), 'chrome') for s in (-1, 1)]]), parts=[shark_fin(.88), belt(), roof_spoiler(.94, .12, 'paint', .98), front_lip(.04), skirts('trim', .02, .06, False)], fitted='Roof spoiler, front lip, slim skirts, chrome trim')

# ---- unique
add('side44x', 'Sidestep 44X', 'Drift coupe', 'asia', unique=True, colour='17b3c4', over={'accent': 'f4f4f2', 'rim': 'ff3f8f', 'paint_2': '101114'}, cue=dict(pr=.48), size=(4.42, 1.80, 1.26, 2.52), wheel_d=.66, wheel_w=.28, axle_u=.195, wheel='five', rim_ratio=.80, clear=.12,
    plan=HAUNCH, crown=.85, crown_drop=[(0, .01), (.2, .02), (.35, .03), (1, .02)], shoulder=[(0, .04), (.25, .09), (.8, .10), (1, .09)], bowF=.22, profF=[(.18, .03), (.33, 0), (.42, .05), (.52, .13)], profR=[(.2, .10), (.42, .02), (.58, .03), (.74, 0)],
    top=[(0, .47), (.05, .555), (.13, .625), (.29, .69), (.6, .705), (.84, .73), (.96, .735), (1, .715)], roof=[(.32, .70), (.40, .83), (.475, .945), (.53, .985), (.595, 1.0), (.69, .98), (.79, .89), (.90, .745)],
    roof_x=.60, belt_x=.80, belt_r=.66, ws=(.335, .475, .69, .55), rw=(.755, .875, .50, .54), glass=[(.415, .71), (.515, .945), (.66, .945), (.755, .84), (.74, .745)], pillars=[(.655, .665, .035)], sill=.13, two_tone=.36,
    front=[mid(.37, .16, .66, .80, .05)], head=[(.56, .88, .455, .475, .004, .02), (.56, .88, .415, .43, .004, .02)],
    rear=[mid(.42, .15, .74, .88, .05)], tail=[('disc', .56, .62, .045), ('disc', .80, .615, .045)], brake=[('disc', .56, .62, .020)],
    doors=[(.36, 0), (.665, 0)], handles=[(.62, .60)], extras=dict(custom=[dark('f', .54, .90, .40, .49, .02), lambda c: [tube([(s * .55 * c.hw, c.ry(0, .3) + .03, .20 * c.H), (s * .55 * c.hw, c.ry(0, .3) - .06, .24 * c.H), (s * .55 * c.hw, c.ry(0, .3) - .06, .38 * c.H), (s * .55 * c.hw, c.ry(0, .3) + .05, .42 * c.H)], .02, 'accent') for s in (-1, 1)] +
        [tube([(-.55 * c.hw, c.ry(0, .3) - .06, .30 * c.H), (.55 * c.hw, c.ry(0, .3) - .06, .30 * c.H)], .02, 'accent')], bar('f', -.60, .60, .235, .335, 'metal', -.045, .02)], pipes=[(.30, .30, .055)]), track=.075,
    parts=[wing(.955, .98, .40, .30, 'accent', 'accent', .52, .20), splitter(.12, 'trim', True), skirts('trim', .06, .08), wide_arches(.105, .14, 'accent', True), vents(.16, .28, .20, 4)], lift=-.045,
    fitted='Tall wing, wide arches, big splitter, canards, tube bumper, lowered', note='Cut bumpers, pink rims, always sideways')


def fireworks(c):
    from mathutils import Matrix
    P = []; hw = c.hw; H = c.H; y0, y1 = c.y(.40), c.y(.985); zf = .52 * H
    # drop sides of the load bed
    P += [box((2 * hw * .97, y0 - y1, .04), (0, (y0 + y1) / 2, zf), 'trim')]
    for s in (-1, 1):
        P.append(box((.03, y0 - y1, .24), (s * hw * .955, (y0 + y1) / 2, zf + .13), 'paint')); P.append(box((.012, (y0 - y1) * .94, .05), (s * (hw * .955 + .018), (y0 + y1) / 2, zf + .13), 'accent'))
        for k in range(7): P.append(box((.02, .05, .045), (s * (hw * .955 + .02), y0 - .10 - (y0 - y1 - .2) * k / 6, zf - .055), 'amber'))
        P.append(tube([(s * hw * .84, y0 - .04, zf), (s * hw * .84, y0 - .04, H * 1.02), (s * hw * .84, y1 + .10, H * 1.02), (s * hw * .84, y1 + .10, zf)], .022, 'chrome'))
        for k in range(4):   # paper lanterns under the frame
            y = y0 - .20 - (y0 - y1 - .5) * k / 3; b = spin([(-.10, .035), (-.075, .075), (0, .092), (.075, .075), (.10, .035)], 'warm', 12)
            bmesh.ops.transform(b, matrix=Matrix.Translation((s * hw * .84, y, H * 1.02 - .15)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'), verts=b.verts); P.append(b)
            for d in (-.105, .105): P.append(box((.07, .07, .02), (s * hw * .84, y, H * 1.02 - .15 + d), 'trim'))
    P.append(box((2 * hw * .97, .03, .24), (0, y1, zf + .13), 'paint')); P.append(box((2 * hw * .9, .012, .05), (0, y1 - .018, zf + .13), 'accent'))
    for k in range(3): P.append(tube([(-hw * .84, y0 - .04 - (y0 - y1 - .14) * k / 2, H * 1.02), (hw * .84, y0 - .04 - (y0 - y1 - .14) * k / 2, H * 1.02)], .018, 'chrome'))
    return P


def roof_crown(c):   # illuminated visor above the windscreen
    y = c.y(c.s['ws'][1]) + .03; z = c.roof(c.s['ws'][1]) + .075; w = 2 * c.hw * .80; P = [box((w, .10, .15), (0, y, z), 'chrome')]
    for k in range(6): P.append(box((w / 6 * .78, .02, .09), ((-.5 + (k + .5) / 6) * w, y + .05, z), 'amber' if k % 2 else 'warm'))
    return P


add('parade34x', 'Parade 34X', 'Festival kei truck', 'asia', unique=True, colour='d4231f', over={'accent': 'f0c23a', 'rim': 'e8c04a'}, cue=dict(visor=0), size=(3.40, 1.48, 1.74, 1.95), wheel_d=.58, wheel_w=.18, axle_u=.165, wheel='steel', rim_ratio=.60, clear=.22,
    plan=BOX, crown=.94, crown_drop=.015, shoulder=.05, bowF=.08, bowR=.02, profF=[(.15, .02), (.25, 0), (.42, .015), (.52, .05)], profR=[(.2, .0), (.5, .0)],
    top=[(0, .50), (.04, .525), (.10, .54), (.36, .55), (.385, .545), (.40, .48), (1, .48)], roof=[(.075, .545), (.13, .72), (.185, .89), (.225, .955), (.28, .985), (.33, .985), (.365, .96), (.378, .90), (.385, .55)],
    roof_x=.84, belt_x=.92, belt_r=.92, ws=(.085, .195, .85, .79), rw_axis='y', rw=(.90, .62, .70, .74), ws_bow=.05, rw_bow=.0, mirror='chrome', mirror_u=.165,
    glass=[(.165, .57), (.22, .895), (.345, .895), (.35, .57)], pillars=[], sill=.16, clad=dict(arch=.03, front=.20, rear=.22),
    front=[mid(.30, .24, .5, .5, .02)], head=[('disc', .72, .385, .075)], rear=[], tail=[(.62, .90, .33, .40, .012)], brake=[(.40, .58, .33, .40, .012)], doors=[(.17, 0), (.365, 0)], handles=[(.325, .47)],
    extras=dict(handle='chrome', custom=[bezel_mat('f', .72, .385, .092), bar('f', -.52, .52, .425, .455, 'accent', .008), bar('f', -.88, .88, .205, .245, 'chrome', .05, .06),
        lambda c: [box((.20, .02, .20), (s * c.hw * .66, c.y(1) + .03, .19 * c.H), 'trim') for s in (-1, 1)]]), parts=[extra(fireworks), extra(roof_crown), wide_arches(.035, .06, 'accent', False)], track=.02, lift=.06,
    fitted='Lit crown on the roof, chrome frame with lanterns, light chains, raised', note='A tiny work truck dressed up for a street festival')

# =============================================== AMERICA: long bonnets, upright faces, big wheels, pickups
add('board42t', 'Boardwalk 42T', 'Small beach off-roader', 'america', colour='2e8f86', over={'accent': 'f6f1e4', 'rim': 'f1efe8'}, whitewall=True, cue=dict(pr=.42, mark=.60, ur=.965), size=(4.22, 1.88, 1.80, 2.48), wheel_d=.80, wheel_w=.26, axle_u=.180, wheel='steel', rim_ratio=.56, clear=.26,
    plan=BOX, crown=.91, crown_drop=.02, shoulder=.07, bowF=.07, bowR=.04, profF=[(.2, .04), (.3, 0), (.5, .01), (.6, .03)], profR=[(.2, .02), (.33, 0), (.6, .02)],
    top=[(0, .60), (.04, .63), (.12, .645), (.30, .655), (.6, .655), (1, .655)], roof=[(.315, .66), (.355, .78), (.395, .895), (.43, .935), (.55, .95), (.86, .945), (.92, .925), (.945, .87), (.98, .665)],
    roof_x=.79, belt_x=.89, belt_r=.89, ws=(.325, .40, .81, .74), rw_axis='y', rw=(.885, .695, .66, .70), ws_bow=.03, rw_bow=.01, mirror='trim', mirror_u=.41, roof_mat='accent', roof_line=.893,
    glass=[(.40, .68), (.445, .88), (.915, .88), (.93, .68)], pillars=[(.655, .655, .16)], pillar_mat='paint', clad=dict(arch=.045, front=.22, rear=.23), sill=.25, side=[('wood', .004, [(.20, .315), (.20, .555), (.985, .555), (.985, .315)])], arch_gap=.08,
    front=[mid(.55, .37, .58, .54, .03)], head=[('disc', .76, .475, .085)], rear=[], tail=[(.80, .92, .49, .61, .005)], brake=[(.80, .92, .43, .475, .005)],
    doors=[(.355, 0), (.645, 0)], handles=[(.60, .575)], extras=dict(handle='chrome', custom=[bezel_mat('f', .76, .475, .102), lambda c: [c.strip('f', -.55, .55, z, z + .014, 'chrome', out=-.006, depth=.02) for z in (.395, .435, .475, .515)], bar('f', -.90, .90, .235, .30, 'chrome', .06, .12), bar('r', -.90, .90, .245, .31, 'chrome', .06, .12)]), parts=[flank_line([(.205, .565), (.985, .565)], .045, .016, 'ash', 24), flank_line([(.31, .32), (.68, .32)], .045, .016, 'ash', 14), *[flank_line([(u - .006, .44), (u + .006, .44)], .40, .014, 'ash', 1) for u in (.335, .66)], side_steps('chrome'), rack(.46, .88, .66, False, .06)], track=.03, lift=.03,
    fitted='Wooden sides, chrome bumpers, whitewall tyres, side steps, roof rack, raised')

add('salt46s', 'Saltflat 46S', 'V8 sports car', 'america', colour='c65a1e', over={'rim': 'b9bdc2', 'accent': 'f1ede2'}, cue=dict(pr=.45, mark=.37, ur=.955), size=(4.62, 1.96, 1.24, 2.62), wheel_d=.71, wheel_w=.25, axle_u=.190, wheel='steel', rim_ratio=.78, clear=.12,
    plan=HAUNCH, crown=.83, crown_drop=[(0, .01), (.18, -.03), (.35, .03), (.8, -.01), (1, .01)], shoulder=[(0, .03), (.2, .06), (.45, .13), (.8, .10), (1, .10)], bowF=.32, bowR=.10, round=.85, profF=[(.15, .03), (.30, 0), (.48, .15)], spanF=.15, profR=[(.2, .10), (.42, .02), (.58, .04), (.78, 0)],
    top=[(0, .43), (.05, .52), (.13, .63), (.26, .70), (.40, .72), (.6, .72), (.8, .785), (.95, .80), (1, .785)], two_tone=.30,
    roof=[(.395, .73), (.46, .84), (.53, .95), (.575, .99), (.63, 1.0), (.71, .975), (.82, .89), (.94, .80)], roof_x=.52, belt_x=.76, belt_r=.56, ws=(.41, .535, .64, .49), rw=(.75, .91, .42, .44), glass=[(.475, .74), (.57, .945), (.68, .945), (.77, .86), (.74, .775)], pillars=[(.70, .705, .03)], mirror_u=.51,
    sill=.13, front=[mid(.27, .16, .50, .66, .04), pair([(.72, .19), (.92, .19), (.90, .31), (.76, .28)], .04)], head=[(.62, .88, .40, .425, .004), (.62, .88, .445, .47, .004)],
    rear=[mid(.70, .56, .88, .90, .02), mid(.32, .15, .62, .82, .03)],
    tail=[(.0, .86, .655, .672, -.002)], brake=[(.30, .86, .598, .618, -.002)], doors=[(.425, 0), (.71, 0)], handles=[(.67, .61)], extras=dict(custom=[dark('f', .59, .905, .385, .485)], pipes=[(-.0, .25, .05), (.22, .25, .05)]), stripe_mat='accent',
    parts=[spats, dorsal(.83, .985, .15), splitter(.06, 'trim', False), skirts('trim', .02, .05, False), diffuser(.52, .12, 6)], fitted='Covered rear wheels, tail fin, splitter, slim skirts, diffuser, two-tone sills')

add('home47t', 'Homestead 47T', 'Family SUV', 'america', colour='3a6b45', over={'rim': 'b8bbbe'}, cue=dict(pr=.44, mark=.47), size=(4.74, 1.93, 1.75, 2.82), wheel_d=.76, wheel_w=.24, axle_u=.185, wheel='five', clear=.22,
    plan=BOX, crown=.91, crown_drop=.025, shoulder=.08, bowF=.12, bowR=.06, profF=[(.2, .04), (.3, 0), (.5, .01), (.62, .05)], profR=[(.2, .03), (.33, 0), (.45, .04), (.68, .06)],
    top=[(0, .60), (.05, .635), (.13, .655), (.27, .67), (.6, .67), (.95, .68), (1, .67)], roof=[(.28, .675), (.34, .79), (.40, .905), (.445, .945), (.55, .96), (.86, .95), (.915, .93), (.94, .88), (.98, .68)],
    roof_x=.73, belt_x=.88, belt_r=.88, ws=(.295, .405, .79, .68), rw_axis='y', rw=(.89, .71, .64, .72), ws_bow=.07, rw_bow=.03, mirror_u=.385, glass=[(.37, .69), (.445, .90), (.90, .90), (.925, .70)], pillars=[(.565, .565, .10), (.765, .75, .10)],
    clad=dict(arch=.05, front=.25, rear=.28), sill=.24, arch_gap=.06, front=[mid(.55, .37, .58, .62, .03)], head=[(.66, .92, .505, .55, .004), (.66, .92, .425, .47, .004)], rear=[], tail=[(.74, .92, .60, .64, .004), (.84, .92, .46, .60, .004)], brake=[(.74, .82, .55, .585, .004)],
    doors=[(.325, 0), (.565, 0), (.785, 0)], handles=[(.52, .59), (.74, .60)], extras=dict(skid='fr', custom=[dark('f', .63, .94, .41, .565), lambda c: [c.strip('f', -.60, .60, z, z + .018, 'chrome', out=-.004, depth=.02) for z in (.405, .455, .505)], bar('r', -.55, .55, .535, .55, 'chrome', .006)]),
    parts=[rails(.46, .89, .64), belt(), hitch, roof_spoiler(.915, .10, 'paint'), side_steps()], fitted='Roof rails, roof spoiler, side steps, tow hitch, skid plates')

add('main48v8', 'Mainstreet 48V8', 'Muscle coupe', 'america', colour='0f5a66', over={'rim': '9da1a6', 'accent': 'f3eee0'}, cue=dict(pr=.42, mark=.43), size=(4.82, 1.93, 1.38, 2.78), wheel_d=.72, wheel_w=.27, axle_u=.195, wheel='five', rim_ratio=.74,
    plan=HAUNCH, crown=.87, crown_drop=[(0, .01), (.2, .02), (1, .02)], shoulder=[(0, .05), (.3, .09), (.8, .08), (1, .08)], bowF=.12, bowR=.06, profF=[(.2, .10), (.33, .04), (.45, 0), (.58, .01)], profR=[(.2, .10), (.4, .02), (.55, .02), (.72, 0)],
    top=[(0, .575), (.05, .625), (.13, .655), (.32, .70), (.55, .70), (.72, .755), (.88, .765), (1, .735)], roof=[(.36, .71), (.42, .83), (.48, .95), (.525, .985), (.59, 1.0), (.67, .975), (.76, .895), (.91, .765)],
    roof_x=.62, belt_x=.80, belt_r=.68, ws=(.375, .48, .70, .57), rw=(.735, .87, .54, .58), glass=[(.445, .715), (.525, .94), (.64, .94), (.715, .85), (.70, .765)], pillars=[], sill=.13, mirror_u=.47,
    front=[mid(.53, .40, .93, .90, .045), mid(.28, .18, .50, .56, .03)], head=[(.70, .90, .485, .515, -.030), (.70, .90, .42, .45, -.030)], rear=[mid(.68, .56, .92, .92, .018)],
    tail=[(.34, .90, .642, .658, -.002)], brake=[(.34, .90, .590, .612, -.002)], doors=[(.395, 0), (.67, 0)], handles=[(.63, .60)], stripe=[(-.22, .22)], stripe_mat='accent',
    extras=dict(custom=[bar('f', -.93, .93, .535, .548, 'chrome', .008), rub_strip(.30, .03, 'accent', .006)], bar_mat='metal', bars=[('f', 0, .62, .41, .52, 4)], scoop=(.17, .29, .24, .055), pipes=[(.62, .20, .045), (.76, .20, .045)]), parts=[slats(.70, .84, .52, 6), ducktail(.80, .07, 'paint'), front_lip(.06), skirts('trim', .025, .06, False), diffuser(.42, .08, 4)], fitted='Window louvres, ducktail, bonnet scoop, front lip, slim skirts, wide stripe')

add('road49', 'Roadside 49', 'Family saloon', 'america', colour='7fb2c4', over={'rim': 'd4d7da', 'accent': 'f3eee0'}, whitewall=True, roof_mat='accent', roof_line=.905, cue=dict(pr=.42, mark=.50), size=(4.92, 1.90, 1.45, 2.80), wheel_d=.68, wheel_w=.22, axle_u=.185, wheel='steel', rim_ratio=.64, round=.7,
    plan=BOX, crown=.88, crown_drop=[(0, .02), (.2, .03), (1, .02)], shoulder=[(0, .05), (.3, .07), (1, .06)], bowF=.09, bowR=.05, profF=[(.2, .03), (.35, 0), (.5, 0), (.62, .02)], profR=[(.2, .07), (.40, 0), (.55, .02), (.70, .04)],
    top=[(0, .565), (.04, .635), (.13, .665), (.28, .69), (.6, .695), (.84, .705), (.96, .70), (1, .685)], roof=[(.285, .695), (.355, .82), (.425, .94), (.48, .98), (.56, 1.0), (.66, .99), (.725, .955), (.845, .73)],
    roof_x=.68, belt_x=.84, belt_r=.76, ws=(.30, .425, .73, .62), rw=(.735, .835, .60, .66), glass=[(.37, .70), (.46, .94), (.67, .945), (.735, .84), (.755, .725)], pillars=[(.525, .535, .085), (.715, .70, .04)], sill=.13,
    front=[mid(.55, .36, .56, .56, .03)], head=[(.66, .78, .44, .53, .004), (.81, .92, .44, .53, .004)], rear=[mid(.26, .16, .72, .8, .015)], tail=[(.50, .92, .55, .62, .004)], brake=[(.50, .92, .49, .53, .004)],
    doors=[(.305, 0), (.525, 0), (.735, 0)], handles=[(.485, .57), (.695, .585)], extras=dict(handle='chrome', custom=[lambda c: [c.strip('f', -.54, .54, z, z + .010, 'chrome', out=-.008, depth=.02) for z in (.385, .41, .435, .46, .485, .51)], dark('f', .63, .94, .42, .55), bar('f', -.60, .60, .553, .568, 'chrome', .010), bar('f', -.90, .90, .25, .315, 'chrome', .05, .10), bar('r', -.90, .90, .26, .325, 'chrome', .05, .10), rub_strip(.36, .028, 'chrome', .010)]),
    parts=[whip(.27, .74), belt()], fitted='Chrome bumpers, whitewall tyres, two-tone roof, long aerial')

add('upt52v8', 'Uptown 52V8', 'Four-door muscle', 'america', colour='2b2e35', over={'accent': 'e0402a', 'rim': '777b80', 'paint_2': '101114'}, cue=dict(pr=.42, mark=.43), size=(5.18, 1.95, 1.47, 3.05), wheel_d=.75, wheel_w=.27, axle_u=.170, wheel='twin', rim_ratio=.77,
    plan=BOX, crown=.88, crown_drop=[(0, .02), (.2, .02), (1, .02)], shoulder=[(0, .06), (.3, .09), (1, .08)], bowF=.12, bowR=.06, profF=[(.2, .05), (.33, 0), (.48, 0), (.60, .03)], profR=[(.2, .10), (.4, .02), (.55, 0), (.72, .03)],
    top=[(0, .595), (.05, .645), (.13, .675), (.29, .705), (.6, .71), (.86, .735), (.96, .735), (1, .715)], roof=[(.305, .71), (.365, .82), (.425, .925), (.475, .965), (.56, .98), (.66, .965), (.735, .92), (.855, .745)],
    roof_x=.66, belt_x=.83, belt_r=.74, ws=(.32, .425, .72, .61), rw=(.74, .845, .58, .63), glass=[(.38, .72), (.465, .92), (.665, .925), (.745, .83), (.755, .745)], pillars=[(.53, .54, .085), (.715, .70, .045)], sill=.13,
    front=[mid(.565, .465, .93, .93, .03), mid(.36, .18, .56, .70, .035)], head=[(.62, .74, .49, .54, .0), (.79, .91, .49, .54, .0)], rear=[mid(.67, .585, .92, .92, .018), mid(.30, .16, .7, .82, .02)],
    tail=[(.44, .90, .645, .656, -.002)], brake=[(.44, .56, .60, .628, -.002), (.61, .73, .60, .628, -.002), (.78, .90, .60, .628, -.002)], doors=[(.325, 0), (.53, 0), (.735, 0)], handles=[(.49, .59), (.69, .60)], stripe=[(.40, .47)], stripe_mat='accent', extras=dict(scoop=(.14, .26, .30, .055), bar_mat='metal', bars=[('f', 0, .60, .20, .345, 4)], exhaust=[(.62, .205, .20, .07)]),
    parts=[shark_fin(.66), wing(.955, .78, .10, .22, 'paint', 'paint', .50, .06), splitter(.07, 'trim', False), skirts(), diffuser(.42, .10, 5)], fitted='Low wing, bonnet scoop, splitter, skirts, diffuser, red pinstripe')

add('camp54t', 'Campfire 54T', 'Full-size SUV', 'america', colour='6b3a22', over={'accent': 'd8cbb2', 'rim': 'c6cacd'}, cue=dict(pr=.44, mark=.50, ur=.955), size=(5.42, 2.05, 1.92, 3.15), wheel_d=.84, wheel_w=.28, axle_u=.180, wheel='six', clear=.25,
    plan=BOX, crown=.92, crown_drop=.02, shoulder=.08, bowF=.09, bowR=.04, profF=[(.2, .04), (.3, 0), (.5, 0), (.62, .03)], profR=[(.2, .03), (.33, 0), (.6, .02)],
    top=[(0, .605), (.04, .64), (.12, .655), (.27, .665), (.6, .665), (1, .67)], roof=[(.28, .67), (.335, .79), (.385, .90), (.425, .94), (.52, .955), (.90, .95), (.945, .93), (.962, .88), (.988, .675)],
    roof_x=.77, belt_x=.90, belt_r=.90, ws=(.292, .39, .81, .71), rw_axis='y', rw=(.885, .70, .70, .74), ws_bow=.05, rw_bow=.01, mirror_u=.375, mirror='chrome', glass=[(.36, .685), (.425, .895), (.935, .895), (.95, .69)], pillars=[(.525, .525, .11), (.705, .705, .14)], pillar_mat='paint', two_tone=.37, clad=dict(arch=.05, front=.21, rear=.24), sill=.21, arch_gap=.07,
    front=[mid(.575, .36, .60, .60, .035)], head=[(.65, .92, .505, .56, .003), (.65, .92, .435, .485, .003)], rear=[], tail=[(.84, .93, .42, .62, .005)], brake=[(.84, .93, .36, .405, .005)], doors=[(.315, 0), (.525, 0), (.725, 0)], handles=[(.485, .59), (.685, .59)],
    extras=dict(handle='chrome', custom=[vbars('f', -.52, .52, .375, .56, 7, 'chrome', -.010, .012), bar('f', -.62, .62, .455, .485, 'chrome', .010), bar('f', -.88, .88, .235, .30, 'chrome', .05, .10), bar('r', -.88, .88, .245, .31, 'chrome', .05, .10)]),
    parts=[rails(.44, .92, .68, 'chrome'), belt(), hitch, whip(.26, .80, .70), side_steps('chrome'), roof_spoiler(.945, .10, 'paint', 1.0)], fitted='Chrome bumpers, side steps, roof rails, tow hitch, roof spoiler, two-tone paint')

add('tail57p', 'Tailgate 57P', 'Full-size pickup', 'america', colour='22498a', over={'rim': 'c6cacd'}, cue=dict(mark=.50, ur=.955), size=(5.72, 2.03, 1.90, 3.60), wheel_d=.84, wheel_w=.28, axle_u=.165, wheel='five', clear=.26,
    plan=BOX, crown=.92, crown_drop=.02, shoulder=.08, bowF=.09, bowR=.03, profF=[(.2, .04), (.3, 0), (.5, 0), (.62, .03)], profR=[(.2, .02), (.33, 0), (.6, .0)],
    top=[(0, .61), (.04, .645), (.12, .66), (.25, .67), (.6, .67), (.67, .68), (1, .685)], roof=[(.255, .675), (.31, .80), (.365, .925), (.405, .97), (.48, .99), (.57, .985), (.605, .955), (.622, .90), (.640, .675)],
    roof_x=.75, belt_x=.89, belt_r=.89, ws=(.27, .37, .80, .70), rw_axis='y', rw=(.91, .72, .66, .72), ws_bow=.06, rw_bow=.0, mirror_u=.35, mirror='trim', glass=[(.335, .69), (.405, .925), (.595, .925), (.61, .70)], pillars=[(.485, .485, .10)], clad=dict(arch=.05, front=.21, rear=.23), sill=.22, arch_gap=.075, bed=(.665, .945, .76, .42),
    front=[mid(.58, .37, .66, .66, .035)], head=[(.70, .92, .50, .565, .003), (.80, .92, .42, .50, .003)], rear=[], tail=[(.86, .95, .47, .64, .005)], brake=[(.86, .95, .41, .455, .005)], doors=[(.29, 0), (.485, 0), (.645, 0)], handles=[(.45, .60), (.605, .60)],
    extras=dict(handle='chrome', custom=[bar('f', -.67, .67, .455, .50, 'metal', .006), lambda c: [c.strip('f', -.62, .62, z, z + .010, 'metal', out=-.012, depth=.02) for z in (.40, .425, .525, .55)], bar('f', -.88, .88, .235, .31, 'chrome', .05, .10), bar('r', -.88, .88, .255, .32, 'chrome', .05, .10), bar('r', -.20, .20, .60, .625, 'trim', .008)]),
    parts=[hitch, whip(.235, .80, .70), side_steps('chrome')], fitted='Chrome bumpers and side steps, tow hitch, open load bed')

# ---- unique
add('drivein56x', 'Drive-in 56X', 'Finned cruiser', 'america', unique=True, colour='26408f', over={'accent': 'f7f2e4', 'rim': 'f7f2e4'}, whitewall=True, cue=dict(pr=.40), size=(5.60, 2.02, 1.38, 3.20), wheel_d=.71, wheel_w=.20, axle_u=.170, wheel='steel', rim_ratio=.62, clear=.14,
    plan=[(0, .93), (.08, .98), (.3, .985), (.6, .98), (.85, .97), (1, .93)], crown=.90, crown_drop=[(0, .0), (.2, .02), (.6, .02), (1, .03)], shoulder=[(0, .04), (.3, .07), (1, .07)], bowF=.14, bowR=.04, profF=[(.2, .02), (.33, 0), (.5, .0), (.62, .03)], profR=[(.2, .03), (.4, 0), (.6, .04), (.72, .12)],
    top=[(0, .60), (.05, .645), (.13, .665), (.30, .69), (.6, .70), (.8, .705), (.95, .675), (1, .65)], roof=[(.32, .695), (.355, .82), (.395, .94), (.43, .98), (.51, 1.0), (.61, .985), (.67, .94), (.73, .82), (.785, .71)],
    roof_x=.62, belt_x=.79, belt_r=.72, ws=(.33, .405, .72, .60), rw=(.655, .765, .55, .64), ws_bow=.16, rw_bow=.12, glass=[(.385, .715), (.425, .93), (.62, .935), (.68, .84), (.69, .725)], pillars=[(.525, .52, .03)], roof_mat='accent', roof_line=.93, mirror='chrome', mirror_u=.40, sill=.13, stripe=None,
    front=[mid(.46, .30, .80, .74, .035)], head=[('disc', .80, .545, .068)], rear=[], tail=[(.90, .91, .40, .41, -.02)], brake=[('disc', .72, .42, .055), ('disc', .50, .42, .055)], doors=[(.36, 0), (.60, 0)], handles=[(.56, .575)],
    extras=dict(handle='chrome', custom=[bezel_mat('f', .80, .545, .086), lambda c: [c.strip('f', -.76, .76, z, z + .012, 'chrome', out=-.006, depth=.03) for z in (.33, .365, .40, .435)], bar('f', -.92, .92, .235, .295, 'chrome', .06, .10), bezel_mat('r', .72, .42, .070), bezel_mat('r', .50, .42, .070), bar('r', -.90, .90, .245, .305, 'chrome', .06, .10),
        lambda c: [c.disc('f', s * .50, .30, .055, 'chrome', out=.13, depth=.16) for s in (-1, 1)], tail_fins(.58, .25, .86, .05), side_band(.470, .535, .08, .955, 'accent', .02, True), side_band(.532, .542, .08, .955, 'chrome', .02), side_band(.462, .470, .20, .955, 'chrome', .02)]),
    lift=-.02, parts=[skirts('chrome', .0, .02, False)], fitted='Tail fins, chrome bumpers, two-tone flash, lowered', note='Five and a half metres of chrome')


def bed_cage(c):
    hw, H = c.hw, c.H; ya, yb = c.y(.60), c.y(.93); zt = H * 1.0; z0 = c.zc(.7) - .10; P = []
    for s in (-1, 1): P += [tube([(s * .70 * hw, ya, z0), (s * .64 * hw, ya + .02, zt), (s * .70 * hw, yb, z0)], .030, 'accent')]
    P += [tube([(-.64 * hw, ya + .02, zt), (.64 * hw, ya + .02, zt)], .030, 'accent'), tube([(-.70 * hw, ya, z0 + .05), (.64 * hw, ya + .02, zt)], .022, 'accent')]
    w = 1.2 * hw; P.append(box((w, .08, .09), (0, ya + .06, zt + .07), 'trim'))
    for k in range(6): P.append(box((w / 6 * .8, .02, .065), ((-.5 + (k + .5) / 6) * w, ya + .105, zt + .07), 'warm'))
    return P


add('tumble52x', 'Tumbleweed 52X', 'Desert race truck', 'america', unique=True, colour='efe9dc', over={'accent': 'e2571e', 'rim': '1b1c1f'}, cue=dict(mark=.62, uf=.045, ur=.96), size=(5.20, 2.10, 1.86, 3.15), wheel_d=.96, wheel_w=.32, axle_u=.185, wheel='steel', rim_ratio=.50, clear=.42,
    plan=[(0, .82), (.1, .90), (.25, .94), (.5, .90), (.8, .94), (1, .88)], crown=.90, crown_drop=.02, shoulder=.08, bowF=.12, bowR=.03, profF=[(.3, .10), (.42, 0), (.52, .01), (.62, .06)], profR=[(.3, .08), (.45, 0), (.6, .0)],
    top=[(0, .60), (.05, .65), (.13, .68), (.29, .70), (.6, .70), (1, .71)], roof=[(.30, .705), (.35, .81), (.405, .925), (.44, .965), (.50, .98), (.56, .975), (.585, .945), (.60, .89), (.615, .705)],
    roof_x=.70, belt_x=.82, belt_r=.80, ws=(.315, .41, .73, .64), rw_axis='y', rw=(.90, .74, .58, .64), ws_bow=.06, rw_bow=.0, mirror_u=.385, glass=[(.38, .72), (.44, .92), (.565, .92), (.58, .73)], pillars=[], sill=.30, arch_gap=.13, bed=(.635, .940, .66, .34),
    front=[mid(.55, .47, .56, .50, .03)], head=[(.62, .90, .555, .585, .004, .015), (.62, .72, .49, .525, .004)], rear=[], tail=[(.76, .92, .60, .66, .004)], brake=[(.76, .92, .53, .57, .004)], doors=[(.34, 0), (.60, 0)], handles=[(.555, .62)], stripe=[(-.42, .12)], stripe_mat='accent',
    extras=dict(custom=[side_band(.44, .60, .30, .66, 'accent', .06)]), track=.10, lift=.06,
    parts=[extra(bed_cage), extra(spare_in_bed(.80, .86, 1.0)), wide_arches(.13, .12, 'accent', True), offroad_front(True, .30, .37, True, 'trim', .72), offroad_rear(.32, .38, 'trim', .7), side_steps(), light_bar(.42, .5, 5, .08), roof_scoop(.47, .18, .09, .45)],
    fitted='Huge tyres, wide arches, roll cage, light bars, bull bar, spare in the bed', note='Built to fly over dunes')
