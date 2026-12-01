/**
 * =============================================================================
 * PROJEKT:        Cozy Panda Bot — Discord TTS & Welcome Bot
 * DATEI:          ecosystem.config.js
 * BESCHREIBUNG:   PM2 Process Manager Konfigurationsdatei für Proxmox VE (LXC 111).
 *
 * ENTWICKLER:     Imperator Keksi (Discord-ID: 660922908427812885)
 * GITHUB-REPO:    https://github.com/ImperatorKeksi/cozy-panda-bot
 * LIZENZ:         Open-Source (MIT)
 * =============================================================================
 */

module.exports = {
  apps: [
    {
      name: "cozy-panda-bot",
      script: "index.js",
      cwd: "/opt/bots/cozy-panda-bot",
      autorestart: true,
      restart_delay: 5000,
      max_memory_restart: "300M",
      watch: false,
      env: {
        NODE_ENV: "production"
      }
    }
  ]
};
