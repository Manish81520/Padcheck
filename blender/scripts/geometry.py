"""Rebuild the generated PadCheck collection in a dedicated, saved PadCheck file."""
import bpy, os, bmesh, math, random
from math import sin,cos,pi,sqrt
from mathutils import Vector
import numpy as np
from pathlib import Path
sc=bpy.context.scene
assert sc.name=='PadCheck' and Path(bpy.data.filepath).name==filename
base=Path(bpy.data.filepath).parent
tag='PadCheck | product'
if tag in bpy.data.collections:
    old=bpy.data.collections[tag]
    for ob in list(old.objects): bpy.data.objects.remove(ob,do_unlink=True)
    bpy.data.collections.remove(old)
    bpy.data.orphans_purge(do_recursive=True)
coll=bpy.data.collections.new(tag);sc.collection.children.link(coll)
def enum(obj,key,name):
    p=obj.bl_rna.properties[key]
    setattr(obj,key,next(i.identifier for i in p.enum_items if i.identifier==name))
def obj(name,data,parent=None,pos=(0,0,0)):
    o=bpy.data.objects.new(name,data);coll.objects.link(o);o.parent=parent;o.location=pos;return o
root=obj('Controller_Root',None)
# Tileable injection-mould grain, in tangent space
rng=np.random.default_rng(37)
def texture(name,arr):
    h,w=arr.shape[:2]
    im=bpy.data.images.new(name,width=w,height=h,alpha=False)
    im.colorspace_settings.name='Non-Color'
    im.pixels.foreach_set(np.dstack((arr,np.ones((h,w)))).astype('f').ravel())
    im.filepath_raw=str(base.parent/'public'/'textures'/(name+'.png'));im.save();im.pack()
    return im
f=rng.normal(0,1,(512,512))
normal=texture('resin-normal',np.clip(np.stack([.5+.13*(f-np.roll(f,1,0)),.5+.13*(f-np.roll(f,1,1)),np.ones_like(f)*.95],2),0,1))
rough=texture('resin-roughness',np.repeat(np.clip(.57+.072*f,.34,.8)[:,:,None],3,axis=2))
def mat(name,c,r=.4,m=0,e=0,grain=0,coat=0):
    a=bpy.data.materials.new(name);a.use_nodes=True;a.diffuse_color=(*c,1)
    nt=a.node_tree;n=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED')
    def setv(k,v):n.inputs[k].default_value=v
    setv('Base Color',(*c,1));setv('Roughness',r);setv('Metallic',m);setv('Coat Weight',coat);setv('Coat Roughness',.095)
    if e:setv('Emission Color',(*c,1));setv('Emission Strength',e)
    if grain:
        for j,im in enumerate([normal,rough]):
            tx=nt.nodes.new('ShaderNodeTexImage');tx.image=im;tx.location=(-810,160-j*330)
            norm=nt.nodes.new('ShaderNodeNormalMap' if not j else 'ShaderNodeMath');norm.location=(-415,180-j*350)
            if j:enum(norm,'operation','MULTIPLY');norm.inputs[1].default_value=r/.57
            else:norm.inputs[0].default_value=grain
            nt.links.new(tx.outputs[0],norm.inputs[0 if j else 1]);nt.links.new(norm.outputs[0],n.inputs['Roughness' if j else 'Normal'])
    return a
shell=mat('Midnight | moulded satin',(.022,.023,.026),.425,.21,grain=.34)
rear=mat('Rear | graphite',(.013,.014,.016),.51,.09,grain=.42)
core=mat('Chassis | carbon',(.009,.0095,.011),.32,.17,grain=.13)
pad=mat('Touch | charcoal',(.012,.0125,.014),.64,.06,grain=.31)
black=mat('Recess',(.001,.001,.0015),.64)
rubber=mat('Grip | elastomer',(.015,.016,.017),.62,grain=.52)
rim=mat('Gunmetal',(.042,.042,.044),.23,.72)
glass=mat('Smoke crystal',(.012,.011,.01),.155,.18,coat=.92)
gold=mat('Champagne',(.86,.532,.185),.235,.91)
ink=mat('Inlay',(.98,.666,.28),.255,.65,.36)
led=mat('Amber light', (1,.52,.10),.24,.2,3.6)
def mesh(name,v,faces,material,parent=root,pos=(0,0,0),bev=0,sub=0):
    data=bpy.data.meshes.new(name);data.from_pydata(v,[],faces);data.materials.append(material)
    bm=bmesh.new();bm.from_mesh(data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(data);bm.free()
    uv=data.uv_layers.new()
    for p in data.polygons:
        p.use_smooth=True
        ax=max(range(3),key=lambda j:abs(p.normal[j]))
        for i in p.loop_indices:
            co=data.vertices[data.loops[i].vertex_index].co;uv.data[i].uv=(co[(ax+1)%3]*.57,co[(ax+2)%3]*.57)
    o=obj(name,data,parent,pos)
    if sub:
        md=o.modifiers.new('Fairing','SUBSURF');md.levels=sub;md.render_levels=sub
    if bev:
        md=o.modifiers.new('Edge polish','BEVEL');md.width=bev;md.segments=4
        o.modifiers.new('Face normals','WEIGHTED_NORMAL')
    return o
def loft(name,rows,material,parent=root,pos=(0,0,0),bev=0,sub=0,wrap=False):
    n=len(rows[0]);L=len(rows);fs=[]
    for j in range(L if wrap else L-1):
        for i in range(n):
            a=j*n;b=(j+1)%L*n;k=(i+1)%n
            fs.append((a+i,a+k,b+k,b+i))
    if not wrap:fs.extend([tuple(range(n)),tuple(range((L-1)*n,L*n))])
    return mesh(name,sum(rows,[]),fs,material,parent,pos,bev,sub)
def spin(name,profile,material,pos,parent=root,n=64,wrap=False):
    return loft(name,[[(r*cos(i*2*pi/n),r*sin(i*2*pi/n),z) for i in range(n)]for r,z in profile],material,parent,pos,wrap=wrap)
def ring(name,r,w,material,pos,parent=root):
    return spin(name,[(r+w*cos(i*pi/5),w*sin(i*pi/5))for i in range(10)],material,pos,parent,wrap=True)
def line(name,points,w,material,parent=root,closed=False):
    rows=[]
    for i,p in enumerate(points):
        d=(Vector(points[(i+1)%len(points) if closed else min(i+1,len(points)-1)])-Vector(points[i-1 if closed else max(0,i-1)])).normalized()
        a=d.cross(Vector((0,0,1))).normalized()
        if not a.length:a=Vector((1,0,0))
        b=d.cross(a);rows.append([tuple(Vector(p)+w*(a*cos(i*pi/4)+b*sin(i*pi/4))) for i in range(8)])
    return loft(name,rows,material,parent,wrap=closed)
def plate(name,xy,h,bev,material,pos,parent=root):
    return loft(name,[[(x,y,z)for x,y in xy]for z in [-h/2,h/2]],material,parent,pos,bev)
def rr(w,h,r,bot=1):
    return [((sx*(w/2-r)+r*cos(k*pi/2+t*pi/16))*(bot if sy<0 else 1),sy*(h/2-r)+r*sin(k*pi/2+t*pi/16)) for k,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for t in range(9)]

def make_stick(x,y,side):
    spin('Stick well '+side,[(1.49,.74),(1.49,1.016),(1.47,1.14),(1.4,1.222),(1.31,1.26),(1.19,1.26),(1.13,1.224),(1.09,1.1),(.97,1.078)],core,(x,y,0))
    ring('Bezel '+side,1.317,.025,gold,(x,y,1.253))
    ring('Inner lip',1.16,.035,rim,(x,y,1.232))
    piv=obj('Stick_'+side+'_Pivot',None,root,(x,y,.81))
    spin('Ball joint',[(1.065,.18),(.98,.4),(.78,.571),(.59,.69),(.525,.76),(.5,1.025),(.62,1.107),(.86,1.135)],rim,(0,0,0),piv)
    spin('Thumb cushion',[(.74,1.06),(.933,1.093),(.99,1.166),(1,1.324),(.988,1.408),(.957,1.461),(.912,1.49),(.87,1.50),(.77,1.48),(.717,1.436),(.67,1.381),(.58,1.357),(.45,1.334),(.21,1.32),(.013,1.318)],rubber,(0,0,0),piv,96)
    ring('Stick trim',.98,.019,gold,(0,0,1.16),piv)
    ring('Dish inner',.703,.014,core,(0,0,1.406),piv)
    v=[];faces=[]
    for i in range(112):
        for j in range(3):
            a=(i+.5*(j%2))*2*pi/112;z=1.23+j*.075
            q=len(v)
            for da,dz,dr in [(0,-.041,0),(.03,0,0),(0,.041,0),(-.03,0,0),(0,0,.024)]:
                r=(.993 if j!=1 else 1)+dr;v.append((r*cos(a+da),r*sin(a+da),z+dz))
            faces.extend([(q+k,q+(k+1)%4,q+4)for k in range(4)])
    mesh('Knurl '+side,v,faces,rubber,piv)

