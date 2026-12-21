"""api/per_gb.json 每 GB 平均價格序列衍生測試。"""
from __future__ import annotations

import json
from pathlib import Path

import version_data


def _item(iid, name, *, subcategory="", extra=None, first="2026-08-15", last="2026-08-16"):
    return {
        "id": iid,
        "name": name,
        "subcategory": subcategory,
        "spec": {"extra": extra or {}},
        "first_seen": first,
        "last_seen": last,
    }


def test_build_per_gb_memory_hdd_ssd_average_and_ssd_groups():
    categories = [
        ("g6", "記憶體", [
            _item("ram-a", "A 16GB DDR5", extra={"ram_gb": 16}),
            _item("ram-b", "B 8GB DDR4"),  # 結構化缺值 → 由品名解析 8GB
        ]),
        ("g8", "HDD", [
            _item("hdd-a", "HDD 2TB", extra={"capacity": "2TB"}),
        ]),
        ("g7", "SSD", [
            _item("ssd-g5", "Gen5 2TB", subcategory="M.2 PCIe 5.0 (Gen5) SSD固態硬碟"),
            _item("ssd-g4", "SSD 1TB", subcategory="M.2 PCIe 4.0 (Gen4) SSD固態硬碟",
                  extra={"capacity": "1TB"}),
            _item("ssd-sata", "SSD 500GB", subcategory="2.5吋 SATA3 SSD固態硬碟",
                  extra={"capacity": "500GB"}),
        ]),
    ]
    trends = {
        "ram-a": [["2026-08-15", 1600], ["2026-08-16", 2400]],
        "ram-b": [["2026-08-15", 800], ["2026-08-16", 800]],
        "hdd-a": [["2026-08-15", 2048], ["2026-08-16", 4096]],
        "ssd-g5": [["2026-08-15", 10240]],
        "ssd-g4": [["2026-08-15", 4096]],
        "ssd-sata": [["2026-08-15", 3000]],
    }

    out = version_data.build_per_gb(categories, trends, "2026-08-16T00:00:00Z")

    assert out["crawled_at"] == "2026-08-16T00:00:00Z"
    cats = {c["id"]: c for c in out["categories"]}
    # 記憶體：day1 (100 + 100)/2 = 100；day2 (150 + 100)/2 = 125
    assert cats["memory"]["series"] == [{
        "id": "all", "label": "平均",
        "points": [["2026-08-15", 100.0], ["2026-08-16", 125.0]],
    }]
    # HDD：price / (2*1024)
    assert cats["hdd"]["series"][0]["points"] == [
        ["2026-08-15", 1.0], ["2026-08-16", 2.0],
    ]
    # SSD 分組（PCIe 5.0 / 4.0 / SATA），每 GB 單價
    ssd = {s["id"]: s for s in cats["ssd"]["series"]}
    assert list(ssd) == ["pcie5", "pcie4", "sata"]
    assert ssd["pcie5"]["points"] == [["2026-08-15", 5.0]]  # 10240 / 2048
    assert ssd["pcie4"]["points"] == [["2026-08-15", 4.0]]  # 4096 / 1024
    assert ssd["sata"]["points"] == [["2026-08-15", 6.0]]   # 3000 / 500


def test_build_per_gb_skips_dates_outside_item_lifespan():
    cats = [("g6", "記憶體", [
        _item("ram-a", "A 16GB", extra={"ram_gb": 16},
              first="2026-08-15", last="2026-08-15"),
    ])]
    trends = {"ram-a": [["2026-08-14", 1600], ["2026-08-15", 1600], ["2026-08-16", 9999]]}

    out = version_data.build_per_gb(cats, trends, None)

    assert out["categories"][0]["series"][0]["points"] == [["2026-08-15", 100.0]]


def _write(tmp_path: Path, name: str, payload) -> None:
    p = tmp_path / name
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")


def test_main_writes_per_gb_and_index_and_is_idempotent(tmp_path, capsys):
    ram = _item("ram-a", "A 16GB", extra={"ram_gb": 16})
    hdd = _item("hdd-a", "HDD 2TB", extra={"capacity": "2TB"})
    ssd = _item("ssd-a", "SSD 1TB", subcategory="M.2 PCIe 4.0 (Gen4) SSD固態硬碟",
                extra={"capacity": "1TB"})
    _write(tmp_path, "meta.json", {
        "crawled_at": "2026-08-16T00:00:00Z",
        "source": "x", "total": 3, "counts": {}, "status": "ok",
    })
    _write(tmp_path, "items/g6.json", [ram])
    _write(tmp_path, "items/g8.json", [hdd])
    _write(tmp_path, "items/g7.json", [ssd])
    _write(tmp_path, "daily/20260815.json", {"ram-a": 1600, "hdd-a": 2048, "ssd-a": 4096})

    api = tmp_path / "api"
    assert version_data.main(["--data-dir", str(tmp_path), "--api-dir", str(api)]) == 0
    capsys.readouterr()

    pg = json.loads((api / "per_gb.json").read_text(encoding="utf-8"))
    assert pg["unit"] == "TWD/GB"
    assert [c["id"] for c in pg["categories"]] == ["memory", "hdd", "ssd"]
    index = json.loads((api / "index.json").read_text(encoding="utf-8"))
    assert index["per_gb_url"] == "api/per_gb.json"

    before = (api / "per_gb.json").read_bytes()
    assert version_data.main(["--data-dir", str(tmp_path), "--api-dir", str(api)]) == 0
    out = capsys.readouterr().out
    assert "changed=false" in out
    assert (api / "per_gb.json").read_bytes() == before
