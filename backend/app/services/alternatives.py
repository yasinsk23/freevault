"""Curated paid-app switch list matched against real catalog tags."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Application
from ..serializers import app_card

SWITCHES: list[dict[str, str]] = [
    {
        "product": "Adobe Photoshop",
        "tag": "photoshop alternative",
        "copy": "Layer-based photo editing and compositing.",
    },
    {
        "product": "Adobe Illustrator",
        "tag": "illustrator alternative",
        "copy": "Vector artwork, logos, and SVG editing.",
    },
    {
        "product": "Microsoft Office",
        "tag": "microsoft office alternative",
        "copy": "Documents, spreadsheets, and presentations.",
    },
    {
        "product": "Notion",
        "tag": "notion alternative",
        "copy": "Notes, wikis, databases, and project pages.",
    },
    {
        "product": "Adobe Premiere Pro",
        "tag": "premiere pro alternative",
        "copy": "Multi-track video editing for creators.",
    },
    {
        "product": "Postman",
        "tag": "postman alternative",
        "copy": "API requests and test collections.",
    },
    {
        "product": "LastPass / 1Password",
        "tag": "lastpass alternative",
        "copy": "Encrypted password vaults you control.",
    },
    {
        "product": "WhatsApp",
        "tag": "whatsapp alternative",
        "copy": "Private, end-to-end encrypted messaging.",
    },
    {
        "product": "Dropbox / Google Drive sync",
        "tag": "dropbox alternative",
        "copy": "Direct device-to-device file synchronization.",
    },
    {
        "product": "AirDrop",
        "tag": "airdrop alternative",
        "copy": "Local file transfer across phones and computers.",
    },
    {
        "product": "ChatGPT Plus",
        "tag": "chatgpt alternative",
        "copy": "Local models and private AI workflows.",
    },
    {
        "product": "Visual Studio Code",
        "tag": "vs code alternative",
        "copy": "A familiar editor without telemetry.",
    },
]


def _normalize(value: str) -> str:
    return " ".join("".join(ch if ch.isalnum() else " " for ch in value.lower()).split())


def build_alternative_groups(db: Session) -> list[dict]:
    """Return every published app that carries a curated switch-list tag.

    Matching happens in Python over the normalized tag list so partial tags such
    as "Photoshop alternative" and "photoshop-alternative" behave the same way
    regardless of database backend.
    """
    apps = list(
        db.scalars(
            select(Application)
            .where(Application.verification_status == "published")
            .order_by(Application.stars.desc(), Application.name.asc())
        )
        .unique()
        .all()
    )
    normalized_tags = {
        app.id: [_normalize(tag.tag_name) for tag in app.tags]
        for app in apps
    }

    groups: list[dict] = []
    for entry in SWITCHES:
        wanted = _normalize(entry["tag"])
        matched = [
            app
            for app in apps
            if any(wanted in tag or tag in wanted for tag in normalized_tags[app.id])
        ]
        groups.append(
            {
                "product": entry["product"],
                "tag": entry["tag"],
                "summary": entry["copy"],
                "apps": [app_card(app) for app in matched[:6]],
            }
        )
    return groups
