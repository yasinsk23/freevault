"""Build backend/app/seed_extra.py from the curated source lists.

Uses the authenticated `gh` CLI to fetch public repository metadata. Repositories
without a recognized OSI license are skipped and reported, because the seed
loader only accepts licenses on FreeVault's allowlist.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, "backend")
from app.seed_data import APPS, CATEGORIES, PLATFORMS  # noqa: E402
from app.services.verification import ALLOWED_SPDX, LICENSE_ALIASES  # noqa: E402
from app.utils import canonicalize_repository_url, slugify  # noqa: E402

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "backend" / "app" / "seed_extra.py"

EXTRA_CATEGORIES = [
    {
        "name": "Books & Reading",
        "slug": "books-reading",
        "description": "Read ebooks, comics, and documents with open-source readers that respect your library.",
        "icon": "book-open",
        "accent": "#f59e0b",
        "sort_order": 9,
    }
]

# Each entry: (display name or None, repository, default platforms, software type)
GROUPS: list[tuple[str, list[tuple[str | None, str, list[str], str]]]] = [
    ("video-audio", [
        ("BitChord", "kushagrasinghx/BitChord", ["Android"], "Mobile application"),
        ("SimpMusic", "maxrave-dev/SimpMusic", ["Android"], "Mobile application"),
        ("Blazify", "rajendra7169/blazify", ["Android"], "Mobile application"),
        ("Metrolist", "MetrolistGroup/Metrolist", ["Android"], "Mobile application"),
        ("RiMusic", "fast4x/RiMusic", ["Android"], "Mobile application"),
        ("Nuclear", "nukeop/nuclear", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("OuterTune", "OuterTune/OuterTune", ["Android"], "Mobile application"),
        ("ViMusic", "vfsfitvnm/ViMusic", ["Android"], "Mobile application"),
        ("InnerTune", "z-huang/InnerTune", ["Android"], "Mobile application"),
        ("Spotube", "KRTirtho/spotube", ["Windows", "macOS", "Linux", "Android"], "Desktop application"),
        ("NoFlix", "zobaer53/NoFlix", ["Android"], "Mobile application"),
        ("CloudStream", "recloudstream/cloudstream", ["Android"], "Mobile application"),
        ("Opal Player", "Opal-Player/Opal", ["Android"], "Mobile application"),
        ("Conduit", "ConduitApp/Conduit", ["Android"], "Mobile application"),
        ("Streamflix Reborn", "streamflix-reborn/streamflix", ["Android"], "Mobile application"),
        ("Flixquest", "flixquest/flixquest", ["Android"], "Mobile application"),
        ("Jellyfin", "jellyfin/jellyfin", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("KinoPulse", "criss-paz/kinopulse-app", ["Android"], "Mobile application"),
        ("Cinemax", "nguyenwoong20/Cinemax-Flutter-App", ["Android"], "Mobile application"),
        ("Kinosail", "Kinosail/kinosail", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("JellyPlay", "raulshma/jellyplay", ["Android"], "Mobile application"),
        ("Shotcut", "mltframework/shotcut", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("OpenShot", "OpenShot/openshot-qt", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("OpenCut", "OpenCut-app/OpenCut", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("Olive", "olive-editor/olive", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("LosslessCut", "mifi/lossless-cut", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Natron", "NatronGitHub/Natron", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Gyroflow", "gyroflow/gyroflow", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("FFmpeg", "FFmpeg/FFmpeg", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("HandBrake", "HandBrake/HandBrake", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Subtitle Edit", "SubtitleEdit/subtitleedit", ["Windows", "Linux"], "Desktop application"),
        ("VapourSynth", "vapoursynth/vapoursynth", ["Windows", "macOS", "Linux"], "Library or framework"),
    ]),
    ("books-reading", [
        ("Readest", "readest/readest", ["Windows", "macOS", "Linux", "Android", "iOS"], "Desktop application"),
        ("Koodo Reader", "koodo-reader/koodo-reader", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("KOReader", "koreader/koreader", ["Windows", "macOS", "Linux", "Android"], "Desktop application"),
        ("Calibre", "kovidgoyal/calibre", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Thorium Reader", "edrlab/thorium-reader", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Foliate", "johnfactotum/foliate", ["Linux"], "Desktop application"),
        ("SumatraPDF", "sumatrapdfreader/sumatrapdf", ["Windows"], "Desktop application"),
        ("Legado", "gedoor/legado", ["Android"], "Mobile application"),
        ("Theorem", "fundaments-work/theorem", ["Web"], "Self-hosted application"),
        ("GBook", "Gsweya/eBook", ["Web"], "Browser-based application"),
        ("Mozilla PDF.js", "mozilla/pdf.js", ["Web"], "Library or framework"),
    ]),
    ("ai-machine-learning", [
        ("OpenCode", "anomalyco/opencode", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Cline", "cline/cline", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("Aider", "Aider-AI/aider", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Continue", "continuedev/continue", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("OpenHands", "All-Hands-AI/OpenHands", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Goose", "block/goose", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Tabby", "TabbyML/tabby", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("SWE-agent", "SWE-agent/SWE-agent", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Plandex", "plandex-ai/plandex", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Roo Code", "RooCodeInc/Roo-Code", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("Jan", "menloresearch/jan", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Open WebUI", "open-webui/open-webui", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("AnythingLLM", "Mintplex-Labs/anything-llm", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("llama.cpp", "ggml-org/llama.cpp", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("LocalAI", "mudler/LocalAI", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Llama Coder", "Nutlope/llama-coder", ["Web"], "Browser-based application"),
        ("InvokeAI", "invoke-ai/InvokeAI", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("AUTOMATIC1111", "AUTOMATIC1111/stable-diffusion-webui", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("Krita AI Diffusion", "Acly/krita-ai-diffusion", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Upscayl", "upscayl/upscayl", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Real-ESRGAN", "xinntao/Real-ESRGAN", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Fooocus", "lllyasviel/Fooocus", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("GFPGAN", "TencentARC/GFPGAN", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("CodeFormer", "sczhou/CodeFormer", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("LaMa Cleaner", "Sanster/lama-cleaner", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("SUPIR", "Fanghua-Yu/SUPIR", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Wan 2.2", "Wan-Video/Wan2.2", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Stable Video Diffusion", "Stability-AI/generative-models", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("VideoCrafter", "AILab-CVC/VideoCrafter", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Open-Sora", "hpcaitech/Open-Sora", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("AnimateDiff", "guoyww/AnimateDiff", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("RIFE", "hzwer/ECCV2022-RIFE", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Whisper", "openai/whisper", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("faster-whisper", "SYSTRAN/faster-whisper", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("Piper TTS", "rhasspy/piper", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Coqui TTS", "coqui-ai/TTS", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("Fish Speech", "fishaudio/fish-speech", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("GPT-SoVITS", "RVC-Boss/GPT-SoVITS", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Demucs", "facebookresearch/demucs", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Ultimate Vocal Remover", "Anjok07/ultimatevocalremovergui", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Dify", "langgenius/dify", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("LlamaIndex", "run-llama/llama_index", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("LangChain", "langchain-ai/langchain", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("Haystack", "deepset-ai/haystack", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("RAGFlow", "infiniflow/ragflow", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Marker", "datalab-to/marker", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("n8n", "n8n-io/n8n", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Activepieces", "activepieces/activepieces", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("AutoGen", "microsoft/autogen", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("CrewAI", "crewAIInc/crewAI", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("LangGraph", "langchain-ai/langgraph", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("Browser Use", "browser-use/browser-use", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("Skyvern", "Skyvern-AI/skyvern", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("UI-TARS", "bytedance/UI-TARS", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("Diffusers", "huggingface/diffusers", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("Unsloth", "unslothai/unsloth", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("LiteLLM", "BerriAI/litellm", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("DSPy", "stanfordnlp/dspy", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("ChromaDB", "chroma-core/chroma", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("Qdrant", "qdrant/qdrant", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("FAISS", "facebookresearch/faiss", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("PrivateGPT", "zylon-ai/private-gpt", ["Windows", "macOS", "Linux"], "Self-hosted application"),
        ("Quivr", "QuivrHQ/quivr", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Khoj", "khoj-ai/khoj", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
    ]),
    ("photo-design", [
        ("PhotoDemon", "tannerhelland/PhotoDemon", ["Windows"], "Desktop application"),
        ("darktable", "darktable-org/darktable", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("RawTherapee", "RawTherapee/RawTherapee", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("digiKam", "KDE/digikam", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Pinta", "PintaProject/Pinta", ["Windows", "macOS", "Linux"], "Desktop application"),
    ]),
    ("education", [
        ("Open edX", "openedx/edx-platform", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Canvas LMS", "instructure/canvas-lms", ["Web"], "Self-hosted application"),
        ("Chamilo", "chamilo/chamilo-lms", ["Web"], "Self-hosted application"),
        ("Frappe LMS", "frappe/lms", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("ILIAS", "ILIAS-eLearning/ILIAS", ["Web"], "Self-hosted application"),
        ("Mochi", "mochi-mixer/mochi", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("Mnemosyne", "mnemosyne-proj/mnemosyne", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("OpenCards", "OpenCards/OpenCards", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("freeCodeCamp", "freeCodeCamp/freeCodeCamp", ["Web"], "Browser-based application"),
        ("The Odin Project", "TheOdinProject/curriculum", ["Web"], "Browser-based application"),
        ("Exercism", "exercism/exercism", ["Windows", "macOS", "Linux", "Web"], "Command-line tool"),
        ("Teach Yourself CS", "ossu/computer-science", ["Web"], "Browser-based application"),
        ("GeoGebra", "geogebra/geogebra", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("SageMath", "sagemath/sage", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Jupyter Notebook", "jupyter/notebook", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Manim", "ManimCommunity/manim", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("KiCad", "KiCad/kicad-source-mirror", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Scilab", "scilab/scilab", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("TeachYourselfCS", "teachyourselfcs/teachyourselfcs", ["Web"], "Browser-based application"),
        ("Public APIs", "public-apis/public-apis", ["Web"], "Library or framework"),
        ("Free Programming Books", "EbookFoundation/free-programming-books", ["Web"], "Library or framework"),
        ("Developer Roadmaps", "kamranahmedse/developer-roadmap", ["Web"], "Browser-based application"),
        ("Awesome Python", "vinta/awesome-python", ["Web"], "Library or framework"),
        ("Awesome Free AI Tools", "mdruhulkuddus/awesome-free-ai-tools", ["Web"], "Library or framework"),
        ("Awesome Free AI", "vinjivani777/awesome-free-ai", ["Web"], "Library or framework"),
        ("Awesome Free AI (Faizan)", "Faizan-khan144/awesome-free-ai", ["Web"], "Library or framework"),
        ("Awesome Free Models", "alksnd/awesome-free-models", ["Web"], "Library or framework"),
        ("Awesome OSS AI", "chadcorp/awesome-oss-ai", ["Web"], "Library or framework"),
    ]),
    ("productivity", [
        ("Joplin", "laurent22/joplin", ["Windows", "macOS", "Linux", "Android", "iOS"], "Desktop application"),
        ("SiYuan", "siyuan-note/siyuan", ["Windows", "macOS", "Linux", "Android", "Web"], "Desktop application"),
        ("AFFiNE", "toeverything/AFFiNE", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("TriliumNext", "TriliumNext/Trilium", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("Anytype", "anyproto/anytype-ts", ["Windows", "macOS", "Linux", "Android", "iOS"], "Desktop application"),
        ("SilverBullet", "silverbulletmd/silverbullet", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Memos", "usememos/memos", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Vikunja", "go-vikunja/vikunja", ["Windows", "macOS", "Linux", "Android", "Web"], "Self-hosted application"),
        ("Focalboard", "mattermost-community/focalboard", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Plane", "makeplane/plane", ["Web"], "Self-hosted application"),
        ("Huly", "hcengineering/platform", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Taskwarrior", "GothenburgBitFactory/taskwarrior", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Cal.com", "calcom/cal.com", ["Web"], "Self-hosted application"),
        ("Nextcloud Calendar", "nextcloud/calendar", ["Web"], "Self-hosted application"),
        ("Radicale", "Kozea/Radicale", ["Windows", "macOS", "Linux"], "Self-hosted application"),
        ("Nextcloud", "nextcloud/server", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Immich", "immich-app/immich", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Self-hosted application"),
        ("Filestash", "mickael-kerjean/filestash", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("File Browser", "filebrowser/filebrowser", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Node-RED", "node-red/node-red", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Huginn", "huginn/huginn", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Windmill", "windmill-labs/windmill", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Kestra", "kestra-io/kestra", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Trigger.dev", "triggerdotdev/trigger.dev", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("ActivityWatch", "ActivityWatch/activitywatch", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Kimai", "kimai/kimai", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Traggo", "traggo/server", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Habitica", "HabitRPG/habitica", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Self-hosted application"),
        ("TimeTagger", "almarklein/timetagger", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Pomatez", "zidoro/pomatez", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Element", "element-hq/element-web", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Browser-based application"),
        ("Mattermost", "mattermost/mattermost", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Self-hosted application"),
        ("Rocket.Chat", "RocketChat/Rocket.Chat", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Self-hosted application"),
        ("Zulip", "zulip/zulip", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Self-hosted application"),
        ("Matrix Synapse", "matrix-org/synapse", ["Windows", "macOS", "Linux"], "Self-hosted application"),
        ("MiroTalk", "miroslavpejic85/mirotalk", ["Web"], "Self-hosted application"),
        ("ONLYOFFICE DocumentServer", "ONLYOFFICE/DocumentServer", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("CryptPad", "cryptpad/cryptpad", ["Web"], "Self-hosted application"),
        ("Etherpad", "ether/etherpad-lite", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("HedgeDoc", "hedgedoc/hedgedoc", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Excalidraw", "excalidraw/excalidraw", ["Web"], "Browser-based application"),
        ("Draw.io", "jgraph/drawio", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("Homepage", "gethomepage/homepage", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Homarr", "homarr-labs/homarr", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Glance", "glanceapp/glance", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Dashy", "Lissy93/dashy", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Flame", "pawelmalak/flame", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Organizr", "causefx/Organizr", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Stirling-PDF", "Stirling-Tools/Stirling-PDF", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("MarkText", "marktext/marktext", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Paperless-ngx", "paperless-ngx/paperless-ngx", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
    ]),
    ("privacy-security", [
        ("Bitwarden", "bitwarden/clients", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Desktop application"),
        ("KeePassDX", "Kunzisoft/KeePassDX", ["Android"], "Mobile application"),
        ("Vaultwarden", "dani-garcia/vaultwarden", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Proton Authenticator", "ProtonMail/authenticator", ["Android", "iOS"], "Mobile application"),
        ("Aegis Authenticator", "beemdevelopment/Aegis", ["Android"], "Mobile application"),
        ("Brave", "brave/brave-browser", ["Windows", "macOS", "Linux", "Android", "iOS"], "Desktop application"),
        ("Firefox", "mozilla-firefox/firefox", ["Windows", "macOS", "Linux", "Android", "iOS"], "Desktop application"),
        ("Tor Browser", "torproject/tor-browser", ["Windows", "macOS", "Linux", "Android"], "Desktop application"),
        ("Mullvad Browser", "mullvad/mullvad-browser", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("DuckDuckGo Android", "duckduckgo/Android", ["Android"], "Mobile application"),
        ("uBlock Origin", "gorhill/uBlock", ["Windows", "macOS", "Linux", "Android", "Web"], "Browser-based application"),
        ("Privacy Badger", "EFForg/privacybadger", ["Windows", "macOS", "Linux", "Web"], "Browser-based application"),
        ("ClearURLs", "ClearURLs/Addon", ["Windows", "macOS", "Linux", "Web"], "Browser-based application"),
        ("VeraCrypt", "veracrypt/VeraCrypt", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("age", "FiloSottile/age", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Picocrypt", "HACKERALERT/Picocrypt", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("OnionShare", "onionshare/onionshare", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Magic Wormhole", "magic-wormhole/magic-wormhole", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Standard Notes", "standardnotes/app", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Desktop application"),
        ("Wireshark", "wireshark/wireshark", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Nmap", "nmap/nmap", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("OpenWrt", "openwrt/openwrt", ["Linux"], "Self-hosted application"),
        ("Pi-hole", "pi-hole/pi-hole", ["Linux"], "Self-hosted application"),
        ("AdGuard Home", "AdguardTeam/AdGuardHome", ["Windows", "macOS", "Linux"], "Self-hosted application"),
        ("Suricata", "OISF/suricata", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Zeek", "zeek/zeek", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("CrowdSec", "crowdsecurity/crowdsec", ["Windows", "macOS", "Linux"], "Self-hosted application"),
        ("OWASP ZAP", "zaproxy/zaproxy", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("OWASP Juice Shop", "juice-shop/juice-shop", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Trivy", "aquasecurity/trivy", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Semgrep", "semgrep/semgrep", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Gitleaks", "gitleaks/gitleaks", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("OSV Scanner", "google/osv-scanner", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Lynis", "CISOfy/lynis", ["Linux"], "Command-line tool"),
        ("Wazuh", "wazuh/wazuh", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Falco", "falcosecurity/falco", ["Linux"], "Self-hosted application"),
        ("Tails", "tails/tails", ["Linux"], "Self-hosted application"),
        ("Qubes OS", "QubesOS/qubes-installer-qubes-os", ["Linux"], "Self-hosted application"),
        ("Signal Android", "signalapp/Signal-Android", ["Android"], "Mobile application"),
        ("SimpleX Chat", "simplex-chat/simplex-chat", ["Windows", "macOS", "Linux", "Android", "iOS"], "Desktop application"),
        ("Briar", "briar/briar", ["Android", "Linux"], "Mobile application"),
        ("Session", "oxen-io/session-android", ["Android"], "Mobile application"),
        ("Jami", "savoirfairelinux/jami-client-android", ["Windows", "macOS", "Linux", "Android", "iOS"], "Desktop application"),
        ("Exodus Privacy", "Exodus-Privacy/exodus", ["Android"], "Mobile application"),
        ("Scrambled Exif", "guardianproject/ScrambledExif", ["Android"], "Mobile application"),
        ("ImageOptim", "ImageOptim/ImageOptim", ["macOS"], "Desktop application"),
        ("MAT2", "mat2-project/mat2", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Portmaster", "safing/portmaster", ["Windows", "Linux"], "Desktop application"),
        ("NetGuard", "M66B/NetGuard", ["Android"], "Mobile application"),
        ("RethinkDNS", "celzero/rethink-app", ["Android"], "Mobile application"),
        ("OpenSnitch", "evilsocket/opensnitch", ["Linux"], "Desktop application"),
    ]),
    ("utilities", [
        ("PowerToys", "microsoft/PowerToys", ["Windows"], "Desktop application"),
        ("Everything", "voidtools/Everything", ["Windows"], "Desktop application"),
        ("ShareX", "ShareX/ShareX", ["Windows"], "Desktop application"),
        ("Files", "files-community/Files", ["Windows"], "Desktop application"),
        ("Flow Launcher", "Flow-Launcher/Flow.Launcher", ["Windows"], "Desktop application"),
        ("EverythingToolbar", "srwi/EverythingToolbar", ["Windows"], "Desktop application"),
        ("PeaZip", "peazip/PeaZip", ["Windows", "Linux"], "Desktop application"),
        ("RenderDoc", "baldurk/renderdoc", ["Windows", "Linux"], "Desktop application"),
        ("FreeFileSync", "FreeFileSync/FreeFileSync", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Double Commander", "doublecmd/doublecmd", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("RustDesk", "rustdesk/rustdesk", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Desktop application"),
        ("scrcpy", "Genymobile/scrcpy", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Ventoy", "ventoy/Ventoy", ["Windows", "Linux"], "Desktop application"),
        ("Obtainium", "ImranR98/Obtainium", ["Android"], "Mobile application"),
        ("KDE Connect", "KDE/kdeconnect-android", ["Android", "Linux"], "Mobile application"),
        ("Fossify File Manager", "FossifyOrg/File-Manager", ["Android"], "Mobile application"),
        ("HeliBoard", "Helium314/HeliBoard", ["Android"], "Mobile application"),
        ("Droid-ify", "Droid-ify/client", ["Android"], "Mobile application"),
        ("Neo Store", "NeoApplications/Neo-Store", ["Android"], "Mobile application"),
        ("WinUtil", "ChrisTitusTech/winutil", ["Windows"], "Desktop application"),
        ("Windows Terminal", "microsoft/terminal", ["Windows"], "Desktop application"),
        ("UniGetUI", "UniGetUI/UniGetUI", ["Windows"], "Desktop application"),
        ("GlazeWM", "GlazeWM/GlazeWM", ["Windows"], "Desktop application"),
        ("AutoHotkey", "AutoHotkey/AutoHotkey", ["Windows"], "Desktop application"),
        ("CopyQ", "hluk/CopyQ", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Yazi", "sxyazi/yazi", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Zed", "zed-industries/zed", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("ImHex", "ImHex/ImHex", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("bat", "sharkdp/bat", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("fzf", "junegunn/fzf", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("ripgrep", "BurntSushi/ripgrep", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("fd", "sharkdp/fd", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Flameshot", "Flameshot-org/flameshot", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("BleachBit", "bleachbit/bleachbit", ["Windows", "Linux"], "Desktop application"),
        ("Glances", "nicolargo/glances", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("btop", "aristocratos/btop", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Awesome Free Apps", "Axorax/awesome-free-apps", ["Web"], "Library or framework"),
        ("Awesome Tools", "kritagyadubey/awesome-tools", ["Web"], "Library or framework"),
        ("Awesome Repositories", "cheesewhe/awesome-repositories-collection", ["Web"], "Library or framework"),
        ("Rad Windows", "inchwormz/rad-windows", ["Web"], "Library or framework"),
        ("Open Source Android Apps", "pcqpcq/open-source-android-apps", ["Web"], "Library or framework"),
    ]),
    ("utilities", [
        ("Lively Wallpaper", "rocksdanister/lively", ["Windows"], "Desktop application"),
        ("TranslucentTB", "TranslucentTB/TranslucentTB", ["Windows"], "Desktop application"),
        ("ExplorerPatcher", "valinet/ExplorerPatcher", ["Windows"], "Desktop application"),
        ("Windhawk", "ramensoftware/windhawk", ["Windows"], "Desktop application"),
        ("QuickLook", "QL-Win/QuickLook", ["Windows"], "Desktop application"),
        ("Auto Dark Mode", "AutoDarkMode/Windows-Auto-Night-Mode", ["Windows"], "Desktop application"),
        ("RapidEE", "torchgm/RapidEE", ["Windows"], "Desktop application"),
        ("mpv", "mpv-player/mpv", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("MPC-HC", "clsid2/mpc-hc", ["Windows"], "Desktop application"),
    ]),
    ("video-audio", [
        ("Kodi", "xbmc/xbmc", ["Windows", "macOS", "Linux", "Android"], "Desktop application"),
        ("FreeTube", "FreeTubeApp/FreeTube", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("yt-dlp", "yt-dlp/yt-dlp", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("WezTerm", "wez/wezterm", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Prism Launcher", "PrismLauncher/PrismLauncher", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("aria2", "aria2/aria2", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("qBittorrent", "qbittorrent/qBittorrent", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("NewPipe", "TeamNewPipe/NewPipe", ["Android"], "Mobile application"),
        ("AntennaPod", "AntennaPod/AntennaPod", ["Android"], "Mobile application"),
    ]),
    ("photo-design", [
        ("Krita", "KDE/krita", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("GIMP", "GNOME/gimp", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Inkscape", "inkscape/inkscape", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Blender", "blender/blender", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("PhotoGIMP", "PhotoGIMP/PhotoGIMP", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("FreeCAD", "FreeCAD/FreeCAD", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("OpenSCAD", "openscad/openscad", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Aseprite", "aseprite/aseprite", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Drawing", "maoschanz/drawing", ["Linux"], "Desktop application"),
    ]),
    ("development", [
        ("VSCodium", "VSCodium/vscodium", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Neovim", "neovim/neovim", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Helix", "helix-editor/helix", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Ghostty", "mitchellh/ghostty", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Oh My Posh", "ohmyposh/ohmyposh", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("uv", "astral-sh/uv", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("Nerd Fonts", "ryanoasis/nerd-fonts", ["Windows", "macOS", "Linux"], "Library or framework"),
        ("direnv", "direnv/direnv", ["Windows", "macOS", "Linux"], "Command-line tool"),
        ("DBeaver", "dbeaver/dbeaver", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Beekeeper Studio", "beekeeper-studio/beekeeper-studio", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Hoppscotch", "hoppscotch/hoppscotch", ["Windows", "macOS", "Linux", "Web"], "Desktop application"),
        ("Insomnia", "Kong/insomnia", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Redis", "redis/redis", ["Windows", "macOS", "Linux"], "Self-hosted application"),
        ("ClickHouse", "ClickHouse/ClickHouse", ["Windows", "macOS", "Linux"], "Self-hosted application"),
        ("MongoDB", "mongodb/mongo", ["Windows", "macOS", "Linux"], "Self-hosted application"),
        ("Neo4j", "neo4j/neo4j", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("Hasura", "Hasura/graphql-engine", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
    ]),
    ("privacy-security", [
        ("Cryptomator", "cryptomator/cryptomator", ["Windows", "macOS", "Linux", "Android", "iOS"], "Desktop application"),
        ("Ente Auth", "ente-io/ente", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Desktop application"),
        ("Orbot", "guardianproject/orbot", ["Android"], "Mobile application"),
        ("Auditor", "GrapheneOS/Auditor", ["Android"], "Mobile application"),
        ("Proton VPN", "ProtonVPN/android-app", ["Android"], "Mobile application"),
        ("PCAPdroid", "nvllsvm/PCAPdroid", ["Android"], "Mobile application"),
        ("WireGuard", "WireGuard/wireguard-android", ["Android"], "Mobile application"),
    ]),
    ("productivity", [
        ("AppFlowy", "AppFlowy-IO/AppFlowy", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Desktop application"),
        ("Notesnook", "streetwriters/notesnook", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Desktop application"),
        ("Jitsi Meet", "jitsi/jitsi-meet", ["Windows", "macOS", "Linux", "Android", "iOS", "Web"], "Self-hosted application"),
        ("Mumble", "mumble-voip/mumble", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Delta Chat", "DeltaChat/deltachat-android", ["Android", "iOS"], "Mobile application"),
    ]),
    ("education", [
        ("Anki", "ankitects/anki", ["Windows", "macOS", "Linux", "Android", "iOS"], "Desktop application"),
        ("Kiwix", "kiwix/kiwix", ["Windows", "macOS", "Linux", "Android"], "Desktop application"),
        ("Kolibri", "learningequality/kolibri", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("OpenBoard", "OpenBoard-org/OpenBoard", ["Windows", "macOS", "Linux"], "Desktop application"),
        ("Oppia", "oppia/oppia", ["Web"], "Self-hosted application"),
        ("Mermaid", "mermaid-js/mermaid", ["Web"], "Library or framework"),
        ("Penpot", "penpot/penpot", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
    ]),
    ("utilities", [
        ("Organic Maps", "organicmaps/organicmaps", ["Android", "iOS"], "Mobile application"),
        ("OsmAnd", "osmandapp/OsmAnd", ["Android", "iOS"], "Mobile application"),
        ("Home Assistant", "home-assistant/core", ["Windows", "macOS", "Linux", "Web"], "Self-hosted application"),
        ("ESPHome", "esphome/esphome", ["Windows", "macOS", "Linux"], "Command-line tool"),
    ]),
]

CATEGORY_META = {c["slug"]: c for c in CATEGORIES + EXTRA_CATEGORIES}

# Repositories that were renamed or transferred since these lists were written.
REPO_OVERRIDES = {
    "krtirtho/spotube": "team-spotube/spotube",
    "streamflix-reborn/streamflix": "streamflix-reborn2/streamflix-reborn",
    "all-hands-ai/openhands": "OpenHands/OpenHands",
    "block/goose": "aaif-goose/goose",
    "menloresearch/jan": "janhq/jan",
    "nutlope/llama-coder": "ex3ndr/llama-coder",
    "quivrhq/quivr": "The-Vibe-Company/quivr",
    "openedx/edx-platform": "openedx/openedx-platform",
    "kamranahmedse/developer-roadmap": "nilbuild/developer-roadmap",
    "calcom/cal.com": "calcom/cal.diy",
    "matrix-org/synapse": "element-hq/synapse",
    "ether/etherpad-lite": "ether/etherpad",
    "helium314/helioboard": "HeliBorg/HeliBoard",
    "unigetui/unigetui": "Devolutions/UniGetUI",
    "glazewm/glazewm": "glzr-io/glazewm",
    "imhex/imhex": "WerWolv/ImHex",
    "rocksdanister/lively": "lively-community/lively",
    "mitchellh/ghostty": "ghostty-org/ghostty",
    "ohmyposh/ohmyposh": "JanDeDobbeleer/oh-my-posh",
    "photogimp/photogimp": "Diolinux/PhotoGIMP",
    "kiwix/kiwix": "kiwix/kiwix-desktop",
    "nvllsvm/pcapdroid": "emanuele-f/PCAPdroid",
}

# Projects whose GitHub metadata reports NOASSERTION or no license because the
# repository combines or supplements a standard OSI license. Every override
# below is based on the project's own LICENSE file, using the primary license.
LICENSE_OVERRIDES = {
    "ffmpeg/ffmpeg": "LGPL-2.1-or-later",
    "handbrake/handbrake": "GPL-2.0-only",
    "openshot/openshot-qt": "GPL-3.0-only",
    "janhq/jan": "Apache-2.0",
    "ailab-cvc/videocrafter": "Apache-2.0",
    "anjok07/ultimatevocalremovergui": "MIT",
    "activepieces/activepieces": "MIT",
    "berriai/litellm": "MIT",
    "tannerhelland/photodemon": "BSD-3-Clause",
    "openedx/openedx-platform": "AGPL-3.0-only",
    "geogebra/geogebra": "GPL-3.0-only",
    "sagemath/sage": "GPL-3.0-only",
    "laurent22/joplin": "AGPL-3.0-or-later",
    "toeverything/affine": "MIT",
    "mattermost-community/focalboard": "AGPL-3.0-only",
    "habitrpg/habitica": "GPL-3.0-only",
    "mattermost/mattermost": "AGPL-3.0-only",
    "rocketchat/rocket.chat": "MIT",
    "miroslavpejic85/mirotalk": "AGPL-3.0-only",
    "stirling-tools/stirling-pdf": "MIT",
    "bitwarden/clients": "GPL-3.0-only",
    "mozilla-firefox/firefox": "MPL-2.0",
    "mullvad/mullvad-browser": "MPL-2.0",
    "efforg/privacybadger": "GPL-3.0-only",
    "onionshare/onionshare": "GPL-3.0-only",
    "openwrt/openwrt": "GPL-2.0-only",
    "zeek/zeek": "BSD-3-Clause",
    "wazuh/wazuh": "AGPL-3.0-only",
    "briar/briar": "GPL-3.0-only",
    "srwi/everythingtoolbar": "MIT",
    "zed-industries/zed": "GPL-3.0-only",
    "werwolv/imhex": "GPL-2.0-only",
    "nicolargo/glances": "LGPL-3.0-only",
    "lively-community/lively": "GPL-3.0-only",
    "mpv-player/mpv": "GPL-2.0-or-later",
    "wezterm/wezterm": "MIT",
    "qbittorrent/qbittorrent": "GPL-2.0-or-later",
    "gnome/gimp": "GPL-3.0-or-later",
    "inkscape/inkscape": "GPL-3.0-or-later",
    "blender/blender": "GPL-3.0-or-later",
    "openscad/openscad": "GPL-2.0-or-later",
    "neovim/neovim": "Apache-2.0",
    "ryanoasis/nerd-fonts": "MIT",
    "beekeeper-studio/beekeeper-studio": "GPL-3.0-only",
    "redis/redis": "AGPL-3.0-only",
    "mumble-voip/mumble": "BSD-3-Clause",
    "ankitects/anki": "AGPL-3.0-only",
    "organicmaps/organicmaps": "Apache-2.0",
    "osmandapp/osmand": "GPL-3.0-only",
    "esphome/esphome": "GPL-3.0-only",
    "guardianproject/orbot-android": "GPL-3.0-only",
    "pi-hole/pi-hole": "AGPL-3.0-only",
}

PLATFORM_MARKERS = {
    "Windows": ("windows", "win32", "win64", "winget"),
    "macOS": ("macos", "mac os", "macosx", "osx", "darwin"),
    "Linux": ("linux", "ubuntu", "debian", "flatpak", "appimage", "arch"),
    "Android": ("android", "fdroid", "f-droid"),
    "iOS": ("ios", "iphone", "ipad"),
    "Web": ("web", "webapp", "browser", "self-hosted", "selfhosted", "docker"),
}

existing_repos = {canonicalize_repository_url(a["repo"]).lower() for a in APPS}
existing_slugs = {a["slug"] for a in APPS}
existing_names = {a["name"].strip().lower() for a in APPS}
used_repos: set[str] = set()
used_slugs: set[str] = set()
used_names: set[str] = set()
skipped: list[tuple[str, str]] = []


def run_json(args: list[str]):
    proc = subprocess.run(args, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if proc.returncode != 0:
        return None
    try:
        return json.loads(proc.stdout)
    except json.JSONDecodeError:
        return None


def fetch(entry: tuple[str | None, str, list[str], str]):
    display, repo, platforms, software_type = entry
    resolved = REPO_OVERRIDES.get(repo.lower(), repo)
    payload = run_json(["gh", "api", f"repos/{resolved}"])
    if not payload:
        return display, repo, platforms, software_type, None, None, "not found or inaccessible"
    release = run_json(["gh", "api", f"repos/{resolved}/releases/latest"])
    return display, repo, platforms, software_type, payload, release, None


def normalize_license(value):
    if not value:
        return None
    return LICENSE_ALIASES.get(value, value)


def iso_day(value):
    if not value:
        return None
    return str(value)[:10]


def main():
    entries = []
    repo_category = {}
    for category_slug, items in GROUPS:
        for entry in items:
            entries.append(entry)
            repo_category[entry[1].lower()] = category_slug
    results = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = {pool.submit(fetch, entry): entry for entry in entries}
        for future in as_completed(futures):
            results.append(future.result())

    # Preserve source order for stable output.
    order = {entry[1].lower(): i for i, entry in enumerate(entries)}
    results.sort(key=lambda item: order.get(item[1].lower(), 9999))

    apps = []
    for display, repo, platforms, software_type, payload, release, error in results:
        if error:
            skipped.append((repo, error))
            continue
        canonical = canonicalize_repository_url(payload.get("html_url") or f"https://github.com/{repo}")
        if canonical.lower() in existing_repos or canonical.lower() in used_repos:
            skipped.append((repo, "duplicate repository"))
            continue
        spdx = normalize_license((payload.get("license") or {}).get("spdx_id"))
        spdx = (
            LICENSE_OVERRIDES.get((payload.get("full_name") or repo).lower())
            or LICENSE_OVERRIDES.get(repo.lower())
            or spdx
        )
        if spdx not in ALLOWED_SPDX:
            skipped.append((repo, f"license not allowlisted: {spdx or 'none'}"))
            continue
        if payload.get("archived"):
            skipped.append((repo, "archived"))
            continue

        owner, repo_name = (payload.get("full_name") or repo).split("/", 1)
        category_slug = repo_category.get(repo.lower(), "utilities")
        name = (display or payload.get("name") or repo_name).strip()
        if name.lower() in existing_names or name.lower() in used_names:
            skipped.append((repo, "duplicate application name"))
            continue
        base_slug = slugify(name)
        slug = base_slug
        if slug in existing_slugs or slug in used_slugs:
            slug = slugify(f"{owner}-{repo_name}")
        counter = 2
        while slug in existing_slugs or slug in used_slugs:
            slug = slugify(f"{base_slug}-{counter}")
            counter += 1
        used_slugs.add(slug)
        used_repos.add(canonical.lower())
        used_names.add(name.lower())

        topics = payload.get("topics") or []
        description = (payload.get("description") or "").strip()
        if len(description) < 20:
            description = f"{name} is an open-source project published on GitHub."
        text = " ".join([description, " ".join(topics), payload.get("language") or ""]).lower()
        platforms = list(platforms)
        for platform, markers in PLATFORM_MARKERS.items():
            if any(re.search(rf"(?<![a-z0-9]){re.escape(m)}(?![a-z0-9])", text) for m in markers):
                if platform not in platforms:
                    platforms.append(platform)
        platforms = [p for p in PLATFORMS if p in set(platforms)] or ["Windows", "macOS", "Linux"]

        pushed = payload.get("pushed_at") or payload.get("updated_at")
        pushed_day = iso_day(pushed) or "2026-01-01"
        pushed_dt = datetime.fromisoformat(pushed.replace("Z", "+00:00")) if pushed else datetime.now(timezone.utc)
        age_days = (datetime.now(timezone.utc) - pushed_dt).days
        health = "active" if age_days <= 90 else "maintained" if age_days <= 365 else "low_activity"

        version = (release or {}).get("tag_name") or (release or {}).get("name") or "Rolling release"
        release_day = iso_day((release or {}).get("published_at")) or pushed_day
        release_url = (release or {}).get("html_url") or f"{canonical}/releases"
        homepage = (payload.get("homepage") or "").strip()
        website = homepage if homepage.startswith("http") else canonical

        feature_topics = [t.replace("-", " ").replace("_", " ") for t in topics[:4]]
        features = [f"Focus: {t}" for t in feature_topics]
        features.append(f"Open-source code with a {spdx} license")
        if release:
            features.append("Official releases are published on GitHub")
        features = features[:4] or [
            "Open-source code available on GitHub",
            f"Released under the {spdx} license",
            "Official project links are listed below",
        ]

        limitations = [
            "FreeVault has not independently audited this project's code, dependencies, or hosted services.",
            "Check the official project documentation for requirements and current limitations.",
        ]
        if "Android" in platforms:
            limitations.append("Android apps may require sideloading or an F-Droid client.")
        if "Windows" in platforms and payload.get("language") in {"Python", "JavaScript", "TypeScript"}:
            limitations.append("Setup may require installing a runtime or package manager first.")

        apps.append({
            "name": name,
            "slug": slug,
            "category": category_slug,
            "license": spdx,
            "short": description[:240],
            "description": (
                f"{description}\n\nThis listing was generated from public GitHub metadata and the "
                "project's official repository. FreeVault links only to official sources and never "
                "hosts downloads or runs binaries."
            ),
            "repo": canonical,
            "website": website,
            "download": release_url,
            "docs": canonical,
            "version": str(version)[:60],
            "release_date": release_day,
            "last_activity": pushed_day,
            "stars": int(payload.get("stargazers_count") or 0),
            "platforms": platforms,
            "types": [software_type],
            "tags": ([t.replace("-", " ") for t in topics[:6]] or [category_slug.replace("-", " ")]),
            "features": features,
            "limitations": limitations[:3],
            "install": (
                "Download the latest official release from the project's GitHub releases page or "
                "official website, then follow the project's setup instructions for your platform."
            ),
            "featured": False,
            "health": health,
            "days_ago": max(1, min(age_days, 120)),
        })

    lines = [
        '"""Additional curated catalog generated from public GitHub metadata.\n\n',
        "Sources were supplied as curated lists and verified against each project's\n",
        "public GitHub repository. Entries without a recognized OSI-approved license\n",
        "are intentionally omitted.\n",
        '"""\n\n',
        "EXTRA_CATEGORIES = " + repr(EXTRA_CATEGORIES) + "\n\n",
        "EXTRA_APPS = " + repr(apps) + "\n",
    ]
    OUT.write_text("".join(lines), encoding="utf-8")
    print(f"wrote {len(apps)} apps to {OUT}")
    print(f"skipped {len(skipped)}")
    for repo, reason in skipped:
        print(f"  SKIP {repo}: {reason}")


if __name__ == "__main__":
    main()
