"""Export the review scene into self-contained, per-model WebGL buffers."""
import argparse
import gzip
import json
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree

folder = Path('.cache/3d/review')
args = argparse.ArgumentParser()
args.add_argument('--full', action='store_true', help='Keep the source topology for the standalone HTML')
args.add_argument('--warning', action='store_true', help='Export the standalone alert')
opts = args.parse_args()
full = opts.full
out = Path('.cache/3d/viewer') / ('full' if full else '.')
if opts.warning:
    out = out / 'warning'
out.mkdir(exist_ok=True, parents=True)
scene_file = folder / 'look/SkillQuiz.blend'
if opts.warning:
    scene_file = Path('.cache/3d/warning/SkillQuiz.blend')
elif not scene_file.exists():
    scene_file = folder / 'Blender/SkillQuiz.blend'
bpy.ops.wm.open_mainfile(filepath=str(scene_file.resolve()))
scene = bpy.context.scene
graph = bpy.context.evaluated_depsgraph_get()
materials = ['Porcelain', 'Accent', 'Detail']


def vertices(mesh, field='co'):
    data = np.empty((len(mesh.vertices), 3), dtype=np.float32)
    mesh.vertices.foreach_get(field, data.ravel())
    return data


def part(obj):
    # The simplified surface retains smooth normals from the sculpt.
    points = vertices(obj.data)
    normals = vertices(obj.data, 'normal')
    if not full:
        mod = obj.modifiers.new('Viewer LOD', 'DECIMATE')
        mod.ratio = min(1., max(.105, 480 / len(points)))
        graph.update()
    evaluated = obj.evaluated_get(graph)
    mesh = evaluated.to_mesh()
    p = vertices(mesh)
    mesh.calc_loop_triangles()
    faces = np.empty((len(mesh.loop_triangles), 3), dtype=np.int32)
    mesh.loop_triangles.foreach_get('vertices', faces.ravel())
    evaluated.to_mesh_clear()
    if full:
        return p, normals, faces
    obj.modifiers.remove(mod)
    dist, near = cKDTree(points).query(p, k=5)
    n = np.sum(normals[near] / np.maximum(dist[..., None], .00001) ** 2, axis=1)
    n /= np.maximum(np.linalg.norm(n,axis=1,keepdims=True), 1e-8)
    matrix = np.array(obj.parent.matrix_world.inverted() @ obj.matrix_world)
    p = p @ matrix[:3,:3].T + matrix[:3,3]
    n = n @ np.linalg.inv(matrix[:3,:3])
    return p, n, faces


def occlusion(v,n,f):
    # Short contact shadows, sampled in object space so they rotate with the model.
    tree = BVHTree.FromPolygons(v.tolist(), f.tolist(), all_triangles=True)
    values = np.zeros(len(v))
    origins = (v + .0018*n).tolist()
    samples = 32
    for i in range(samples):
        z = (i+.5)*2/samples-1
        a = i * 2.39996323
        r = math.sqrt(1-z*z)
        d = (r*math.cos(a),r*math.sin(a),z)
        weight = n @ d
        for j in np.flatnonzero(weight > .015):
            dist = tree.ray_cast(origins[j],d,.24)[3]
            if dist is not None:
                values[j] += weight[j] * (1.-dist/.24)
    return np.clip(1.-values*3.35/samples, .33, 1.)


def quantize(a, scale, kind):
    return np.rint(a*scale).astype(kind).tobytes()


stats = {}
for group in sorted(scene.collection.children, key=lambda g:g.name):
    key = group.name.split(' · ')[1]
    chunks = []
    pos, norm, triangles = [], [], []
    total = 0
    for obj in group.objects:
        if obj.type != 'MESH' or obj.parent.type != 'EMPTY':
            continue
        p,n,f = part(obj)
        triangles.append(f+total)
        pos.append(p)
        norm.append(n)
        total += len(p)
        stroke = next((child['width'] for child in obj.children if 'width' in child),0)
        chunks.append([len(f)*3, materials.index(obj.active_material.name),round(stroke,5)])
    v,n,f = [np.concatenate(a) for a in (pos,norm,triangles)]
    v -= (v.max(0)+v.min(0))/2
    assert abs(v).max() < 1 and np.isfinite(n).all()
    ao = occlusion(v,n,f)
    # Structure of arrays, signed normalized normals followed by 8-bit occlusion.
    attrib = np.column_stack((n,ao))
    buf = quantize(v,32767,'<i2') + quantize(attrib,127,'i1') + f.astype('<u2' if total < 65535 else '<u4').tobytes()
    (out / (key+'.gz')).write_bytes(gzip.compress(buf, compresslevel=6, mtime=0))
    stats[key] = dict(count=total, groups=chunks, bounds=np.ptp(v,axis=0).round(4).tolist())
    print(key,total,len(f),flush=True)
assert len(stats) == (1 if opts.warning else 16)
(out / 'models.json').write_text(json.dumps(stats))
