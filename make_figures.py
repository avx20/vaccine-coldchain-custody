import os
import math
import subprocess

class PDFDiagramCanvas:
    def __init__(self, w, h):
        self.w = w
        self.h = h
        self.ops = []
        # White background
        self.ops.append(f"1 1 1 rg 0 0 {w} {h} re f")

    def round_rect(self, x, y, w, h, r, fill_rgb, stroke_rgb, lw=1.2):
        r = min(r, w/2, h/2)
        k = 0.55228475 * r
        fr, fg, fb = fill_rgb
        sr, sg, sb = stroke_rgb
        self.ops.append(f"{fr:.3f} {fg:.3f} {fb:.3f} rg {sr:.3f} {sg:.3f} {sb:.3f} RG {lw:.2f} w")
        self.ops.append(f"{x+r:.2f} {y:.2f} m")
        self.ops.append(f"{x+w-r:.2f} {y:.2f} l")
        self.ops.append(f"{x+w-r+k:.2f} {y:.2f} {x+w:.2f} {y+r-k:.2f} {x+w:.2f} {y+r:.2f} c")
        self.ops.append(f"{x+w:.2f} {y+h-r:.2f} l")
        self.ops.append(f"{x+w:.2f} {y+h-r+k:.2f} {x+w-r+k:.2f} {y+h:.2f} {x+w-r:.2f} {y+h:.2f} c")
        self.ops.append(f"{x+r:.2f} {y+h:.2f} l")
        self.ops.append(f"{x+r-k:.2f} {y+h:.2f} {x:.2f} {y+h-r+k:.2f} {x:.2f} {y+h-r:.2f} c")
        self.ops.append(f"{x:.2f} {y+r:.2f} l")
        self.ops.append(f"{x:.2f} {y+r-k:.2f} {x+r-k:.2f} {y:.2f} {x+r:.2f} {y:.2f} c")
        self.ops.append("B")

    def dashed_rect(self, x, y, w, h, stroke_rgb, lw=1.0, dash="[4 3] 0"):
        sr, sg, sb = stroke_rgb
        self.ops.append(f"{sr:.3f} {sg:.3f} {sb:.3f} RG {lw:.2f} w {dash} d")
        self.ops.append(f"{x:.2f} {y:.2f} {w:.2f} {h:.2f} re S")
        self.ops.append("[] 0 d")

    def line(self, x1, y1, x2, y2, stroke_rgb, lw=1.2, dashed=False):
        sr, sg, sb = stroke_rgb
        if dashed:
            self.ops.append(f"{sr:.3f} {sg:.3f} {sb:.3f} RG {lw:.2f} w [4 3] 0 d")
        else:
            self.ops.append(f"{sr:.3f} {sg:.3f} {sb:.3f} RG {lw:.2f} w")
        self.ops.append(f"{x1:.2f} {y1:.2f} m {x2:.2f} {y2:.2f} l S")
        if dashed:
            self.ops.append("[] 0 d")

    def arrow(self, x1, y1, x2, y2, stroke_rgb, lw=1.2, head_sz=6, dashed=False):
        self.line(x1, y1, x2, y2, stroke_rgb, lw, dashed)
        angle = math.atan2(y2 - y1, x2 - x1)
        a1 = angle + math.pi * 5 / 6
        a2 = angle - math.pi * 5 / 6
        hx1 = x2 + head_sz * math.cos(a1)
        hy1 = y2 + head_sz * math.sin(a1)
        hx2 = x2 + head_sz * math.cos(a2)
        hy2 = y2 + head_sz * math.sin(a2)
        sr, sg, sb = stroke_rgb
        self.ops.append(f"{sr:.3f} {sg:.3f} {sb:.3f} rg")
        self.ops.append(f"{x2:.2f} {y2:.2f} m {hx1:.2f} {hy1:.2f} l {hx2:.2f} {hy2:.2f} l f")

    def text(self, x, y, string, font="F1", size=10, fill_rgb=(0,0,0), align="left"):
        fr, fg, fb = fill_rgb
        clean = string.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        char_w = size * 0.52
        if align == "center":
            x = x - (len(string) * char_w) / 2
        elif align == "right":
            x = x - (len(string) * char_w)
        self.ops.append(f"BT /{font} {size} Tf {fr:.3f} {fg:.3f} {fb:.3f} rg {x:.2f} {y:.2f} Td ({clean}) Tj ET")

    def card(self, x, y, w, h, title, subtitle="", fill_rgb=(0.95,0.95,0.95), stroke_rgb=(0.7,0.7,0.7), r=6, t_size=10, s_size=8):
        self.round_rect(x, y, w, h, r, fill_rgb, stroke_rgb)
        if subtitle:
            self.text(x + w/2, y + h/2 + 4, title, font="F1", size=t_size, fill_rgb=(0.12, 0.16, 0.22), align="center")
            self.text(x + w/2, y + h/2 - 9, subtitle, font="F2", size=s_size, fill_rgb=(0.35, 0.4, 0.45), align="center")
        else:
            self.text(x + w/2, y + h/2 - 4, title, font="F1", size=t_size, fill_rgb=(0.12, 0.16, 0.22), align="center")

    def save_png(self, png_path, width_px=1400):
        pdf_path = png_path.replace(".png", ".pdf")
        stream = "\n".join(self.ops).encode("latin1")
        stream_len = len(stream)
        pdf = f"""%PDF-1.4
1 0 obj <</Type /Catalog /Pages 2 0 R>> endobj
2 0 obj <</Type /Pages /Kids [3 0 R] /Count 1>> endobj
3 0 obj <</Type /Page /Parent 2 0 R /MediaBox [0 0 {self.w} {self.h}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R>> endobj
4 0 obj <</Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold>> endobj
5 0 obj <</Type /Font /Subtype /Type1 /BaseFont /Helvetica>> endobj
6 0 obj <</Length {stream_len}>>
stream
{stream.decode('latin1')}
endstream
endobj
xref
0 7
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000259 00000 n 
0000000338 00000 n 
0000000412 00000 n 
trailer <</Size 7 /Root 1 0 R>>
startxref
{500 + stream_len}
%%EOF"""
        with open(pdf_path, "w") as f:
            f.write(pdf)
        subprocess.run(["sips", "-s", "format", "png", "--resampleWidth", str(width_px), pdf_path, "--out", png_path], capture_output=True, check=True)
        os.remove(pdf_path)
        print(f"Created {png_path} ({os.path.getsize(png_path)} bytes)")


# =========================================================================
# FIGURE 1: Lifecycle of a Vaccine Box (Page 4 style)
# =========================================================================
def generate_fig1():
    c = PDFDiagramCanvas(660, 230)
    
    # Colors
    c_gray_f = (0.95, 0.94, 0.92); c_gray_s = (0.75, 0.70, 0.65)
    c_tan_f = (1.0, 0.97, 0.90); c_tan_s = (0.94, 0.68, 0.31)
    c_peach_f = (1.0, 0.94, 0.88); c_peach_s = (0.92, 0.55, 0.30)
    c_green_f = (0.92, 0.97, 0.92); c_green_s = (0.35, 0.70, 0.35)
    c_darkgray_f = (0.94, 0.94, 0.94); c_darkgray_s = (0.70, 0.70, 0.70)
    c_red_f = (0.99, 0.93, 0.93); c_red_s = (0.85, 0.35, 0.35)
    c_purple_f = (0.95, 0.92, 0.97); c_purple_s = (0.65, 0.45, 0.75)
    c_arrow = (0.45, 0.50, 0.55)

    # Main horizontal sequence (y = 145)
    # 1. Depot Unassigned
    c.card(20, 145, 105, 52, "Unassigned (Depot)", "packaged & sealed", c_gray_f, c_gray_s)
    c.arrow(125, 171, 155, 171, c_arrow)
    c.text(140, 177, "depot signs", font="F2", size=7, fill_rgb=c_arrow, align="center")

    # 2. In-Transit Lease
    c.card(155, 145, 115, 52, "In-Transit Lease", "driver holds write lock", c_tan_f, c_tan_s)
    c.arrow(270, 171, 300, 171, c_arrow)
    c.text(285, 177, "driver presents QR", font="F2", size=7, fill_rgb=c_arrow, align="center")

    # 3. Handover Offered
    c.card(300, 145, 115, 52, "Handover Offered", "awaiting clinic scan", c_peach_f, c_peach_s)
    c.arrow(415, 171, 445, 171, c_arrow)
    c.text(430, 177, "clinic countersigns", font="F2", size=7, fill_rgb=c_arrow, align="center")

    # 4. In-Clinic Lease
    c.card(445, 145, 115, 52, "In-Clinic Lease", "clinic verified & locked", c_green_f, c_green_s)
    c.arrow(560, 171, 580, 171, c_arrow)
    c.text(570, 177, "vials used", font="F2", size=7, fill_rgb=c_arrow, align="center")

    # 5. Administered
    c.card(580, 145, 70, 52, "Completed", "vials used", c_darkgray_f, c_darkgray_s)

    # Branches below
    # Branch 1: Excursion from In-Transit
    c.arrow(212, 145, 212, 95, c_arrow)
    c.text(212, 103, "temp <2 deg C or >8 deg C", font="F2", size=7, fill_rgb=c_arrow, align="center")
    c.card(155, 45, 115, 48, "Excursion Flagged", "quarantined by system", c_red_f, c_red_s)

    # Branch 2: Battery died from Handover Offered
    c.arrow(357, 145, 357, 95, c_arrow)
    c.text(357, 103, "battery died at Step 3", font="F2", size=7, fill_rgb=c_arrow, align="center")
    c.card(300, 45, 115, 48, "Pending Resolution", "settled upon sync", c_purple_f, c_purple_s)

    # Branch 3: Clinic disposal or audit
    c.arrow(502, 145, 502, 95, c_arrow)
    c.text(502, 103, "batch audit", font="F2", size=7, fill_rgb=c_arrow, align="center")
    c.card(445, 45, 115, 48, "Audited & Archived", "verified on dashboard", c_darkgray_f, c_darkgray_s)

    # Subtitle note
    c.text(330, 18, "An unassigned box is never bookable or logged. Exactly one custodian possesses write rights at any second.", font="F2", size=8.5, fill_rgb=(0.4, 0.45, 0.5), align="center")

    c.save_png("fig1_custody_lifecycle.png")


# =========================================================================
# FIGURE 2: How Handshake Becomes a Result (Page 8 style)
# =========================================================================
def generate_fig2():
    c = PDFDiagramCanvas(660, 240)

    c_green_f = (0.92, 0.97, 0.92); c_green_s = (0.35, 0.70, 0.35)
    c_peach_f = (1.0, 0.94, 0.88); c_peach_s = (0.92, 0.55, 0.30)
    c_purple_f = (0.95, 0.92, 0.97); c_purple_s = (0.65, 0.45, 0.75)
    c_red_f = (0.99, 0.93, 0.93); c_red_s = (0.85, 0.35, 0.35)
    c_arrow = (0.45, 0.50, 0.55)

    # Top two inputs (y = 170)
    c.card(70, 170, 230, 52, "Checkpoint 1: Driver Step 2 Offer", "Signed box IDs + temp log + clinic nonce", c_green_f, c_green_s)
    c.card(360, 170, 230, 52, "Checkpoint 2: Clinic Step 3 Receipt", "Countersigned acceptance + timestamp", c_green_f, c_green_s)

    # Arrows to central engine
    c.arrow(185, 170, 260, 138, c_arrow)
    c.arrow(475, 170, 400, 138, c_arrow)

    # Central Evaluation Box (y = 92)
    c.card(110, 92, 440, 46, "The Handshake Validation Engine", "Is nonce fresh (<60s)? Does Ed25519 signature match? Is temp between 2 deg C-8 deg C?", c_purple_f, c_purple_s)

    # Three outcome arrows down
    c.arrow(220, 92, 120, 62, c_arrow)
    c.arrow(330, 92, 330, 62, c_arrow)
    c.arrow(440, 92, 540, 62, c_arrow)

    # 3 Bottom Outcome Cards (y = 12)
    c.card(25, 12, 190, 50, "All Checks Pass", "Confirmed. Clinic assumes lease.", c_green_f, c_green_s)
    c.card(235, 12, 190, 50, "Excursion Detected", "Transferred, but flagged on Admin map.", c_peach_f, c_peach_s)
    c.card(445, 12, 190, 50, "Invalid Sig or Stale Nonce", "Rejected. Whole handshake blocked.", c_red_f, c_red_s)

    c.save_png("fig2_checkpoint_rule.png")


# =========================================================================
# FIGURE 3: From Scan to Confirmed + What If (Page 11 style)
# =========================================================================
def generate_fig3():
    c = PDFDiagramCanvas(660, 315)

    c_teal_f = (0.91, 0.96, 0.97); c_teal_s = (0.30, 0.65, 0.75)
    c_purple_f = (0.95, 0.92, 0.97); c_purple_s = (0.65, 0.45, 0.75)
    c_tan_f = (1.0, 0.97, 0.90); c_tan_s = (0.94, 0.68, 0.31)
    c_arrow = (0.45, 0.50, 0.55)

    # Dashed container 1: On the phone (x=30, y=90, w=285, h=215)
    c.dashed_rect(30, 90, 285, 215, (0.75, 0.78, 0.82))
    c.text(42, 290, "On the phone (the mobile app)", font="F1", size=9, fill_rgb=(0.3, 0.35, 0.4))

    # Inside Phone
    c.card(45, 238, 255, 38, "1. Optical QR Exchange", "camera scan, Ed25519 signature verify", c_teal_f, c_teal_s)
    c.arrow(172, 238, 172, 206, c_arrow)

    c.card(45, 168, 255, 38, "2. Save Signed Receipt", "saved to SQLite; marked 'saved on device'", c_teal_f, c_teal_s)
    c.arrow(172, 168, 172, 136, c_arrow)

    c.card(45, 98, 255, 38, "3. PowerSync Queue", "retries automatically when cellular returns", c_teal_f, c_teal_s)

    # Dashed container 2: On the server (x=345, y=90, w=285, h=215)
    c.dashed_rect(345, 90, 285, 215, (0.75, 0.78, 0.82))
    c.text(357, 290, "On the server (Supabase & Cloud)", font="F1", size=9, fill_rgb=(0.3, 0.35, 0.4))

    # Inside Server
    c.card(360, 238, 255, 38, "4. Server Cryptographic Re-check", "verifies Ed25519 signatures & nonce age", c_purple_f, c_purple_s)
    c.arrow(487, 238, 487, 206, c_arrow)

    c.card(360, 168, 255, 38, "5. Hash Chain Audit", "verifies unbroken link to depot block", c_purple_f, c_purple_s)
    c.arrow(487, 168, 487, 136, c_arrow)

    c.card(360, 98, 255, 38, "6. Commit Custody Ledger", "atomic lease transfer in PostgreSQL", c_purple_f, c_purple_s)

    # Cross arrow from phone queue to server re-check
    c.arrow(300, 117, 360, 257, (0.35, 0.55, 0.75), lw=1.4)
    c.text(328, 192, "syncs when online", font="F2", size=7.5, fill_rgb=(0.35, 0.55, 0.75), align="center")

    # Lower section: What if something goes wrong? (y=10 to 75)
    c.text(330, 68, "What if something goes wrong?", font="F1", size=9.5, fill_rgb=(0.2, 0.25, 0.3), align="center")

    c.card(30, 12, 190, 48, "Driver Battery Dies at Step 3", "Clinic holds Step 2 offer; cloud settles on sync.", c_tan_f, c_tan_s)
    c.card(235, 12, 190, 48, "Phone Clock is Skewed", "Nonces guarantee freshness; cloud clock decides.", c_tan_f, c_tan_s)
    c.card(440, 12, 190, 48, "Driver Edits Offline Log", "Altering logs breaks SHA-256 chain; rejected.", c_tan_f, c_tan_s)

    c.save_png("fig3_sync_and_edge_cases.png")


# =========================================================================
# FIGURE 4: App and Server Architecture Layers (Page 16 style)
# =========================================================================
def generate_fig4():
    c = PDFDiagramCanvas(660, 275)

    c_blue_f = (0.92, 0.95, 0.99); c_blue_s = (0.30, 0.55, 0.85)
    c_teal_f = (0.92, 0.97, 0.95); c_teal_s = (0.25, 0.65, 0.55)
    c_tan_f = (1.0, 0.96, 0.90); c_tan_s = (0.90, 0.65, 0.30)
    c_purple_f = (0.95, 0.92, 0.97); c_purple_s = (0.65, 0.45, 0.75)
    c_slate_f = (0.93, 0.95, 0.98); c_slate_s = (0.45, 0.55, 0.70)
    c_arrow = (0.45, 0.50, 0.55)

    # Dashed container 1: On the phone (x=30, y=15, w=285, h=250)
    c.dashed_rect(30, 15, 285, 250, (0.75, 0.78, 0.82))
    c.text(42, 250, "On the phone (the mobile app)", font="F1", size=9, fill_rgb=(0.3, 0.35, 0.4))

    # Phone Layers
    c.card(45, 204, 255, 36, "Screens (UI)", "Scanner, Carton Inventory, Handshake Screens", c_blue_f, c_blue_s)
    c.arrow(172, 204, 172, 178, c_arrow)

    c.card(45, 142, 255, 36, "State Controllers", "Camera stream, QR generator, user prompts", c_blue_f, c_blue_s)
    c.arrow(172, 142, 172, 116, c_arrow)

    c.card(45, 80, 255, 36, "Protocol & Crypto Engine", "Ed25519 signing, nonce check, CBOR / Base45", c_teal_f, c_teal_s)
    c.arrow(172, 80, 172, 54, c_arrow)

    c.card(45, 18, 255, 36, "Local Database (SQLite & PowerSync)", "Phone's local notebook. Works offline.", c_tan_f, c_tan_s)

    # Dashed container 2: On the server (x=345, y=15, w=285, h=250)
    c.dashed_rect(345, 15, 285, 250, (0.75, 0.78, 0.82))
    c.text(357, 250, "On the server (Supabase & Cloud)", font="F1", size=9, fill_rgb=(0.3, 0.35, 0.4))

    # Server Layers
    c.card(360, 204, 255, 36, "PowerSync Ingestion Service", "Streams SQLite mutations bi-directionally", c_purple_f, c_purple_s)
    c.arrow(487, 204, 487, 178, c_arrow)

    c.card(360, 142, 255, 36, "Identity & Key Registry", "Pre-registered public keys & device roles", c_purple_f, c_purple_s)
    c.arrow(487, 142, 487, 116, c_arrow)

    c.card(360, 80, 255, 36, "Audit & Ledger Engine", "Cryptographic verification & excursion alerts", c_purple_f, c_purple_s)
    c.arrow(487, 80, 487, 54, c_arrow)

    c.card(360, 18, 255, 36, "PostgreSQL Database", "Immutable custody ledgers & event tables", c_slate_f, c_slate_s)

    # Cross connector between phone DB and server sync
    c.arrow(300, 36, 360, 222, (0.35, 0.55, 0.75), lw=1.4)
    c.text(328, 135, "syncs when online", font="F2", size=7.5, fill_rgb=(0.35, 0.55, 0.75), align="center")

    c.save_png("fig4_layers_app_and_server.png")


# =========================================================================
# FIGURE 5: Data Model / Entity Relations (Page 17 style)
# =========================================================================
def generate_fig5():
    c = PDFDiagramCanvas(660, 230)

    c_gray_f = (0.95, 0.95, 0.95); c_gray_s = (0.60, 0.60, 0.60)
    c_green_f = (0.92, 0.97, 0.92); c_green_s = (0.35, 0.70, 0.35)
    c_blue_f = (0.92, 0.95, 0.99); c_blue_s = (0.30, 0.55, 0.85)
    c_tan_f = (1.0, 0.96, 0.90); c_tan_s = (0.90, 0.65, 0.30)
    c_peach_f = (1.0, 0.94, 0.88); c_peach_s = (0.92, 0.55, 0.30)
    c_teal_f = (0.91, 0.96, 0.97); c_teal_s = (0.30, 0.65, 0.75)
    c_purple_f = (0.95, 0.92, 0.97); c_purple_s = (0.65, 0.45, 0.75)
    c_arrow = (0.45, 0.50, 0.55)

    # Top Row Entities (y = 155)
    c.card(20, 155, 110, 48, "Depot", "depot_id, location", c_gray_f, c_gray_s)
    c.arrow(130, 179, 170, 179, c_arrow)
    c.text(150, 185, "dispatches", font="F2", size=7, fill_rgb=c_arrow, align="center")

    c.card(170, 155, 140, 48, "Vaccine Box", "box_uuid, vaccine, safe_window", c_green_f, c_green_s)
    c.arrow(310, 179, 350, 179, c_arrow)
    c.text(330, 185, "governed by", font="F2", size=7, fill_rgb=c_arrow, align="center")

    c.card(350, 155, 140, 48, "Custody Lease", "box_id, holder_key_id, lease_seq", c_blue_f, c_blue_s)
    c.arrow(490, 179, 530, 179, c_arrow)
    c.text(510, 185, "held by", font="F2", size=7, fill_rgb=c_arrow, align="center")

    c.card(530, 155, 110, 48, "Device / Key", "key_id, public_key, role", c_tan_f, c_tan_s)

    # Downward connectors
    # Box -> Temperature Check
    c.arrow(240, 155, 240, 100, c_arrow)
    c.text(240, 127, "logs", font="F2", size=7, fill_rgb=c_arrow, align="center")

    # Lease -> Handshake Record
    c.arrow(420, 155, 420, 100, c_arrow)
    c.text(420, 127, "transfers via", font="F2", size=7, fill_rgb=c_arrow, align="center")

    # Bottom Row Entities (y = 45)
    c.card(170, 45, 140, 48, "Temperature Check", "timestamp, temp_c, is_excursion", c_peach_f, c_peach_s)

    c.card(350, 45, 140, 48, "Handshake Record", "step, nonce, driver_sig, clinic_sig", c_teal_f, c_teal_s)
    c.arrow(490, 69, 530, 69, c_arrow)
    c.text(510, 75, "commits to", font="F2", size=7, fill_rgb=c_arrow, align="center")

    c.card(530, 45, 110, 48, "Immutable Ledger", "ledger_id, block_hash, status", c_purple_f, c_purple_s)

    # Device signs Handshake
    c.arrow(585, 155, 490, 85, c_arrow, dashed=True)
    c.text(555, 115, "signs", font="F2", size=7, fill_rgb=c_arrow, align="center")

    c.text(330, 15, "A vaccine box is the central entity. A box has one active lease, many temperature logs, and an unbroken custody chain.", font="F2", size=8.5, fill_rgb=(0.4, 0.45, 0.5), align="center")

    c.save_png("fig5_data_model_connections.png")


if __name__ == "__main__":
    generate_fig1()
    generate_fig2()
    generate_fig3()
    generate_fig4()
    generate_fig5()
