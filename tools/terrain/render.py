import bpy as b,numpy as np,os
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.use_denoising=False
s.render.resolution_x=1280;s.render.resolution_y=720;s.render.resolution_percentage=100
s.world=b.data.worlds.new('Sky');s.world.use_nodes=True
bg=s.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.44,.61,.76,1);bg.inputs[1].default_value=.7
A=np.fromfile('geom.bin','f').reshape(-1,9)
for leaf in [False,True]:
 a=A[A[:,8]==leaf];n=len(a);m=b.data.meshes.new('Atlas')
 m.vertices.add(n);m.vertices.foreach_set('co',a[:,:3].copy().ravel())
 m.loops.add(n);m.loops.foreach_set('vertex_index',np.arange(n,dtype='i'))
 m.polygons.add(n//3);m.polygons.foreach_set('loop_start',np.arange(0,n,3,dtype='i'));m.update()
 col=m.color_attributes.new(name='pigment',type='FLOAT_COLOR',domain='POINT');col.data.foreach_set('color',np.c_[a[:,3:6],np.ones(n,'f')].ravel())
 mat=b.data.materials.new('Paint');mat.use_nodes=True;t=mat.node_tree;bs=t.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.94
 c=t.nodes.new('ShaderNodeVertexColor');c.layer_name='pigment';t.links.new(c.outputs[0],bs.inputs[0])
 if leaf:
  uv=m.uv_layers.new();uv.data.foreach_set('uv',a[:,6:8].copy().ravel())
  tex=t.nodes.new('ShaderNodeTexImage');tex.image=b.data.images.load(os.path.abspath('leaf.png'));t.links.new(tex.outputs['Alpha'],bs.inputs['Alpha'])
 m.materials.append(mat);s.collection.objects.link(b.data.objects.new('Land',m))
b.ops.object.light_add(type='SUN',location=(0,0,20));sun=b.context.object;sun.data.energy=4;sun.data.color=(1,.78,.54);sun.data.angle=.15;sun.rotation_euler=Vector((-.4,.82,-.7)).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add();cam=b.context.object;s.camera=cam;cam.data.lens=26
for name,pos,target in [('ridge',(-23,-10,16),(3,1,1)),('path',(-10,-2,2.9),(9,1.8,1.8))]:
 cam.location=pos;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
 s.render.filepath=os.path.abspath(name+'.png');b.ops.render.render(write_still=True)
