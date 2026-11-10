import zipfile
import html

def escape_xml(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;").replace("'", "&apos;")

def p(text="", bold=False, italic=False, size=22, space_after=120, bullet=False, style=None, color=None, space_before=0):
    pPr = '<w:pPr>'
    if style:
        pPr += f'<w:pStyle w:val="{style}"/>'
    pPr += f'<w:spacing w:before="{space_before}" w:after="{space_after}" w:line="240" w:lineRule="auto"/>'
    if bullet:
        pPr += '<w:ind w:left="400" w:hanging="250"/>'
    pPr += '</w:pPr>'
    
    rPr = '<w:rPr>'
    if bold:
        rPr += '<w:b/>'
    if italic:
        rPr += '<w:i/>'
    rPr += f'<w:sz w:val="{size}"/><w:szCs w:val="{size}"/>'
    if color:
        rPr += f'<w:color w:val="{color}"/>'
    rPr += '</w:rPr>'
    
    prefix = ""
    if bullet:
        prefix = f'<w:r><w:rPr><w:sz w:val="{size}"/><w:szCs w:val="{size}"/></w:rPr><w:t xml:space="preserve">•  </w:t></w:r>'
        
    run = f'<w:r>{rPr}<w:t xml:space="preserve">{escape_xml(text)}</w:t></w:r>'
    return f'<w:p>{pPr}{prefix}{run}</w:p>'

def p_runs(runs, space_after=120, space_before=0, bullet=False, style=None):
    pPr = '<w:pPr>'
    if style:
        pPr += f'<w:pStyle w:val="{style}"/>'
    pPr += f'<w:spacing w:before="{space_before}" w:after="{space_after}" w:line="240" w:lineRule="auto"/>'
    if bullet:
        pPr += '<w:ind w:left="400" w:hanging="250"/>'
    pPr += '</w:pPr>'
    
    body = ""
    if bullet:
        body += '<w:r><w:rPr><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr><w:t xml:space="preserve">•  </w:t></w:r>'
        
    for item in runs:
        # text, bold, italic, size, color
        text = item[0]
        bold = item[1] if len(item) > 1 else False
        italic = item[2] if len(item) > 2 else False
        size = item[3] if len(item) > 3 else 22
        color = item[4] if len(item) > 4 else None
        
        rPr = '<w:rPr>'
        if bold:
            rPr += '<w:b/>'
        if italic:
            rPr += '<w:i/>'
        rPr += f'<w:sz w:val="{size}"/><w:szCs w:val="{size}"/>'
        if color:
            rPr += f'<w:color w:val="{color}"/>'
        rPr += '</w:rPr>'
        body += f'<w:r>{rPr}<w:t xml:space="preserve">{escape_xml(text)}</w:t></w:r>'
        
    return f'<w:p>{pPr}{body}</w:p>'

def callout_box(title, title_color, border_color, bg_color, lines_or_runs):
    # Renders a single-cell callout box with a colored left border and light background
    tblPr = f"""<w:tblPr>
      <w:tblW w:w="9000" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="none"/>
        <w:left w:val="single" w:sz="24" w:space="0" w:color="{border_color}"/>
        <w:bottom w:val="none"/>
        <w:right w:val="none"/>
        <w:insideH w:val="none"/>
        <w:insideV w:val="none"/>
      </w:tblBorders>
      <w:tblCellMar>
        <w:top w:w="140" w:type="dxa"/>
        <w:left w:w="200" w:type="dxa"/>
        <w:bottom w:w="140" w:type="dxa"/>
        <w:right w:w="200" w:type="dxa"/>
      </w:tblCellMar>
    </w:tblPr>"""
    
    cell_content = p(title, bold=True, size=22, space_after=60, color=title_color)
    for r in lines_or_runs:
        if isinstance(r, list):
            cell_content += p_runs(r, space_after=60)
        else:
            cell_content += p(r, size=20, space_after=60, color="2D3748")
            
    xml = f"""<w:tbl>
      {tblPr}
      <w:tr>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="9000" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="{bg_color}"/>
          </w:tcPr>
          {cell_content}
        </w:tc>
      </w:tr>
    </w:tbl>"""
    return xml

def diagram_flow_box(step_num, title, color_bar, lines):
    tblPr = f"""<w:tblPr>
      <w:tblW w:w="9000" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="6" w:space="0" w:color="D1D5DB"/>
        <w:left w:val="single" w:sz="24" w:space="0" w:color="{color_bar}"/>
        <w:bottom w:val="single" w:sz="6" w:space="0" w:color="D1D5DB"/>
        <w:right w:val="single" w:sz="6" w:space="0" w:color="D1D5DB"/>
        <w:insideH w:val="none"/>
        <w:insideV w:val="none"/>
      </w:tblBorders>
      <w:tblCellMar>
        <w:top w:w="120" w:type="dxa"/>
        <w:left w:w="180" w:type="dxa"/>
        <w:bottom w:w="120" w:type="dxa"/>
        <w:right w:w="180" w:type="dxa"/>
      </w:tblCellMar>
    </w:tblPr>"""
    
    cell_content = p_runs([
        (f"[{step_num}] ", True, False, 20, color_bar),
        (title, True, False, 22, "0F172A")
    ], space_after=60)
    
    for l in lines:
        if isinstance(l, list):
            cell_content += p_runs(l, space_after=40)
        else:
            cell_content += p(l, size=20, space_after=40, color="334155")
            
    xml = f"""<w:tbl>
      {tblPr}
      <w:tr>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="9000" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/>
          </w:tcPr>
          {cell_content}
        </w:tc>
      </w:tr>
    </w:tbl>"""
    return xml

def table(rows_data, col_widths, is_header=True):
    tblPr = """<w:tblPr>
      <w:tblW w:w="9000" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="8" w:space="0" w:color="CBD5E1"/>
        <w:left w:val="none"/>
        <w:bottom w:val="single" w:sz="8" w:space="0" w:color="CBD5E1"/>
        <w:right w:val="none"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
        <w:insideV w:val="none"/>
      </w:tblBorders>
      <w:tblCellMar>
        <w:top w:w="140" w:type="dxa"/>
        <w:left w:w="160" w:type="dxa"/>
        <w:bottom w:w="140" w:type="dxa"/>
        <w:right w:w="160" w:type="dxa"/>
      </w:tblCellMar>
    </w:tblPr>"""
    
    xml = f'<w:tbl>{tblPr}'
    for r_idx, row in enumerate(rows_data):
        xml += '<w:tr>'
        hdr = (r_idx == 0 and is_header)
        for c_idx, cell_item in enumerate(row):
            w = col_widths[c_idx]
            shd = '<w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/>' if hdr else (
                '<w:shd w:val="clear" w:color="auto" w:fill="FAFAFA"/>' if r_idx % 2 == 1 else ''
            )
            tcPr = f'<w:tcPr><w:tcW w:w="{w}" w:type="dxa"/>{shd}</w:tcPr>'
            
            if isinstance(cell_item, list):
                cell_content = p_runs(cell_item, space_after=40)
            else:
                cell_content = p(cell_item, bold=hdr, size=20, space_after=40, color="0F172A" if hdr else "334155")
            xml += f'<w:tc>{tcPr}{cell_content}</w:tc>'
        xml += '</w:tr>'
    xml += '</w:tbl>'
    return xml

def arrow_divider():
    return p("        │\n        ▼", bold=True, size=22, space_after=80, space_before=40, color="64748B")

def build_layman_docx():
    template_docx = "Final_Year_Project_Proposal_Abdurrahman.docx"
    output_docx = "Plain_English_Vaccine_Custody_Guide.docx"
    
    elements = []
    
    # Document Header / Banner
    elements.append(p("Final Year Project Technical & Architectural Guide", bold=True, size=32, space_after=100, color="0F172A"))
    elements.append(p("Verifiable Offline Custody Transfer for Vaccine Cold-Chain Logistics via Signed QR Handshakes", bold=True, italic=True, size=24, space_after=80, color="0369A1"))
    elements.append(p_runs([
        ("Programme: ", True, False, 20, "475569"),
        ("Bachelor of Science (Honours) in Computer Science  |  ", False, False, 20, "1E293B"),
        ("Module: ", True, False, 20, "475569"),
        ("COMP3025 (FYP)", False, False, 20, "1E293B")
    ], space_after=40))
    elements.append(p_runs([
        ("Student: ", True, False, 20, "475569"),
        ("Abdurrahman Bin Milhan (20590645)  |  ", False, False, 20, "1E293B"),
        ("Supervisor: ", True, False, 20, "475569"),
        ("Dr Tan Chye Cheah", False, False, 20, "1E293B")
    ], space_after=200))
    
    # -------------------------------------------------------------
    # SECTION 1: WHAT PROBLEM DOES THIS SOLVE?
    # -------------------------------------------------------------
    elements.append(p("1. What Problem Does This Solve? (The 30-Second Summary)", bold=True, size=26, space_after=80, color="0369A1", style="Heading1"))
    
    elements.append(p_runs([
        ("Vaccines are fragile biological medicines that spoil if they get too warm (above 8 °C) or accidentally freeze (below 2 °C). When transport trucks deliver vaccines to remote rural clinics in deep jungles or rural transit corridors, there is frequently ", False, False, 22),
        ("zero cellular signal and no internet ", True, False, 22, "B91C1C"),
        ("(known in computer science as a network dead zone or air-gapped environment).", False, True, 22, "047857")
    ], space_after=100))
    
    elements.append(p_runs([
        ("Today, healthcare workers in those remote clinics have no reliable way to verify who previously held the carton, or whether thermal integrity was breached along the road. Current digital tracking systems fail because they require cloud connectivity.", False, False, 22)
    ], space_after=100))
    
    elements.append(p_runs([
        ("This project designs and implements an ", False, False, 22),
        ("offline-first mobile application ", True, False, 22, "0369A1"),
        ("(an app that functions 100% reliably without any internet connection) ", False, True, 22, "047857"),
        ("that enables a Driver and a Clinic to cryptographically transfer and verify vaccine custody using a ", False, False, 22),
        ("3-step QR-code optical handshake ", True, False, 22, "0369A1"),
        ("(pointing phone cameras at each other's screens). When devices return to cell coverage hours or days later, the cloud automatically audits and verifies all signatures without needing human intervention.", False, False, 22)
    ], space_after=180))
    
    # -------------------------------------------------------------
    # SECTION 2: THE 4 SYSTEM ACTORS
    # -------------------------------------------------------------
    elements.append(p("2. The 4 System Actors (Who Is Involved?)", bold=True, size=26, space_after=80, color="0369A1", style="Heading1"))
    elements.append(p("Every participant has a strictly verified role enforced by digital cryptography rather than user interface buttons:", size=22, space_after=100, color="475569"))
    
    actors_table = [
        ["Actor", "System Role & Operational Responsibilities"],
        [
            [("1. The Driver\n(Sender)", True, False, 20, "0369A1")],
            [("Transports physical vaccine boxes in a refrigerated vehicle. Operates the mobile app in ", False, False, 20),
             ("Driver Mode. ", True, False, 20),
             ("Holds the temporary exclusive right ", False, False, 20),
             ("(single-writer lease) ", False, True, 20, "047857"),
             ("to log temperature readings, scans the clinic's challenge, and presents the cryptographically signed offer QR.", False, False, 20)]
        ],
        [
            [("2. The Clinic\n(Receiver)", True, False, 20, "059669")],
            [("Health worker/nurse at the rural clinic. Operates the mobile app in ", False, False, 20),
             ("Clinic Mode. ", True, False, 20),
             ("Initiates handovers by generating a fresh challenge QR ", False, False, 20),
             ("(a fresh random nonce), ", False, True, 20, "047857"),
             ("verifies driver credentials and thermal compliance, takes digital ownership of the box, and displays a signed receipt QR.", False, False, 20)]
        ],
        [
            [("3. The Cloud\n(Supabase & CA)", True, False, 20, "4F46E5")],
            [("Central organization backend. Houses the ", False, False, 20),
             ("Certificate Authority ", True, False, 20),
             ("(the trusted digital passport office that issues device credentials while online) ", False, True, 20, "047857"),
             ("and PostgreSQL database. When phones reconnect, it verifies all Ed25519 signatures and catches any double-transfer attempts.", False, False, 20)]
        ],
        [
            [("4. The Admin\n(Auditor)", True, False, 20, "7C3AED")],
            [("Supervisors at central health ministry headquarters. Monitors a ", False, False, 20),
             ("Web Admin Dashboard ", True, False, 20),
             ("(browser website) ", False, True, 20, "047857"),
             ("displaying end-to-end box provenance, temperature excursion charts outside 2–8 °C, and cryptographic dispute alerts.", False, False, 20)]
        ],
        [
            [("(+1 Test Tool)\nVirtual Peer", True, False, 20, "475569")],
            [("A simulation tool executing the identical TypeScript protocol library inside a Mac browser using its webcam and screen. It acts like a second smartphone so the developer can test physical camera scanning during development without needing two phones daily.", False, False, 20)]
        ]
    ]
    elements.append(table(actors_table, [2400, 6600]))
    elements.append(p("", size=14, space_after=140))
    
    # -------------------------------------------------------------
    # SECTION 3: THE 4-PHASE PROCESS FLOWCHART
    # -------------------------------------------------------------
    elements.append(p("3. The 4-Phase End-to-End System Process Flowchart", bold=True, size=26, space_after=80, color="0369A1", style="Heading1"))
    elements.append(p("The end-to-end journey of a vaccine box spans four distinct operational environments:", size=22, space_after=100, color="475569"))
    
    # Phase 1 Box
    elements.append(diagram_flow_box(
        "PHASE 1", "Morning at Central Depot (Online with Internet)", "0284C7",
        [
            [("• Certificate Issuance: ", True, False, 20, "0284C7"),
             ("Central Authority (CA) issues short-lived digital certificates binding phone keys to verified roles (Driver or Clinic).", False, False, 20)],
            [("• Lease Allocation: ", True, False, 20, "0284C7"),
             ("Depot assigns vaccine Box IDs (UUIDv4: 128-bit unique barcodes) and initializes the Single-Writer Custody Lease to the Driver.", False, False, 20)],
            [("• Initial State Sync: ", True, False, 20, "0284C7"),
             ("PowerSync engine synchronizes active public key registries and initial ledger state to the Driver's on-phone SQLite database.", False, False, 20)]
        ]
    ))
    elements.append(arrow_divider())
    
    # Phase 2 Box
    elements.append(diagram_flow_box(
        "PHASE 2", "Transit in Network Dead Zone (Zero Internet / Offline Native)", "64748B",
        [
            [("• Sole Write Authority: ", True, False, 20, "64748B"),
             ("Driver holds the exclusive digital right (single-writer lease) to log observations for assigned vaccine cartons.", False, False, 20)],
            [("• Temperature Checkpoints: ", True, False, 20, "64748B"),
             ("Driver periodically logs temperature readings using a calibrated digital thermometer simulator.", False, False, 20)],
            [("• Thermal Safety Rule (2–8 °C): ", True, False, 20, "64748B"),
             ("If reading is between 2 °C and 8 °C, it is committed to local append-only hash chain. If reading is < 2 °C or > 8 °C, phone triggers an immediate red on-device alarm!", False, False, 20)]
        ]
    ))
    elements.append(arrow_divider())
    
    # Phase 3 Box
    elements.append(diagram_flow_box(
        "PHASE 3", "Physical Handover at Remote Clinic (Air-Gapped Optical QR Handshake)", "059669",
        [
            [("• Step 1 (Challenge): ", True, False, 20, "059669"),
             ("Clinic displays QR with fresh random Nonce (N_R: 16-byte single-use number). Driver scans it to bind session.", False, False, 20)],
            [("• Step 2 (Signed Offer): ", True, False, 20, "059669"),
             ("Driver displays QR bundling Box IDs + Temp + N_R, signed with Driver's Ed25519 private key. Clinic scans & verifies.", False, False, 20)],
            [("• Step 3 (Receipt): ", True, False, 20, "059669"),
             ("Clinic displays countersigned receipt QR. Driver scans it, confirms legal acceptance, and releases the custody lease locally.", False, False, 20)]
        ]
    ))
    elements.append(arrow_divider())
    
    # Phase 4 Box
    elements.append(diagram_flow_box(
        "PHASE 4", "Return to City Coverage (Cloud Reconnection & Reconciliation)", "7C3AED",
        [
            [("• Background Upload: ", True, False, 20, "7C3AED"),
             ("Both phones automatically upload their local SQLite transaction ledgers to Supabase via PowerSync.", False, False, 20)],
            [("• Cryptographic Audit: ", True, False, 20, "7C3AED"),
             ("PostgreSQL backend mathematically validates Ed25519 signature chains and verifies unbroken ledger hash continuity.", False, False, 20)],
            [("• Fraud / Fork Detection: ", True, False, 20, "7C3AED"),
             ("If a driver signed two transfers for the same box to different clinics while offline, server flags transaction as an immediate Dispute!", False, False, 20)]
        ]
    ))
    elements.append(p("", size=14, space_after=140))
    
    # Section 3.1: Callout on CRDTs
    elements.append(callout_box(
        "💡 Why No CRDTs? (The Single-Writer Lease Model)",
        "B45309", "F59E0B", "FFFBEB",
        [
            [("Most collaborative offline software uses complicated merge algorithms called ", False, False, 20),
             ("CRDTs ", True, False, 20, "B45309"),
             ("(Conflict-free Replicated Data Types, used when multiple people edit Google Docs offline at the same time). ", False, True, 20, "047857"),
             ("However, a physical vaccine box cannot be in two trucks at once! ", False, False, 20)],
            [("Therefore, we enforce a ", False, False, 20),
             ("Single-Writer Custody Lease ", True, False, 20, "0284C7"),
             ("(a digital rule that only the person currently holding the physical box has the cryptographic right to sign events for it). ", False, True, 20, "047857"),
             ("This completely eliminates multi-writer merge conflicts and keeps the mobile app ultra-fast and lightweight.", False, False, 20)]
        ]
    ))
    elements.append(p("", size=14, space_after=160))
    
    # -------------------------------------------------------------
    # SECTION 4: THE 3-WAY OPTICAL QR HANDSHAKE
    # -------------------------------------------------------------
    elements.append(p("4. The 3-Way Optical QR Handshake (Step-by-Step)", bold=True, size=26, space_after=80, color="0369A1", style="Heading1"))
    elements.append(p("Why does custody handover require three optical scans? Here is what happens in under five seconds:", size=22, space_after=100, color="475569"))
    
    # Visual sequence table
    seq_table = [
        ["Step", "Direction", "Payload Content", "Cryptographic Purpose & Defense"],
        [
            [("Step 1\nChallenge", True, False, 20, "0284C7")],
            [("Clinic\n  ──►\nDriver", True, False, 18, "64748B")],
            [("• Nonce: N_R (16B random)\n• Clinic Device ID\n• KeyID_B (8B public key hash)\n• Timestamp (Ts_R)", False, False, 19)],
            [("Proves Freshness & Stops Replay Attacks:\nForces the driver's subsequent offer to be bound to this exact split-second session, rejecting old QR screenshots.", False, False, 19)]
        ],
        [
            [("Step 2\nSigned Offer", True, False, 20, "059669")],
            [("Driver\n  ──►\nClinic", True, False, 18, "64748B")],
            [("• Transaction ID (UUIDv4)\n• [Box IDs]\n• Temperature Reading\n• Reflected Nonce (N_R)\n• Ed25519 Sig_A", False, False, 19)],
            [("Asymmetric Transfer Commitment:\nDriver mathematically commits ownership and temperature compliance. Clinic verifies signature and pre-commits custody.", False, False, 19)]
        ],
        [
            [("Step 3\nReceipt", True, False, 20, "D97706")],
            [("Clinic\n  ──►\nDriver", True, False, 18, "64748B")],
            [("• Transaction ID (TxID)\n• Timestamp (Ts_Receipt)\n• Ed25519 Sig_B (Countersignature over Sig_A)", False, False, 19)],
            [("Mutual Non-Repudiation:\nClinic confirms legal custody acceptance. Driver holds undeniable proof of receipt and relinquishes custody lease.", False, False, 19)]
        ]
    ]
    elements.append(table(seq_table, [1500, 1400, 3100, 3000]))
    elements.append(p("", size=14, space_after=120))
    
    # Two Generals' Callout
    elements.append(callout_box(
        "⚠️ What If the Driver's Phone Battery Dies at Step 3? (The Two Generals' Problem)",
        "991B1B", "EF4444", "FEF2F2",
        [
            [("This scenario is an instance of the famous ", False, False, 20),
             ("Two Generals' Problem ", True, False, 20, "991B1B"),
             ("(a computer science puzzle where two parties cannot be 100% sure the last acknowledgment arrived over an unreliable channel).", False, True, 20, "047857")],
            [("• What happens: ", True, False, 20),
             ("Clinic displays QR 3, but the driver's phone dies or truck drives away before scanning it.", False, False, 20)],
            [("• Device States: ", True, False, 20),
             ("Driver app displays 'Transfer Pending'; Clinic app displays 'Committed'.", False, False, 20)],
            [("• Why this is NOT a disaster: ", True, False, 20),
             ("In Step 2, the driver ALREADY signed and delivered an unforgeable commitment (Sig_A). The clinic holds legal, cryptographic proof of driver intent.", False, False, 20)],
            [("• Automatic Resolution: ", True, False, 20),
             ("When devices reconnect to the internet later, the cloud sees the clinic's valid proof and automatically settles custody in favor of the clinic without human intervention!", False, False, 20)]
        ]
    ))
    elements.append(p("", size=14, space_after=180))
    
    # -------------------------------------------------------------
    # SECTION 5: SUPERVISOR DEFENSE CHEAT-SHEET
    # -------------------------------------------------------------
    elements.append(p("5. Supervisor Defense Cheat-Sheet (How to Answer Dr. Tan)", bold=True, size=26, space_after=80, color="0369A1", style="Heading1"))
    elements.append(p("Concise, academic justifications for key technical decisions:", size=22, space_after=100, color="475569"))
    
    qa_list = [
        ("Q1: Why use QR codes instead of Bluetooth Low Energy (BLE) or NFC?",
         "Bluetooth pairs awkwardly across iOS and Android, and insulated metal refrigerated containers scramble and attenuate radio frequencies. QR codes work instantly on any commodity smartphone camera, provide a physical line-of-sight air-gap, and give two humans visible confirmation on screen."),
        ("Q2: Why not use a Blockchain like Ethereum or Hyperledger?",
         "Blockchain consensus requires continuous network communication between distributed nodes, which is physically impossible in jungle dead zones. Furthermore, running blockchain nodes on mobile devices drains battery. An on-device SQLite append-only hash chain provides the exact same tamper-evidence locally without network overhead."),
        ("Q3: How do you handle mobile hardware clock drift in dead zones?",
         "Commodity smartphones offline for weeks experience clock drift (internal clocks drift by minutes or hours). Our protocol does NOT rely on wall-clock time for security; freshness is guaranteed by fresh cryptographic nonces and ledger block heights, ensuring valid transfers never fail due to clock drift."),
        ("Q4: Are you building automated IoT hardware temperature sensors?",
         "Hardware sensors are explicitly out of scope to avoid procurement and soldering delays. We simulate calibrated digital thermometers in software with 2–8 °C excursion rules and record provenance metadata so IoT sensors can be plugged in later.")
    ]
    
    for q, a in qa_list:
        elements.append(p(q, bold=True, size=22, space_after=40, color="0369A1"))
        elements.append(p(f"Answer: \"{a}\"", italic=False, size=20, space_after=100, color="334155"))
        
    elements.append(p("", size=14, space_after=140))
    
    # -------------------------------------------------------------
    # SECTION 6: TECHNICAL DETAILS & COMPREHENSIVE GLOSSARY (AT THE END)
    # -------------------------------------------------------------
    elements.append(p("6. Technical Details & Comprehensive Glossary (Every Term Explained)", bold=True, size=26, space_after=80, color="0369A1", style="Heading1"))
    elements.append(p("Strictly positioned at the end of the document, this reference section provides precise definitions for every technical, cryptographic, and architectural term used across the system:", size=22, space_after=100, color="475569"))
    
    glossary_data = [
        ["Technical Term", "Formal Definition & Layman Explanation (In Parentheses)"],
        [
            [("Single-Writer Custody Lease", True, False, 20, "0369A1")],
            [("A distributed systems model ensuring that at any exact moment, only one authorized entity possesses write permission for a specific vaccine carton ", False, False, 20),
             ("(an agreed rule that only the person holding the physical box has the digital key to write logs for it, eliminating all offline merge conflicts).", False, True, 20, "047857")]
        ],
        [
            [("Ed25519 Digital Signature", True, False, 20, "0369A1")],
            [("A modern elliptic-curve digital signature scheme (RFC 8032) offering high performance, 32-byte public keys, and 64-byte signatures ", False, False, 20),
             ("(an unforgeable mathematical stamp created by a phone's private key that proves nobody changed a single byte in the message).", False, True, 20, "047857")]
        ],
        [
            [("Cryptographic Nonce (N_R)", True, False, 20, "0369A1")],
            [("A 16-byte cryptographically secure pseudo-random value generated fresh by the receiver for each transaction ", False, False, 20),
             ("(stands for 'Number used ONCE', a fresh random string generated on the spot so old QR screenshots cannot be reused).", False, True, 20, "047857")]
        ],
        [
            [("Thermal Excursion (2–8 °C)", True, False, 20, "0369A1")],
            [("A breach of the World Health Organization thermal storage envelope for biological vaccines ", False, False, 20),
             ("(an event where medicine spoils because it dropped below 2 °C and froze, or climbed above 8 °C and got too warm; evaluated locally on-device).", False, True, 20, "047857")]
        ],
        [
            [("Append-Only Hash Chain", True, False, 20, "0369A1")],
            [("A ledger structure where every new record embeds the cryptographic SHA-256 hash of the preceding record (PrevHash) ", False, False, 20),
             ("(a digital notebook where old pages cannot be erased, and each line is linked mathematically to the last so any cheating is exposed instantly).", False, True, 20, "047857")]
        ],
        [
            [("CBOR & Base45 Encoding", True, False, 20, "0369A1")],
            [("CBOR (RFC 8949) serializes JSON into compact binary bytes; Base45 (RFC 9285) encodes binary into QR alphanumeric characters ", False, False, 20),
             ("(CBOR squashes data into tiny binary bytes, and Base45 turns bytes into fast-scanning QR letters to stay within the 150–600 byte optical limit).", False, True, 20, "047857")]
        ],
        [
            [("Certificate Authority (CA)", True, False, 20, "0369A1")],
            [("The trusted organizational identity server that issues digital certificates while devices are online ", False, False, 20),
             ("(a trusted digital passport office that certifies a worker's identity before they leave headquarters).", False, True, 20, "047857")]
        ],
        [
            [("Key Identifier (KeyID)", True, False, 20, "0369A1")],
            [("An 8-byte hash referencing a pre-distributed public key, avoiding bloated X.509 certificates (400–800+ bytes) ", False, False, 20),
             ("(a tiny 8-letter shortcut pointing to a phone's public key, keeping QR codes clean and easy to scan).", False, True, 20, "047857")]
        ],
        [
            [("PowerSync & SQLite", True, False, 20, "0369A1")],
            [("SQLite provides on-device relational storage; PowerSync streams offline changes bi-directionally to Supabase/PostgreSQL ", False, False, 20),
             ("(SQLite is the database inside the phone; PowerSync is the background sync bridge that uploads data when internet returns).", False, True, 20, "047857")]
        ],
        [
            [("Fork / Double-Transfer", True, False, 20, "0369A1")],
            [("A distributed ledger inconsistency where two conflicting valid child blocks branch from the same parent block ", False, False, 20),
             ("(the offline equivalent of spending the same dollar twice: a dishonest driver trying to transfer the same box to two clinics offline).", False, True, 20, "047857")]
        ],
        [
            [("Hardware Clock Drift", True, False, 20, "0369A1")],
            [("The cumulative timing skew of internal device hardware oscillators when isolated from Network Time Protocol (NTP) servers ", False, False, 20),
             ("(when mobile phones stay disconnected from time servers for weeks, their internal clocks drift by minutes or hours; our protocol uses nonces so clock errors do not break handovers).", False, True, 20, "047857")]
        ]
    ]
    elements.append(table(glossary_data, [2600, 6400]))
    elements.append(p("", size=14, space_after=140))
    
    # Section properties: standard A4 margins
    sectPr = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/><w:cols w:space="720"/></w:sectPr>'
    
    body_content = "".join(elements) + sectPr
    
    # Read template zip and replace word/document.xml
    with zipfile.ZipFile(template_docx, 'r') as zin:
        doc_header = zin.read('word/document.xml').decode('utf-8').split('<w:body>')[0]
        full_document_xml = doc_header + '<w:body>' + body_content + '</w:body></w:document>'
        
        with zipfile.ZipFile(output_docx, 'w', zipfile.ZIP_DEFLATED) as zout:
            for item in zin.infolist():
                if item.filename == 'word/document.xml':
                    zout.writestr(item, full_document_xml.encode('utf-8'))
                else:
                    zout.writestr(item, zin.read(item.filename))
                    
    print(f"Successfully created {output_docx}")

if __name__ == "__main__":
    build_layman_docx()
