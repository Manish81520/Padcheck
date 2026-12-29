# Lighting rig and a 4 second animated studio dolly
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def area(name,loc,power,size,stretch,col):
    o=obj(name,bpy.data.lights.new(name,'AREA'),None,loc);o.data.energy=power;o.data.color=col;enum(o.data,'shape','RECTANGLE');o.data.size=size;o.data.size_y=stretch;aim(o,(0,0,0));return o
area('Key',(-6,-4,11),1330,8,5,(1,.963,.9))
area('Edge',(-5,7,3),1520,10,1.12,(1,.564,.165))
area('Kicker',(10,3,4),1400,6,1,(1,.674,.32))
area('Softbox',(3,-7,5),386,7,.86,(.78,.85,1))
area('Bounce',(-10,-4,0),490,6,1,(1,.62,.29))
area('Rear softbox',(-2,5,-8),735,9,3,(1,.84,.65))
cam=obj('Product lens',bpy.data.cameras.new('85 mm'));sc.camera=cam;cam.data.lens=68
sc.frame_start=1;sc.frame_end=96;sc.render.fps=24
for frame,loc in [(1,(10,-21,37)),(50,(4,-17,33)),(96,(1.1,-15,32))]:
    cam.location=loc;aim(cam,(0,0,.15));cam.keyframe_insert('location',frame=frame);cam.keyframe_insert('rotation_euler',frame=frame)
sc.frame_set(96)
if not sc.world:sc.world=bpy.data.worlds.new('Studio')
sc.world.use_nodes=True
next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND').inputs[0].default_value=(.002,.002,.002,1)
try:sc.render.engine='CYCLES'
except TypeError as ex:print(ex)
sc.cycles.samples=16;sc.cycles.use_denoising=True
sc.render.resolution_x=1440;sc.render.resolution_y=960;sc.render.resolution_percentage=100
sc.render.filepath='//renders/'+model+'.png'
for area3 in bpy.context.screen.areas if bpy.context.screen else []:
    if area3.type=='VIEW_3D':
        sp=area3.spaces.active;sp.overlay.show_overlays=False
        enum(sp.shading,'color_type','MATERIAL');sp.region_3d.view_distance=17.1;sp.region_3d.view_rotation=cam.rotation_euler.to_quaternion();sp.region_3d.view_location=(0,0,0)
bpy.ops.object.select_all(action='DESELECT')
for o in [root,*root.children_recursive]:o.select_set(True)
bpy.context.view_layer.objects.active=root
bpy.ops.export_scene.gltf(filepath=str(base.parent/'public'/'models'/(model+'.glb')),use_selection=True,export_apply=True,export_animations=False)
bpy.ops.wm.save_as_mainfile(filepath=str(base/filename))
print(len(coll.objects),'objects saved')
