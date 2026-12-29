"""Render the two homepage plates from the project's survey model with Blender 5."""
from pathlib import Path
import math
import random
import subprocess
import sys
import json

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
parameters = sys.argv[sys.argv.index("--") + 1:]
view, width, samples = parameters[:3]
cut = view == "section"
out = ROOT / (parameters[3] if len(parameters) > 3 else "web/home")
info = json.loads(subprocess.check_output(["node", "scripts/home/geometry.mjs"], cwd=ROOT))
R, H, levels = info["R"], info["H"], info["levels"]
# The lost apex is completed illustratively, in fourteen rises as in GC.
levels += [levels[-1] + (H-levels[-1]) * j/14 for j in range(1, 15)]
rng = random.Random(1837)
rand = rng.uniform

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = int(samples)
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 3
scene.cycles.diffuse_bounces = 2
scene.render.resolution_x = int(width)
scene.render.resolution_y = round(int(width)*.64)
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "WEBP" if out.name == "home" else "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 94
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = .12

def mesh(name, verts, polygons, mats, indices=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], polygons)
    for m in mats:
        data.materials.append(m)
    if indices:
        data.polygons.foreach_set('material_index', indices)
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return obj

def surface(name, color, rock=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    link = m.node_tree.links.new
    shader = nodes.get("Principled BSDF")
    shader.inputs['Roughness'].default_value = .94
    shader.inputs['Base Color'].default_value = (*color, 1)
    if rock:
        noise = nodes.new('ShaderNodeTexNoise')
        pos = nodes.new('ShaderNodeNewGeometry')
        link(pos.outputs['Position'], noise.inputs['Vector'])
        noise.inputs['Scale'].default_value = 1.65
        noise.inputs['Detail'].default_value = 4
        noise.inputs['Roughness'].default_value = .74
        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = .63
        bump.inputs['Distance'].default_value = .12
        link(noise.outputs['Fac'], bump.inputs['Height'])
        link(bump.outputs['Normal'], shader.inputs['Normal'])
    return m

world = bpy.data.worlds.new("Sky")
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.78, .82, .91, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = .53
scene.world = world
def sun(name, strength, loc, tint, angle):
    lamp = bpy.data.lights.new(name, 'SUN')
    lamp.energy = strength
    lamp.color = tint
    lamp.angle = angle
    obj = bpy.data.objects.new(name,lamp)
    scene.collection.objects.link(obj)
    obj.rotation_euler = (-Vector(loc)).to_track_quat('-Z','Y').to_euler()

sun("Key", 5.2, (-.79,-.56,.84), (1,.94,.81), .085)
sun("Sky bounce", .38, (1,-.35,.24), (1,.88,.73), .8)
cam = bpy.data.cameras.new("Axonometric")
cam.type = "ORTHO"
cam.ortho_scale = 349
cam.clip_end = 2000
scene.camera = bpy.data.objects.new("Camera", cam)
scene.collection.objects.link(scene.camera)
center = Vector((0,0,50))
eye = Vector((.59,-1,.366))
scene.camera.location = eye * 425 + center
scene.camera.rotation_euler = (-eye).to_track_quat('-Z','Y').to_euler()
# Only the two exposed exterior faces need individual joints. Occluded faces are solid.
stone = [surface('Limestone', (.61*f, .447*f, .28*f), True)
         for f in [0.48, .6, .69, .77, .87, .92, .97, 1.02, 1.10, 1.17, 1.24, 1.30, 1.42]]
core = surface('Mortar', (.17, .117, .067))
verts, faces, indices = [], [], []
def block(x1, y1, x2, y2, z1,z2, idx, irregular=False):
    base = len(verts)
    for z in [z1,z2]:
        for x,y in [(x1,y1),(x2,y1),(x2,y2),(x1,y2)]:
            if irregular:
                verts.append((x+rand(-.048,.048),y+rand(-.045,.045),z+rand(-.023,.023)))
            else:
                verts.append((x,y,z))
    for f in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        faces.append(tuple(base+j for j in f))
        indices.append(idx)

def material():
    return max(0,min(12,round(rng.gauss(6.7,2.1)+course)))

for i, (z1,z2) in enumerate(zip(levels,levels[1:])):
    r = R * (1-(z1+z2)*.5/H)
    course = rand(-1.6,1.6)
    if cut:
        block(-r,0,r-.17,r,z1,z2,len(stone))
        if r > 1:
            block(-r,0,r-.3,r,z1+.05,z2-.02,material())
        y = 0
        while y < r:
            y2 = min(r, y+rand(1.0,2.8))
            if y2 > r - .76:
                y2 = r
            block(max(-r,r-1.6),y,r+rand(-.14,.14),y2-.03,z1,z2-.023,material(),True)
            y = y2
        continue
    if r < 2:
        block(-r,-r,r,r,z1,z2,7)
        continue
    block(-r+.12,-r+.17,r-.15,r-.05,z1,z2,len(stone))
    block(-r,-r+.36,r-.4,r,z1+.05,z2-.02,material())
    x = -r
    while x < r:
        x2 = min(r,x+rand(1.0,2.8))
        if x2 > r - .76:
            x2 = r
        block(x,-r+rand(-.14,.12),x2-.03,-r+1.4,z1,z2-.023,material(),True)
        x = x2
    y = -r + 1.4
    while y < r:
        y2 = min(r, y+rand(1.0,2.8))
        if y2 > r - .76:
            y2 = r
        block(r-1.6,y,r+rand(-.14,.14),y2-.03,z1,z2-.023,material(),True)
        y = y2

body = mesh("Masonry", verts, faces, stone+[core], indices)
bev = body.modifiers.new("Soft edges",'BEVEL')
bev.width = .05
bev.segments = 1
bev.use_clamp_overlap = False

if cut:
    # A longitudinal projection places paths at different eastings on the same plane.
    cold = [surface('Cut limestone',(.55*f,.419*f,.27*f),True) for f in [.78,.86,.92,1,1.05,1.11]]
    reveal = surface('Reveal',(.24,.102,.048))
    passage = surface('Passage',(.028,.017,.007))
    granite = surface('Granite',(.45,.19,.085),True)
    def inset(poly, front, back, mat):
        n = len(poly)
        v = [(x,y,z) for y in (front,back) for x,z in poly]
        f = [tuple(range(n)),tuple(reversed(range(n,2*n)))]
        for a in range(n):
            b = (a+1)%n
            f.append((a,a+n,b+n,b))
        mesh('Section', v, f, [mat])
    def tube(path,w,mat=passage,offset=0):
        for (a,b), (x,z) in zip(path,path[1:]):
            scale = w*.5 / math.hypot(x-a,z-b)
            dx, dz = (z-b)*scale, (a-x)*scale
            inset([(a+dx,b+dz),(x+dx,z+dz),(x-dx,z-dz),(a-dx,b-dz)],
                  -offset-.20,.15,mat)
    for i,(z1,z2) in enumerate(zip(levels,levels[1:])):
        r=R*(1-(z1+z2)*.5/H)
        inset([(-r,z1),(r,z1),(r,z2-.018),(-r,z2-.018)],-.04,.3,rng.choice(cold))
    h = info['horizontal']
    fork = (-76.6,4.57)
    for path in [[(-101.85,16.97),fork,(-67.86,0)], [fork, h[0][:2]],
                 [q[:2] for q in h], [(1.57,43.52),(8.4,43.52)]]:
        tube(path,2.4, reveal)
        tube(path,1.35,passage,.14)
    for key, shaft in info['channels'].items():
        tube([(p[0],p[2]) for p in shaft['path']],.86,passage,.1)
    inset([h[0][:2],(1.57,42.9),(1.57,51.45),(h[0][0],30.2)],-.45,.2,passage)
    tube([h[0][:2],(1.57,42.9)],.70,granite,.35)
    tube([(h[0][0],30.2),(1.57,51.45)],.70,granite,.35)
    inset([(h[-1][0],21.2),(2.59,21.2),(2.59,25.8),(0,27.4),(-2.59,25.8)],-.5,.2,passage)
    inset([(2.89,43),(5.84,43),(5.84,46.72),(2.89,46.72)],-.45,.2,passage)
    floor, roof = info['floor'],info['roof']
    inset([(6,floor-1),(16,floor-1),(16,roof+10.2),(6,roof+10.2)],-.4,.2,granite)
    inset([(8.4,floor),(13.63,floor),(13.63,roof),(8.4,roof)],-.5,.2,passage)
    for i in range(5):
        h0 = roof + i*2.04 + .94
        inset([(8.4,h0),(13.63,h0),(13.63,h0+1.1),(8.4,h0+1.1)],-.5,.2,passage)
    tube([(5.5,h0+1.05),(11,h0+4.3),(16.5,h0+1.05)],1.5,reveal,.5)

ext = 'webp' if scene.render.image_settings.file_format == 'WEBP' else 'png'
scene.render.filepath = str(out / (view+'.'+ext))
bpy.ops.render.render(write_still=True)
