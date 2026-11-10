import zipfile
import xml.etree.ElementTree as ET
import os

def xml_esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;").replace("'", "&apos;")

template_docx = "Final_Year_Project_Proposal_Abdurrahman.docx"
output_docx = "Vaccine_Cold_Chain_Custody_Plan.docx"

figures_map = [
    ("fig1_custody_lifecycle.png", "fig1.png", "rIdFig1", 5760000, 2007000, "Figure 1: The life of a vaccine carton, from depot dispatch to clinic handover"),
    ("fig2_checkpoint_rule.png", "fig2.png", "rIdFig2", 5760000, 2095000, "Figure 2: How the two handshake steps become a verified custody result"),
    ("fig3_sync_and_edge_cases.png", "fig3.png", "rIdFig3", 5760000, 2750000, "Figure 3: From scan to confirmed, and what happens when things go wrong"),
    ("fig4_layers_app_and_server.png", "fig4.png", "rIdFig4", 5760000, 2400000, "Figure 4: The layers of the mobile app and cloud server"),
    ("fig5_data_model_connections.png", "fig5.png", "rIdFig5", 5760000, 2007000, "Figure 5: The main things we store and how they connect"),
]

def make_drawing_xml(r_id, cx, cy, caption):
    return f"""<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="140" w:after="80"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="{cx}" cy="{cy}"/><wp:docPr id="10{r_id[-1]}" name="{caption}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="{caption}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="{r_id}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p><w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="160"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:i/><w:sz w:val="18"/><w:color w:val="555555"/></w:rPr><w:t>{xml_esc(caption)}</w:t></w:r></w:p>"""

def p_title(title, subtitle, info):
    return f"""<w:p><w:pPr><w:spacing w:before="0" w:after="60"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:b/><w:sz w:val="42"/><w:color w:val="0B4F8A"/></w:rPr><w:t>{xml_esc(title)}</w:t></w:r></w:p><w:p><w:pPr><w:spacing w:before="0" w:after="80"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:b/><w:sz w:val="26"/><w:color w:val="1B365D"/></w:rPr><w:t>{xml_esc(subtitle)}</w:t></w:r></w:p><w:p><w:pPr><w:spacing w:before="0" w:after="140"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="19"/><w:color w:val="444444"/></w:rPr><w:t>{xml_esc(info)}</w:t></w:r></w:p>"""

def p_h1(text):
    return f"""<w:p><w:pPr><w:spacing w:before="260" w:after="100"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:b/><w:sz w:val="28"/><w:color w:val="0B4F8A"/></w:rPr><w:t>{xml_esc(text)}</w:t></w:r></w:p>"""

def p_h2(text):
    return f"""<w:p><w:pPr><w:spacing w:before="180" w:after="80"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:b/><w:sz w:val="22"/><w:color w:val="1B365D"/></w:rPr><w:t>{xml_esc(text)}</w:t></w:r></w:p>"""

def p_body(text):
    return f"""<w:p><w:pPr><w:spacing w:before="0" w:after="100"/><w:line w:line="260" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="20"/><w:color w:val="222222"/></w:rPr><w:t>{xml_esc(text)}</w:t></w:r></w:p>"""

def p_bullet(bold_prefix, rest_text):
    return f"""<w:p><w:pPr><w:pStyle w:val="ListBullet"/><w:spacing w:before="20" w:after="60"/><w:ind w:left="360" w:hanging="240"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:b/><w:sz w:val="20"/><w:color w:val="1B365D"/></w:rPr><w:t>{xml_esc(bold_prefix)} </w:t></w:r><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="20"/><w:color w:val="333333"/></w:rPr><w:t>{xml_esc(rest_text)}</w:t></w:r></w:p>"""

def p_callout(title, bullets):
    inner = f"""<w:p><w:pPr><w:spacing w:before="40" w:after="60"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:b/><w:sz w:val="21"/><w:color w:val="0B4F8A"/></w:rPr><w:t>{xml_esc(title)}</w:t></w:r></w:p>"""
    for b in bullets:
        inner += f"""<w:p><w:pPr><w:spacing w:before="20" w:after="40"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="19"/><w:color w:val="222222"/></w:rPr><w:t>• {xml_esc(b)}</w:t></w:r></w:p>"""
    
    return f"""<w:tbl><w:tblPr><w:tblW w:w="9600" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="12" w:space="0" w:color="0B4F8A"/><w:left w:val="single" w:sz="12" w:space="0" w:color="0B4F8A"/><w:bottom w:val="single" w:sz="12" w:space="0" w:color="0B4F8A"/><w:right w:val="single" w:sz="12" w:space="0" w:color="0B4F8A"/></w:tblBorders><w:tblCellMar><w:top w:w="120" w:type="dxa"/><w:left w:w="180" w:type="dxa"/><w:bottom w:w="120" w:type="dxa"/><w:right w:w="180" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tr><w:tc><w:tcPr><w:tcW w:w="9600" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="F0F6FC"/></w:tcPr>{inner}</w:tc></w:tr></w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="100"/></w:pPr></w:p>"""

def make_table(headers, rows, widths, bold_col0=True):
    total_w = sum(widths)
    # Header row
    hdr_xml = "<w:tr><w:trPr><w:tblHeader/></w:trPr>"
    for idx, h in enumerate(headers):
        hdr_xml += f"""<w:tc><w:tcPr><w:tcW w:w="{widths[idx]}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="EBF3FB"/><w:tcMar><w:top w:w="100" w:type="dxa"/><w:bottom w:w="100" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar></w:tcPr><w:p><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:b/><w:sz w:val="19"/><w:color w:val="0B3A68"/></w:rPr><w:t>{xml_esc(h)}</w:t></w:r></w:p></w:tc>"""
    hdr_xml += "</w:tr>"
    
    rows_xml = ""
    for r in rows:
        row_str = "<w:tr>"
        for idx, val in enumerate(r):
            is_bold = (idx == 0 and bold_col0)
            b_tag = "<w:b/>" if is_bold else ""
            c_tag = "0B2E59" if is_bold else "333333"
            row_str += f"""<w:tc><w:tcPr><w:tcW w:w="{widths[idx]}" w:type="dxa"/><w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar></w:tcPr><w:p><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>{b_tag}<w:sz w:val="18"/><w:color w:val="{c_tag}"/></w:rPr><w:t>{xml_esc(val)}</w:t></w:r></w:p></w:tc>"""
        row_str += "</w:tr>"
        rows_xml += row_str
        
    return f"""<w:tbl><w:tblPr><w:tblW w:w="{total_w}" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="6" w:space="0" w:color="D8E2EC"/><w:left w:val="single" w:sz="6" w:space="0" w:color="D8E2EC"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="D8E2EC"/><w:right w:val="single" w:sz="6" w:space="0" w:color="D8E2EC"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/></w:tblBorders></w:tblPr>{hdr_xml}{rows_xml}</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr></w:p>"""

def build_docx():
    el = []
    
    # Title Block
    el.append(p_title(
        "Vaccine Cold-Chain Custody App",
        "Part 1: decisions and design plan",
        "COMP3025 Final Year Project in Computer Science. This plan records the decisions the system is built on. Each section covers one core requirement: what it asks, what we decided, and why."
    ))

    # Callout
    el.append(p_callout(
        "How to read this plan",
        [
            "Every decision comes with its reason: what it does, or what it prevents.",
            "Must-have items are built in the core protocol. Nice-to-have items are built only if time allows. Future work is described in the report but not built.",
            "Technical words are explained in the glossary below."
        ]
    ))

    # The Project in One Minute
    el.append(p_h1("The project in one minute"))
    el.append(p_body(
        "Vaccines are delicate biological medicines that spoil if they get too warm (above 8 deg C) or accidentally freeze (below 2 deg C). Delivery trucks transport cartons into remote rural clinics through dense network dead zones where there is zero cellular internet signal."
    ))
    el.append(p_body(
        "Today, doctors and nurses in those clinics have no way to verify who held the carton previously, or whether the temperature remained safe along the road. We are building an offline-first mobile app for three kinds of people:"
    ))
    el.append(p_bullet("• Driver:", "transports physical cartons in a refrigerated vehicle, logs periodic temperature readings offline, and presents the transfer QR code on delivery."))
    el.append(p_bullet("• Clinic (Nurse / Receiver):", "works at the remote clinic, shows a fresh challenge QR, audits the driver's temperature history, signs the digital receipt, and assumes custody."))
    el.append(p_bullet("• Admin (Health HQ):", "monitors live carton statuses, audits all cryptographic signatures upon cloud reconnect, and flags spoiled or disputed batches."))
    el.append(p_bullet("• (+1 Testing Tool: Virtual Browser Peer):", "uses a Mac webcam and screen to act as a second smartphone, allowing automated two-device testing without needing two physical phones."))
    el.append(p_body(
        "The journey of one carton: the depot packages the box and signs the initial lease, the driver transports it through network dead zones while logging temperatures offline, the driver and clinic execute a 3-step optical QR handshake, phones sync to the cloud when cellular returns, and the server audits all signatures and ledger records."
    ))

    # Glossary
    el.append(p_h1("Glossary"))
    glossary = [
        ["Backend / server", "The shared computer online that stores everything and makes the final decisions. All phones talk to it. Ours is Supabase."],
        ["Database", "The organised storage on the server that holds cartons, lease records, signatures and logs."],
        ["Online / offline", "Online means the phone has internet. Offline means it does not, for example in a deep jungle or rural clinic with no cellular signal."],
        ["Sync", "When the phone gets internet back, it sends what it saved to the server and receives updates. This is called syncing."],
        ["QR code", "The square barcode you scan with the camera. Ours carries a signed challenge-response payload packed with Base45."],
        ["Single-writer lease", "A digital rule that only the person currently holding the physical vaccine carton has the right to log events for it, like holding an exclusive physical clipboard."],
        ["Digital signature", "An unforgeable mathematical stamp (Ed25519) that proves a message came from a particular phone and was not altered on the way. Anyone can check it, but only the owner can sign."],
        ["Challenge nonce", "A fresh, unpredictable random number generated by the receiver that expires after 60 seconds. Prevents replay attacks (old QR screenshots cannot be reused)."],
        ["Hash chain", "A sequence of records where each log entry includes the digital fingerprint of the previous one. Like a wax seal on numbered envelopes; altering an old entry breaks every subsequent link."],
        ["PowerSync & SQLite", "The phone's local notebook (SQLite) and the background postman (PowerSync) that queues records and pushes them to Supabase when internet returns."],
        ["Excursion", "When a vaccine's temperature strays outside safe boundaries (below +2 deg C or above +8 deg C)."],
        ["Two Generals' Problem", "A classic computing puzzle where two parties cannot be 100% sure the last message arrived over an unreliable channel (e.g. if the driver's phone battery dies right after showing their QR)."]
    ]
    el.append(make_table(["Word", "What it means here"], glossary, [2400, 7200]))

    # Key settings
    el.append(p_h1("Key settings"))
    el.append(p_body("The fixed values the design depends on:"))
    key_settings = [
        ["Architecture", "Clean Architecture / MVVM with offline-first repositories"],
        ["Cryptography", "Ed25519 (asymmetric signing), SHA-256 (hash chaining)"],
        ["Serialization", "CBOR (RFC 8949 binary format) + Base45 (RFC 9285 QR-safe encoding)"],
        ["QR payload limit", "Under 350 alphanumeric characters (fits Version 10 QR code)"],
        ["Safe temperature window", "+2.0 deg C to +8.0 deg C (WHO PQS cold-chain standard)"],
        ["Logging interval", "Simulated periodic readings every 15-30 minutes"],
        ["Challenge nonce expiry", "60 seconds (must scan and sign within 1 minute)"],
        ["Offline record retention", "Accepted automatically for 7 days after the event"],
        ["Cloud backend", "Supabase (PostgreSQL) + PowerSync bi-directional sync engine"],
        ["Testing harness", "Virtual Browser Peer (Mac screen + webcam acting as second phone)"]
    ]
    el.append(make_table(["Setting", "Value"], key_settings, [2800, 6800]))

    # Everything at a glance
    el.append(p_h1("Everything at a glance"))
    glance = [
        ["R1 Custody Lease", "Exclusive single-writer lease per carton. Only the current verified holder writes logs; eliminates CRDT merge conflicts completely."],
        ["R2 In-Transit Logging", "Driver logs periodic temperature checks into a local hash chain. Any offline tampering breaks the chain."],
        ["R3 Optical QR Handshake", "3-step optical handshake (Challenge -> Signed Offer -> Countersigned Receipt) via camera. No Bluetooth or NFC pairing failures."],
        ["R4 Offline Sync", "Phones save signed records in SQLite and upload automatically when online. Server idempotency guarantees no duplicate entries."],
        ["R5 Dispute & Battery Recovery", "Driver's Step 2 signature is an immutable commitment. If driver phone dies, clinic's receipt forces cloud settlement."],
        ["R6 Cryptographic Keys", "Pre-distributed Ed25519 public keys identified by compact 8-byte KeyIDs, avoiding bloated X.509 certificates."]
    ]
    el.append(make_table(["Part", "Decision in one line"], glance, [2500, 7100]))

    # 1. Custody and Lease Workflow (R1)
    el.append(p_h1("1. Custody and lease workflow (R1)"))
    el.append(p_body(
        "What the brief asks: can custody be shared or split between two drivers, or edited after transfer? The brief also asks how we track physical items offline without merge conflicts. The answer given is no: an exclusive single-writer lease governs every carton."
    ))
    el.append(p_h2("Decisions"))
    el.append(p_body(
        "A vaccine carton moves through clear stages, called statuses. Only the verified holder possesses the active lease and the right to log events."
    ))
    el.append(make_drawing_xml("rIdFig1", 5760000, 2007000, "Figure 1: The life of a vaccine carton, from depot dispatch to clinic handover"))
    decisions_r1 = [
        ["Single-writer lease per carton", "Only the verified person holding the physical carton has the right to sign logs for it.", "Physical cartons cannot be in two places at once. Eliminates CRDT merge conflicts entirely."],
        ["Depot initializes lease", "The central warehouse signs the genesis block before dispatch.", "Establishes the initial root of trust on the carton before leaving the depot."],
        ["Immediate lease locking on offer", "Presenting the Step 2 QR temporarily locks the driver's lease.", "Prevents the driver from offering the same carton to two clinics simultaneously."],
        ["Excursions do not break custody", "If spoiled, custody transfer still completes but is flagged.", "Ensures spoiled vials are safely quarantined rather than abandoned in logistical limbo."],
        ["Vials administered / retired", "Once vials are used at the clinic, the lease is retired permanently.", "Prevents accidental or malicious replay of old carton IDs."],
        ["Reconciliation on sync", "The invariant holds after cloud sync. The cloud reconciles any incomplete offline handshake.", "Guarantees absolute consistency across distributed mobile ledgers."]
    ]
    el.append(make_table(["Decision", "What it means", "Why"], decisions_r1, [2400, 3600, 3600]))

    # 2. Optical QR Handshake (R2 & R3)
    el.append(p_h1("2. The 3-way optical QR handshake (R2 & R3)"))
    el.append(p_body(
        "What the brief asks: marking custody transfer must be quick in a remote rural clinic with zero cellular signal and hard to cheat. The design must explain how we stop someone replaying old QR codes or denying a handover, and must work reliably across varied phones."
    ))
    el.append(p_callout(
        "The design in one sentence",
        ["The clinic displays a fresh challenge QR that changes every 60 seconds; the driver scans it and shows a signed offer QR with carton IDs and temperatures; and the clinic scans that and displays a countersigned digital receipt QR."]
    ))
    el.append(p_h2("Why these choices"))
    el.append(p_body(
        "Bluetooth (BLE) requires pairing PINs, permissions, and frequently fails across mixed iOS and Android chipsets. NFC has tiny antenna coils that cannot penetrate thick insulated cool-boxes. Optical QR codes require zero wireless pairing, work instantly on any camera, and give clear visual feedback to healthcare workers."
    ))
    blocks_r2 = [
        ["Step 1: Challenge Nonce (Clinic)", "Clinic generates a fresh 16-byte random number valid for 60 seconds and displays QR 1.", "Screenshot replay attacks from previous days or unauthorized locations."],
        ["Step 2: Signed Offer (Driver)", "Driver bundles carton UUIDs, latest temperature, and the nonce, signs with Ed25519, and shows QR 2.", "Forged handovers and unauthorized transfers."],
        ["Step 3: Signed Receipt (Clinic)", "Clinic scans QR 2, verifies the signature, countersigns over the offer, and displays QR 3.", "Driver claiming the clinic refused or never accepted the box."],
        ["CBOR & Base45 Encoding", "Packs binary cryptographic signatures and UUIDs into compact alphanumeric QR characters.", "Bloated QR codes that smartphone cameras fail to focus on in low light."],
        ["Sound & Haptic Feedback", "Phone vibrates and beeps with a high-pitched chime upon successful camera decode.", "User confusion and repeated unnecessary scans in noisy or bright outdoor environments."]
    ]
    el.append(make_table(["Building block", "What it does", "What it stops"], blocks_r2, [2400, 3800, 3400]))
    el.append(make_drawing_xml("rIdFig2", 5760000, 2095000, "Figure 2: How the two handshake steps become a verified custody result"))
    el.append(p_h2("The handshake rules"))
    el.append(p_bullet("• All checks pass:", "Both signatures match, the nonce is fresh (<60s), and temperatures are safe (2 deg C to 8 deg C). Custody transfers immediately to the clinic."))
    el.append(p_bullet("• Excursion detected:", "Temperature is outside 2-8 deg C. The transfer completes so the clinic can inspect the batch, but the app flags it as Quarantined and alerts the admin upon sync."))
    el.append(p_bullet("• Invalid signature or stale nonce:", "Handshake is rejected instantly. No lease changes occur."))
    el.append(p_bullet("• Battery death at Step 3 (Two Generals):", "Step 2 already holds the driver's permanent, unforgeable signed promise to transfer. The clinic has already scanned it. If the driver's phone dies before scanning QR 3, the clinic still holds full mathematical proof. When phones sync to the cloud, the server automatically settles the transfer without human intervention."))

    # 3. Online and Offline Sync (R4 & R5)
    el.append(p_h1("3. Online and offline sync (R4 & R5)"))
    el.append(p_body(
        "What the brief asks: a driver and clinic with no connection can execute handovers offline and sync later. The design must specify what is stored on the device, how offline records are stopped from being altered or replayed, and how the user knows what has synced."
    ))
    el.append(p_h2("What the phone keeps"))
    el.append(p_bullet("• User session:", "The user's login session and assigned role (Driver, Clinic, or Admin)."))
    el.append(p_bullet("• Carton inventory:", "The active vaccine carton IDs and their temperature thresholds (+2 deg C to +8 deg C)."))
    el.append(p_bullet("• Public keys:", "The pre-shared public keys (KeyIDs) of authorized clinics and drivers."))
    el.append(p_bullet("• Private key:", "The device's own private signing key (kept securely in Android KeyStore / iOS Keychain)."))
    el.append(p_h2("How the user knows what has synced"))
    el.append(p_bullet("• Saved on device:", "The phone holds the signed transfer in SQLite, but has not uploaded it yet."))
    el.append(p_bullet("• Uploaded:", "The server has received the record and placed it into the audit queue."))
    el.append(p_bullet("• Confirmed (or Flagged):", "The server has verified the cryptographic signatures and committed the transfer to the immutable ledger."))
    el.append(make_drawing_xml("rIdFig3", 5760000, 2750000, "Figure 3: From scan to confirmed, and what happens when things go wrong"))
    threats_sync = [
        ["Editing a saved offline record", "Every record is signed with Ed25519 and chained with SHA-256. The server re-checks all signatures; any edit breaks the chain."],
        ["Sending the same record twice (replay)", "Every transfer has a unique UUIDv4. If the server already has it, it safely ignores duplicates."],
        ["Manipulating the phone's clock", "Freshness is proven by the receiver's challenge nonce, not device wall-clock time. The server uses its own NTP clock for sync retention."],
        ["Upload fails midway", "PowerSync keeps the record in SQLite and retries in the background with exponential backoff. Records are never lost."]
    ]
    el.append(make_table(["Threat", "What stops it"], threats_sync, [2800, 6800]))

    # 4. Technical Design & Architecture (R6)
    el.append(p_h1("4. Technical design & architecture (R6)"))
    el.append(p_body(
        "Architecture: Clean Architecture with offline-first repositories. The app is split into distinct layers so that business rules and cryptographic logic remain completely separate from user interface screens."
    ))
    el.append(make_drawing_xml("rIdFig4", 5760000, 2400000, "Figure 4: The layers of the mobile app and cloud server"))
    layers_arch = [
        ["Screens (UI)", "Render the camera scanner, inventory cards, and status banners. Pass taps on; no business logic lives here."],
        ["State Controllers", "Hold what each screen needs (camera stream, QR encoder, dialog states) and survive device rotation."],
        ["Protocol & Crypto Engine", "The algorithmic core: generates nonces, signs Ed25519 offers, validates hash chains, and encodes CBOR/Base45."],
        ["Custody Repositories", "One door to data for cartons, handshakes, and logs. Screens never know whether data comes from SQLite or cloud."],
        ["Local Database (SQLite)", "The phone's offline notebook (via PowerSync client). Ensures the app functions 100% reliably in network dead zones."],
        ["Server (Supabase & Cloud)", "Device authentication, public key registry, cryptographic signature re-verification, and immutable PostgreSQL ledger."]
    ]
    el.append(make_table(["Layer", "Its one job"], layers_arch, [2800, 6800]))
    backend_services = [
        ["Supabase Auth", "User and device authentication. Enforces role-based access control (Driver vs Clinic vs Admin)."],
        ["PowerSync Service", "Manages offline SQLite replication, queuing mutations and streaming changes bi-directionally."],
        ["PostgreSQL Database", "Central relational database holding cartons, leases, immutable audit logs, and temperature checks."],
        ["Supabase Edge Functions", "Server-side cryptographic re-check: audits Ed25519 signatures, verifies hash chains, and triggers excursion alerts."]
    ]
    el.append(make_table(["Service", "Used for"], backend_services, [2800, 6800]))

    # 5. Data Model
    el.append(p_h1("5. Data model: what we store and how it connects"))
    el.append(p_body(
        "The system data model is built around physical vaccine cartons and their exclusive custody leases. Every state mutation is represented as an append-only event."
    ))
    el.append(make_drawing_xml("rIdFig5", 5760000, 2007000, "Figure 5: The main things we store and how they connect"))
    el.append(p_h2("Key entity relationships"))
    el.append(p_bullet("• Vaccine Box is the centre:", "dispatched by a Depot, governed by exactly one active Custody Lease, and associated with an unbroken chain of Temperature Checks."))
    el.append(p_bullet("• Single-writer Custody Lease:", "tracks box_id, holder_key_id, and lease_sequence. Only the current leaseholder can sign new events."))
    el.append(p_bullet("• Bilateral Handshake Record:", "links Driver and Clinic, holding the bilateral exchange (nonce, step_offer, step_receipt) that transitions the lease from driver to clinic."))
    el.append(p_bullet("• Immutable Ledger Commit:", "once uploaded, records are audited by Edge Functions and permanently written to append-only PostgreSQL ledger tables."))

    # 6. Custody Security & Threat Analysis
    el.append(p_h1("6. Custody security and threat analysis"))
    el.append(p_body(
        "The project brief requires a comprehensive analysis of potential cheating and attack vectors, how the system stops them, and where limitations remain. Admitting limitations earns top marks, so the last column matters."
    ))
    attacks_table = [
        ["Replay of intercepted QR", "Clinic generates a 60-second fresh nonce. Old QR screenshots are rejected immediately.", "A live video relay within 60 seconds (requires synchronized remote accomplices; made impractical)."],
        ["Driver denies handing over box", "Driver's Step 2 Ed25519 signature is unforgeable and mathematically tied to clinic's nonce.", "Driver physically snatching the box back after scanning (physical crime, not digital failure)."],
        ["Tampering with temperature logs", "Every temperature reading is hashed in a SHA-256 chain. Editing an old reading breaks the entire chain.", "Driver pointing a sensor at an ice pack while vaccines spoil (hardware probe deception)."],
        ["Changing the phone's clock", "Freshness is governed by challenge nonces, not wall-clock time. Cloud audits true upload time.", "Large clock skew (+-30 days) is flagged for admin review rather than rejected outright."],
        ["Device theft or spoofing", "Private keys are locked in Android KeyStore / iOS Keychain; bound to registered device KeyIDs.", "Attacker obtaining the phone PIN and stealing the physical unlocked device."],
        ["Battery death at Step 3", "Step 2 holds driver's signed commitment. Clinic holds the proof; cloud settles on sync.", "Driver phone remaining unpowered indefinitely (cloud uses clinic receipt to resolve)."],
        ["Dishonest clinic nurse", "Nurse cannot forge driver's signature or modify driver's logged temperature history.", "Nurse physically mishandling or misplacing cartons after taking verified delivery."]
    ]
    el.append(make_table(["Attack", "How we stop it", "What is still weak"], attacks_table, [2400, 3600, 3600]))
    el.append(p_callout(
        "Summary of limits",
        [
            "The design makes digital cheating cryptographically detectable, provable, and non-repudiable.",
            "The strongest barriers are the Ed25519 digital signatures, the 60-second challenge nonces, and the append-only hash chains.",
            "What remains are physical attacks (theft of cartons, deliberate hardware sensor sabotage), which require physical tamper-evident seals and visual facility audits."
        ]
    ))
    el.append(p_h2("Privacy"))
    el.append(p_body(
        "The system does not collect patient health data, personal medical histories, or continuous background GPS tracks. It processes strictly operational carton serial numbers, temperature telemetry, operational timestamps, and anonymous cryptographic public keys."
    ))

    # 7. Risks and Assumptions
    el.append(p_h1("7. Risks, assumptions, and supervisor defense"))
    el.append(p_h2("Main risks and how they are handled"))
    risks_table = [
        ["Camera fails to scan in poor light", "High-contrast QR rendering (Base45 alphanumeric) plus built-in torch toggle in mobile app."],
        ["Prolonged offline isolation (>7 days)", "Generous 7-day automatic sync window. Past 7 days, requires admin manual reconciliation."],
        ["Two smartphones needed for testing", "Virtual Browser Peer simulates the second phone via Mac webcam and display for solo testing."],
        ["Cryptographic overhead drains battery", "Ed25519 takes <2 milliseconds on modern mobile CPUs; negligible battery impact."],
        ["Hardware supply chain delays", "Protocol and verification architecture are the core deliverables; temperature sensors are simulated via repeatable traces."]
    ]
    el.append(make_table(["Risk", "How it is handled"], risks_table, [2800, 6800]))
    el.append(p_h2("Assumptions"))
    el.append(p_bullet("• Working cameras:", "Drivers and clinic nurses possess smartphones with functioning camera sensors and screens."))
    el.append(p_bullet("• Pre-printed labels:", "Physical vaccine cartons have pre-printed UUIDv4 QR labels affixed at the manufacturing depot."))
    el.append(p_bullet("• Cloud backend active:", "The central health organization maintains an active cloud backend (Supabase instance)."))
    el.append(p_bullet("• Depot genesis:", "Depots sign the genesis lease block before dispatching delivery vehicles into transit."))
    el.append(p_callout(
        "Supervisor Defense Cheat-Sheet (How to answer Dr. Tan)",
        [
            "Q1: Why QR codes instead of Bluetooth or NFC? -> QR is optical, works across iOS and Android with zero pairing friction, and cannot be blocked by thick insulated cooler walls.",
            "Q2: Why not use a blockchain? -> Health authorities (MOH/WHO) already serve as trusted central authorities. An append-only signed hash chain in PostgreSQL provides full cryptographic auditability without slow consensus, gas fees, or blockchain complexity.",
            "Q3: What if the phone clock is wrong? -> Handshake freshness relies on random challenge nonces, not wall-clock time. Skewed clocks (up to +-30 days) do not break the handshake; cloud NTP audits the true sync time.",
            "Q4: Why simulate temperature sensors? -> The FYP focus is protocol engineering, verifiable non-repudiation, and offline reconciliation. Hardware integration introduces physical component failure risks without altering algorithmic correctness."
        ]
    ))

    # Assemble OpenXML
    sectPr = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/><w:cols w:space="720"/></w:sectPr>'
    body_content = "".join(el) + sectPr

    with zipfile.ZipFile(template_docx, 'r') as zin:
        doc_header = zin.read('word/document.xml').decode('utf-8').split('<w:body>')[0]
        full_doc_xml = doc_header + '<w:body>' + body_content + '</w:body></w:document>'

        # Update rels
        rels_xml = zin.read('word/_rels/document.xml.rels').decode('utf-8')
        for png_file, target_png, r_id, _, _, _ in figures_map:
            rel_entry = f'<Relationship Id="{r_id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/{target_png}"/>'
            if rel_entry not in rels_xml:
                rels_xml = rels_xml.replace('</Relationships>', rel_entry + '</Relationships>')

        # Update types
        types_xml = zin.read('[Content_Types].xml').decode('utf-8')
        if 'Extension="png"' not in types_xml:
            types_xml = types_xml.replace('</Types>', '<Default Extension="png" ContentType="image/png"/></Types>')

        with zipfile.ZipFile(output_docx, 'w', zipfile.ZIP_DEFLATED) as zout:
            for item in zin.infolist():
                if item.filename == 'word/document.xml':
                    zout.writestr(item, full_doc_xml.encode('utf-8'))
                elif item.filename == 'word/_rels/document.xml.rels':
                    zout.writestr(item, rels_xml.encode('utf-8'))
                elif item.filename == '[Content_Types].xml':
                    zout.writestr(item, types_xml.encode('utf-8'))
                else:
                    zout.writestr(item, zin.read(item.filename))
            
            # Add media pngs
            for png_file, target_png, _, _, _, _ in figures_map:
                with open(png_file, 'rb') as pf:
                    zout.writestr(f"word/media/{target_png}", pf.read())

    print(f"Successfully generated {output_docx} ({os.path.getsize(output_docx)} bytes)")

if __name__ == "__main__":
    build_docx()
