"""Rebuild DualSense in its own saved PadCheck project."""
from pathlib import Path
scripts=Path(__file__).resolve().parent
filename='PadCheck.blend'
model='dualsense'
exec((scripts/'geometry.py').read_text())
# The upper and lower grip skins share a continuous parting line.
sections=[
(4.26,-.01,3.16,4.24,4.35,4.05,5.33,3.91,-.45),
(4.22,.85,3.05,4.38,4.43,4.2,5.78,4.09,-1.28),
(4.04,1.16,2.99,4.32,4.56,4.18,6.21,3.96,-1.78),
(3.56,1.24,2.90,3.60,4.8,3.67,6.54,3.65,-2.02),
(2.7,1.26,2.76,2.7,4.83,2.7,6.98,2.72,-2.12),
(1.55,1.26,2.51,1.55,4.87,1.55,7.32,1.52,-2.1),
( .94,1.25,2.43,.92,4.9,.92,7.47,.87,-2.07),
( .54,1.24,3.14,.61,5.1,.54,7.56,.29,-2),
(-.26,1.21,3.82,-.12,5.46,-.26,7.71,-.66,-1.96),
(-1.15,1.13,4.42,-1.03,5.8,-1.15,7.84,-1.62,-1.99),
(-2.23,.85,4.94,-2.12,6.18,-2.23,7.89,-2.66,-2.15),
(-3.57,.27,5.38,-3.43,6.52,-3.57,7.87,-3.8,-2.41),
(-4.63,-.42,5.66,-4.52,6.79,-4.63,7.74,-4.74,-2.52),
(-5.05,-.95,5.92,-4.93,6.78,-5.05,7.53,-5.04,-2.35),
(-5.26,-1.49,6.35,-5.21,6.72,-5.26,7.11,-5.21,-1.98),
(-5.27,-1.69,6.62,-5.26,6.74,-5.27,6.88,-5.26,-1.77)]
for s,side in [(-1,'Left'),(1,'Right')]:
    upper=[];lower=[];edge=[]
    for y,z,x0,y0,c,cy,x1,y1,low in sections:
        a=Vector((x0*s,y0,0));b=Vector((x1*s,y1,0));v=Vector((c*s,cy,0))
        eq=low*.51+z*.49
        def p(t,h):
            xy=(a.lerp(v,t*2) if t<.5 else v.lerp(b,t*2-1));return (*xy[:2],eq+(z-eq)*h if h>0 else eq+(eq-low)*h)
        upper.append([p(t,h) for t,h in [(0,.0),(-.004,.58),(.01,.91),(.025,.99),(.055,1),(.30,1.012),(.55,1.01),(.76,.996),(.88,.96),(.96,.79),(1,.44),(1,0),(.996,-.015),(.97,-.022),(.025,-.022),(.003,-.018)]])
        lower.append([p(t,h) for t,h in [(0,-.04),(-.018,-.49),(.06,-.86),(.24,-1),(.7,-1),(.92,-.88),(1,-.52),(1,-.04),(.99,-.021),(.01,-.021)]])
        edge.append(p(.021,.994))
    loft('Shell_Front'+('' if s<0 else '.R'),upper,shell,sub=2)
    loft('Shell_Rear'+('' if s<0 else '.R'),lower,rear,sub=2)
    # interpolated inner gold fillet
    pts=[]
    for i in range(2,len(edge)-2):
        a,b,c=map(Vector,edge[i-1:i+2])
        for j in range(6):
            t=j/6;pts.append(tuple((a*(1-t)**2+b*(1+2*t-2*t*t)+c*t*t)/2))
    line('Pinstripe '+side,pts,.021,gold)
# bridge profiles from underside, over the front lip and under the touch surface
bridge=[]
for y,w,top,lo in [(-2.19,3.48,.12,-.32),(-2.16,3.53,.73,-.77),(-2.06,3.64,1,-1.07),(-1.87,3.87,1.09,-1.23),(-1.18,4.58,1.12,-1.4),(0,4.31,1.12,-1.57),(1,3.73,1.12,-1.6),(3.86,3.69,1.09,-1.56),(4.32,3.47,.98,-1.38),(4.47,3.23,.36,-.99),(4.45,3.08,.0,-.75)]:
    bridge.append([(x*w,y,z) for x,z in [(-1,(top+lo)/2),(-.995,top-.12),(-.91,top),(-.72,top),(0,top),(.72,top),(.91,top),(.995,top-.12),(1,(top+lo)/2),(.985,lo+.24),(.83,lo),(0,lo),(-.83,lo),(-.985,lo+.24)]])
loft('Chassis',bridge,core,sub=2)
plate('Touch surround',rr(6.35,3.84,.44,.75),.31,.115,black,(0,2.73,1.144))
plate('Touchpad',rr(6.15,3.68,.39,.745),.4,.138,pad,(0,2.77,1.201))
for s,side in [(-1,'Left'),(1,'Right')]:
    line('LED_'+side,[(s*x,y,z)for x,y,z in [(3.109,4.22,1.272),(3.109,4.06,1.289),(2.35,1.25,1.325),(2.32,1.14,1.287),(2.26,1.026,1.281),(2.15,.939,1.27),(2.025,.903,1.252),(1.51,.903,1.184)]],.039,led)
    plate('Button_'+('Create' if s<0 else 'Options'),rr(.34,.75,.168),.24,.079,rim,(3.49*s,3,1.346)).rotation_euler.z=s*.218
    for i in range(3):
        if s==1:line('Menu',[(3.445,3.52+.086*i,1.257),(3.73,3.52+.086*i,1.257)],.019,ink)
        else:line('Create',[(s*(3.59+.083*(i-1)),3.46,1.26),(s*(3.61+.16*(i-1)),3.63,1.26)],.019,ink)
    # shoulders, separate hinge roots
    plate('Bumper_'+('L1' if s<0 else 'R1'),rr(2.32,.93,.38,.91),1.03,.199,glass,(4.615*s,4.205,.45)).rotation_euler.z=-.11*s
    tr=obj('Trigger_'+('L2' if s<0 else 'R2'),None,root,(4.65*s,4.09,-.14))
    lever=loft('Lever '+side,[[(x,dy+y,z)for x,y in rr(w,h,min(h*.42,.38),steps=4)] for z,dy,w,h in [(.02,0,1.93,.86),(-.02,.04,2.05,1.16),(-.28,.06,2.22,1.24),(-1.25,.1,2.25,1.04),(-1.94,.4,2.04,.79),(-2.19,.59,1.93,.6),(-2.24,.6,1.76,.48)]],rear,tr,sub=2)
    rail=surface_curve(lever,[(x/10,0,-.42) for x in range(-9,10)],1,.004)
    line('Shoulder trim',rail,.018,gold,tr)
    make_stick(s*2.51,-.716,side)
for k,label in enumerate(['Circle','Triangle','Square','Cross']):
    a=k*pi/2;x,y=4.93+1.46*cos(a),1.656+1.46*sin(a)
    spin('Socket '+label,[(.69,1.17),(.685,1.25),(.652,1.278),(.625,1.272),(.599,1.25)],black,(x,y,0))
    ring('Seat '+label,.65,.015,rim,(x,y,1.269))
    o=spin('Button_'+label,[(.56,-.12),(.59,.02),(.59,.225),(.585,.265),(.569,.308),(.54,.338),(.51,.349),(.488,.353),(.35,.363),(.16,.367),(.018,.368)],glass,(x,y,1.238))
    ring('Edge gilding',.588,.012,gold,(0,0,.233),o)
    if k==0:ring('Circle inlay',.325,.036,ink,(0,0,.372),o)
    if k==1:line('Triangle inlay',[(0,.357,.373),(-.348,-.245,.372),(.348,-.245,.372)],.038,ink,o,True)
    if k==2:line('Square inlay',[(x,y,.37)for x,y in rr(.539,.539,.05)],.035,ink,o,True)
    if k==3:
        for t in [-1,1]:line('Cross inlay',[(-.251,-.251*t,.371),(.251,.251*t,.371)],.041,ink,o)
    direction=['Right','Up','Left','Down'][k];x=-4.93+.907*cos(a);y=1.656+.907*sin(a)
    poly=[(-.51,.36),(-.51,-.12),(-.09,-.52),(.09,-.52),(.51,-.12),(.51,.36),(.428,.49),(-.428,.49)]
    for name,scale,h,z,m in [('Slot',1.135,.138,1.204,black),('DPad_'+direction,1,.398,1.36,glass)]:
        d=plate(name,[(x*scale,y*scale)for x,y in poly],h,.076,m,(x,y,z));d.rotation_euler.z=a-pi/2
    line('Direction',[(-.16,.11,.205),(0,.235,.205),(.16,.11,.205)],.024,ink,d)
for j in range(5):
    for i in range(9-abs(2-j)):
        x=(i-(8-abs(2-j))/2)*.228;y=.627-j*.171
        spin('Acoustic vent',[(.065,-.006),(.065,.006),(.061,.014),(.051,.019),(.045,.006)],black,(x,y,1.122),n=12)
home=spin('Button_Home',[(.483,-.04),(.48,.049),(.443,.106),(.365,.133)],glass,(0,-.78,1.14))
ring('Home rim',.464,.018,gold,(0,0,.082),home)
line('Home crest',[(-.222,.074,.145),(0,.245,.145),(.222,.074,.145),(.222,-.163,.145),(.072,-.163,.145),(.072,-.02,.145),(-.072,-.02,.145),(-.072,-.163,.145),(-.222,-.163,.145)],.023,ink,home,True)
plate('Button_Mute',rr(.93,.248,.115),.165,.07,rim,(0,-1.562,1.121))
line('Mute light',[(-.206,-1.565,1.205),(.206,-1.565,1.205)],.017,ink)
for m,w,h,y in [(rim,1.22,.522,4.46),(black,1.094,.395,4.496),(gold,.79,.087,4.51)]:
    plate('USB-C',rr(w,h,h*.47),.072,.021,m,(0,y,-.25)).rotation_euler.x=pi/2
spin('Headphone socket',[(.252,0),(.252,.049),(.172,.049)],black,(0,-2.158,.12)).rotation_euler.x=pi/2
ring('Audio rim',.212,.027,rim,(0,-2.209,.12)).rotation_euler.x=pi/2
for s in [-1,1]:plate('Dock',rr(.387,.12,.053),.066,.026,gold,(s*.741,-2.196,.12)).rotation_euler.x=pi/2
exec((scripts/'studio.py').read_text())
