"""Render the Estratos marquee from the original Landsat prints with Blender Cycles."""
import bpy
import math
from mathutils import Vector
from pathlib import Path
import os

root = Path(__file__).resolve().parents[1] / "public" / "art"
scene = bpy.context.scene
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
scene.render.engine = "CYCLES"
scene.cycles.samples = int(os.getenv("SAMPLES", 48))
scene.cycles.use_denoising = True
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.refresh_devices()
for device in prefs.devices:
    device.use = device.type == "OPTIX"
if any(d.use for d in prefs.devices):
    scene.cycles.device = "GPU"
scene.render.resolution_x = int(os.getenv("WIDTH", 2400))
scene.render.resolution_y = round(scene.render.resolution_x * .425)
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 92
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = .15

def material(name, color, rough=.6, metal=0, grain=0, energy=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    b = nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if energy:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = energy
    if grain:
        pos = nodes.new("ShaderNodeNewGeometry").outputs["Position"]
        for scale in [3, 140]:
            noise = nodes.new("ShaderNodeTexNoise")
            noise.inputs["Scale"].default_value = scale
            noise.inputs["Detail"].default_value = 6
            links.new(pos, noise.inputs[0])
            if scale == 3:
                ramp = nodes.new("ShaderNodeValToRGB")
                for e, k in zip(ramp.color_ramp.elements, [.54, 1.36]):
                    e.color = (*(x*k for x in color), 1)
                links.new(noise.outputs[0], ramp.inputs[0])
                links.new(ramp.outputs[0], b.inputs["Base Color"])
            else:
                bump = nodes.new("ShaderNodeBump")
                bump.inputs["Strength"].default_value = grain
                bump.inputs["Distance"].default_value = .015
                links.new(noise.outputs[0], bump.inputs["Height"])
                links.new(bump.outputs[0], b.inputs["Normal"])
    return m

def box(x, y, z, w, d, h, mat, bevel=.003):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x,y,z))
    o = bpy.context.object
    o.dimensions = w,d,h
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(mat)
    if bevel:
        b = o.modifiers.new("Edges", "BEVEL")
        b.width, b.segments = bevel, 3
    return o

def point(o, at):
    o.rotation_euler = (Vector(at)-o.location).to_track_quat("-Z","Y").to_euler()

def light(kind, pos, at, energy, color, size, width=1.3):
    bpy.ops.object.light_add(type=kind, location=pos)
    lamp = bpy.context.object
    lamp.data.energy = energy
    lamp.data.color = color
    if kind=="AREA":
        lamp.data.shape="RECTANGLE"
        lamp.data.size, lamp.data.size_y = size, width
    else:
        lamp.data.spot_size = width
        lamp.data.spot_blend = .84
        lamp.data.shadow_soft_size = size
    point(lamp, at)

black = material("Graphite", (.011,.013,.014),.32,.4)
oak = material("Walnut", (.11,.048,.022),.37,0,.22)
lamp = material("Warm light", (1,.78,.54),energy=12)
cement = material("Cast in place", (.17,.16,.152),.74,0,.46)
basalt = material("Burnished basalt", (.082,.074,.064),.235,.22,.14)
dark = material("Shale", (.046,.045,.042),.72,0,.44)
for i in range(-8,7):
    for j in range(-5,3):
        box(i*1.8, j*1.8, -.065,1.799,1.799,.13,basalt,.0012)
box(0,0,5.27,30,24,.3,dark)
box(-6,4.2,2.6,13,.45,5.2,dark)
for i in range(7):
    box(-.5+1.3*i,3.3,2.46,1.298,.56,4.82,cement,.003)
box(3.4,3.42,2.56,9,.5,5.12,black)
box(3.4,3,4.89,8.94,.03,.017,lamp)
light("AREA",(3.4,2.92,4.94),(3.4,2.96,3.2),135,(1,.68,.45),8,.12)
for i in range(35):
    box(-1.35-i*.105,3.81,2.56,.045,.26,5.12,oak)
for i in range(8):
    box(7.85,2.45-i*.75,2.55,.32,.19,5.1,black)
for i in range(11):
    box(-7+i*1.45,0,5.02,.13,10,.2,black)
box(0,.45,4.84,24,.062,.07,black)
for x in [-3.8,-1.6,.9,2.5,4.1,6.6]:
    box(x,.45,4.76,.04,.04,.14,black)
    at = (x,3,1.98)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.065, depth=.24, location=(x,.45,4.62))
    o = bpy.context.object
    o.data.materials.append(black)
    point(o,at)
    direction = (Vector(at)-o.location).normalized()
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.05,depth=.004,location=o.location+direction*.121,rotation=o.rotation_euler)
    bpy.context.object.data.materials.append(lamp)
    light("SPOT",o.location+direction*.15,at,245 if x>0 else 42,(1,.80,.62),.15,1.35)
def print_work(x,y,z,side,name):
    box(x,y,z,side+.09,.11,side+.09,black,.006)
    box(x,y-.061,z,side+.024,.018,side+.024,oak)
    bpy.ops.mesh.primitive_plane_add(size=side,location=(x,y-.072,z),rotation=(math.pi/2,0,0))
    m=material("Dye print",(.1,.1,.1),.82)
    bpy.context.object.data.materials.append(m)
    n=m.node_tree.nodes
    b=n.get("Principled BSDF")
    tex=n.new("ShaderNodeTexImage")
    tex.image=bpy.data.images.load(str(root/("earth-"+name+".webp")))
    m.node_tree.links.new(tex.outputs[0],b.inputs["Base Color"])
    m.node_tree.links.new(tex.outputs[0],b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value=.48
print_work(2.55,2.952,2.38,3.68,"parana_delta_0")
print_work(-3.4,3.59,2.25,2.4,"sabotage")
for x in [-.1, 2.35]:
    box(x,.25,.207,.105,.58,.41,black,.008)
for j in range(9):
    box(1.13,-.07+j*.08,.451,3.22,.076,.094,oak,.009)
light("AREA",(9.1,.4,4.68),(-.4,1.3,.2),1050,(1,.76,.52),.18,1.5)
light("AREA",(-3,-3,3.8),(2,3,2.1),155,(.66,.79,1),6,4)
bpy.ops.object.camera_add(location=(-3.55,-6.2,1.51))
scene.camera=bpy.context.object
scene.camera.data.lens=23.5
point(scene.camera,(-1.08,3,2.02))
scene.render.filepath=str(root/"spotlight.webp")
bpy.ops.render.render(write_still=True)
