from http.server import BaseHTTPRequestHandler
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile
import json
import os
import urllib.error
import urllib.request
import sys
import xml.etree.ElementTree as ET
from pypdf import PdfReader

class DocumentError(ValueError):
    pass

def extract(data):
    if len(data) > 4_000_000:
        raise DocumentError("File exceeds 4 MB.")
    if data.startswith(b"%PDF-"):
        reader = PdfReader(BytesIO(data))
        if reader.is_encrypted or len(reader.pages) > 60:
            raise DocumentError("Use an unlocked PDF with at most 60 pages.")
        pages = [p.extract_text() or "" for p in reader.pages]
        if any(not p.strip() for p in pages):
            raise DocumentError("A PDF page has no readable text. Apply OCR and retry.")
        text = "\n\n".join(pages)
    else:
        with ZipFile(BytesIO(data)) as doc:
            part = doc.getinfo("word/document.xml")
            if part.file_size > 4_000_000:
                raise DocumentError("Document is too large.")
            xml = doc.read(part)
            root = ET.fromstring(xml)
            ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
            text = "\n".join("".join(t.text or "" for t in p.iter(ns+"t")) for p in root.iter(ns+"p"))
    if not 30 <= len(text.strip()) <= 80000:
        raise DocumentError("Use a readable contract of 30 to 80,000 characters.")
    return text.strip()

def signed_in(authorization):
    """True when the request carries a valid Supabase session (same check as lib/auth.ts)."""
    url, key = os.environ.get("SUPABASE_URL"), os.environ.get("SUPABASE_PUBLISHABLE_KEY")
    if not url or not key or not authorization or not authorization.lower().startswith("bearer "):
        return False
    request = urllib.request.Request(url.rstrip("/") + "/auth/v1/user", headers={"apikey": key, "Authorization": authorization})
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            return response.status == 200 and isinstance(json.load(response).get("id"), str)
    except (urllib.error.URLError, ValueError, TimeoutError, AttributeError):
        return False

class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if not signed_in(self.headers.get("Authorization", "")):
            self.send_response(401)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(json.dumps({"error": "Please sign in."}).encode())
            return
        size = int(self.headers.get("Content-Length", "0"))
        try:
            if not 0 < size <= 4_000_000:
                raise DocumentError("File exceeds the size limit.")
            result = {"text": extract(self.rfile.read(size)), "needsMasking": True}
            status = 200
        except DocumentError as error:
            result = {"error": str(error)}
            status = 422
        except Exception:
            result = {"error": "Cannot read this file. Use a text-based PDF or DOCX under 4 MB."}
            status = 422
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(json.dumps(result).encode())

if __name__ == "__main__":
    sys.stdout.buffer.write(extract(sys.stdin.buffer.read(4_000_001)).encode("utf-8"))
