"""Institute outline from OpenStreetMap (ODbL) in map metres and in scene metres."""
import json,math,sys
lat,lon=32.8260582,34.9566967;c,s=math.cos(math.radians(38)),math.sin(math.radians(38))
def scene(la,lo):
    x,z=(lon-lo)*111320*math.cos(math.radians(lat))-9,(la-lat)*111132-6
    return round(c*x+s*z,2),round(-s*x+c*z,2)
for e in json.load(open(sys.argv[1],encoding='utf8'))['elements']:
    p=[scene(q['lat'],q['lon']) for q in e['geometry'][:-1]];A=abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1])))/2
    print(e['id'],{k:v for k,v in e['tags'].items() if k in('building','name:en','building:levels','height')},round(A),'m2');print('  ',p)
    print('   edges',[(round(math.hypot(b[0]-a[0],b[1]-a[1]),1),round(math.degrees(math.atan2(b[1]-a[1],b[0]-a[0])))) for a,b in zip(p,p[1:]+p[:1])])
