<div align="center">

# 📡 Easyorgtv

**Free IPTV channels from all over the internet**

[![License: Unlicense](https://img.shields.io/badge/license-Unlicense-blue.svg)](https://unlicense.org)
[![Channels](https://img.shields.io/badge/channels-auto--discovered-brightgreen)](streams/index.m3u)
[![HTML/CSS/JS](https://img.shields.io/badge/stack-HTML%20%2F%20CSS%20%2F%20JS-orange)](index.html)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

[🌐 Browse Channels](https://easyorgtv.github.io) · [📋 Get M3U Playlist](streams/index.m3u) · [📖 Docs](docs/index.html) · [❓ FAQ](docs/faq.html)

</div>

---

## What is Easyorgtv?

Easyorgtv is a **free, open-source IPTV discovery platform** that automatically finds and indexes publicly available IPTV streams from across the internet.

Unlike static IPTV lists, Easyorgtv uses a **live Discovery Engine** that crawls public M3U/M3U8 sources in real-time. No fixed channel database — only what our system finds live.

> ⚠️ Easyorgtv does not host, upload, or distribute any video content. All streams are discovered from publicly accessible internet sources. Users are responsible for compliance with local laws.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🕷 **Live Discovery Engine** | Crawls public M3U sources across the internet in real-time |
| 🔍 **Universal Search** | Search by name, country, category, or keyword |
| 🌍 **Smart Filters** | Filter by country, category (news/sports/movies/…), and status |
| ▶️ **Built-in Player** | HLS/M3U8 playback directly in the browser |
| 📋 **M3U Export** | Download playlists for VLC, Kodi, Jellyfin, IPTV Smarters |
| ➕ **Custom Sources** | Import any public M3U URL |
| 🗂 **Zero Server** | 100% client-side — no backend, no database, no signup |
| 💾 **Persistent Storage** | Channels cached in browser localStorage between sessions |
| 🌙 **Dark / Light Theme** | Adapts to your preference |
| 📱 **Mobile Friendly** | Fully responsive, works on all screen sizes |

---

## 🚀 Quick Start

### Option 1: Open directly in browser
```bash
git clone https://github.com/Easyorgtv/easyorgtv.git
cd easyorgtv
open index.html     # macOS
xdg-open index.html # Linux
start index.html    # Windows
```

### Option 2: Serve locally
```bash
# Python
python3 -m http.server 8080

# Node.js
npx serve .

# Then open: http://localhost:8080
```

### Option 3: Deploy to GitHub Pages
Push to a `gh-pages` branch — it works instantly with no configuration.

---

## 📋 Playlists

| Playlist | URL |
|---|---|
| All Channels | `streams/index.m3u` |
| All Channels (M3U8) | `streams/index.m3u8` |
| By Country | `streams/{country_code}.m3u` |
| By Category | `streams/categories/{category}.m3u` |

**Use in your IPTV player:**
- **VLC**: Media → Open Network Stream → paste URL
- **Kodi**: Install PVR IPTV Simple Client → configure M3U URL
- **Jellyfin**: Live TV → Add Tuner → M3U Tuner → paste URL
- **IPTV Smarters / GSE IPTV**: Add Playlist → URL → paste

---

## 🕷 Discovery Engine

The discovery engine crawls the following public M3U sources by default:

| Source | Label |
|---|---|
| `iptv-org.github.io/iptv/index.m3u` | IPTV-Org Index |
| `github.com/Free-TV/IPTV` | Free-TV |
| `github.com/jnk22/kodinerds-iptv` | KodiNerds |
| + per-country streams | US, GB, DE, RU, FR, ES, IT, TR, IN, BR, JP, CN |

You can add any custom public M3U URL via the **🕷 Discover New Streams** button in the app.

---

## 🛠 Node.js Scripts (Optional)

```bash
npm install   # No dependencies needed — pure Node.js built-ins

# Discover and download all streams
node scripts/crawl.js

# Validate stream availability
node scripts/validate.js --remove-dead

# Generate per-country / per-category playlists
node scripts/generate.js

# Normalize and deduplicate channel data
node scripts/format.js --sort name --dedup
```

See [docs/api.html](docs/api.html) for full script documentation.

---

## 📁 Project Structure

```
easyorgtv/
├── index.html              # Main application
├── assets/
│   ├── style.css           # Stylesheet
│   ├── app.js              # Discovery engine + UI
│   └── favicon.svg
├── streams/
│   ├── index.m3u           # All channels (generated)
│   ├── {country}.m3u       # Per-country (generated)
│   └── categories/
│       └── {cat}.m3u       # Per-category (generated)
├── scripts/
│   ├── crawl.js            # Node.js crawler
│   ├── validate.js         # Stream health checker
│   ├── generate.js         # Playlist generator
│   └── format.js           # Data formatter
├── docs/
│   ├── index.html          # Documentation
│   ├── guide.html          # User guide
│   ├── api.html            # API reference
│   ├── faq.html            # FAQ
│   ├── terms.html          # Terms of service
│   ├── privacy.html        # Privacy policy
│   ├── dmca.html           # DMCA / Takedown
│   └── disclaimer.html     # Disclaimer
└── README.md
```

---

## 🤝 Contributing

Contributions are welcome! You can:

- 🐛 **Report broken streams** — use the 🚩 button in the app
- ➕ **Add new M3U sources** — open a GitHub Issue with the URL
- 💻 **Improve the code** — fork and submit a Pull Request
- 🌐 **Translate the UI** — help make Easyorgtv multilingual
- 📖 **Improve docs** — fix typos, add examples

---

## ⚖️ Legal

- Easyorgtv is released under the **[Unlicense](https://unlicense.org)** (public domain)
- We **do not host any content** — we only index publicly accessible streams
- For DMCA / takedown requests: [legal@easyorgtv.net](mailto:legal@easyorgtv.net) · [DMCA Policy](docs/dmca.html)
- See [Terms of Service](docs/terms.html) · [Privacy Policy](docs/privacy.html) · [Disclaimer](docs/disclaimer.html)

---

<div align="center">
Made with ❤️ by the Easyorgtv contributors · <a href="https://unlicense.org">Unlicense</a>
</div>
