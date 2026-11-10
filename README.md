# Verifiable Offline Custody Transfer for Vaccine Cold-Chain Logistics via Signed QR-Code Handshakes

**Academic Module:** COMP3025 Individual Dissertation (Final Year Project)  
**Degree:** Bachelor of Science (Honours) in Computer Science  
**Institution:** School of Computer and Mathematical Sciences, University of Nottingham  
**Student:** Abdurrahman Bin Milhan (Student ID: 20590645)  
**Supervisor:** Dr. Kweh Yeah Lun  

---

## 📌 Project Overview

Vaccine cold-chain logistics in rural and remote regions (e.g., Sarawak, Sabah, sub-Saharan clinics) frequently operate in complete cellular dead zones where internet connectivity is nonexistent. Without reliable real-time networks, receiving healthcare workers cannot verify cold-chain provenance or prove who held custody of a carton, risking double-transfers and undetected temperature excursions (2°C–8°C).

This project implements an **offline-first cryptographic custody verification system** using an **optical 3-way signed QR-code handshake** between mobile devices. Built upon a **Single-Writer Custody Lease** model, it guarantees non-repudiation, tamper-evidence, and replay resistance without requiring multi-master CRDTs or continuous network connectivity.

---

## 🏗️ Repository Architecture

```text
.
├── protocol/               # Pure TypeScript cryptographic protocol & state machine (Zero UI)
│   ├── src/
│   │   ├── types.ts        # Handshake message schemas & data models
│   │   ├── crypto.ts       # Ed25519 (RFC 8032) signing & SHA-256 hash chains
│   │   ├── encoding.ts     # Compact binary serialization: CBOR (RFC 8949) + Base45 (RFC 9285)
│   │   ├── ledger.ts       # Append-only hash-chained custody ledger
│   │   └── stateMachine.ts # DriverAgent & ClinicAgent state transitions
│   └── tests/
│       └── protocol.test.ts # Automated STRIDE threat evaluation test suite (22/22 passing)
│
├── mobile/                 # React Native / Expo mobile application
│   ├── src/
│   │   ├── screens/        # Driver Mode (Sender) & Clinic Mode (Receiver) screens
│   │   ├── components/     # Camera QR scanner with reticle & dynamic QR display
│   │   └── services/       # Offline SQLite vault (expo-sqlite) & mobile crypto
│   └── App.tsx             # Root mobile container with instant mode switcher
│
├── simulator.html          # Interactive visual peer simulator for browser testing & camera scanning
├── package.json            # Root workspace scripts
└── docs/                   # Academic proposal, system guides, diagrams & scripts
    ├── proposal/           # Official COMP3025 proposal & project plan
    ├── guides/             # System architecture guides, laymans guides & glossaries
    ├── diagrams/           # Handshake sequence flowcharts, vector diagrams & HTML assets
    └── scripts/            # Python document generation and asset build scripts
```

---

## 🔐 Cryptographic 3-Way Handshake Protocol

1. **Step 1 (The Challenge — Clinic $\to$ Driver):**  
   Clinic generates an ephemeral 16-byte cryptographically secure random number (`nonce`) valid for 60 seconds and displays dynamic QR 1 (~162 chars Base45). Prevents replay attacks.
2. **Step 2 (The Signed Offer — Driver $\to$ Clinic):**  
   Driver binds carton UUID, latest temperature reading, previous block hash, and the clinic's nonce into an Ed25519 digital signature. Displays dynamic QR 2 (~488 chars Base45, under the 600-byte budget).
3. **Step 3 (The Countersigned Receipt — Clinic $\to$ Driver):**  
   Clinic verifies the driver's signature and nonce. Signs an Ed25519 countersignature acknowledging committed ownership and displays QR 3 (~329 chars Base45). Driver verifies receipt and releases custody lease.

---

## 🚀 Getting Started

### Prerequisites
- **Node.js:** v20+ or v26+ LTS (`node -v`)
- **Package Manager:** `npm`

### 1. Run the Cryptographic Protocol Test Suite
Verify that all 22 automated STRIDE security and protocol tests pass:
```bash
npm test
```

### 2. Launch the Interactive Visual Simulator
Open the self-contained visual peer in your browser to test optical scanning with a real smartphone:
```bash
open simulator.html
```

### 3. Run the Mobile App (React Native / Expo)
Start the mobile application:
```bash
cd mobile
npm start
```
- Press **`i`** to open in the **iOS Simulator** (Xcode).
- Or scan the terminal QR code using the **Expo Go** mobile app on a physical iPhone or Android device.

---

## 📊 Evaluation & Threat Modeling (STRIDE)

The system is evaluated against the STRIDE threat model:
- **Spoofing:** Mitigated via asymmetric Ed25519 keypairs pinned to institutional certificates.
- **Tampering:** Modifying even 1 bit in temperature or carton ID breaks the mathematical signature.
- **Repudiation:** Append-only SHA-256 hash chains guarantee nonrepudiable audit logs.
- **Replay Attacks:** Ephemeral nonces ensure photographed QR codes are rejected immediately.
- **Two Generals' Problem:** Step 2 binds driver transfer intent. Interrupted transactions safely recover upon central cloud synchronization.

---

## 📜 License
This project is submitted in partial fulfillment of the requirements for the degree of Bachelor of Science (Honours) in Computer Science at the University of Nottingham.
