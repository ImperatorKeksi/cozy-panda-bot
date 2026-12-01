# 🐼 Cozy Panda Bot — Discord TTS & Welcome Bot

![Cozy Panda Bot Banner](banner.png)

[![Entwickler](https://img.shields.io/badge/Programmiert%20von-Imperator%20Keksi-blue?style=for-the-badge)](https://guns.lol/imperatorkeksi)
[![Website](https://img.shields.io/badge/Website-guns.lol%2Fimperatorkeksi-black?style=for-the-badge&logo=link)](https://guns.lol/imperatorkeksi)
[![Discord](https://img.shields.io/badge/Discord-@imperatorkeksi-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.com/users/660922908427812885)
[![Server](https://img.shields.io/badge/Server-Cozy%20Panda%20Place-orange?style=for-the-badge)](https://github.com/ImperatorKeksi/cozy-panda-bot)
[![Repository](https://img.shields.io/badge/Repository-ImperatorKeksi%2Fcozy--panda--bot-green?style=for-the-badge)](https://github.com/ImperatorKeksi/cozy-panda-bot)
[![Lizenz](https://img.shields.io/badge/Lizenz-MIT-yellow?style=for-the-badge)](LICENSE)

Der gemütliche Discord **Text-to-Speech (TTS) & Welcome Bot** für Discord-Communities.  
Entwickelt von **Imperator Keksi (Nico)** in **Node.js (discord.js v14 & @discordjs/voice)**, optimiert für den stabilen 24/7-Betrieb auf Proxmox VE (LXC-Container `111 - discord-bots`).

> 👋 **Nico | IT-Systemelektroniker**  
> 💻 **Entwickler & Gamer**  
> 🌍 **Open Source | Wissen wächst, wenn man es teilt. 🍪**  
> 🔗 **Portfolio:** [guns.lol/imperatorkeksi](https://guns.lol/imperatorkeksi)

---

## ⚙️ Features & Slash-Commands

| Befehl | Beschreibung | Berechtigung |
| :--- | :--- | :--- |
| `/join` | Holt den Bot in deinen aktuellen Sprachkanal | Alle (im Setup-Kanal) |
| `/leave` | Lässt den Bot den Sprachkanal wieder verlassen | Alle (im Setup-Kanal) |
| `/tts [text]` | Liest einen Text direkt per Google-TTS im Sprachkanal vor | Alle (im Setup-Kanal) |
| `/help` | Zeigt das Panda-Hilfemenü | Alle (im Setup-Kanal) |
| `/github` | Zeigt das Open-Source-Repository, Tech-Stack & Entwickler-Infos | Alle |
| `/source` | Alias für `/github` | Alle |
| `/setup [channel]` | Legt den TTS-Textkanal fest und postet das Intro-Embed | Administrator |
| `/welcome-setup [channel]` | Legt den Begrüßungskanal für neue Mitglieder fest | Administrator |
| `/welcome-button-add` | Fügt der Begrüßung einen klickbaren Kanal-Button hinzu | Administrator |
| `/welcome-button-clear` | Entfernt alle Buttons aus der Begrüßung | Administrator |

Weitere Funktionen:
* **Automatisches Vorlesen:** Jede normale Textnachricht im Setup-Kanal wird automatisch vorgelesen (mit Warteschlange) und nach ca. **60 Sekunden** wieder aufgeräumt.
* **Panda-Begrüßungen:** Individuelle Welcome-Embeds mit Custom-Banner und bis zu 5 klickbaren Kanal-Buttons.

---

## 💻 Lokal starten & testen

```bash
npm install
cp .env.example .env   # DISCORD_TOKEN eintragen
npm start
```

---

## 🖥️ Deployment auf Proxmox VE (LXC 111 mit PM2)

```bash
cd /opt/bots/cozy-panda-bot
npm ci --omit=dev
cp .env.example .env   # DISCORD_TOKEN eintragen
pm2 start ecosystem.config.js
pm2 save
```

*(Systemvoraussetzung für `@discordjs/voice`: `ffmpeg` installiert unter `/usr/bin/ffmpeg`.)*

---

## 🛡️ Open-Source & Credits

Dieses Projekt steht unter der **MIT-Lizenz** ([LICENSE](LICENSE)).  
Programmiert von **Imperator Keksi (Nico)** — bei Weiterverwendung des Codes bitte entsprechende Credits angeben.
