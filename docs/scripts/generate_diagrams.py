import math
import subprocess
import os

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

    def card(self, x, y, w, h, title, subtitle="", fill_rgb=(0.95,0.95,0.95), stroke_rgb=(0.7,0.7,0.7), r=6, t_size=10.5, s_size=8.5):
        self.round_rect(x, y, w, h, r, fill_rgb, stroke_rgb)
        if subtitle:
            self.text(x + w/2, y + h/2 + 4, title, font="F1", size=t_size, fill_rgb=(0.15, 0.2, 0.25), align="center")
            self.text(x + w/2, y + h/2 - 10, subtitle, font="F2", size=s_size, fill_rgb=(0.35, 0.4, 0.45), align="center")
        else:
            self.text(x + w/2, y + h/2 - 4, title, font="F1", size=t_size, fill_rgb=(0.15, 0.2, 0.25), align="center")

    def render_png(self, pdf_path, png_path, width_px=1400):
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
        print(f"Rendered {png_path} ({os.path.getsize(png_path)} bytes)")

print("PDFDiagramCanvas ready")
