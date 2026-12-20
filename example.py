"""Run python example.py to reproduce the fixed and versioned JSON sizes offline."""

import base64
import json
from pathlib import Path


def encoded(size):
    return base64.b64encode(bytes(size)).decode("ascii")


def measure(key_size, ciphertext_size, versioned):
    record = {"publicKey": encoded(key_size), "ciphertext": encoded(ciphertext_size)}
    if versioned:
        record["version"] = 1
    return len(json.dumps(record, separators=(",", ":"), ensure_ascii=False).encode("utf-8"))


if __name__ == "__main__":
    counts = Path(__file__).with_name("sizing-counts.json")
    examples = json.loads(counts.read_text(encoding="utf-8"))["variants"]
    for variant in ("512", "768", "1024"):
        row = examples[variant]
        for label, field in (("raw", "publicKey"), ("spki", "spki")):
            base = measure(row[field], row["ciphertext"], False)
            total = measure(row[field], row["ciphertext"], True)
            if base != row[label + "Record"] or total != base + 12:
                raise ValueError("Unexpected size for the example record")
            print(f"ML-KEM-{variant} {label}: {base} -> {total} bytes")
