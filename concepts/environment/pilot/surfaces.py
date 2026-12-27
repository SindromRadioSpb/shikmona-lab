from pathlib import Path
import bpy

def apply(material,name,repeat,roughness,variation,bump):
    """Albedo and microsurface for fittings in metres or bench model units."""
    tree=material.node_tree
    shader=tree.nodes.get('Principled BSDF')
    if not shader:return
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(Path(__file__).resolve().parent/'materials'/(name+'.jpg')),check_existing=True)
    tex.projection='BOX';tex.projection_blend=.22
    coords=tree.nodes.new('ShaderNodeTexCoord')
    scale=tree.nodes.new('ShaderNodeVectorMath');scale.operation='SCALE';scale.inputs['Scale'].default_value=repeat
    tree.links.new(coords.outputs['Object'],scale.inputs[0]);tree.links.new(scale.outputs[0],tex.inputs['Vector'])
    tree.links.new(tex.outputs['Color'],shader.inputs['Base Color'])
    remap=tree.nodes.new('ShaderNodeMapRange')
    remap.inputs['From Max'].default_value=.36
    remap.inputs['To Min'].default_value=roughness
    remap.inputs['To Max'].default_value=roughness+variation
    tree.links.new(tex.outputs[0],remap.inputs['Value']);tree.links.new(remap.outputs[0],shader.inputs['Roughness'])
    norm=tree.nodes.new('ShaderNodeBump');norm.inputs['Strength'].default_value=.21;norm.inputs['Distance'].default_value=bump
    tree.links.new(tex.outputs[0],norm.inputs['Height']);tree.links.new(norm.outputs[0],shader.inputs['Normal'])
