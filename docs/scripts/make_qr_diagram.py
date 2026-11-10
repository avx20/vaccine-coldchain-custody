import math
import subprocess
import os

class QRDiagramCanvas:
    def __init__(self, w=760, h=560):
        self.w = w
        self.h = h
        self.ops = []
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

    def arrow(self, x1, y1, x2, y2, stroke_rgb, lw=1.5, head_sz=7, dashed=False):
        sr, sg, sb = stroke_rgb
        if dashed:
            self.ops.append(f"{sr:.3f} {sg:.3f} {sb:.3f} RG {lw:.2f} w [4 3] 0 d")
        else:
            self.ops.append(f"{sr:.3f} {sg:.3f} {sb:.3f} RG {lw:.2f} w")
        self.ops.append(f"{x1:.2f} {y1:.2f} m {x2:.2f} {y2:.2f} l S")
        if dashed:
            self.ops.append("[] 0 d")

        angle = math.atan2(y2 - y1, x2 - x1)
        a1 = angle + math.pi * 5 / 6
        a2 = angle - math.pi * 5 / 6
        hx1 = x2 + head_sz * math.cos(a1)
        hy1 = y2 + head_sz * math.sin(a1)
        hx2 = x2 + head_sz * math.cos(a2)
        hy2 = y2 + head_sz * math.sin(a2)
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

    def badge(self, x, y, text, bg=(0.043, 0.31, 0.54), fg=(1,1,1)):
        bw = len(text) * 5.8 + 14
        self.round_rect(x, y, bw, 18, 9, bg, bg)
        self.text(x + bw/2, y + 4.5, text, font="F1", size=8.5, fill_rgb=fg, align="center")

    def save_png(self, png_path, width_px=1520):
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


def generate_qr_handshake_diagram():
    c = QRDiagramCanvas(760, 560)

    # 1. Title Banner
    c.text(380, 528, "The 3-Step Optical QR Handshake Flow", font="F1", size=17, fill_rgb=(0.043, 0.31, 0.54), align="center")
    c.text(380, 508, "How custody transfers offline in a network dead zone using only smartphone cameras and screens", font="F2", size=9.5, fill_rgb=(0.4, 0.45, 0.5), align="center")

    # Column Containers (Left = Clinic, Right = Driver)
    # Left container: Clinic Nurse (Receiver)
    c.dashed_rect(35, 115, 330, 375, (0.7, 0.78, 0.88), lw=1.2)
    c.round_rect(45, 452, 310, 30, 6, (0.91, 0.94, 0.99), (0.3, 0.5, 0.8))
    c.text(200, 461, "CLINIC NURSE  (Receiver)", font="F1", size=11, fill_rgb=(0.06, 0.25, 0.5), align="center")

    # Right container: Delivery Driver (Sender)
    c.dashed_rect(395, 115, 330, 375, (0.7, 0.82, 0.7), lw=1.2)
    c.round_rect(405, 452, 310, 30, 6, (0.92, 0.97, 0.92), (0.28, 0.65, 0.35))
    c.text(560, 461, "DELIVERY DRIVER  (Sender)", font="F1", size=11, fill_rgb=(0.1, 0.38, 0.15), align="center")

    # =========================================================================
    # STEP 1: The Challenge (y = 350 to 425)
    # =========================================================================
    # Clinic displays QR 1
    c.badge(45, 412, "STEP 1: The Challenge Nonce", bg=(0.12, 0.35, 0.62))
    c.round_rect(45, 345, 250, 60, 6, (0.95, 0.97, 1.0), (0.65, 0.78, 0.92))
    c.text(170, 385, "1. Generates 60s random number (Nonce)", font="F1", size=8.5, fill_rgb=(0.1, 0.2, 0.3), align="center")
    c.text(170, 368, "2. Displays QR Code 1 on screen", font="F1", size=8.5, fill_rgb=(0.1, 0.2, 0.3), align="center")
    c.text(170, 353, "Stops replay of old screenshots from past days", font="F2", size=7.5, fill_rgb=(0.4, 0.45, 0.5), align="center")

    # Arrow from Clinic QR 1 across to Driver Camera
    c.arrow(295, 375, 415, 375, (0.12, 0.35, 0.62), lw=1.6)
    c.text(355, 383, "Driver scans QR 1", font="F1", size=8, fill_rgb=(0.12, 0.35, 0.62), align="center")

    # Driver receives
    c.round_rect(415, 348, 290, 54, 6, (0.94, 0.97, 0.94), (0.6, 0.78, 0.6))
    c.text(560, 380, "Driver phone reads fresh Nonce", font="F1", size=9, fill_rgb=(0.1, 0.3, 0.1), align="center")
    c.text(560, 362, "Confirms handover is live right now", font="F2", size=8, fill_rgb=(0.3, 0.45, 0.3), align="center")

    # =========================================================================
    # STEP 2: The Signed Offer (y = 240 to 320)
    # =========================================================================
    # Driver bundles & displays QR 2
    c.badge(405, 307, "STEP 2: The Signed Transfer Offer", bg=(0.15, 0.5, 0.25))
    c.round_rect(415, 238, 295, 62, 6, (0.94, 0.98, 0.94), (0.45, 0.75, 0.5))
    c.text(562, 282, "1. Bundles: Box IDs + Latest Temp + Nonce", font="F1", size=8.5, fill_rgb=(0.1, 0.3, 0.1), align="center")
    c.text(562, 265, "2. Signs with Driver Private Key (Ed25519)", font="F1", size=8.5, fill_rgb=(0.1, 0.3, 0.1), align="center")
    c.text(562, 248, "3. Displays QR Code 2 on screen", font="F1", size=8.5, fill_rgb=(0.1, 0.3, 0.1), align="center")

    # Arrow from Driver QR 2 back to Clinic Camera
    c.arrow(415, 269, 295, 269, (0.15, 0.5, 0.25), lw=1.6)
    c.text(355, 277, "Clinic scans QR 2", font="F1", size=8, fill_rgb=(0.15, 0.5, 0.25), align="center")

    # Clinic receives & verifies
    c.round_rect(45, 238, 250, 62, 6, (0.95, 0.97, 1.0), (0.65, 0.78, 0.92))
    c.text(170, 282, "Clinic phone checks signature & temp", font="F1", size=8.5, fill_rgb=(0.1, 0.2, 0.3), align="center")
    c.text(170, 265, "Is temp 2C to 8C? Signature valid?", font="F2", size=8, fill_rgb=(0.3, 0.4, 0.5), align="center")
    c.text(170, 248, "Pre-commits ownership locally in SQLite", font="F1", size=7.5, fill_rgb=(0.1, 0.35, 0.15), align="center")

    # =========================================================================
    # STEP 3: The Signed Receipt (y = 130 to 215)
    # =========================================================================
    # Clinic countersigns & displays QR 3
    c.badge(45, 202, "STEP 3: The Countersigned Receipt", bg=(0.55, 0.28, 0.65))
    c.round_rect(45, 132, 250, 63, 6, (0.97, 0.95, 0.99), (0.75, 0.65, 0.85))
    c.text(170, 176, "1. Signs over Driver offer (Countersignature)", font="F1", size=8.5, fill_rgb=(0.2, 0.1, 0.3), align="center")
    c.text(170, 159, "2. Displays QR Code 3 on screen", font="F1", size=8.5, fill_rgb=(0.2, 0.1, 0.3), align="center")
    c.text(170, 142, "Clinic officially takes custody lease", font="F1", size=8, fill_rgb=(0.15, 0.35, 0.15), align="center")

    # Arrow from Clinic QR 3 across to Driver Camera
    c.arrow(295, 163, 415, 163, (0.55, 0.28, 0.65), lw=1.6)
    c.text(355, 171, "Driver scans QR 3", font="F1", size=8, fill_rgb=(0.55, 0.28, 0.65), align="center")

    # Driver completes
    c.round_rect(415, 134, 290, 59, 6, (0.94, 0.98, 0.94), (0.45, 0.75, 0.5))
    c.text(560, 172, "Driver receives unforgeable receipt", font="F1", size=8.5, fill_rgb=(0.1, 0.3, 0.1), align="center")
    c.text(560, 155, "Driver safely releases write lease", font="F1", size=8.5, fill_rgb=(0.1, 0.3, 0.1), align="center")
    c.text(560, 140, "STATUS: Handover 100% Complete!", font="F1", size=8, fill_rgb=(0.1, 0.5, 0.2), align="center")

    # =========================================================================
    # LOWER SUMMARY BANNER: WHAT IF SOMETHING GOES WRONG?
    # =========================================================================
    c.round_rect(35, 15, 690, 85, 8, (0.98, 0.98, 0.98), (0.8, 0.83, 0.88), lw=1.0)
    c.text(380, 84, "Why this 3-step handshake prevents fraud and handles edge cases:", font="F1", size=9.5, fill_rgb=(0.15, 0.2, 0.25), align="center")

    # 3 Sub-Cards side by side
    # Card 1: Replay protection
    c.round_rect(45, 23, 215, 50, 5, (0.94, 0.96, 0.99), (0.6, 0.75, 0.9))
    c.text(152, 57, "No Screenshot Replays", font="F1", size=8.5, fill_rgb=(0.1, 0.25, 0.45), align="center")
    c.text(152, 43, "Step 1 Nonce expires in 60s.", font="F2", size=7.5, fill_rgb=(0.3, 0.35, 0.4), align="center")
    c.text(152, 31, "Screenshots from yesterday fail.", font="F2", size=7.5, fill_rgb=(0.3, 0.35, 0.4), align="center")

    # Card 2: Tamper proof
    c.round_rect(272, 23, 215, 50, 5, (0.93, 0.97, 0.93), (0.5, 0.75, 0.5))
    c.text(379, 57, "No Forged Handshakes", font="F1", size=8.5, fill_rgb=(0.1, 0.35, 0.15), align="center")
    c.text(379, 43, "Step 2 is signed by Driver key.", font="F2", size=7.5, fill_rgb=(0.3, 0.35, 0.4), align="center")
    c.text(379, 31, "Temperature cannot be altered.", font="F2", size=7.5, fill_rgb=(0.3, 0.35, 0.4), align="center")

    # Card 3: Two Generals / Battery dead
    c.round_rect(500, 23, 215, 50, 5, (1.0, 0.96, 0.92), (0.9, 0.65, 0.35))
    c.text(607, 57, "Driver Battery Dies at Step 3?", font="F1", size=8.5, fill_rgb=(0.45, 0.25, 0.05), align="center")
    c.text(607, 43, "Clinic holds Step 2 signed offer.", font="F2", size=7.5, fill_rgb=(0.3, 0.35, 0.4), align="center")
    c.text(607, 31, "Cloud automatically settles upon sync.", font="F2", size=7.5, fill_rgb=(0.3, 0.35, 0.4), align="center")

    c.save_png("qr_handshake_flowchart.png", width_px=1520)

if __name__ == "__main__":
    generate_qr_handshake_diagram()
