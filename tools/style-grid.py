# Makes STYLE_GRID in buildings.js: which building style each country gets, on a 0.25 degree grid.
# Input: ne_50m_admin_0_countries.geojson from Natural Earth (public domain) next to this script's working directory as c50.geojson.
import json,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage
G=dict(a='AUT DEU CZE SVK HUN CHE LIE POL SVN LUX',b='GBR IRL IMN GGY JEY',d='NLD BEL DNK',f='FRA',n='NOR SWE FIN ISL FRO ALD',
e='RUS BLR UKR LVA LTU EST MDA ROU BGR SRB MKD KOS BIH KAZ GEO ARM AZE KGZ UZB TKM TJK MNG',m='ESP PRT ITA GRC MLT CYP CYN HRV MNE ALB TUR AND SMR VAT MCO LBN ISR PSX TUN MAR DZA',
u='USA CAN PRI BMU GRL SPM',j='JPN',k='KOR PRK CHN TWN HKG MAC SGP',o='AUS NZL',l='MEX GTM BLZ HND SLV NIC CRI PAN COL VEN GUY SUR ECU PER BOL CHL ARG PRY URY BRA CUB HTI DOM JAM TTO BHS BRB CUW ABW LCA VCT GRD ATG DMA KNA MSR FLK')
of={c:k for k,v in G.items() for c in v.split()}
R=8; W,H=360*R,128*R   # lat 72..-56, draw at 1/8 deg, keep 1/4
im=Image.new('L',(W,H),0);dr=ImageDraw.Draw(im)
fs=json.load(open('c50.geojson'))['features']
fs.sort(key=lambda f:-f['properties'].get('POP_EST',0))
px=lambda p:((p[0]+180)*R,(72-p[1])*R)
def draw(f,c):
  g=f['geometry'];ps=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
  for p in ps: dr.polygon([px(q) for q in p[0]],fill=ord(c))
# big countries first so that small ones inside (Lesotho, San Marino) stay
def ar(f):
  g=f['geometry'];ps=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
  xs=[q[0] for p in ps for q in p[0]];ys=[q[1] for p in ps for q in p[0]];return (max(xs)-min(xs))*(max(ys)-min(ys))
for f in sorted(fs,key=lambda f:-ar(f)): draw(f,of.get(f['properties']['ADM0_A3'],'w'))
a=np.array(im)
# sea takes the nearest land
i=ndimage.distance_transform_edt(a==0,return_distances=False,return_indices=True);a=a[i[0],i[1]]
a=a[1::2,1::2]
# southern France is Mediterranean
lat=72-(np.arange(a.shape[0])+.5)*.25; lon=-180+(np.arange(a.shape[1])+.5)*.25
LO,LA=np.meshgrid(lon,lat); a[(a==ord('f'))&(LA<44.4)&(LO>0)]=ord('m')
rows=[];prev=None
for r in a:
  s='';x=0
  while x<len(r):
    y=x
    while y<len(r) and r[y]==r[x]: y+=1
    s+=chr(r[x])+(str(y-x) if y<len(r) else ''); x=y
  rows.append(s)
out=[];n=0
for k,s in enumerate(rows):
  if k and s==rows[k-1]: n+=1; continue
  if n: out.append(str(n)) ; n=0
  out.append(s)
if n: out.append(str(n))
t=','.join(out);open('grid.txt','w').write(t);print(len(t),a.shape)
g=lambda la,lo:chr(a[int((72-la)*4),int((lo+180)*4)])
for n,la,lo in [('Vienna',48.2,16.3),('Rome',41.9,12.5),('Marseille',43.3,5.4),('Paris',48.85,2.35),('NYC',40.7,-74),('Tokyo',35.7,139.7),('Seoul',37.5,127),('Sydney',-33.9,151.2),('Amsterdam',52.4,4.9),('Cairo',30,31.2),('Rio',-22.9,-43.2),('Oslo',59.9,10.7),('Zagreb',45.8,16),('Dublin',53.3,-6.2),('Honolulu',21.3,-157.8),('Lisbon',38.7,-9.1),('Bratislava',48.15,17.1),('Moscow',55.7,37.6),('Mumbai',19,72.9),('Tijuana',32.5,-117),('HongKong',22.3,114.2),('Singapore',1.3,103.8)]: print(n,g(la,lo),end='; ')
