"""Llamita y letras de LAR: cada figura es una sola malla (sin caras ni aristas entre bloques).  llamita.py -- J (ícono) o I (de frente, para 24 px o menos); necesita bpy"""
import bpy,bmesh,sys,mathutils
V=sys.argv[-1]
sp=lambda d:{(x,y) for y,r in d.items() for a,b in r for x in range(a,b+1)}
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
hx=lambda c:tuple((int(c[i:i+2],16)/255)**2.2 for i in(1,3,5))+(1,)
def malla(vox,H,off,mats,bev=.05,capas=False):
    bm=bmesh.new();vs={}
    v=lambda c: vs[c] if c in vs else vs.setdefault(c,bm.verts.new(c))
    dirs={(1,0,0):[(1,0,0),(1,1,0),(1,1,1),(1,0,1)],(-1,0,0):[(0,0,0),(0,0,1),(0,1,1),(0,1,0)],(0,1,0):[(0,1,0),(0,1,1),(1,1,1),(1,1,0)],(0,-1,0):[(0,0,0),(1,0,0),(1,0,1),(0,0,1)],(0,0,1):[(0,0,1),(1,0,1),(1,1,1),(0,1,1)],(0,0,-1):[(0,0,0),(0,1,0),(1,1,0),(1,0,0)]}
    S={(x,-z,H-1-y):k for (x,y,z),k in vox.items()}
    for (x,y,z),k in S.items():
        for d,q in dirs.items():
            if (x+d[0],y+d[1],z+d[2]) not in S:
                f=bm.faces.new([v((x+a,y+b,z+c)) for a,b,c in q]);f.material_index=(0 if d==(0,-1,0) else 1) if capas else 0
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bmesh.ops.dissolve_limit(bm,angle_limit=.02,verts=bm.verts,edges=bm.edges,delimit={'MATERIAL'})
    me=bpy.data.meshes.new('l');bm.to_mesh(me);o=bpy.data.objects.new('l',me);sc.collection.objects.link(o);o.location=off
    for m in mats: me.materials.append(m)
    b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=2;b.limit_method='ANGLE';b.angle_limit=.6;return o
def mat(c,em=0,r=.55):
    m=bpy.data.materials.new('m');m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=hx(c);p.inputs['Emission Color'].default_value=hx(c);p.inputs['Emission Strength'].default_value=em;p.inputs['Roughness'].default_value=r;p.inputs['Specular IOR Level'].default_value=.25;return m
def fuego(centro,esc,alcance):
    m=mat('#00c8ff');nt=m.node_tree;pr=nt.nodes['Principled BSDF'];N=nt.nodes.new;K=nt.links.new
    tc=N('ShaderNodeTexCoord');sb=N('ShaderNodeVectorMath');sb.operation='SUBTRACT';sb.inputs[1].default_value=centro;sm=N('ShaderNodeVectorMath');sm.operation='MULTIPLY';sm.inputs[1].default_value=esc
    ln=N('ShaderNodeVectorMath');ln.operation='LENGTH';mr=N('ShaderNodeMapRange');mr.inputs['From Max'].default_value=alcance;cr=N('ShaderNodeValToRGB')
    K(tc.outputs['Object'],sb.inputs[0]);K(sb.outputs[0],sm.inputs[0]);K(sm.outputs[0],ln.inputs[0]);K(ln.outputs['Value'],mr.inputs[0]);K(mr.outputs[0],cr.inputs[0])
    r=cr.color_ramp;r.interpolation='EASE';r.elements[0].color=hx('#a6fbff');r.elements[1].color=hx('#0f3fe0')
    for q,c in((.28,'#5cf0ff'),(.52,'#00c8ff'),(.76,'#1080ff')): r.elements.new(q).color=hx(c)
    K(cr.outputs[0],pr.inputs['Base Color']);K(cr.outputs[0],pr.inputs['Emission Color']);pr.inputs['Emission Strength'].default_value=.5;return m
def llama(off,cara='caja'):
    A=sp({0:[(5,5)],1:[(4,5)],2:[(4,6),(8,8)],3:[(0,0),(3,6),(8,8)],4:[(0,0),(2,8)],5:[(0,8)],6:[(0,8)],7:[(0,8)],8:[(0,8)],9:[(1,7)]})
    M=sp({3:[(5,5)],4:[(4,5)],5:[(2,6)],6:[(1,7)],7:[(1,7)],8:[(1,7)]})
    C=sp({6:[(1,7)],7:[(1,7)],8:[(1,7)]}) if cara=='caja' else sp({5:[(3,5)],6:[(1,7)],7:[(1,7)],8:[(2,6)]})
    vox={(x,y,z):0 for x,y in A for z in(-1,0)};vox.update({(x,y,1):1 for x,y in M});vox.update({(x,y,2):1 for x,y in C})
    malla(vox,10,off,[fuego((4.5,-2.4,2.2),(1,.7,.72),6.2)])
    o=mat('#050d28',0,.4)
    for x in(2,6):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(off[0]+x+.5,off[1]-2,off[2]+3));q=bpy.context.object;q.scale=(.96,.1,1.9);q.data.materials.append(o)
L={'L':{**{y:[(0,1)] for y in range(6)},6:[(0,5)],7:[(0,5)]},
'A':{0:[(1,4)],1:[(0,5)],2:[(0,1),(4,5)],3:[(0,1),(4,5)],4:[(0,5)],5:[(0,5)],6:[(0,1),(4,5)],7:[(0,1),(4,5)]},
'R':{0:[(0,4)],1:[(0,5)],2:[(0,1),(4,5)],3:[(0,5)],4:[(0,4)],5:[(0,1),(3,4)],6:[(0,1),(4,5)],7:[(0,1),(4,5)]}}
PICO={'L':[(0,-1)],'A':[(2,-1),(3,-1),(3,-2),(3,-3)],'R':[(3,-1),(4,-1),(4,-2)]}
def letra(c,off,mats,prof=2,pico=False,capas=False):
    s=sp(L[c])
    if pico: s|=set(PICO[c])
    malla({(x,y,z):0 for x,y in s for z in range(prof)},8,off,mats,capas=capas)
loc=(-11,-26,9);an,al=640,640;esc=13
if V=='F': llama((-4.5,0,-5))
if V=='J': llama((-4.5,0,-5),'x')
if V=='I': llama((-4.5,0,-5),'x');loc=(-3.5,-28,4)
if V in('W1','W2'):
    al=560;an=960;esc=25
    for i,c in enumerate('LAR'):
        letra(c,(-10+7*i,0,-4 if V=='W2' else -6),[fuego((3,-1.5,.5),(.45,.3,1),9.5 if c=='A' else 8.6)] if V=='W1' else [mat('#dffcff',.35),mat('#1257f0',.35)],pico=V=='W1',capas=V=='W2')
    loc=(-7,-28,7)
if V=='W3':
    al=420;an=960;esc=26
    f=lambda:[fuego((3,-1.5,.5),(.45,.3,1),9.5)]
    letra('L',(-12.2,0,-5),f());llama((-5.3,0,-5),'x');letra('R',(4.7,0,-5),f());loc=(-6,-28,6)
if V=='W4':
    al=420;an=960;esc=25.5
    import math
    def trazo(p,x0):
        cu=bpy.data.curves.new('c','CURVE');cu.dimensions='2D';cu.fill_mode='BOTH';cu.extrude=.55;cu.bevel_depth=.03
        for q in p:
            s=cu.splines.new('POLY');s.points.add(len(q)-1);s.use_cyclic_u=True
            for a,(x,y) in zip(s.points,q):a.co=(x,y,0,1)
        o=bpy.data.objects.new('c',cu);sc.collection.objects.link(o);o.rotation_euler=(math.pi/2,0,0);o.location=(x0,0,-3);cu.materials.append(fuego((4,-0,0),(.35,.5,1),7.5) if 0 else mat('#8ff6ff',.45))
    trazo([[(0,6),(1.3,6),(1.3,2.3),(2.3,1.3),(7.4,1.3),(7.4,0),(1.8,0),(0,1.8)]],-11.8)
    trazo([[(0,0),(0,4.2),(1.8,6),(7.4,6),(7.4,0),(6.1,0),(6.1,1.9),(1.3,1.9),(1.3,0)],[(1.3,3.2),(6.1,3.2),(6.1,4.7),(2.3,4.7),(1.3,3.7)]],-3.6)
    trazo([[(0,0),(0,6),(5.6,6),(7.4,4.2),(7.4,3.4),(5.9,1.9),(7.4,.4),(7.4,0),(5.6,0),(3.7,1.9),(1.3,1.9),(1.3,0)],[(1.3,3.2),(5.4,3.2),(6.1,3.9),(5.3,4.7),(1.3,4.7)]],4.6);loc=(-6,-28,6)
def luz(l0,e,s,c=(1,1,1)):
    l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=s;l.color=c;k=bpy.data.objects.new('l',l);sc.collection.objects.link(k);k.location=l0;k.rotation_euler=(-mathutils.Vector(l0)).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=hx('#1a8fe8');w.node_tree.nodes['Background'].inputs[1].default_value=.35
c=bpy.data.cameras.new('c');k=bpy.data.objects.new('c',c);sc.collection.objects.link(k);k.location=loc;k.rotation_euler=(-mathutils.Vector(loc)).to_track_quat('-Z','Y').to_euler();c.type='ORTHO';c.ortho_scale=esc;sc.camera=k
luz((-9,-12,14),1500,6,(.8,1,1));luz((12,-7,3),500,6,(.4,.7,1))
sc.render.engine='CYCLES';sc.cycles.samples=64;sc.cycles.use_denoising=True;sc.render.film_transparent=True;sc.view_settings.view_transform='Standard';sc.render.threads_mode='FIXED';sc.render.threads=2
sc.render.resolution_x=an*2;sc.render.resolution_y=al*2;sc.render.filepath=f'{V}.png';bpy.ops.render.render(write_still=True)
