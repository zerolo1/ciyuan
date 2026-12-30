#!/usr/bin/env python3
"""Sync creators from the Cloudflare Worker into a static snapshot.

The Worker is unreachable from mainland China on this network because
workers.dev DNS is blocked/poisoned. GitHub Actions runs outside that
network, so it fetches the raw Worker JSON and downloads the images,
then commits a snapshot the static site can serve.
"""

from __future__ import annotations

import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

WORKER = "https://feishu.3449529491.workers.dev/"
SNAPSHOT_PATH = Path("feishu-snapshot.json")
STATUS_PATH = Path("feishu-sync-status.json")
IMAGE_DIR = Path("images/feishu")
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"
)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def read_url(url: str, timeout: int = 45) -> tuple[bytes, str]:
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json, image/avif, image/webp, image/*, */*",
        },
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read(), response.headers.get("Content-Type", "")


def looks_like_image(data: bytes, content_type: str) -> bool:
    if content_type.lower().startswith("image/"):
        return True
    return (
        data.startswith(b"\xff\xd8\xff")
        or data.startswith(b"\x89PNG\r\n\x1a\n")
        or data.startswith(b"GIF8")
        or (data[:4] == b"RIFF" and data[8:12] == b"WEBP")
    )


def image_extension(original_name: object, content_type: str) -> str:
    suffix = Path(str(original_name or "")).suffix.lower()
    if re.fullmatch(r"\.[a-z0-9]{2,5}", suffix):
        return suffix

    content_type = content_type.lower()
    if "png" in content_type:
        return ".png"
    if "webp" in content_type:
        return ".webp"
    if "gif" in content_type:
        return ".gif"
    return ".jpg"


def download_image(attachment: dict, index: int) -> tuple[str | None, str | None]:
    token = str(attachment.get("file_token") or "").strip()
    if not token:
        return None, "missing file_token"

    safe_token = re.sub(r"[^A-Za-z0-9_-]", "", token)
    if not safe_token:
        return None, "invalid file_token"

    image_url = WORKER + "image/" + urllib.parse.quote(safe_token, safe="")
    data, content_type = read_url(image_url)
    if not data or not looks_like_image(data, content_type):
        return None, f"not an image (content-type={content_type!r}, bytes={len(data)})"

    extension = image_extension(attachment.get("name"), content_type)
    filename = safe_token + extension
    IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    (IMAGE_DIR / filename).write_bytes(data)
    return "./images/feishu/" + filename, None


def iter_attachments(fields: dict):
    for field_name in ("作品", "作品图", "作品图片", "图片", "展示图", "照片"):
        value = fields.get(field_name)
        if isinstance(value, list):
            for attachment in value:
                if isinstance(attachment, dict):
                    yield field_name, attachment
        elif isinstance(value, dict):
            yield field_name, value


def sync() -> dict:
    status = {
        "ok": False,
        "syncedAt": utc_now(),
        "worker": WORKER,
        "records": 0,
        "images": 0,
        "downloaded": 0,
        "imageErrors": [],
        "error": None,
    }

    try:
        body, _ = read_url(WORKER)
        payload = json.loads(body.decode("utf-8"))
        if not isinstance(payload, dict):
            raise ValueError("Worker did not return a JSON object")

        if payload.get("code") not in (None, 0):
            raise ValueError(
                "Worker returned code=%r msg=%r" % (payload.get("code"), payload.get("msg"))
            )

        container = payload.get("data") if isinstance(payload.get("data"), dict) else payload
        items = container.get("items")
        if not isinstance(items, list):
            raise ValueError("Worker response is missing data.items")

        downloaded = 0
        images_found = 0
        for record in items:
            if not isinstance(record, dict):
                continue
            fields = record.get("fields")
            if not isinstance(fields, dict):
                continue

            for _, attachment in iter_attachments(fields):
                images_found += 1
                local_url, error = download_image(attachment, images_found)
                if local_url:
                    attachment["local_url"] = local_url
                    downloaded += 1
                else:
                    status["imageErrors"].append(
                        {
                            "file_token": attachment.get("file_token"),
                            "name": attachment.get("name"),
                            "error": error,
                        }
                    )

        payload["_snapshot"] = {
            "syncedAt": status["syncedAt"],
            "source": "feishu-bitable",
        }
        SNAPSHOT_PATH.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

        status.update(
            {
                "ok": True,
                "records": len(items),
                "images": images_found,
                "downloaded": downloaded,
            }
        )
        print(
            "Synced %d records and %d/%d images"
            % (len(items), downloaded, images_found)
        )
    except urllib.error.HTTPError as error:
        status["error"] = f"HTTP {error.code} from {error.url}"
        print(status["error"], file=sys.stderr)
    except Exception as error:  # noqa: BLE001 - status file must record any failure
        status["error"] = f"{type(error).__name__}: {error}"
        print(status["error"], file=sys.stderr)

    STATUS_PATH.write_text(
        json.dumps(status, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return status


if __name__ == "__main__":
    result = sync()
    sys.exit(0 if result["ok"] else 1)
