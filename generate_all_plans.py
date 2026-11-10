import os
import math
import subprocess
import zlib
import zipfile

# Ensure diagrams are built
subprocess.run(["python3", "make_figures.py"], check=True)

# Convert pngs to jpg for PDF embedding
figures = [
    ("fig1_custody_lifecycle.png", "fig1.jpg", 1400, 488),
    ("fig2_checkpoint_rule.png", "fig2.jpg", 1400, 509),
    ("fig3_sync_and_edge_cases.png", "fig3.jpg", 1400, 668),
    ("fig4_layers_app_and_server.png", "fig4.jpg", 1400, 583),
    ("fig5_data_model_connections.png", "fig5.jpg", 1400, 488),
]

for png, jpg, w, h in figures:
    subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "92", png, "--out", jpg], capture_output=True, check=True)
    print(f"Prepared {jpg} ({os.path.getsize(jpg)} bytes)")

print("All figure assets prepared successfully.")
