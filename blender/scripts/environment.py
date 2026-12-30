"""Generate the shared linear studio panorama, in Three.js world coordinates."""
def panorama():
    w,h=512,256
    lat,lon=np.mgrid[0:h,0:w]+.5
    lat=(lat/h-.5)*pi
    lon=(lon/w-.5)*2*pi
    direction=np.stack((np.cos(lat)*np.cos(lon),np.sin(lat),np.cos(lat)*np.sin(lon)),2)
    light=np.zeros((h,w,3))+.027

    def panel(center,width,height,color,softness=.12):
        # Project each diffuser onto the sphere, with a feathered edge and
        # graduated output across its surface for long, soft specular sweeps.
        n=Vector(center).normalized()
        u=n.cross(Vector((0,1,0))).normalized()
        v=u.cross(n)
        z=np.maximum(direction@np.array(n),.00001)
        x=(direction@np.array(u))/(width*z)
        y=(direction@np.array(v))/(height*z)
        border=np.maximum(abs(x),abs(y))
        power=np.clip((1-border)/softness,0,1)**2*np.clip(.72+.28*y,0,1)
        light[:]+=power[:,:,None]*color

    panel((-6,7,2),.68,.36,(4.65,4.8,5.2),.32)
    panel((1,5,-5),1.15,.105,(9.5,6.8,3.7))
    panel((-6,1,-2),.125,.91,(9,5,1.5))
    panel((6,2,1),.18,.9,(6.4,4.74,2.68))
    panel((1,-4,4),.86,.19,(1.26,1.48,1.75))
    panel((3,-2,-5),.68,.33,(1.63,1.7,2.0))
    image=bpy.data.images.new('PadCheck Studio',width=w,height=h,alpha=False,float_buffer=True)
    image.pixels.foreach_set(np.dstack((light,np.ones((h,w)))).astype('f').ravel())
    enum(image,'file_format','HDR')
    image.filepath_raw=str(base.parent/'src'/'rendering'/'studio.hdr')
    image.save();image.pack()
    return image

nt=sc.world.node_tree
bg=next(n for n in nt.nodes if n.type=='BACKGROUND')
for node in list(nt.nodes):
    if node.type not in ('BACKGROUND','OUTPUT_WORLD'):nt.nodes.remove(node)
env=nt.nodes.new('ShaderNodeTexEnvironment');env.image=panorama();env.location=(-950,100)
rays=nt.nodes.new('ShaderNodeLightPath');rays.location=(-950,-240)
mix=nt.nodes.new('ShaderNodeMixRGB');mix.location=(-500,100)
mix.inputs[2].default_value=(.002,.002,.002,1)
nt.links.new(rays.outputs['Is Camera Ray'],mix.inputs[0])
nt.links.new(env.outputs[0],mix.inputs[1])
nt.links.new(mix.outputs[0],bg.inputs[0])
bg.inputs[1].default_value=.32
