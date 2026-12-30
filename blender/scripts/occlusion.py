"""Bake a shared, top-projected contact map for fixed shell surfaces."""
from mathutils.bvhtree import BVHTree

def contact_map():
    receivers=[o for o in root.children if o.name.startswith('Shell_Front') or o.name=='Chassis']
    graph=bpy.context.evaluated_depsgraph_get()

    def tree(objects):
        vertices=[];faces=[]
        for o in objects:
            mesh=o.evaluated_get(graph).data
            offset=len(vertices)
            vertices.extend(o.matrix_world@v.co for v in mesh.vertices)
            faces.extend(tuple(offset+i for i in tri.vertices) for tri in mesh.loop_triangles)
        return BVHTree.FromPolygons(vertices,faces,all_triangles=True)

    # Only bake short-range shadows from the stationary sockets, bezels and
    # trim. Exclude moving thumb caps, levers and keys to avoid ghost shadows.
    deck=tree(receivers)
    trim=tree([o for o in root.children if o.type=='MESH' and o not in receivers
               and not o.name.startswith(('Shell_', 'Button_', 'Bumper_', 'DPad_', 'Touchpad'))])
    # Approximate the penumbra below the lower edge of each cap with a
    # broad key. Limit the throw to the footprint of its socket at rest.
    caps=tree([o for o in root.children if o.type=='MESH' and
               o.name.startswith(('Button_', 'DPad_', 'Bumper_'))])
    width,height=512,384
    visibility=np.ones((height,width))
    rays=[];key=[]
    for i in range(32):
        a=i*2.399963
        r=sqrt((i+.5)/32)
        rays.append(Vector((r*cos(a),r*sin(a),sqrt(1-r*r))))
        key.append(Vector((-.62+r*cos(a)*.68,.48+r*sin(a)*.64,1)).normalized())
    for j in range(height):
        for i in range(width):
            p,n,_,_=deck.ray_cast(((i+.5)/32-8,(j+.5)/32-6,4),(0,0,-1))
            if p is None or n.z<.35:continue
            p+=n*.008
            occlusion=0
            for ray in rays:
                d=trim.ray_cast(p,ray,.78)[3]
                if d is not None:occlusion+=(1-d/.78)
            shade=sum(caps.ray_cast(p,ray,.56)[3] is not None for ray in key)
            visibility[j,i]=max(.08,1-occlusion*1.65/len(rays)-shade*.78/len(key))
    # Small separable filter suppresses ray noise without blurring the grain.
    for axis in (0,1,0,1):
        visibility=(np.roll(visibility,1,axis)+2*visibility+np.roll(visibility,-1,axis))*.25
    image=texture(model+'-contact',np.repeat(visibility[:,:,None],3,axis=2))
    group=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree')
    group.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
    for o in receivers:
        data=o.data
        uv=data.uv_layers.new(name='Contact')
        # The Xbox crown has a translated origin. Keep the projection in
        # controller space and park the underside on an unoccluded texel.
        for face in data.polygons:
            for i in face.loop_indices:
                x,y,z=o.matrix_world@data.vertices[data.loops[i].vertex_index].co
                uv.data[i].uv=(.5+x/16,.5+y/12) if face.normal.z>=-.1 else (.01,.01)
        # Interpolate the projection with exactly the same stencil as the cage.
        for mod in o.modifiers:
            if mod.type=='SUBSURF':enum(mod,'uv_smooth','SMOOTH_ALL')
        if o.name=='Chassis':
            o.active_material=core.copy()
            o.active_material.name='Bridge | carbon'
    for material in {o.active_material for o in receivers}:
        nt=material.node_tree
        out=nt.nodes.new('ShaderNodeGroup');out.node_tree=group;out.location=(-240,-600)
        tx=nt.nodes.new('ShaderNodeTexImage');tx.image=image;tx.location=(-650,-600)
        uv=nt.nodes.new('ShaderNodeUVMap');uv.uv_map='Contact';uv.location=(-920,-600)
        nt.links.new(uv.outputs[0],tx.inputs[0])
        nt.links.new(tx.outputs[0],out.inputs['Occlusion'])

contact_map()
