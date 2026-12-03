#!/usr/bin/env python3
"""CI patch: sink desk props + wire political stock screen images."""
from pathlib import Path

p = Path("newsdesk/blender/render_newsdesk.py")
t = p.read_text()

# 1) Sink props onto real desk surface (not bbox logo top)
t = t.replace(
    "top_z = dmaxs.z - 0.005",
    "top_z = dmins.z + (dmaxs.z - dmins.z) * 0.58",
)
for a, b in (
    ("top_z + 0.008", "top_z + 0.002"),
    ("top_z + 0.005", "top_z + 0.001"),
    ("top_z + 0.012", "top_z + 0.004"),
    ("top_z + 0.032", "top_z + 0.020"),
    ("top_z + 0.003", "top_z + 0.0005"),
    ("top_z + 0.01", "top_z + 0.004"),
):
    t = t.replace(a, b)

# 2) Parent props to desk — needle has NO leading spaces; inject matches function-body indent
needle = 'print("DESK_PROPS_OK", "top_z", round(top_z, 3), flush=True)'
inject = (
    "for _nm in ("
    '"PROP_LAPTOP_BASE","PROP_LAPTOP_LID","PROP_LAPTOP_SCR",'
    '"PROP_TABLET","PROP_TABLET_SCR","PROP_BOOK1","PROP_BOOK2","PROP_PAD"'
    "):\n"
    "        o = bpy.data.objects.get(_nm)\n"
    "        if o is None:\n"
    "            continue\n"
    "        try:\n"
    "            mw = o.matrix_world.copy()\n"
    "            o.parent = desk_root\n"
    "            o.matrix_world = mw\n"
    "        except Exception as e:\n"
    '            print("PROP_PARENT_FAIL", _nm, e, flush=True)\n'
    '    print("DESK_PROPS_OK", "top_z", round(top_z, 3), flush=True)'
)
if needle in t:
    t = t.replace(needle, inject)

# 3) Image screen helper
if "def image_screen_mat" not in t:
    helper = (
        "\n"
        "def image_screen_mat(name, image_path, fallback_color=(0.02, 0.28, 0.15), strength=2.0):\n"
        "    m = bpy.data.materials.new(name)\n"
        "    m.use_nodes = True\n"
        "    nt = m.node_tree\n"
        "    for n in list(nt.nodes):\n"
        "        nt.nodes.remove(n)\n"
        "    out = nt.nodes.new(\"ShaderNodeOutputMaterial\")\n"
        "    em = nt.nodes.new(\"ShaderNodeEmission\")\n"
        "    em.inputs[1].default_value = strength\n"
        "    if image_path and os.path.isfile(image_path):\n"
        "        try:\n"
        "            img = bpy.data.images.load(os.path.abspath(image_path))\n"
        "            tex = nt.nodes.new(\"ShaderNodeTexImage\")\n"
        "            tex.image = img\n"
        "            nt.links.new(tex.outputs[0], em.inputs[0])\n"
        '            print("SCREEN_IMG", name, image_path, flush=True)\n'
        "        except Exception as e:\n"
        '            print("SCREEN_IMG_FAIL", name, e, flush=True)\n'
        "            em.inputs[0].default_value = (*fallback_color, 1)\n"
        "    else:\n"
        "        em.inputs[0].default_value = (*fallback_color, 1)\n"
        "    nt.links.new(em.outputs[0], out.inputs[0])\n"
        "    return m\n\n"
    )
    t = t.replace("def emission_panel", helper + "def emission_panel", 1)

# 4) Wire screens to political stock images
t = t.replace(
    'm_screen = emission_panel("SCREEN_MAIN", (0.02, 0.28, 0.15), 3.2)',
    'm_screen = image_screen_mat("SCREEN_MAIN", os.path.join("assets","presenter","screens","back_politics.jpg"), (0.03,0.22,0.12), 2.2)',
)
old_side = (
    'm_side = emission_panel("SCREEN_SIDE", (0.02, 0.30, 0.16), 3.8)\n'
    'side_l = cube("SIDE_L", (-4.6, 3.2, 2.05), (0.06, 2.4, 2.5), m_side)\n'
    'side_r = cube("SIDE_R", (4.6, 3.2, 2.05), (0.06, 2.4, 2.5), m_side)'
)
new_side = (
    'm_side_l = image_screen_mat("SCREEN_SIDE_L", os.path.join("assets","presenter","screens","side_left_politics.jpg"), (0.04,0.24,0.14), 2.4)\n'
    'm_side_r = image_screen_mat("SCREEN_SIDE_R", os.path.join("assets","presenter","screens","side_right_politics.jpg"), (0.04,0.24,0.14), 2.4)\n'
    'side_l = cube("SIDE_L", (-4.6, 3.2, 2.05), (0.06, 2.4, 2.5), m_side_l)\n'
    'side_r = cube("SIDE_R", (4.6, 3.2, 2.05), (0.06, 2.4, 2.5), m_side_r)'
)
if old_side in t:
    t = t.replace(old_side, new_side)
else:
    print("WARN side block pattern not exact")

t = t.replace("tx.data.size = 0.55", "tx.data.size = 0.28")
t = t.replace('tx.data.body = "9jaBeacon"', 'tx.data.body = "9jaBeacon  ·  POLITICS"')

# Sanity: patched file must parse as Python
try:
    compile(t, str(p), "exec")
    print("PATCH_COMPILE_OK")
except SyntaxError as e:
    print("PATCH_COMPILE_FAIL", e)
    raise

p.write_text(t)
print("SCRIPT_PATCHED", p.stat().st_size)
