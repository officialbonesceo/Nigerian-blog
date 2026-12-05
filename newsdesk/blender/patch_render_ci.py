#!/usr/bin/env python3
"""CI patch: ground props flush to desk, political photo screens, no clipped side text."""
from pathlib import Path

p = Path("newsdesk/blender/render_newsdesk.py")
t = p.read_text()

# 1) Work surface is well below mesh max (front logo panel pushes dmaxs.z up).
# 0.42 of bbox height tracks the flat writing surface of Newsdesk.glb.
t = t.replace(
    "top_z = dmaxs.z - 0.005",
    "top_z = dmins.z + (dmaxs.z - dmins.z) * 0.42",
)

# Explicit prop Z offsets (half-thickness above surface — no hover gap)
explicit = [
    ('cube("PROP_LAPTOP_BASE", (lx, ly, top_z + 0.008), (0.28, 0.18, 0.012), m_black)',
     'cube("PROP_LAPTOP_BASE", (lx, ly, top_z + 0.006), (0.28, 0.18, 0.012), m_black)'),
    ('cube("PROP_LAPTOP_LID", (lx, ly + 0.06, top_z + 0.09), (0.28, 0.01, 0.16), m_black)',
     'cube("PROP_LAPTOP_LID", (lx, ly + 0.05, top_z + 0.055), (0.28, 0.01, 0.16), m_black)'),
    ('cube("PROP_LAPTOP_SCR", (lx, ly + 0.065, top_z + 0.09), (0.25, 0.006, 0.13), m_scr)',
     'cube("PROP_LAPTOP_SCR", (lx, ly + 0.055, top_z + 0.055), (0.25, 0.006, 0.13), m_scr)'),
    ('cube("PROP_TABLET", (tx, ty, top_z + 0.005), (0.12, 0.16, 0.008), m_black)',
     'cube("PROP_TABLET", (tx, ty, top_z + 0.004), (0.12, 0.16, 0.008), m_black)'),
    ('cube("PROP_TABLET_SCR", (tx, ty, top_z + 0.01), (0.10, 0.14, 0.003), m_scr)',
     'cube("PROP_TABLET_SCR", (tx, ty, top_z + 0.0085), (0.10, 0.14, 0.003), m_scr)'),
    ('cube("PROP_BOOK1", (bx, by, top_z + 0.012), (0.11, 0.15, 0.018), m_book)',
     'cube("PROP_BOOK1", (bx, by, top_z + 0.009), (0.11, 0.15, 0.018), m_book)'),
    ('cube("PROP_BOOK2", (bx + 0.008, by + 0.008, top_z + 0.032), (0.10, 0.14, 0.016), m_book2)',
     'cube("PROP_BOOK2", (bx + 0.008, by + 0.008, top_z + 0.026), (0.10, 0.14, 0.016), m_book2)'),
    ('cube("PROP_PAD", (cx + width * 0.02, cy - depth * 0.12, top_z + 0.003), (0.12, 0.16, 0.004), m_white)',
     'cube("PROP_PAD", (cx + width * 0.02, cy - depth * 0.12, top_z + 0.002), (0.12, 0.16, 0.004), m_white)'),
]
for a, b in explicit:
    if a in t:
        t = t.replace(a, b)

# Generic float cleanup if any remain
for a, b in [
    ("top_z + 0.008", "top_z + 0.006"),
    ("top_z + 0.005", "top_z + 0.004"),
    ("top_z + 0.012", "top_z + 0.009"),
    ("top_z + 0.032", "top_z + 0.026"),
    ("top_z + 0.09", "top_z + 0.055"),
]:
    t = t.replace(a, b)

# 2) After place: parent + hard snap bases onto surface
needle = 'print("DESK_PROPS_OK", "top_z", round(top_z, 3), flush=True)'
inject = (
    "bases = {\n"
    "        'PROP_LAPTOP_BASE': 0.006, 'PROP_TABLET': 0.004,\n"
    "        'PROP_BOOK1': 0.009, 'PROP_BOOK2': 0.026, 'PROP_PAD': 0.002,\n"
    "    }\n"
    "    for _nm in (\n"
    "        'PROP_LAPTOP_BASE','PROP_LAPTOP_LID','PROP_LAPTOP_SCR',\n"
    "        'PROP_TABLET','PROP_TABLET_SCR','PROP_BOOK1','PROP_BOOK2','PROP_PAD'\n"
    "    ):\n"
    "        o = bpy.data.objects.get(_nm)\n"
    "        if o is None:\n"
    "            continue\n"
    "        try:\n"
    "            mw = o.matrix_world.copy()\n"
    "            o.parent = desk_root\n"
    "            o.matrix_world = mw\n"
    "            bpy.context.view_layer.update()\n"
    "            if _nm in bases:\n"
    "                world_z = o.matrix_world.translation.z\n"
    "                target = top_z + bases[_nm]\n"
    "                if abs(world_z - target) > 0.001:\n"
    "                    o.location.z += (target - world_z)\n"
    "        except Exception as e:\n"
    "            print('PROP_PARENT_FAIL', _nm, e, flush=True)\n"
    "    print('DESK_PROPS_OK', 'top_z', round(top_z, 3), flush=True)"
)
if needle in t:
    t = t.replace(needle, inject)

# 3) Seat slightly lower so shoulders cover desk ring
t = t.replace(
    "seat_z = dmins.z + desk_h * 0.34",
    "seat_z = dmins.z + desk_h * 0.29",
)
t = t.replace(
    "seat_z = dmins.z + desk_h * 0.30",
    "seat_z = dmins.z + desk_h * 0.29",
)

# 4) Image screen helper + political plates
if "def image_screen_mat" not in t:
    helper = (
        "\n"
        "def image_screen_mat(name, image_path, fallback_color=(0.02, 0.28, 0.15), strength=2.0):\n"
        "    m = bpy.data.materials.new(name)\n"
        "    m.use_nodes = True\n"
        "    nt = m.node_tree\n"
        "    for n in list(nt.nodes):\n"
        "        nt.nodes.remove(n)\n"
        "    out = nt.nodes.new('ShaderNodeOutputMaterial')\n"
        "    em = nt.nodes.new('ShaderNodeEmission')\n"
        "    em.inputs[1].default_value = strength\n"
        "    if image_path and os.path.isfile(image_path):\n"
        "        try:\n"
        "            img = bpy.data.images.load(os.path.abspath(image_path))\n"
        "            tex = nt.nodes.new('ShaderNodeTexImage')\n"
        "            tex.image = img\n"
        "            nt.links.new(tex.outputs[0], em.inputs[0])\n"
        "            print('SCREEN_IMG', name, image_path, flush=True)\n"
        "        except Exception as e:\n"
        "            print('SCREEN_IMG_FAIL', name, e, flush=True)\n"
        "            em.inputs[0].default_value = (*fallback_color, 1)\n"
        "    else:\n"
        "        em.inputs[0].default_value = (*fallback_color, 1)\n"
        "    nt.links.new(em.outputs[0], out.inputs[0])\n"
        "    return m\n\n"
    )
    t = t.replace("def emission_panel", helper + "def emission_panel", 1)

t = t.replace(
    'm_screen = emission_panel("SCREEN_MAIN", (0.02, 0.28, 0.15), 3.2)',
    'm_screen = image_screen_mat("SCREEN_MAIN", os.path.join("assets","presenter","screens","back_politics.jpg"), (0.03,0.22,0.12), 1.6)',
)
old_side = (
    'm_side = emission_panel("SCREEN_SIDE", (0.02, 0.30, 0.16), 3.8)\n'
    'side_l = cube("SIDE_L", (-4.6, 3.2, 2.05), (0.06, 2.4, 2.5), m_side)\n'
    'side_r = cube("SIDE_R", (4.6, 3.2, 2.05), (0.06, 2.4, 2.5), m_side)'
)
new_side = (
    'm_side_l = image_screen_mat("SCREEN_SIDE_L", os.path.join("assets","presenter","screens","side_left_politics.jpg"), (0.04,0.24,0.14), 1.8)\n'
    'm_side_r = image_screen_mat("SCREEN_SIDE_R", os.path.join("assets","presenter","screens","side_right_politics.jpg"), (0.04,0.24,0.14), 1.8)\n'
    'side_l = cube("SIDE_L", (-4.6, 3.2, 2.05), (0.06, 2.4, 2.5), m_side_l)\n'
    'side_r = cube("SIDE_R", (4.6, 3.2, 2.05), (0.06, 2.4, 2.5), m_side_r)'
)
if old_side in t:
    t = t.replace(old_side, new_side)

# 5) Kill 3D side text that clips as ATION / LIV
t = t.replace(
    'add_side_text("SIDE_L_TXT", left_lines, -4.45, 2.95, 2.4, 8)\n'
    'add_side_text("SIDE_R_TXT", right_lines, 4.45, 2.95, 2.4, -8)\n'
    'print("SIDE_SCREENS_OK", left_lines[:2], right_lines[:2], flush=True)',
    'print("SIDE_TEXT_DISABLED", left_lines[:2], right_lines[:2], flush=True)\n'
    'print("SIDE_SCREENS_OK", left_lines[:2], right_lines[:2], flush=True)',
)
# Center logo on main screen — slightly smaller so it does not fight photo plate
t = t.replace("tx.data.size = 0.55", "tx.data.size = 0.38")
t = t.replace("tx.data.size = 0.42", "tx.data.size = 0.38")

try:
    compile(t, str(p), "exec")
    print("PATCH_COMPILE_OK")
except SyntaxError as e:
    print("PATCH_COMPILE_FAIL", e)
    raise

p.write_text(t)
print("SCRIPT_PATCHED", p.stat().st_size)
