import bpy
from pathlib import Path
s=bpy.context.scene
filename=Path(bpy.data.filepath).name
assert s.name=='PadCheck' and filename in ('PadCheck.blend','PadCheck-Xbox.blend')
xbox=filename=='PadCheck-Xbox.blend'
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        space=a.spaces.active
        space.region_3d.view_distance=17.1
        sh=space.shading
        def setenum(key,value):setattr(sh,key,next(i.identifier for i in sh.bl_rna.properties[key].enum_items if i.identifier==value))
        setenum('background_type','VIEWPORT')
        sh.background_color=(.004,.004,.004)
        sh.show_cavity=True
        sh.show_specular_highlight=True
        sh.show_object_outline=False
        sh.show_shadows=True
        space.overlay.show_overlays=False
for i,name in enumerate(['Nexus_light'] if xbox else ['LED_Left','LED_Right']):
    o=s.objects[name]
    if o.active_material.name=='Amber light':
        o.active_material=o.active_material.copy();o.active_material.name='Running light '+name
    socket=next(x for x in o.active_material.node_tree.nodes if x.type=='BSDF_PRINCIPLED').inputs['Emission Strength']
    for frame,k in [(1,0),(21+13*i,0),(44+12*i,6),(76,3.6)]:
        socket.default_value=k;socket.keyframe_insert('default_value',frame=frame)
for name in ['Edge','Key','Kicker','Softbox','Bounce','Rear softbox']:
    light=s.objects[name].data
    if not light.animation_data:
        strength=light.energy
        for f,k in [(1,0),(28,.75 if name=='Edge' else .025),(64,1.1),(96,1)]:
            light.energy=k*strength;light.keyframe_insert('energy',frame=f)
for name,key,axis,amount,n in [('Button_Cross','location',2,-.15,115),('Trigger_L2','rotation_euler',0,-.44,138),('Trigger_R2','rotation_euler',0,-.44,155),('Stick_Left_Pivot','rotation_euler',1,.38,178),('Stick_Right_Pivot','rotation_euler',1,-.38,194)]:
    if xbox:name={'Button_Cross':'Button_A','Trigger_L2':'Trigger_LT','Trigger_R2':'Trigger_RT'}.get(name,name)
    o=s.objects[name];v=getattr(o,key);start=v[axis]
    for frame,k in [(n-9,0),(n,1),(n+9,0)]:
        v[axis]=start+k*amount;o.keyframe_insert(key,frame=frame)
s.frame_end=204;s.frame_set(96)
for name,f in [('Reveal',1),('Studio',96),('A' if xbox else 'Cross',115),('Triggers',132),('Sticks',170)]:
    if name not in s.timeline_markers:s.timeline_markers.new(name,frame=f)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=s.objects['Controller_Root']
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
