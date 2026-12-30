"""Xbox Series controller. Run in the dedicated PadCheck-Xbox file."""
from pathlib import Path
scripts=Path(__file__).resolve().parent
filename='PadCheck-Xbox.blend'
model='xbox'
exec((scripts/'geometry.py').read_text())
# Cross-sections from the battery compartment to each tapered grip tip.
# x, bottom, top, face height, rear depth, base curl
profiles=[
(0,-2.96,4.47,1.17,-1.42,0),(2,-2.98,4.48,1.17,-1.45,0),
(3,-2.91,4.51,1.17,-1.56,0),(3.51,-2.88,4.52,1.17,-1.74,0),
(3.92,-3.04,4.49,1.17,-1.95,.06),(4.28,-3.53,4.48,1.17,-2.04,.22),
(4.86,-4.56,4.47,1.17,-2.18,.66),(5.37,-5.05,4.41,1.16,-2.33,1.05),
(5.92,-5.23,4.17,1.13,-2.4,1.33),(6.25,-5.22,3.58,1.094,-2.42,1.49),
(6.65,-5.05,2.19,1.00,-2.42,1.61),(7.02,-4.82,.69,.77,-2.35,1.58),
(7.32,-4.42,-.69,.41,-2.29,1.36),(7.48,-3.98,-1.69,.03,-2.19,1.17),
(7.53,-3.53,-2.26,-.34,-2.05,.78),(7.55,-3.15,-2.71,-1.12,-1.71,.22),
(7.55,-2.98,-2.94,-1.39,-1.55,.04)]
front=[];back=[]
for x,bot,top,z,low,curl in [(-x,*p) for x,*p in profiles[:0:-1]]+profiles:
    def point(t,h):
        y=bot+t*(top-bot)
        roof=z-curl*(1-t)**4
        floor=low-.16*curl*(1-t)**2
        seam=roof*.51+floor*.49
        return (x,y,seam+(roof-seam)*h if h>0 else seam+(seam-floor)*h)
    front.append([point(t,h) for t,h in [(0,0),(0,.45),(.018,.75),(.051,.97),(.11,1),(.24,1),(.44,1),(.71,1),(.85,1),(.925,.995),(.978,.92),(1,.64),(1,0),(.995,-.012),(.93,-.012),(.07,-.012),(.005,-.012)]])
    back.append([point(t,h) for t,h in [(0,-.04),(.01,-.55),(.05,-.89),(.14,-1),(.41,-1),(.65,-1),(.9,-1),(.98,-.86),(1,-.46),(1,-.04),(.992,-.02),(.92,-.02),(.08,-.02),(.008,-.02)]])
faceplate=loft('Shell_Front',front,shell,sub=2)
loft('Shell_Rear',back,rear,sub=2)
plate('Battery door',rr(5.76,3.19,.38),.29,.135,core,(0,1.85,-1.47))
plate('Release catch',rr(1.27,.39,.145),.12,.05,rim,(0,.62,-1.633))
for i in range(3):line('Catch grip',[(-.39,.55+i*.07,-1.695),(.39,.55+i*.07,-1.695)],.015,rear)
# The dark recessed crown across the top and the tapered shoulder caps.
crown=[(-3.96,.93),(-3.84,.54),(-1.24,-.86),(-.8,-1.02),(.8,-1.02),(1.24,-.86),(3.84,.54),(3.96,.93)]
plate('Chassis',crown,.31,.125,core,(0,3.74,1.103))
for s,side in [(-1,'Left'),(1,'Right')]:
    l='L' if s<0 else 'R'
    b=plate('Bumper_'+l+'B',[(s*x,y) for x,y in [(-1.83,.36),(-1.72,-.03),(.31,-.75),(1.31,-.62),(1.47,-.34),(1.19,.28),(.91,.49),(-1.5,.61)]],1.28,.195,glass,(s*4.24,4.35,.625))
    line('Bumper edge',[(s*x,y,.64)for x,y in [(-1.43,-.082),(.29,-.65),(.98,-.574)]],.018,gold,b)
    tr=obj('Trigger_'+l+'T',None,root,(4.49*s,4.08,-.079))
    lever=loft('Sculpted lever '+l,[[(x+s*(.01-z*.14),dy+y,z)for x,y in rr(w,h,h*.39,.93,steps=4)]for z,dy,w,h in [(.02,.12,2.51,1.15),(-.04,.12,2.68,1.36),(-.33,.17,2.81,1.46),(-1.26,.18,2.38,1.33),(-2,.38,2.08,1.02),(-2.38,.6,1.75,.74),(-2.49,.61,1.56,.63)]],rear,tr,sub=2)
    for i in range(6):
        z=-.62-i*.17
        rib=surface_curve(lever,[(s*(.01-z*.14)+x*.1,0,z) for x in range(-6,7)],1,.006)
        line('Trigger tread',rib,.018,rim,tr)
    # Face-plate parting line curls into the bottom of the handles.
    guides=[(5.81,3.21),(6.21,1.79),(6.54,.22),(6.79,-1.26),(6.86,-2.42),(6.81,-3.49),(6.58,-4.37),(6.32,-4.80)]
    path=[]
    for a,b in zip(guides,guides[1:]):
        for j in range(10):
            x,y=Vector(a).lerp(Vector(b),j/10)
            path.append((s*x,y,0))
    line('Grip seam',surface_curve(faceplate,path,2,-.004),.018,black)
    make_stick(*((-4.23,1.495) if s<0 else (2.38,-1.23)),side)
    o=spin('Button_'+('View' if s<0 else 'Menu'),[(.407,-.08),(.419,.045),(.396,.144),(.337,.178)],glass,(s*1.405,1.42,1.156))
    ring('Menu collar',.435,.024,rim,(s*1.405,1.42,1.185))
    if s==1:
        for y in [-.115,0,.115]:line('Menu glyph',[(-.18,y,.19),(.18,y,.19)],.018,ink,o)
    else:
        line('View glyph',[(x+.051,y-.045,.191)for x,y in rr(.264,.20,.019)],.017,ink,o,True)
        line('View glyph',[(-.14,-.03,.191),(-.205,-.03,.191),(-.205,.153,.191),(.05,.153,.191),(.05,.087,.191)],.017,ink,o)
# Xbox nexus, Share, and four independent glass face caps.
nexus=spin('Button_Xbox',[(.74,-.095),(.734,.066),(.68,.164),(.57,.205),(.38,.235),(.165,.252)],glass,(0,3.55,1.25))
ring('Crown bezel',.788,.043,rim,(0,3.55,1.262))
ring('Nexus_light',.706,.021,led,(0,0,.12),nexus)
for s in [-1,1]:
    line('Nexus mark',[(s*x,y,.277-.188*(x*x+y*y))for x,y in [(-.391,.43),(-.27,.405),(-.096,.292),(.11,.096),(.302,-.128),(.421,-.381)]],.068,ink,nexus)
share=plate('Button_Share',rr(1.03,.595,.29),.27,.11,glass,(0,.304,1.224))
line('Tray',[(-.18,.05,.14),(-.18,-.123,.14),(.18,-.123,.14),(.18,.05,.14)],.018,ink,share)
line('Upload',[(0,-.03,.14),(0,.17,.14)],.018,ink,share)
line('Arrow',[(-.09,.077,.14),(0,.173,.14),(.09,.077,.14)],.018,ink,share)
def arc(x,y,r,a,b):
    return [(x+r*cos(a+(b-a)*i/16),y+r*sin(a+(b-a)*i/16))for i in range(17)]
glyphs={'A':[[(-.227,-.29),(0,.292),(.227,-.29)],[(-.15,-.10),(.15,-.10)]],
 'B':[[(-.155,-.286),(-.155,.286),*arc(.044,.146,.14,pi/2,-pi/2),(-.155,.006)],[(-.155,.006),*arc(.057,-.14,.146,pi/2,-pi/2),(-.155,-.286)]],
 'X':[[(-.205,.28),(.205,-.28)],[(.205,.28),(-.205,-.28)]],
 'Y':[[(-.229,.286),(0,-.012),(.229,.286)],[(0,-.012),(0,-.288)]]}
for k,label in enumerate('BYXA'):
    a=k*pi/2;x,y=4.33+1.492*cos(a),1.51+1.452*sin(a)
    height=1.15 if k!=0 else 1.106
    spin('Socket '+label,[(.682,-.106),(.692,.018),(.67,.064),(.61,.067)],black,(x,y,height))
    ring('Gilded seat '+label,.658,.017,gold,(x,y,height+.059))
    cap=spin('Button_'+label,[(.59,-.111),(.596,.16),(.593,.235),(.585,.285),(.572,.315),(.552,.34),(.513,.37),(.461,.396),(.307,.433),(.161,.45),(.04,.456)],glass,(x,y,height))
    for path in glyphs[label]:
        curve=[]
        for a,b in zip(path,path[1:]):
            m=max(1,int(math.dist(a,b)*20))
            curve.extend([(a[0]+(b[0]-a[0])*j/m,a[1]+(b[1]-a[1])*j/m) for j in range(m)])
        line('Inlay '+label,[(x,y,.465-.29*(x*x+y*y))for x,y in curve+[path[-1]]],.037,ink,cap)
# Faceted, concave eight-way dish. Directional sectors pivot at the centre.
x,y=-2.53,-1.117
spin('DPad seat',[(1.55,1.04),(1.54,1.17),(1.49,1.218),(1.373,1.198)],black,(x,y,0))
ring('DPad collar',1.49,.019,gold,(x,y,1.217))
dish=obj('DPad_Dish',None,root,(x,y,1.27))
for k,side in enumerate(['Right','Up','Left','Down']):
    a=k*pi/2
    def project(r,w,z):return (r*cos(a)-w*sin(a),r*sin(a)+w*cos(a),z)
    for diagonal in [False,True]:
        if diagonal:a+=pi/4
        shape=[(.052,-.021),(.052,.021),(1.254,.518),(1.284,.479),(1.284,-.479),(1.254,-.518)]
        rows=[[project(r,w,z+.171*r+(.052*r if diagonal else 0)) for r,w in shape] for z in [-.21,.015]]
        objname='Facet' if diagonal else 'DPad_'+side
        cap=loft(objname,rows,rim if diagonal else core,dish,(0,0,0),.016)
        if not diagonal:line('DPad notch',[project(1.037,t,.204) for t in [-.131,.131]],.022,ink,cap)
for m,w,h,y in [(rim,1.22,.522,4.49),(black,1.094,.395,4.526),(gold,.79,.087,4.54)]:
    plate('USB-C',rr(w,h,h*.47),.072,.021,m,(0,y,-.25)).rotation_euler.x=pi/2
plate('Expansion port',rr(1.58,.42,.135),.128,.051,black,(0,-2.953,.06)).rotation_euler.x=pi/2
ring('Headset jack',.204,.051,rim,(-1.59,-2.983,.07)).rotation_euler.x=pi/2
spin('Audio port',[(.174,0),(.17,.05)],black,(-1.59,-2.95,.07)).rotation_euler.x=pi/2
exec((scripts/'studio.py').read_text())
