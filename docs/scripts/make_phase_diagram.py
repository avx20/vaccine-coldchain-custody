import math
import subprocess
import os

class DiagramCanvas:
    def __init__(self, w=760, h=480):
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

    def arrow_down(self, x, y1, y2, stroke_rgb=(0.4, 0.45, 0.5), lw=1.5, head_sz=6):
        sr, sg, sb = stroke_rgb
        self.ops.append(f"{sr:.3f} {sg:.3f} {sb:.3f} RG {lw:.2f} w")
        self.ops.append(f"{x:.2f} {y1:.2f} m {x:.2f} {y2:.2f} l S")
        hx1 = x - head_sz * 0.7
        hx2 = x + head_sz * 0.7
        hy = y2 + head_sz
        self.ops.append(f"{sr:.3f} {sg:.3f} {sb:.3f} rg")
        self.ops.append(f"{x:.2f} {y2:.2f} m {hx1:.2f} {hy:.2f} l {hx2:.2f} {hy:.2f} l f")

    def text(self, x, y, string, font="F1", size=10, fill_rgb=(0,0,0), align="left"):
        fr, fg, fb = fill_rgb
        clean = string.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        char_w = size * 0.52
        if align == "center":
            x = x - (len(string) * char_w) / 2
        elif align == "right":
            x = x - (len(string) * char_w)
        self.ops.append(f"BT /{font} {size} Tf {fr:.3f} {fg:.3f} {fb:.3f} rg {x:.2f} {y:.2f} Td ({clean}) Tj ET")

    def save_png(self, png_path, width_px=1520):
        pdf_path = png_path.replace(".png", ".pdf")
        stream = "\n".join(self.ops).encode("latin1")
        stream_len = len(stream)
        pdf = f"""%PDF-1.4
1 0 obj <</Type /Catalog /Pages 2 0 R>> endobj
2 0 obj <</Type /Pages /Kids [3 0 R] /Count 1>> endobj
3 0 obj <</Type /Page /Parent 2 0 R /MediaBox [0 0 {self.w} {self.h}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R>> endobj
4 0 obj <</Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold>> endobj
5 0 obj <</Type /Font /Subtype /Type1 /BaseFont /Helvetica>> endobj
6 0 obj <</Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique>> endobj
7 0 obj <</Length {stream_len}>>
stream
{stream.decode('latin1')}
endstream
endobj
xref
0 8
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000282 00000 n 
0000000361 00000 n 
0000000434 00000 n 
0000000515 00000 n 
trailer <</Size 8 /Root 1 0 R>>
startxref
{600 + stream_len}
%%EOF"""
        with open(pdf_path, "w") as f:
            f.write(pdf)
        subprocess.run(["sips", "-s", "format", "png", "--resampleWidth", str(width_px), pdf_path, "--out", png_path], capture_output=True, check=True)
        os.remove(pdf_path)
        print(f"Created {png_path} ({os.path.getsize(png_path)} bytes)")


def generate_4phase_flowchart():
    # Width 740, Height 460
    c = DiagramCanvas(740, 460)

    card_w = 680
    card_x = 30
    h_card = 82
    arrow_gap = 22

    # Y coordinates for the 4 phases from top to bottom
    y1 = 360
    y2 = y1 - h_card - arrow_gap
    y3 = y2 - h_card - arrow_gap
    y4 = y3 - h_card - arrow_gap

    # Colors - Light on the eyes pastel palettes
    # Phase 1: Soft Ice Blue
    c_blue_f = (0.92, 0.95, 0.99); c_blue_s = (0.42, 0.65, 0.88)
    # Phase 2: Soft Warm Tan / Amber
    c_tan_f = (1.0, 0.97, 0.90); c_tan_s = (0.92, 0.70, 0.35)
    # Phase 3: Soft Sage Green
    c_green_f = (0.93, 0.97, 0.93); c_green_s = (0.40, 0.72, 0.45)
    # Phase 4: Soft Lavender / Lilac
    c_purp_f = (0.95, 0.92, 0.97); c_purp_s = (0.68, 0.48, 0.76)

    # -------------------------------------------------------------
    # PHASE 1
    # -------------------------------------------------------------
    c.round_rect(card_x, y1, card_w, h_card, 7, c_blue_f, c_blue_s, lw=1.2)
    # Title bar
    c.text(card_x + 18, y1 + 62, "[PHASE 1] Morning at Central Depot", font="F1", size=10.5, fill_rgb=(0.04, 0.28, 0.52))
    c.text(card_x + 235, y1 + 62, "(Online with Internet)", font="F2", size=9.5, fill_rgb=(0.25, 0.45, 0.65))
    # Bullets
    c.text(card_x + 24, y1 + 44, "* Certificate Issuance: Central Authority (CA) issues digital certificates binding phone keys to verified roles.", font="F2", size=8.3, fill_rgb=(0.15, 0.2, 0.25))
    c.text(card_x + 24, y1 + 28, "* Lease Allocation: Depot assigns vaccine Box IDs (UUIDv4) and initializes Custody Lease to Driver.", font="F2", size=8.3, fill_rgb=(0.15, 0.2, 0.25))
    c.text(card_x + 24, y1 + 12, "* Initial State Sync: PowerSync synchronizes public key registries and ledger state to Driver's on-phone SQLite.", font="F2", size=8.3, fill_rgb=(0.15, 0.2, 0.25))

    # Arrow 1 -> 2
    c.arrow_down(card_x + card_w/2, y1, y2 + h_card, stroke_rgb=(0.45, 0.55, 0.65))

    # -------------------------------------------------------------
    # PHASE 2
    # -------------------------------------------------------------
    c.round_rect(card_x, y2, card_w, h_card, 7, c_tan_f, c_tan_s, lw=1.2)
    c.text(card_x + 18, y2 + 62, "[PHASE 2] Transit in Network Dead Zone", font="F1", size=10.5, fill_rgb=(0.45, 0.28, 0.05))
    c.text(card_x + 258, y2 + 62, "(Zero Internet / Offline Native)", font="F2", size=9.5, fill_rgb=(0.55, 0.40, 0.15))
    c.text(card_x + 24, y2 + 44, "* Sole Write Authority: Driver holds exclusive single-writer lease to log observations for assigned cartons.", font="F2", size=8.3, fill_rgb=(0.2, 0.18, 0.15))
    c.text(card_x + 24, y2 + 28, "* Temperature Checkpoints: Driver periodically logs readings using calibrated thermometer simulator.", font="F2", size=8.3, fill_rgb=(0.2, 0.18, 0.15))
    c.text(card_x + 24, y2 + 12, "* Thermal Safety Rule (2-8 deg C): Safe readings committed to hash chain; excursions trigger red on-device alarm!", font="F2", size=8.3, fill_rgb=(0.2, 0.18, 0.15))

    # Arrow 2 -> 3
    c.arrow_down(card_x + card_w/2, y2, y3 + h_card, stroke_rgb=(0.45, 0.55, 0.65))

    # -------------------------------------------------------------
    # PHASE 3
    # -------------------------------------------------------------
    c.round_rect(card_x, y3, card_w, h_card, 7, c_green_f, c_green_s, lw=1.2)
    c.text(card_x + 18, y3 + 62, "[PHASE 3] Physical Handover at Remote Clinic", font="F1", size=10.5, fill_rgb=(0.10, 0.38, 0.15))
    c.text(card_x + 295, y3 + 62, "(Air-Gapped Optical QR Handshake)", font="F2", size=9.5, fill_rgb=(0.22, 0.50, 0.25))
    c.text(card_x + 24, y3 + 44, "* Step 1 (Challenge): Clinic displays QR with fresh random Nonce (N_R: 16-byte single-use). Driver scans to bind session.", font="F2", size=8.3, fill_rgb=(0.15, 0.22, 0.15))
    c.text(card_x + 24, y3 + 28, "* Step 2 (Signed Offer): Driver displays QR bundling Box IDs + Temp + N_R (Ed25519 signed). Clinic scans & verifies.", font="F2", size=8.3, fill_rgb=(0.15, 0.22, 0.15))
    c.text(card_x + 24, y3 + 12, "* Step 3 (Receipt): Clinic displays countersigned receipt QR. Driver scans, confirms acceptance, and releases lease.", font="F2", size=8.3, fill_rgb=(0.15, 0.22, 0.15))

    # Arrow 3 -> 4
    c.arrow_down(card_x + card_w/2, y3, y4 + h_card, stroke_rgb=(0.45, 0.55, 0.65))

    # -------------------------------------------------------------
    # PHASE 4
    # -------------------------------------------------------------
    c.round_rect(card_x, y4, card_w, h_card, 7, c_purp_f, c_purp_s, lw=1.2)
    c.text(card_x + 18, y4 + 62, "[PHASE 4] Return to City Coverage", font="F1", size=10.5, fill_rgb=(0.35, 0.18, 0.45))
    c.text(card_x + 225, y4 + 62, "(Cloud Reconnection & Reconciliation)", font="F2", size=9.5, fill_rgb=(0.45, 0.30, 0.55))
    c.text(card_x + 24, y4 + 44, "* Background Upload: Both phones automatically upload local SQLite ledgers to Supabase via PowerSync.", font="F2", size=8.3, fill_rgb=(0.2, 0.15, 0.22))
    c.text(card_x + 24, y4 + 28, "* Cryptographic Audit: PostgreSQL validates Ed25519 signature chains and unbroken ledger hash continuity.", font="F2", size=8.3, fill_rgb=(0.2, 0.15, 0.22))
    c.text(card_x + 24, y4 + 12, "* Fraud / Fork Detection: Driver signing two transfers for the same box while offline is flagged as immediate Dispute!", font="F2", size=8.3, fill_rgb=(0.2, 0.15, 0.22))

    c.save_png("scpd_4phase_flowchart.png", width_px=1520)

if __name__ == "__main__":
    generate_4phase_flowchart()
